/**
 * EDGE-DEVICE-20261218: the device layer every ATL surface shares.
 *
 * The audience now arrives on an edge-first hardware base: phones (iPhone
 * Pro/Duo, Snapdragon 8 Elite, Tensor, Kirin), laptops, tablets and spatial
 * headsets, gaming handhelds, home hubs, audio/wearables, TVs and routers --
 * much of it local, privacy-preserving compute that is sometimes offline.
 * This stylesheet is deliberately low-specificity (`:where`) and colour-free:
 * it never restyles a page's design, it only gives the hardware what it needs
 * -- 44px touch targets on coarse pointers, TV-legible focus and type at
 * 10-foot widths, a tiny-screen mode, e-ink / slow-refresh / reduced-motion /
 * reduced-data / high-contrast behaviour, safe-area awareness, and print.
 *
 * Pages keep their own palettes and layouts; this layer sits underneath.
 */
export const DEVICE_UX_CSS = `
html{-webkit-text-size-adjust:100%;text-size-adjust:100%;-webkit-tap-highlight-color:rgba(253,224,71,.18)}
:focus-visible{outline:3px solid #fde047;outline-offset:2px;border-radius:4px}
@supports (scrollbar-gutter:stable){html{scrollbar-gutter:stable}}
@media (pointer:coarse){
  :where(nav,header,footer) :where(a,button){min-height:44px}
  :where(nav,header,footer) a{display:inline-flex;align-items:center}
  :where(select,summary),.atl-pill,.chip,.btn{min-height:44px}
  a,button,select,summary,label{touch-action:manipulation}
}
@media (min-width:1600px){
  :where(nav,header,footer) a,:where(nav,header,footer) button{font-size:max(1em,15px)}
  :focus-visible{outline-width:4px}
  .atl-fx summary{min-height:48px;font-size:15px}
  .atl-fx-panel{width:min(360px,calc(100vw - 32px))}
}
@media (max-width:640px){
  .maplibregl-ctrl-bottom-right{bottom:calc(60px + env(safe-area-inset-bottom))}
}
/* iOS WebKit -- Safari and the X/Instagram in-app webviews -- zooms the whole
   page when a focused field is under 16px, which strands an overlay off screen;
   16px is the floor that never triggers it. Rubber-banding over the map and
   inner scrollers without momentum are the other in-app WebKit quirks. */
@media (max-width:820px){
  :where(input,select,textarea):where(:not([type=range]):not([type=checkbox]):not([type=radio])){font-size:16px!important}
}
@supports (-webkit-touch-callout:none){
  html{overscroll-behavior-y:contain}
  .atl-fx-panel,.fm-map .maplibregl-popup-content{-webkit-overflow-scrolling:touch}
}
/* EDGE-NATIVE-20261220: the native-surface behaviour each device class expects.
   A tap is not a selection, an installed app does not rubber-band, a TV or
   high-contrast browser keeps its system colours, a slow panel skips smooth
   scrolling, and a sideways table swipe must not become an iOS back gesture. */
@media (hover:none){
  :where(button,summary,[role=button],.btn,.chip){-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
}
@media (display-mode:standalone){ html{overscroll-behavior:none} }
@media (update:fast){ html{scroll-behavior:smooth} }
@media (pointer:coarse){ :where(.tbl-wrap){overscroll-behavior-x:contain} }
@media (prefers-reduced-transparency:reduce){
  .atl-fx-panel,.atl-fx summary,.atl-toolbar{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;background:#0b1a2b!important}
}
@media (forced-colors:active){
  :where(button,select,summary,.btn,.chip,.badge){border:1px solid ButtonText}
  :focus-visible{outline:3px solid Highlight}
  :where(.aum .aul span,.map-legend .key i,.pm-pin){forced-color-adjust:none}
}
@media (max-height:520px) and (orientation:landscape){
  .atl-fx-panel{max-height:calc(100dvh - 16px);overflow:auto}
}
:where(p,li,dd){text-wrap:pretty}
:where(h1,h2,h3){text-wrap:balance}
@media (max-width:340px){
  :where(nav,header,footer){gap:4px}
  .atl-fx{inset-inline-end:6px;max-width:calc(100vw - 12px)}
  .atl-fx-panel{padding:10px}
}
@media (max-height:640px) and (orientation:landscape){
  .atl-fx-panel{max-height:70vh;overflow:auto}
}
@media (monochrome),(update:slow){
  *,*::before,*::after{animation:none!important;transition:none!important;box-shadow:none!important;text-shadow:none!important}
}
@media (prefers-reduced-motion:reduce){
  *,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}
}
@media (prefers-reduced-data:reduce){
  .atl-fx-panel,.atl-fx summary,.atl-toolbar{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
}
@media (prefers-contrast:more){
  :where(a){text-decoration:underline}
  :focus-visible{outline-width:4px}
  [data-fx-missing]{opacity:1}
}
@media print{
  nav,footer,.atl-fx,.atl-jump,button,select{display:none!important}
  body{background:#fff!important;color:#000!important}
  a{color:#000!important;text-decoration:underline}
  main a[href^="http"]::after{content:" (" attr(href) ")"}
}
`;

/** The one style tag, marker-guarded so a page that passes twice keeps one copy. */
export function deviceUxHead(): string {
  return `<style id="atl-device-css">${DEVICE_UX_CSS}</style>`;
}

