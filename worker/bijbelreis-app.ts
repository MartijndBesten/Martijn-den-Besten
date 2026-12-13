// De Bijbelreis-worker zelf, los van de ingebedde bestanden (worker/bijbelreis.ts geeft die mee). Zo is hij te testen
// zonder eerst te bouwen (tests/bijbelreis-boekje.test.ts).
import { bijbelreisPagina, BIJBELREIS_TALEN, BIJBELREIS_GEMEENTEN } from "../shared/bijbelreis";
import { dashboardBezoek, meldBezoek, type BezoekEnv } from "./bezoek";
import { meldAanvraag, type AanvraagEnv, type Diensten } from "./aanvraag";
import { behandelGemeente, ruimGemeenteOp } from "./gemeente/api";
import { verwerkWachtrij } from "./gemeente/verwerking";
import { zoekAlleOpnamen } from "./gemeente/opnamen";
import { haalKerk, type GmEnv } from "./gemeente/basis";
import { leesBereik } from "./bereik";

export type Bestanden = Record<string, [type: string, etag: string, base64: string]>;
export type Kopregels = { pattern: string; headers: Record<string, string> }[];

// Ontwerparchief van het beeldmerk (merk/archief, docs/bijbelreis-beeldmerk/README.md): bijbelreis.nl/ontwerp, alleen met
// de toegangscode. De code zelf staat nergens in de broncode; dit is haar SHA-256 (van "ontwerp|<code>").
const ONTWERP_HASH = "b4d445bdd8b698a14bffe404f4028b3d0c9010a64adc62e81621d7a6e7d05c87";

export function maakBijbelreisWorker(FILES: Bestanden, HEADER_RULES: Kopregels, diensten: Diensten = {}, TALEN = BIJBELREIS_TALEN, GEMEENTEN: readonly string[] = BIJBELREIS_GEMEENTEN, ontwerpHash: string = ONTWERP_HASH): ExportedHandler<BezoekEnv & AanvraagEnv & GmEnv> {
  const ORIGIN = "https://bijbelreis.nl";
  const START = "/bijbelreis.html";
  const decoded = new Map<string, Uint8Array>();

  function body(path: string): Uint8Array {
    let b = decoded.get(path);
    if (!b) {
      const bin = atob(FILES[path][2]);
      b = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
      decoded.set(path, b);
    }
    return b;
  }

  function matches(pattern: string, path: string): boolean {
    if (pattern.endsWith("*")) return path.startsWith(pattern.slice(0, -1));
    return pattern === path;
  }

  function headersFor(urlPath: string, base: Record<string, string>): Headers {
    const headers = new Headers(base);
    for (const rule of HEADER_RULES) {
      if (matches(rule.pattern, urlPath)) for (const [k, v] of Object.entries(rule.headers)) headers.set(k, v);
    }
    return headers;
  }

  function serve(request: Request, urlPath: string, file: string): Response {
    const [type, etag] = FILES[file];
    const headers = headersFor(urlPath, { "Content-Type": type, ETag: `"${etag}"`, "Cache-Control": "public, max-age=0, must-revalidate" });
    if (request.headers.get("If-None-Match") === `"${etag}"`) return new Response(null, { status: 304, headers });
    // Deelverzoeken, nodig om video op een iPhone af te spelen (zie bereik.ts; zelfde aanpak als worker/embedded.ts).
    if (!file.endsWith(".html")) {
      headers.set("Accept-Ranges", "bytes");
      const alles = body(file);
      const bereik = leesBereik(request.headers.get("Range"), alles.length);
      if (bereik === "ongeldig") {
        headers.set("Content-Range", `bytes */${alles.length}`);
        return new Response(null, { status: 416, headers });
      }
      if (bereik) {
        headers.set("Content-Range", `bytes ${bereik.van}-${bereik.tot}/${alles.length}`);
        headers.set("Content-Length", String(bereik.tot - bereik.van + 1));
        return new Response(request.method === "HEAD" ? null : alles.subarray(bereik.van, bereik.tot + 1), { status: 206, headers });
      }
    }
    return new Response(request.method === "HEAD" ? null : body(file), { headers });
  }

  function text(request: Request, urlPath: string, content: string, type: string, status = 200): Response {
    const headers = headersFor(urlPath, { "Content-Type": type, "Cache-Control": "public, max-age=3600" });
    return new Response(request.method === "HEAD" ? null : content, { status, headers });
  }

  // Geschiedenispagina's voor zoekmachines (scripts/bijbelreis-verhalen.mjs): in de build onder /bijbelreis/verhaal/,
  // op bijbelreis.nl op /verhaal/<nr>-<slug>. Opzoeken op nummer, zodat een oud adres (andere titel) blijft werken.
  const VERHALEN = new Map<number, string>();
  for (const p of Object.keys(FILES)) {
    const m = /^\/bijbelreis\/verhaal\/((\d+)-[a-z0-9-]+)\.html$/.exec(p);
    if (m) VERHALEN.set(+m[2], m[1]);
  }
  const OVERZICHT = "/bijbelreis/verhalen.html";
  // Losse tekstpagina's op een kort adres (App Store: privacybeleid en support-URL). In de build staan ze onder /bijbelreis/.
  const LOS = ["privacy", "hulp"].filter((n) => FILES[`/bijbelreis/${n}.html`]);
  // Andere talen (docs/bijbelreis-talen/README.md): de atlas op /<taal>/, de verhaalpagina's op /<taal>/verhaal/<nr>-<slug>
  // en /<taal>/verhalen, en een eigen service worker. Een taal die nog niet openbaar is (shared/bijbelreis.ts), krijgt
  // X-Robots-Tag: noindex en staat niet in de sitemap.
  const TAAL = new Map<string, { openbaar: boolean; verhalen: Map<number, string> }>();
  for (const [code, t] of Object.entries(TALEN)) {
    if (!FILES[`/bijbelreis/${code}/index.html`]) continue;
    const verhalen = new Map<number, string>();
    for (const p of Object.keys(FILES)) {
      const m = new RegExp(`^/bijbelreis/${code}/verhaal/((\\d+)-[a-z0-9-]+)\\.html$`).exec(p);
      if (m) verhalen.set(+m[2], m[1]);
    }
    TAAL.set(code, { openbaar: t.openbaar, verhalen });
  }
  const taalPaden = () =>
    [...TAAL.entries()].filter(([, t]) => t.openbaar).flatMap(([code, t]) => [`/${code}/`, ...(FILES[`/bijbelreis/${code}/verhalen.html`] ? [`/${code}/verhalen`] : []), ...[...t.verhalen.keys()].sort((a, b) => a - b).map((nr) => `/${code}/verhaal/${t.verhalen.get(nr)}`)]);
  const sitemap = () =>
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    ["/", ...(FILES[OVERZICHT] ? ["/verhalen"] : []), ...(FILES["/bijbelreis/lessen.html"] ? ["/bijbelreis/lessen"] : []), ...LOS.map((n) => `/${n}`), ...[...VERHALEN.keys()].sort((a, b) => a - b).map((nr) => `/verhaal/${VERHALEN.get(nr)}`), ...taalPaden()]
      .map((p) => `  <url><loc>${ORIGIN}${p}</loc></url>\n`)
      .join("") +
    `</urlset>\n`;

  const NIET_GEVONDEN = `<!doctype html><html lang="nl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Niet gevonden — Bijbelreis</title><meta name="robots" content="noindex"><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f0e5;color:#1f2a44;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}main{max-width:30rem;padding:2rem 1.5rem;text-align:center}h1{font-size:1.5rem;margin:0 0 .75rem}a{color:#243d70;font-weight:600}</style></head><body><main><h1>Deze pagina bestaat niet</h1><p><a href="/">Naar de Bijbelreis</a></p></main></body></html>`;

  // ---- ontwerpstudio (afgeschermd) ----
  const ONTWERP_KOEK = "br_ontwerp";
  const ONTWERP_PAGINA = "/ontwerp/archief/index.html";
  const ONTWERP_KOPPEN: Record<string, string> = { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
  const codeVraag = (fout: boolean) =>
    `<!doctype html><html lang="nl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Toegangscode — Bijbelreis</title><meta name="robots" content="noindex, nofollow">` +
    `<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#241638;color:#fff;font:1rem/1.5 system-ui,sans-serif}form{width:min(100% - 40px,340px)}label{display:block;font-weight:600;margin-bottom:8px}input{width:100%;box-sizing:border-box;min-height:48px;border-radius:12px;border:0;padding:0 14px;font:inherit}button{margin-top:12px;min-height:48px;width:100%;border:0;border-radius:999px;background:#d4a94b;color:#241638;font:inherit;font-weight:700}p{color:#ecd189;margin:0 0 14px}</style></head>` +
    `<body><form method="get" action="/ontwerp">${fout ? "<p>Deze code klopt niet.</p>" : ""}<label for="code">Toegangscode</label><input id="code" name="code" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required><button type="submit">Openen</button></form></body></html>`;
  async function codeKlopt(code: string): Promise<boolean> {
    if (!/^[A-Za-z0-9]{16,64}$/.test(code)) return false;
    const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`ontwerp|${code}`));
    return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("") === ontwerpHash;
  }
  async function ontwerpstudio(request: Request, url: URL): Promise<Response> {
    const met = (r: Response, extra: Record<string, string> = {}) => {
      const h = new Headers(r.headers);
      for (const [k, v] of Object.entries({ ...ONTWERP_KOPPEN, ...extra })) h.set(k, v);
      return new Response(r.body, { status: r.status, headers: h });
    };
    const weg = () => met(text(request, url.pathname, NIET_GEVONDEN, "text/html; charset=utf-8", 404));
    if (!FILES[ONTWERP_PAGINA]) return weg();
    const code = url.searchParams.get("code");
    if (url.pathname === "/ontwerp" && code !== null) {
      if (!(await codeKlopt(code))) return met(text(request, url.pathname, codeVraag(true), "text/html; charset=utf-8", 401));
      // De code gaat uit het adres: een koekje (alleen voor /ontwerp, niet leesbaar voor scripts) en door naar de pagina.
      return met(new Response(null, { status: 302, headers: { Location: "/ontwerp" } }), { "Set-Cookie": `${ONTWERP_KOEK}=${code}; Path=/ontwerp; HttpOnly; Secure; SameSite=Lax; Max-Age=5184000` });
    }
    const koek = new RegExp(`(?:^|;\\s*)${ONTWERP_KOEK}=([A-Za-z0-9]+)`).exec(request.headers.get("Cookie") ?? "")?.[1] ?? "";
    if (!(await codeKlopt(koek))) return url.pathname === "/ontwerp" ? met(text(request, url.pathname, codeVraag(false), "text/html; charset=utf-8", 401)) : weg();
    const bestand = url.pathname === "/ontwerp" ? ONTWERP_PAGINA : url.pathname;
    if (!FILES[bestand] || url.pathname === ONTWERP_PAGINA) return weg();
    return met(serve(request, url.pathname, bestand));
  }

  return {
    async fetch(request, env, ctx): Promise<Response> {
      const url = new URL(request.url);
      const lokaal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
      if (url.protocol === "http:" && !lokaal) {
        url.protocol = "https:";
        return Response.redirect(url.toString(), 301);
      }
      if (url.hostname === "www.bijbelreis.nl") return Response.redirect(ORIGIN + url.pathname + url.search, 301);
      // Bezoekmeting (worker/bezoek.ts). Antwoordt altijd 204 zonder inhoud.
      if (url.pathname === "/api/bezoek") {
        if (request.method !== "POST") return new Response("Methode niet toegestaan", { status: 405, headers: { Allow: "POST" } });
        return meldBezoek(request, env ?? {}, ctx, Math.floor(Date.now() / 1000), GEMEENTEN);
      }
      // Optellingen van de bezoekmeting voor het Denckh-dashboard (alleen lezen, met eigen sleutel; geen CORS).
      if (url.pathname === "/api/dashboard/bezoek") {
        if (request.method !== "GET") return new Response("Methode niet toegestaan", { status: 405, headers: { Allow: "GET" } });
        return dashboardBezoek(request, env ?? {}, Math.floor(Date.now() / 1000));
      }
      // Aanvragen van bezoekers (worker/aanvraag.ts): ‘Mis je iets? Vraag het aan.’ Antwoordt met JSON.
      if (url.pathname === "/api/aanvraag") return meldAanvraag(request, env ?? {}, ctx, Math.floor(Date.now() / 1000), diensten);
      // Gemeenteomgeving (docs/gemeente/README.md): /api/g/<kerk>/… en de pagina's op /<kerk> en /<kerk>/….
      const ga = /^\/api\/g\/([a-z][a-z0-9-]{1,30})\/(.*)$/.exec(url.pathname);
      if (ga) {
        if (!GEMEENTEN.includes(ga[1])) return new Response("Niet gevonden", { status: 404 });
        // De iOS-app (Capacitor, oorsprong capacitor://localhost) leest de openbare API; het beheer nooit vanuit de app.
        const app = request.headers.get("Origin") === "capacitor://localhost" && !ga[2].startsWith("beheer");
        const cors = app ? { "Access-Control-Allow-Origin": "capacitor://localhost", "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "Content-Type, X-Voorbeeld", "Access-Control-Max-Age": "86400", Vary: "Origin" } : null;
        if (request.method === "OPTIONS") return new Response(null, { status: cors ? 204 : 405, headers: cors ?? { Allow: "GET, POST" } });
        try {
          // Openbare beelden (platen, kleurplaten en hun snelle versies) uit de Cloudflare-cache van het datacenter: de
          // bytes van een beeld-id veranderen nooit en komen anders bij elke aanvraag uit D1 (± 1 s). Alleen wat de API
          // zelf ‘public’ noemt (gepubliceerd) wordt bewaard; voorvertoningen (?v=) en kandidaten nooit.
          const cache = request.method === "GET" && /^kleurplaat\/\d+\.(?:jpg|png|webp)$/.test(ga[2]) && !url.search && typeof caches !== "undefined" ? (caches as unknown as { default: Cache }).default : null;
          const sleutel = cache ? new Request(ORIGIN + url.pathname) : null;
          let r = cache && sleutel ? await cache.match(sleutel).catch(() => undefined) : undefined;
          if (!r) {
            r = await behandelGemeente(request, env ?? {}, ga[1], ga[2], Math.floor(Date.now() / 1000));
            if (cache && sleutel && r.status === 200 && (r.headers.get("Cache-Control") ?? "").startsWith("public")) {
              const kopie = r.clone();
              const bewaar = cache.put(sleutel, kopie).catch(() => undefined);
              if (ctx?.waitUntil) ctx.waitUntil(bewaar);
            }
          }
          if (!cors) return r;
          const h = new Headers(r.headers);
          for (const [k, v] of Object.entries(cors)) h.set(k, v);
          return new Response(r.body, { status: r.status, headers: h });
        } catch (e) {
          console.error("gemeente-api", e);
          return new Response(JSON.stringify({ ok: false, melding: "Er ging iets mis. Probeer het zo opnieuw." }), { status: 500, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
        }
      }
      const gp = /^\/([a-z][a-z0-9-]{1,30})(\/.*)?$/.exec(url.pathname);
      if (gp && GEMEENTEN.includes(gp[1]) && (request.method === "GET" || request.method === "HEAD")) {
        const sub = gp[2] ?? "";
        if (sub === "/") return Response.redirect(new URL(`/${gp[1]}` + url.search, url).toString(), 301);
        const isBeheer = sub === "/beheer" || sub.startsWith("/beheer/");
        const bestand = isBeheer ? "/bijbelreis/gemeente/beheer.html" : "/bijbelreis/gemeente/index.html";
        if (FILES[bestand] && /^(\/[a-z0-9-]{1,60}){0,3}$/.test(sub)) {
          const r = serve(request, url.pathname, bestand);
          const h = new Headers(r.headers);
          h.set("Cache-Control", "no-cache");
          // Zolang de gemeente niet openbaar is (voorvertoning) en altijd voor het beheer: niet in zoekmachines.
          let openbaar = false;
          if (!isBeheer && env?.GDB) {
            try {
              openbaar = !!(await haalKerk(env.GDB, gp[1]))?.instellingen.openbaar;
            } catch {
              openbaar = false;
            }
          }
          if (!openbaar) h.set("X-Robots-Tag", "noindex, nofollow");
          // Het beheer mag de microfoon gebruiken (preek opnemen en uitschrijven); de rest van de site niet.
          if (isBeheer) h.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=(), payment=(), usb=(), interest-cohort=()");
          // Het beheer speelt een gekozen opname af om het preekgedeelte aan te wijzen (een blob-adres van het eigen
          // bestand); alleen daar mag dat.
          const csp = isBeheer ? h.get("Content-Security-Policy") : null;
          if (csp) h.set("Content-Security-Policy", csp.replace("media-src 'self'", "media-src 'self' blob:"));
          return new Response(r.body, { status: r.status, headers: h });
        }
      }
      if (request.method !== "GET" && request.method !== "HEAD") return new Response("Methode niet toegestaan", { status: 405, headers: { Allow: "GET, HEAD" } });
      if (url.pathname === "/ontwerp" || url.pathname.startsWith("/ontwerp/")) return ontwerpstudio(request, url);

      let path: string;
      try {
        path = decodeURIComponent(url.pathname);
      } catch {
        return text(request, url.pathname, NIET_GEVONDEN, "text/html; charset=utf-8", 404);
      }
      if (path === "/") return serve(request, "/", START);
      // Het oude pad (martijndenbesten.com/bijbelreis) blijft werken: het fragment (#deel/stap) blijft bij een doorverwijzing staan.
      if (/^\/(bijbelreis(\.html|\/)?|index\.html)$/.test(path)) return Response.redirect(new URL("/" + url.search, url).toString(), 301);
      if (path === "/robots.txt") return text(request, path, `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`, "text/plain; charset=utf-8");
      if (path === "/sitemap.xml") return text(request, path, sitemap(), "application/xml; charset=utf-8");
      // Geschiedenissen als gewone pagina: /verhalen (overzicht) en /verhaal/<nr>-<slug>. Een ander of oud slug, een
      // slash erachter of het pad in de build (/bijbelreis/verhaal/…) verwijst door naar het ene vaste adres.
      if (/^\/(bijbelreis\/)?verhalen(\.html|\/)?$/.test(path) && FILES[OVERZICHT]) {
        if (path === "/verhalen") return serve(request, path, OVERZICHT);
        return Response.redirect(new URL("/verhalen" + url.search, url).toString(), 301);
      }
      const vm = /^\/(bijbelreis\/)?verhaal\/(\d+)(-[^/]*)?\/?$/.exec(path);
      if (vm && VERHALEN.has(+vm[2])) {
        const juist = "/verhaal/" + VERHALEN.get(+vm[2]);
        if (path === juist) return serve(request, path, `/bijbelreis${juist}.html`);
        return Response.redirect(new URL(juist + url.search, url).toString(), 301);
      }
      // Privacy en hulp: /privacy en /hulp. Het pad in de build (/bijbelreis/privacy, ook met .html of een slash) verwijst
      // daarheen; zo werken de links in de atlas zowel lokaal (/bijbelreis/privacy) als op bijbelreis.nl.
      const lm = /^\/(bijbelreis\/)?(privacy|hulp)(\.html|\/)?$/.exec(path);
      if (lm && LOS.includes(lm[2])) {
        if (path === `/${lm[2]}`) return serve(request, path, `/bijbelreis/${lm[2]}.html`);
        return Response.redirect(new URL(`/${lm[2]}` + url.search, url).toString(), 301);
      }
      if (path === "/favicon.ico") return Response.redirect(new URL("/bijbelreis/favicon.svg", url).toString(), 302);
      // Andere talen: /en/ (de atlas), /en/verhalen en /en/verhaal/<nr>-<slug>; de paden in de build (/bijbelreis/en/…)
      // en een adres zonder slash verwijzen door naar het ene vaste adres.
      const tm = /^\/(?:bijbelreis\/)?([a-z]{2})(\/.*)?$/.exec(path);
      if (tm && TAAL.has(tm[1])) {
        const code = tm[1], t = TAAL.get(code)!, rest = tm[2] || "";
        const geef = (bestand: string) => {
          const r = serve(request, path, bestand);
          if (!t.openbaar) r.headers.set("X-Robots-Tag", "noindex, nofollow");
          return r;
        };
        const naar = (doel: string) => Response.redirect(new URL(doel + url.search, url).toString(), 301);
        if (/^\/(index\.html)?$|^$|^\.html$/.test(rest) || (rest === "" && path.startsWith("/bijbelreis/"))) {
          if (path === `/${code}/`) return geef(`/bijbelreis/${code}/index.html`);
          return naar(`/${code}/`);
        }
        if (/^\/verhalen(\.html|\/)?$/.test(rest) && FILES[`/bijbelreis/${code}/verhalen.html`]) {
          if (path === `/${code}/verhalen`) return geef(`/bijbelreis/${code}/verhalen.html`);
          return naar(`/${code}/verhalen`);
        }
        const tv = /^\/verhaal\/(\d+)(-[^/]*?)?(\.html)?\/?$/.exec(rest);
        if (tv && t.verhalen.has(+tv[1])) {
          const juist = `/${code}/verhaal/${t.verhalen.get(+tv[1])}`;
          if (path === juist) return geef(`/bijbelreis${juist}.html`);
          return naar(juist);
        }
        if (path.startsWith("/bijbelreis/") && FILES[path]) return serve(request, path, path);
        return text(request, path, NIET_GEVONDEN, "text/html; charset=utf-8", 404);
      }
      // Presentatie en boekje: /bijbelreis/boekje (zonder .html); /bijbelreis/boekje.html verwijst daarheen, het fragment
      // (#jakob, #v26) blijft daarbij staan.
      const pagina = bijbelreisPagina(path, (p) => !!FILES[p]);
      if (pagina && "naar" in pagina) return Response.redirect(new URL(pagina.naar + url.search, url).toString(), 301);
      if (pagina) return serve(request, path, pagina.bestand);
      if ((path.startsWith("/bijbelreis/") || path.startsWith("/fonts/")) && FILES[path]) return serve(request, path, path);
      // De service worker (installeerbare app, docs/bijbelreis-pwa/README.md) staat in de root, zodat hij de atlas op ‘/’
      // mag bedienen. Hij valt onder geen enkele cacheregel: max-age=0, must-revalidate, dus een nieuwe versie komt meteen.
      if (/^\/bijbelreis-sw(-[a-z]{2})?\.js$/.test(path) && FILES[path]) return serve(request, path, path);
      return text(request, path, NIET_GEVONDEN, "text/html; charset=utf-8", 404);
    },
    // Cron: dagelijks opruimen van de gemeenteomgeving (verlopen inzendingen, sessies, tellers) en elke twee minuten de
    // automatische preekverwerking een stuk verder brengen (worker/gemeente/verwerking.ts).
    async scheduled(event, env, ctx) {
      const nu = () => Math.floor(Date.now() / 1000);
      if (event.cron === "23 2 * * *") ctx.waitUntil(ruimGemeenteOp(env ?? {}, nu()));
      else {
        ctx.waitUntil(verwerkWachtrij(env ?? {}, nu));
        // Nieuwe kerkdienstopnamen herkennen: alleen als de redactie een bron heeft aangezet, hoogstens eens per zes uur.
        if (env?.GDB) ctx.waitUntil(zoekAlleOpnamen(env.GDB, nu()).catch(() => undefined));
      }
    },
  };
}
