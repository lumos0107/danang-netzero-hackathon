/**
 * Entry of the static GitHub Pages copy (P0-55, after P0-48).
 *
 * The web server's locale redirect (src/proxy.ts) cannot run on a static host. Instead the site root
 * and 404.html run localeTarget in the browser: the root opens the product page (/about) and an
 * address without a locale (/ecolisten/about) gets one, chosen like next-intl does from the browser's
 * languages, Vietnamese by default. A missing page that already has a locale stays a 404.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Where to send a visitor of `path`, or null. Self-contained: its source is copied into the pages. */
export function localeTarget(path, base, languages) {
  var locales = ["vi", "en", "ko"];
  var home = "/about/";
  if (path !== base && path.indexOf(base + "/") !== 0) return null;
  var rest = path.slice(base.length) || "/";
  if (locales.indexOf(rest.split("/")[1]) >= 0) return null;
  var locale = "vi";
  for (var i = 0; i < languages.length; i++) {
    var l = String(languages[i]).toLowerCase().split("-")[0];
    if (locales.indexOf(l) >= 0) {
      locale = l;
      break;
    }
  }
  if (rest === "/") rest = home;
  if (rest.charAt(rest.length - 1) !== "/") rest += "/";
  return base + "/" + locale + rest;
}

function script(base) {
  return (
    `<script data-entry="P0-55">(function(){var localeTarget=${localeTarget.toString()};` +
    `var t=localeTarget(location.pathname,${JSON.stringify(base)},navigator.languages||[navigator.language||"vi"]);` +
    `if(t)location.replace(t+location.search+location.hash);})();</script>`
  );
}

/** Write the root page and put the redirect at the top of Next's 404.html (once). */
export function writeEntry(outDir, base) {
  const fallback = `${base}/vi/about/`;
  writeFileSync(
    join(outDir, "index.html"),
    `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>EcoListen</title>${script(base)}` +
      `<noscript><meta http-equiv="refresh" content="0; url=${fallback}"></noscript></head>` +
      `<body><a href="${fallback}">EcoListen</a></body></html>\n`,
  );
  const notFound = join(outDir, "404.html");
  if (!existsSync(notFound)) return;
  const html = readFileSync(notFound, "utf8");
  if (html.includes('data-entry="P0-55"')) return;
  writeFileSync(notFound, html.replace(/<head>/i, `<head>${script(base)}`));
}
