/**
 * FX-MODULE-20261218 -- the server side of the one multicurrency display layer.
 *
 * The browser half is public/atl-fx.js: it converts every marked money figure
 * ([data-usd], [data-usdc], [data-amt]) into the visitor's currency, remembers
 * the choice in localStorage (atlx-cur, shared with the inline switchers that
 * predate it), works offline from the last cached snapshot and adds one small
 * currency pill with a link to the FX desk.
 *
 * Nothing here invents a rate and nothing here moves settlement: x402 is
 * charged in USDC on Base, local money is indicative.
 */

/** The one script tag. `?v=` busts a long-lived edge copy; bump with the file. */
export const FX_BOOT = '<script src="/atl-fx.js?v=20261218fx2" defer></script>';

/** Adds the multicurrency boot once per document, before </body>. */
export function fxBoot(html: string): string {
  if (!html || html.includes("/atl-fx.js")) return html;
  const i = html.lastIndexOf("</body>");
  return i < 0 ? html : `${html.slice(0, i)}${FX_BOOT}\n${html.slice(i)}`;
}

/** /fx for English, /<lc>/fx for every served edition. */
export function fxDeskHref(lang: string): string {
  return lang && lang !== "en" ? `/${lang}/fx` : "/fx";
}
