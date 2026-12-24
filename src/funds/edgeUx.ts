/**
 * EDGE-UX-20261218: one device-class layer for every funds surface.
 *
 * A successful online business now meets its audience on an edge-first
 * hardware base -- phones (iPhone Pro/Duo, Snapdragon 8 Elite Androids,
 * Pixel Tensor, Kirin), laptops, tablets and spatial headsets, gaming
 * handhelds, home hubs, watches and earbuds, TVs and routers -- and much
 * of that compute is local, privacy-preserving and sometimes offline.
 * The funds register already survives that world (server-rendered HTML,
 * inline SVG, no tile server), so this layer only adds what the hardware
 * needs:
 *
 *  - phone layout at 390px (one-column records, compact stats),
 *  - tablet / foldable / spatial-display columns at 601-1100px,
 *  - >=44px touch targets on coarse pointers (phones, tablets, handhelds),
 *  - a 10-foot mode at 1600px+ for TV walls and home-hub screens, and a
 *    4K mode at 2200px+ (the hub is often a 40-65 inch display),
 *  - a landscape cap so the map cannot eat a handheld's short viewport,
 *  - a tiny-screen mode (<=340px) for compact phones and audio displays,
 *  - safe-area padding for notched phones and standalone installs,
 *  - visible focus for TV remotes and keyboards,
 *  - reduced-motion, reduced-data (metered home routers), monochrome
 *    e-ink and slow-refresh panels, high-contrast and print variants,
 *  - the installable identity + offline worker boot (the page is cacheable
 *    as-is; the worker is network-first for navigations, so a visited
 *    register is readable offline on a phone, a handheld or a router).
 */
import { EDGE_BOOT } from "../components/edgeApp";
import { deviceUxHead } from "../components/deviceUx";

export const FUNDS_EDGE_HEAD = [
  '<meta name="theme-color" content="#07121f">',
  '<meta name="color-scheme" content="dark">',
  '<link rel="manifest" href="/manifest.webmanifest">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
  '<meta name="apple-mobile-web-app-title" content="Arctic Trade Lanes">',
  deviceUxHead(),
].join("\n");

export function fundsEdgeBoot(): string {
  return EDGE_BOOT;
}

export function edgeCss(): string {
  return `
a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible,[tabindex]:focus-visible{outline:3px solid var(--gold,#fde047);outline-offset:2px;border-radius:6px}
#list .card{content-visibility:auto;contain-intrinsic-size:auto 340px}
@media (max-width:600px){
header.top,main,footer.top{padding:12px 14px}
.atl-bar-in{padding:8px 12px;gap:6px 10px}
.atl-brand small{display:none}
nav a{margin-right:10px}
.stats{gap:8px}
.stat{flex:1 1 calc(50% - 8px);min-width:0;padding:9px 11px}
dl{grid-template-columns:1fr}
.card{padding:14px}
.aum{text-align:left}
.map-legend a{margin-left:0}
.c-alpha .body{grid-template-columns:1fr;padding:0 14px 14px}
.hz-rail{margin:10px 10px 14px;padding:10px 10px}
.atl-toolbar{position:static}
}
@media (pointer:coarse){
.map-legend button,.controls input,.controls select,.btn,.hz-y a,.hz-cats-rail a.hz-cat,.atl-pill{min-height:44px}
.map-legend button,.btn,.hz-cats-rail a.hz-cat,.atl-pill{display:inline-flex;align-items:center}
.hz-y a{padding:8px 3px}
.hz-cats-rail a.hz-cat{padding:6px 12px}
a{-webkit-tap-highlight-color:rgba(124,200,255,.25)}
}
@media (min-width:601px) and (max-width:1100px){
main,header.top,footer.top{padding:14px 20px}
.stat{flex:1 1 calc(33.33% - 10px)}
.atl-facts li{flex:1 1 calc(33.33% - 8px);min-width:118px}
.map-legend a{margin-left:0}
.pm-svg{max-height:60vh}
.hz-years{grid-template-columns:repeat(11,minmax(40px,1fr))}
.card{padding:16px 18px}
}
@media (min-width:1600px){
body{font-size:18.5px}
header.top,main,footer.top{max-width:1400px;padding:18px 24px}
.atl-bar-in{max-width:1400px}
nav a{font-size:16.5px}
.card{padding:20px 24px}
.map-legend button{font-size:15px;padding:8px 16px}
.pm-svg text{font-size:12px}
a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible{outline-width:4px;outline-offset:3px}
}
@media (min-width:2200px){
body{font-size:20px}
header.top,main,footer.top{max-width:1780px}
.atl-bar-in{max-width:1780px}
nav a{font-size:17.5px}
h1{font-size:44px}
.atl-facts li{min-width:170px;padding:12px 16px}
.atl-facts b{font-size:26px}
.atl-pill{font-size:14px;padding:4px 14px}
.card{padding:24px 28px}
.pm-svg{max-width:1400px;max-height:900px;margin:0 auto;display:block}
.tbl-wrap table.asset-tbl{min-width:0;font-size:16px}
}
@media (max-width:340px){
header.top,main,footer.top{padding:10px 10px}
h1{font-size:22px}
.atl-bar-in{padding:8px 10px;gap:6px 10px}
.atl-brand{font-size:14px}
.atl-brand small,.atl-badge{display:none}
.atl-pill{padding:2px 8px;font-size:12px}
.atl-facts li{flex:1 1 100%;min-width:0}
.stat{flex-basis:100%}
.card header{gap:6px}
.map-legend button{font-size:12px;padding:5px 9px}
}
@media (max-height:640px) and (orientation:landscape){
.pm-svg{max-height:72vh}
}
@media (prefers-reduced-data:reduce){
.atl-bar,.atl-facts li,.atl-hero-fund,.atl-toolbar,.stat{background:none}
.atl-toolbar{backdrop-filter:none;-webkit-backdrop-filter:none}
#list .card:hover{box-shadow:none}
}
@media (update:slow){
*,*::before,*::after{transition:none!important;animation:none!important}
.atl-toolbar{position:static;backdrop-filter:none;-webkit-backdrop-filter:none}
}
@media (monochrome){
:root{--acc:#fff;--gold:#fff}
.atl-badge{background:#fff;color:#000}
.atl-pill.atl-on{background:none;border-style:double}
.chip,.hz-cat{border-style:double}
.aul span{background:#fff}
}
@media (prefers-reduced-motion:reduce){
*,*::before,*::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}
}
@media (prefers-contrast:more){
:root{--line:#3a6285;--mut:#b9c8d6}
.card,.c-alpha,.hz-item{border-width:2px}
.pm-dim{opacity:.45}
}
@media (display-mode:standalone){
body{padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}
}
@supports(padding:max(0px)){
header.top,main,footer.top{padding-left:max(18px,env(safe-area-inset-left));padding-right:max(18px,env(safe-area-inset-right))}
}
@media print{
:root{color-scheme:light;--bg:#fff;--fg:#111;--mut:#555;--line:#bbb;--card:#fff;--acc:#0b5cad;--gold:#8a6d00}
body{background:#fff;color:#111}
header.top nav,.controls,.map-legend,.langs,#contribute,footer.top{display:none}
.map-card,.card,.hz-item{break-inside:avoid}
a{text-decoration:underline}
}
`;
}
