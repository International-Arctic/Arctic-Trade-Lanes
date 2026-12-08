/**
 * Edge-first app shell (2026-12-08).
 *
 * One installable identity for every surface: a web app manifest, the dark
 * theme colour, iOS home-screen metadata, and the offline worker boot. All
 * helpers are marker-guarded and idempotent, so a page that already carries
 * the tags (or a document that passes through two injectors) never gets a
 * second copy.
 */
export const EDGE_HEAD = [
  '<meta name="theme-color" content="#0b1220">',
  '<meta name="color-scheme" content="dark">',
  '<link rel="manifest" href="/manifest.webmanifest">',
  '<link rel="icon" href="/icons/icon-192.png" sizes="192x192" type="image/png">',
  '<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
  '<meta name="apple-mobile-web-app-title" content="Arctic Trade Lanes">',
].join("\n");

export const EDGE_BOOT = '<script src="/atl-edge.js" defer></script>';

export function edgeHead(html: string): string {
  if (/rel=["']manifest["']/.test(html)) return html;
  const i = html.lastIndexOf("</head>");
  return i < 0 ? html : `${html.slice(0, i)}${EDGE_HEAD}\n${html.slice(i)}`;
}

export function edgeBoot(html: string): string {
  if (html.includes("/atl-edge.js")) return html;
  const i = html.lastIndexOf("</body>");
  return i < 0 ? html : `${html.slice(0, i)}${EDGE_BOOT}\n${html.slice(i)}`;
}
