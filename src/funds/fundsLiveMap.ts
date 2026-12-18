/**
 * FUNDS-LIVE-MAP-20261218 -- the interactive OpenFreeMap/MapLibre map shared by
 * /funds and every /funds/<ID> page.
 *
 * The polar SVG (polarMap.ts) stays the crawler / no-JS / offline view; this
 * layer is the GIS-quality one: a real vector basemap on a globe projection, a
 * fund circle per register row sized by disclosed AUM and coloured by class,
 * one pin per named leader (clustered at world zoom, individual initials as you
 * zoom in), mapped Arctic assets tethered to their fund, the Arctic Circle
 * reference line, click popups and filters that also drive the fund cards.
 *
 * No new tile source: the site-wide service worker already caches
 * tiles.openfreemap.org CacheFirst, and the style is the same dark OpenFreeMap
 * style as /people-map and /space.
 */

export type LiveFund = {
  id: string;
  n: string;
  s: string;
  c: "sovereign" | "pension" | "insurance";
  a: number;
  ci: string;
  co: string;
  la: number;
  lo: number;
  h: string;
};

export type LivePerson = { f: string; n: string; t: string; i: number; c: number; la: number; lo: number };
export type LiveAsset = { f: string; n: string; la: number; lo: number };

export type LiveData = {
  funds: LiveFund[];
  people: LivePerson[];
  assets: LiveAsset[];
  focus?: string | null;
  mode?: "register" | "fund";
  /** false when the page was opened with ?people=0: the leader pins start hidden. */
  peopleOn?: boolean;
};

/** Short map label: the parenthetical acronym when the name has one, else two words. */
export function shortFundName(name: string): string {
  const s = String(name || "").trim();
  const par = s.match(/\(([A-Z0-9&.\-]{2,10})\)/);
  if (par) return par[1];
  const words = s.split(/\s+/).filter(Boolean);
  return words.slice(0, 2).join(" ").slice(0, 22);
}

/** MapLibre stylesheet, needed once per page that carries the live map. */
export function fundsLiveMapAssets(): string {
  return '<link rel="stylesheet" href="/vendor/maplibre/maplibre-gl.css">';
}

export function fundsLiveMapCss(): string {
  return `.fm-wrap{margin:0}
.fm-bar{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:space-between;padding:8px 12px;border-bottom:1px solid var(--line);background:#081726}
.fm-layers{display:flex;flex-wrap:wrap;gap:6px}
.fm-map{height:clamp(320px,52vh,470px);width:100%;background:#04101c}
.fm-map.is-fund{height:clamp(300px,46vh,430px)}
.fm-map .maplibregl-ctrl-attrib{font-size:10px;line-height:1.3;max-width:min(72vw,420px)}
.fm-map .maplibregl-ctrl-attrib a{font-size:10px}
.fm-map .maplibregl-ctrl-group{background:#0b1a2b}
.fm-map .maplibregl-ctrl-group button+button{border-top-color:#18324d}
.fm-map .maplibregl-ctrl-group button span{filter:invert(1) hue-rotate(180deg)}
.fm-map .maplibregl-ctrl-scale{background:rgba(4,16,28,.6);border-color:#8fa6bb;color:#c9d8e6;font-size:10px}
.fm-map .maplibregl-popup-content{background:#0b1a2b;color:#e6eef7;border:1px solid #18324d;border-radius:10px;padding:10px 12px;font:13px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.fm-map .maplibregl-popup-tip{border-top-color:#0b1a2b!important;border-bottom-color:#0b1a2b!important}
.fm-map .maplibregl-popup-close-button{color:#8fa6bb;font-size:16px;padding:2px 6px}
.fm-pop b{display:block;margin-bottom:1px;font-size:13.5px}
.fm-pop .fm-psub{color:#8fa6bb;font-size:12px}
.fm-pop ul{margin:6px 0;padding-left:16px;font-size:12.5px}
.fm-pop li{margin:2px 0}
.fm-pop a{font-size:12.5px;color:#7cc8ff}
.fm-cap{padding:8px 12px;border-top:1px solid var(--line);margin:0;font-size:12.5px;color:var(--mut)}
.fm-cap a{color:var(--acc)}
.fm-note{padding:18px;color:var(--mut);margin:0}
.fm-count{font-size:12px;color:var(--mut)}
.pm-details{border-top:1px solid var(--line)}
.pm-details summary{cursor:pointer;padding:10px 14px;font-size:13px;color:var(--mut)}
.pm-details summary:hover{color:var(--fg)}
.pm-details[open] summary{color:var(--fg);border-bottom:1px solid var(--line)}
.fm-tgl{font:inherit;font-size:12.5px;color:var(--fg);background:#0d2438;border:1px solid var(--line);border-radius:999px;padding:4px 11px;cursor:pointer}
.fm-tgl[aria-pressed="false"]{color:var(--mut);background:transparent}
.fm-tgl:focus-visible{outline:2px solid #fde047;outline-offset:2px}
.fm-key{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;color:var(--mut);margin-left:2px}
.fm-key i{width:8px;height:8px;border-radius:50%;display:inline-block;border:1px solid #fde047;background:#0b1a2b}
.fm-sw{display:inline-flex;align-items:center;gap:5px;font:inherit;font-size:11.5px;color:var(--mut);background:transparent;border:1px solid var(--line);border-radius:999px;padding:3px 9px;cursor:pointer}
.fm-sw i{width:8px;height:8px;border-radius:50%;display:inline-block}
.fm-sw.on,.fm-sw[aria-pressed="true"]{color:var(--fg);border-color:#fde047;background:#0d2438}
.fm-sw:focus-visible{outline:2px solid #fde047;outline-offset:2px}
.fm-aumk i{width:6px;height:6px;border:0;background:#8fa6bb}
.fm-aumk i:nth-of-type(2){width:10px;height:10px}
.fm-aumk i:nth-of-type(3){width:14px;height:14px}
.fm-hover .maplibregl-popup-content{padding:6px 9px;background:#0b1a2b;color:#e6eef7;border:1px solid #18324d;border-radius:8px;font:12px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;pointer-events:none}
.fm-hover .maplibregl-popup-tip{border-top-color:#0b1a2b!important;border-bottom-color:#0b1a2b!important}
.fm-hover b{display:block;font-size:12.5px}
.fm-hover span{color:#8fa6bb}
@media (prefers-reduced-motion: reduce){.fm-tgl{transition:none}}`;
}

export function fundsLiveMapHtml(d: LiveData): string {
  const mode = d.mode || (d.focus ? "fund" : "register");
  const payload = JSON.stringify({ ...d, mode }).replace(/</g, "\\u003c");
  const people = d.people.length;
  const assets = d.assets.length;
  return `<div class="fm-wrap" data-mode="${mode}">
<div class="fm-bar">
  <span class="fm-layers">
    <button type="button" class="fm-tgl" data-layer="people" aria-pressed="${d.peopleOn === false ? "false" : "true"}">People · ${d.peopleOn === false ? "off" : "on"}</button>
    <button type="button" class="fm-tgl" data-layer="assets" aria-pressed="true">Assets · on</button>
    <button type="button" class="fm-tgl" data-fm="fit">Fit view</button>
    <button type="button" class="fm-sw on" data-cls="" aria-pressed="true">All</button>
    <button type="button" class="fm-sw" data-cls="sovereign" aria-pressed="false"><i style="background:#fde047"></i>Sovereign</button>
    <button type="button" class="fm-sw" data-cls="pension" aria-pressed="false"><i style="background:#7cc8ff"></i>Pension</button>
    <button type="button" class="fm-sw" data-cls="insurance" aria-pressed="false"><i style="background:#f472b6"></i>Managers</button>
    <span class="fm-key"><i></i>leader</span>
    <span class="fm-key"><i style="border:0;background:#34d399;transform:rotate(45deg)"></i>asset</span>
    <span class="fm-key fm-aumk" title="Fund circle size = disclosed AUM"><i></i><i></i><i></i>AUM</span>
  </span>
  <span class="fm-count" id="fm-count" aria-live="polite">${d.funds.length} funds · ${people} people · ${assets} assets</span>
</div>
<div id="fm-map" class="fm-map${mode === "fund" ? " is-fund" : ""}" role="region" tabindex="0" aria-label="Interactive Arctic map: ${d.funds.length} fund headquarters, ${people} named leaders, ${assets} mapped Arctic assets. Every pin has a popup; the static polar projection below carries the same records as text links."></div>
<p class="fm-cap">OpenFreeMap vector basemap (OpenStreetMap data) · fund circles sized by disclosed AUM, coloured by class · country bubbles aggregate headquarters until you zoom in, click one to dive · gold bubbles are named leaders at their fund's published headquarters, clustered until you zoom in · green diamonds are mapped Arctic assets tethered to their fund · hover for a readout, click for the full record · <span id="fm-count-cap">filters stay in the URL, so a view is shareable</span></p>
</div>
<script type="application/json" id="fm-data">${payload}</script>
<script src="/vendor/maplibre/maplibre-gl.js"></script>
<script>
(function(){
  var el=document.getElementById('fm-map');
  if(!el||!window.maplibregl) return;
  var reduced=false;
  try{reduced=window.matchMedia&&matchMedia('(prefers-reduced-data: reduce)').matches;}catch(e){}
  if(reduced){el.innerHTML='<p class="fm-note">The interactive basemap is paused because this device asked for reduced data. The polar projection below carries every fund, key person and asset pin with no tile requests.</p>';return;}
  var D={};
  try{D=JSON.parse(document.getElementById('fm-data').textContent||'{}');}catch(e){return;}
  var F=D.funds||[],P=D.people||[],X=D.assets||[],FOCUS=D.focus||null,MODE=D.mode||'register';
  var COARSE=window.matchMedia&&matchMedia('(pointer:coarse)').matches;
  var RM=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hover=new maplibregl.Popup({closeButton:false,closeOnClick:false,offset:10,maxWidth:'280px',className:'fm-hover'});
  var byId={};F.forEach(function(f){byId[f.id]=f;});
  var focusFund=FOCUS?byId[FOCUS]:null;
  var map=new maplibregl.Map({container:'fm-map',style:'https://tiles.openfreemap.org/styles/dark',center:[16,64],zoom:1.45,antialias:false,fadeDuration:120,attributionControl:{compact:false},maxTileCacheSize:COARSE?50:120});
  if(!COARSE){map.addControl(new maplibregl.NavigationControl({showCompass:true}),'top-right');map.addControl(new maplibregl.FullscreenControl(),'top-right');}
  el.__map=map;
  map.addControl(new maplibregl.ScaleControl({maxWidth:100,unit:'metric'}),'bottom-left');
  var popup=new maplibregl.Popup({offset:12,maxWidth:'300px',closeButton:true});
  function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
  function fc(feats){return {type:'FeatureCollection',features:feats};}
  function pt(la,lo,props){return {type:'Feature',geometry:{type:'Point',coordinates:[lo,la]},properties:props};}
  function fmtAum(a){a=Number(a)||0;if(!(a>0))return 'AUM not disclosed';if(a>=1000)return '$'+(a/1000).toFixed(2)+'T';return '$'+a.toFixed(1)+'B';}
  function pinR(a){return 4.5+Math.min(8,Math.sqrt(Math.max(0,a))/47.7*8);}
  function ini(n){return String(n||'?').split(/\s+/).filter(Boolean).map(function(w){return w.charAt(0);}).join('').slice(0,2).toUpperCase();}
  function hash32(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0)%360;}
  var fundG=fc(F.map(function(f){return pt(f.la,f.lo,{id:f.id,n:f.n,s:f.s,c:f.c,a:Number(f.a)||0,ci:f.ci,co:f.co,h:f.h,t:(f.n+' '+f.ci+' '+f.co).toLowerCase()});}));
  var byFund={};P.forEach(function(p){(byFund[p.f]=byFund[p.f]||[]).push(p);});
  var personRows=P.filter(function(p){return byId[p.f]&&(MODE!=='fund'||p.f===FOCUS);}).map(function(p){
    var f=byId[p.f],grp=byFund[p.f]||[p],i=grp.indexOf(p),n=grp.length;
    var ang=hash32(p.f)*Math.PI/180+(i+0.5)*(2*Math.PI/Math.max(1,n));
    var rr=0.22+0.05*Math.min(n,6);
    var la=p.la+Math.sin(ang)*rr;
    var lo=p.lo+Math.cos(ang)*rr/Math.max(0.25,Math.cos(p.la*Math.PI/180));
    return pt(la,lo,{f:p.f,k:f.c,n:p.n,t:p.t,fn:f.n,h:f.h,ini:ini(p.n),t2:(f.n+' '+f.ci+' '+f.co+' '+p.n+' '+p.t).toLowerCase(),hq:[p.lo,p.la]});
  });
  var assetG=fc(X.map(function(x){var f=byId[x.f]||{};return pt(x.la,x.lo,{f:x.f,n:x.n,c:f.c||'',t:((f.n||'')+' '+x.n).toLowerCase()});}));
  var tethG=fc(X.map(function(x){var f=byId[x.f];if(!f)return null;return {type:'Feature',geometry:{type:'LineString',coordinates:[[f.lo,f.la],[x.lo,x.la]]},properties:{f:x.f,c:f.c||'',t:((f.n||'')+' '+x.n).toLowerCase()}};}).filter(Boolean));
  function coFeatures(list){
    var g={};
    list.forEach(function(f){var k=f.co,o=g[k];if(!o){o=g[k]={c:0,a:0,la:0,lo:0,a0:-1,so:0,pe:0,ins:0};}o.c++;o.a+=Number(f.a)||0;if((Number(f.a)||0)>o.a0){o.a0=Number(f.a)||0;o.la=f.la;o.lo=f.lo;}if(f.c==='sovereign')o.so++;else if(f.c==='pension')o.pe++;else o.ins++;});
    return Object.keys(g).map(function(k){var o=g[k];return pt(o.la,o.lo,{co:k,n:o.c,a:o.a,so:o.so,pe:o.pe,ins:o.ins,t:(k+' '+list.filter(function(f){return f.co===k;}).map(function(f){return f.n;}).join(' ')).toLowerCase()});});
  }
  var coG=fc(coFeatures(F));
  var ac=[];for(var lo=-180;lo<=180;lo+=2)ac.push([lo,66.5622]);
  var FONT=['Noto Sans Bold'];
  var COLOR=['match',['get','c'],'sovereign','#fde047','pension','#7cc8ff','insurance','#f472b6','#7cc8ff'];
  var CLUSTER=MODE!=='fund';
  var MZ=MODE==='fund'?0:1.8;
  var S={cls:'',q:'',people:D.peopleOn!==false,assets:true};
  function fundMatches(f){var peerOk=MODE!=='fund'||!focusFund||f.id===FOCUS||f.co===focusFund.co;return peerOk&&(!S.cls||f.c===S.cls)&&(!S.q||((f.n+' '+f.ci+' '+f.co).toLowerCase().indexOf(S.q)>-1));}
  try{var US=new URLSearchParams(location.search);if(US.get('cls'))S.cls=US.get('cls');if(US.get('q'))S.q=US.get('q');}catch(e){}
  function syncUrl(){try{var u=new URLSearchParams(location.search);if(S.cls)u.set('cls',S.cls);else u.delete('cls');if(S.q)u.set('q',S.q);else u.delete('q');history.replaceState(null,'',location.pathname+(u.toString()?'?'+u.toString():'')+location.hash);}catch(e){}}
  function fundFilter(){
    var a=[];
    if(MODE==='fund'&&focusFund)a.push(['any',['==',['get','id'],FOCUS],['==',['get','co'],focusFund.co]]);
    if(S.cls)a.push(['==',['get','c'],S.cls]);
    if(S.q)a.push(['in',S.q,['get','t']]);
    return a.length?['all'].concat(a):null;
  }
  function personData(){
    var q=S.q;
    return fc(personRows.filter(function(r){
      var p=r.properties;
      return (!S.cls||p.k===S.cls)&&(!q||p.t2.indexOf(q)>-1);
    }));
  }
  function build(){
    try{map.setProjection({type:'globe'});}catch(e){}
    map.addSource('fm-ac',{type:'geojson',data:fc([{type:'Feature',geometry:{type:'LineString',coordinates:ac},properties:{}}])});
    map.addLayer({id:'fm-ac',type:'line',source:'fm-ac',paint:{'line-color':'#9fe8ff','line-width':1,'line-opacity':0.22,'line-dasharray':[2,4]}});
    map.addLayer({id:'fm-ac-l',type:'symbol',source:'fm-ac',layout:{'symbol-placement':'line','text-field':'ARCTIC CIRCLE · 66°33′N','text-size':9,'text-font':FONT,'symbol-spacing':600,'text-keep-upright':true},paint:{'text-color':'#9fe8ff','text-opacity':0.45,'text-halo-color':'#04121c','text-halo-width':1}});
    map.addSource('fm-teth',{type:'geojson',data:tethG});
    map.addLayer({id:'fm-teth',type:'line',source:'fm-teth',paint:{'line-color':'#34d399','line-width':0.9,'line-opacity':0.5,'line-dasharray':[2,2]}});
    map.addSource('fm-assets',{type:'geojson',data:assetG});
    var assetLayer={id:'fm-assets',type:'symbol',source:'fm-assets',layout:{'icon-image':'fm-diamond','icon-allow-overlap':true,'icon-size':['interpolate',['linear'],['zoom'],1,0.75,6,1.05]}};
    try{var dc=document.createElement('canvas');dc.width=dc.height=14;var dx=dc.getContext('2d');dx.translate(7,7);dx.rotate(Math.PI/4);dx.fillStyle='#34d399';dx.strokeStyle='#04121c';dx.lineWidth=1.6;dx.fillRect(-4,-4,8,8);dx.strokeRect(-4,-4,8,8);if(!map.hasImage('fm-diamond'))map.addImage('fm-diamond',dx.getImageData(0,0,14,14));}catch(e){assetLayer={id:'fm-assets',type:'circle',source:'fm-assets',paint:{'circle-color':'#34d399','circle-radius':5,'circle-stroke-color':'#04121c','circle-stroke-width':1.3}};}
    map.addLayer(assetLayer);
    map.addSource('fm-people',{type:'geojson',data:personData(),cluster:CLUSTER,clusterRadius:26,clusterMaxZoom:3.5});
    map.addLayer({id:'fm-p-cl',minzoom:MZ,type:'circle',source:'fm-people',filter:['has','point_count'],paint:{'circle-color':'#0c2231','circle-stroke-color':'#fde047','circle-stroke-width':1.3,'circle-radius':['step',['get','point_count'],7,4,9,12,11,30,14],'circle-opacity':0.92}});
    map.addLayer({id:'fm-p-cl-n',minzoom:MZ,type:'symbol',source:'fm-people',filter:['has','point_count'],layout:{'text-field':['get','point_count_abbreviated'],'text-size':10,'text-font':FONT,'text-allow-overlap':true},paint:{'text-color':'#fde047'}});
    map.addLayer({id:'fm-p-bg',minzoom:MZ,type:'circle',source:'fm-people',filter:['!',['has','point_count']],paint:{'circle-color':['match',['get','k'],'sovereign','#fde047','pension','#7cc8ff','insurance','#f472b6','#7cc8ff'],'circle-radius':7.5,'circle-opacity':0.22,'circle-stroke-color':['match',['get','k'],'sovereign','#fde047','pension','#7cc8ff','insurance','#f472b6','#7cc8ff'],'circle-stroke-width':1.1,'circle-stroke-opacity':0.9}});    map.addLayer({id:'fm-p-ini',minzoom:MZ,type:'symbol',source:'fm-people',filter:['!',['has','point_count']],layout:{'text-field':['get','ini'],'text-size':10,'text-font':FONT,'text-allow-overlap':false,'text-variable-anchor':['top','bottom','left','right'],'text-radial-offset':1.2,'text-padding':1},paint:{'text-color':'#fde047','text-halo-color':'#04121c','text-halo-width':1.5}});
    if(MODE==='fund')map.addLayer({id:'fm-p-name',minzoom:MZ,type:'symbol',source:'fm-people',filter:['!',['has','point_count']],layout:{'text-field':['get','n'],'text-size':11,'text-font':FONT,'text-variable-anchor':['top','bottom','left','right'],'text-radial-offset':2.6,'text-allow-overlap':true,'text-padding':1},paint:{'text-color':'#e6eef7','text-halo-color':'#04121c','text-halo-width':1.3}});
    map.addSource('fm-funds',{type:'geojson',data:fundG});
    map.addLayer({id:'fm-funds',type:'circle',source:'fm-funds',paint:{'circle-color':COLOR,'circle-radius':['interpolate',['linear'],['sqrt',['get','a']],0,4.5,30,8,47.7,12],'circle-stroke-color':'#04121c','circle-stroke-width':1.4,'circle-opacity':['interpolate',['linear'],['zoom'],1,0.45,2.2,0.92]}});
    if(FOCUS){map.addLayer({id:'fm-focus-ring',type:'circle',source:'fm-funds',filter:['==',['get','id'],FOCUS],paint:{'circle-color':'transparent','circle-radius':24,'circle-stroke-color':COLOR,'circle-stroke-width':1.8,'circle-stroke-opacity':0.9}});}
    map.addLayer({id:'fm-labels',type:'symbol',source:'fm-funds',minzoom:1.7,layout:{'text-field':['get','s'],'text-size':['interpolate',['linear'],['zoom'],3,10,5,12],'text-font':FONT,'text-offset':[0,1.0],'text-anchor':'top','text-allow-overlap':false,'text-padding':2,'symbol-sort-key':['-',0,['get','a']]},paint:{'text-color':'#dbeafe','text-halo-color':'#04121c','text-halo-width':1.2}});
    if(MODE==='fund'&&focusFund){map.addLayer({id:'fm-focus-label',type:'symbol',source:'fm-funds',filter:['==',['get','id'],FOCUS],layout:{'text-field':['get','n'],'text-size':12,'text-font':FONT,'text-offset':[0,-4.2],'text-anchor':'top'},paint:{'text-color':'#fde047','text-halo-color':'#04121c','text-halo-width':1.4}});}    if(MODE!=='fund'){
      map.addSource('fm-countries',{type:'geojson',data:coG});
      map.addLayer({id:'fm-co',type:'circle',source:'fm-countries',paint:{'circle-color':'#0c2231','circle-stroke-color':'#e6eef7','circle-stroke-width':1.3,'circle-radius':['interpolate',['linear'],['get','n'],1,9,6,13,13,17],'circle-opacity':['interpolate',['linear'],['zoom'],0,0.9,2,0.9,2.8,0],'circle-stroke-opacity':['interpolate',['linear'],['zoom'],0,0.9,2,0.9,2.8,0]}});
      map.addLayer({id:'fm-co-n',type:'symbol',source:'fm-countries',layout:{'text-field':['get','n'],'text-size':11,'text-font':FONT,'text-allow-overlap':false,'text-padding':3,'symbol-sort-key':['-',0,['get','n']]},paint:{'text-color':'#e6eef7','text-opacity':['interpolate',['linear'],['zoom'],0,1,2,1,2.8,0]}});
      map.addLayer({id:'fm-co-l',type:'symbol',source:'fm-countries',minzoom:1.5,layout:{'text-field':['get','co'],'text-size':9.5,'text-font':FONT,'text-offset':[0,1.6],'text-anchor':'top','text-allow-overlap':false,'symbol-sort-key':['-',0,['get','n']]},paint:{'text-color':'#c9d8e6','text-halo-color':'#04121c','text-halo-width':1.2,'text-opacity':['interpolate',['linear'],['zoom'],1.5,0.8,2.4,0,2.8,0]}});
    }
    apply();bindHover();
  }
  map.on('load',function(){try{build();}catch(e){el.setAttribute('data-fm-error',String(e&&e.message||e));}});
  function fundPopup(f,lngLat){
    var ppl=P.filter(function(p){return p.f===f.id;});
    var html='<div class="fm-pop"><b>'+esc(f.n)+'</b><span class="fm-psub">'+fmtAum(f.a)+' · '+esc(f.ci)+', '+esc(f.co)+'</span>';
    if(ppl.length){html+='<ul>'+ppl.map(function(p){return '<li>'+esc(p.n)+' <span class="fm-psub">'+esc(p.t)+'</span></li>';}).join('')+'</ul>';}
    html+='<a href="'+esc(f.h)+'">Open the fund page →</a></div>';
    popup.setLngLat(lngLat).setHTML(html).addTo(map);
  }
  function personPopup(pr,lngLat){
    var f=byId[pr.f];
    popup.setLngLat(lngLat).setHTML('<div class="fm-pop"><b>'+esc(pr.n)+'</b><span class="fm-psub">'+esc(pr.t)+'</span><br><a href="'+esc(pr.h)+'#people">'+esc(pr.fn)+' →</a></div>').addTo(map);
  }
  map.on('click',function(e){
    var cl=['fm-p-cl','fm-p-bg','fm-p-ini','fm-assets','fm-funds','fm-co','fm-p-name'].filter(function(x){return !!map.getLayer(x);});
    var fs=map.queryRenderedFeatures(e.point,{layers:cl});
    if(!fs.length)return;
    var top=fs[0],id=top.layer.id,pr=top.properties;
    if(id==='fm-p-cl'){
      var src=map.getSource('fm-people'),c=top.geometry.coordinates;
      src.getClusterExpansionZoom(pr.cluster_id,function(err,z){
        if(err)return;
        if(z>map.getZoom()+1.2){ if(RM)map.jumpTo({center:c,zoom:z});else map.easeTo({center:c,zoom:z,duration:500}); return; }
        src.getClusterLeaves(pr.cluster_id,50,0,function(e2,leaves){
          if(e2||!leaves||!leaves.length)return;
          var html='<div class="fm-pop"><b>'+esc(pr.point_count)+' named leaders</b><ul>'+leaves.map(function(l){var q=l.properties;return '<li><a href="'+esc(q.h)+'#people">'+esc(q.n)+'</a> <span class="fm-psub">'+esc(q.t)+'</span></li>';}).join('')+'</ul></div>';
          popup.setLngLat(c).setHTML(html).addTo(map);
        });
      });
      return;
    }
    if(id==='fm-p-ini'||id==='fm-p-name'||id==='fm-p-bg'){personPopup(pr,top.geometry.coordinates);return;}
    if(id==='fm-assets'){var f2=byId[pr.f];if(f2)popup.setLngLat(top.geometry.coordinates).setHTML('<div class="fm-pop"><b>'+esc(pr.n)+'</b><span class="fm-psub">Mapped Arctic asset · '+esc(f2.n)+'</span><br><a href="'+esc(f2.h)+'#assets">Open the asset registry →</a></div>').addTo(map);return;}
    if(id==='fm-funds'){var f=byId[pr.id];if(f)fundPopup(f,top.geometry.coordinates);return;}
    if(id==='fm-co'){
      var bb=[[Infinity,Infinity],[-Infinity,-Infinity]];
      F.forEach(function(f){if(f.co!==pr.co)return;bb[0][0]=Math.min(bb[0][0],f.lo);bb[0][1]=Math.min(bb[0][1],f.la);bb[1][0]=Math.max(bb[1][0],f.lo);bb[1][1]=Math.max(bb[1][1],f.la);});
      if(isFinite(bb[0][0])){ if(RM)map.fitBounds(bb,{padding:40,maxZoom:4,duration:0});else map.fitBounds(bb,{padding:40,maxZoom:4,duration:600}); }
    }
  });
  function bindHover(){
    var HOVER={
      'fm-funds':function(pr){var f=byId[pr.id];return f?'<b>'+esc(f.n)+'</b><span>'+fmtAum(f.a)+' · '+esc(f.ci)+', '+esc(f.co)+'</span>':'';},
      'fm-p-bg':function(pr){return '<b>'+esc(pr.n)+'</b><span>'+esc(pr.t)+' · '+esc(pr.fn)+'</span>';},
      'fm-p-ini':function(pr){return '<b>'+esc(pr.n)+'</b><span>'+esc(pr.t)+' · '+esc(pr.fn)+'</span>';},
      'fm-p-name':function(pr){return '<b>'+esc(pr.n)+'</b><span>'+esc(pr.t)+' · '+esc(pr.fn)+'</span>';},
      'fm-p-cl':function(pr){return '<b>'+esc(pr.point_count)+' named leaders</b><span>click to expand</span>';},
      'fm-assets':function(pr){var f=byId[pr.f];return '<b>'+esc(pr.n)+'</b><span>mapped Arctic asset'+(f?' · '+esc(f.n):'')+'</span>';},
      'fm-co':function(pr){return '<b>'+esc(pr.co)+'</b><span>'+esc(pr.n)+' funds · '+fmtAum(pr.a)+'<br>'+esc(pr.so)+' sovereign · '+esc(pr.pe)+' pension · '+esc(pr.ins)+' managers</span>';}
    };
    Object.keys(HOVER).forEach(function(id){
      if(!map.getLayer(id))return;
      map.on('mouseenter',id,function(){map.getCanvas().style.cursor='pointer';});
      map.on('mousemove',id,function(e){var html=HOVER[id](e.features&&e.features[0]?e.features[0].properties:{});if(!html)return;hover.setLngLat(e.lngLat).setHTML(html).addTo(map);});
      map.on('mouseleave',id,function(){map.getCanvas().style.cursor='';hover.remove();});
    });
  }
  function apply(){
    if(map.getLayer('fm-funds')){
      var ff=fundFilter();
      map.setFilter('fm-funds',ff);
      if(map.getLayer('fm-labels'))map.setFilter('fm-labels',ff);
      if(map.getLayer('fm-focus-ring'))map.setFilter('fm-focus-ring',['==',['get','id'],FOCUS]);
      if(map.getLayer('fm-labels'))map.setLayoutProperty('fm-labels','visibility',MODE==='fund'?'none':'visible');
      var xa=ff?[ff]:[];
      if(MODE==='fund')xa.push(['==',['get','f'],FOCUS]);
      if(!S.assets)xa.push(['==',['get','f'],'__none__']);
      var xf=xa.length?['all'].concat(xa):null;
      map.setFilter('fm-assets',xf);map.setFilter('fm-teth',xf);
      if(map.getSource('fm-people'))map.getSource('fm-people').setData(personData());
      ['fm-p-cl','fm-p-cl-n','fm-p-bg','fm-p-ini','fm-p-name'].forEach(function(id){
        if(map.getLayer(id))map.setLayoutProperty(id,'visibility',S.people?'visible':'none');
      });
    }
    var q=S.q,nf=0,np=0;
    F.forEach(function(f){
      if(fundMatches(f))nf++;
    });
    if(map.getSource('fm-countries'))map.getSource('fm-countries').setData(fc(coFeatures(F.filter(fundMatches))));
    personRows.forEach(function(r){var p=r.properties;if((!S.cls||p.k===S.cls)&&(!q||p.t2.indexOf(q)>-1))np++;});
    var cnt=document.getElementById('fm-count');
    var shownP=S.people?np:0;
    var shownX=S.assets?X.filter(function(x){var f=byId[x.f];return f&&(MODE!=='fund'||x.f===FOCUS)&&(!S.cls||f.c===S.cls)&&(!q||((f.n+' '+f.ci+' '+f.co+' '+x.n).toLowerCase().indexOf(q)>-1));}).length:0;
    if(cnt)cnt.textContent=(MODE==='fund'?nf+(nf===1?' fund':' funds')+' in view':(nf+' of '+F.length+' funds'))+' · '+shownP+(shownP===1?' person':' people')+' · '+shownX+' assets';
  }
  function syncCls(){Array.prototype.forEach.call(document.querySelectorAll('[data-cls]'),function(b){var on=(b.getAttribute('data-cls')||'')===S.cls;b.classList.toggle('on',on);if(b.classList.contains('fm-sw'))b.setAttribute('aria-pressed',on?'true':'false');});}
  function wireControls(){
    Array.prototype.forEach.call(document.querySelectorAll('[data-cls]'),function(b){b.addEventListener('click',function(){S.cls=b.getAttribute('data-cls')||'';syncCls();syncUrl();apply();});});
    var qq=document.getElementById('q');
    if(qq){ if(S.q)qq.value=S.q; qq.addEventListener('input',function(){S.q=(qq.value||'').toLowerCase().trim();syncUrl();apply();}); }
    if(S.cls)syncCls();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wireControls);else wireControls();
  var tg=document.querySelectorAll('.fm-tgl');
  Array.prototype.forEach.call(tg,function(b){
    if(b.getAttribute('data-fm')==='fit'){
      b.addEventListener('click',function(){
        var vis=F.filter(fundMatches);
        if(!vis.length)return;
        var lngs=vis.map(function(f){return f.lo;}),lats=vis.map(function(f){return f.la;});
        var b2=[[Math.min.apply(null,lngs),Math.min.apply(null,lats)],[Math.max.apply(null,lngs),Math.max.apply(null,lats)]];
        if(RM)map.fitBounds(b2,{padding:30,maxZoom:2.4,duration:0});else map.fitBounds(b2,{padding:30,maxZoom:2.4,duration:600});
      });
      return;
    }
    b.addEventListener('click',function(){var k=b.getAttribute('data-layer');if(k in S){S[k]=!S[k];b.setAttribute('aria-pressed',S[k]?'true':'false');apply();}});
  });
  if(MODE==='fund'&&focusFund){map.jumpTo({center:[focusFund.lo,focusFund.la],zoom:3.6});}
  else{map.jumpTo({center:[15,60],zoom:1.25});}
})();
</script>`;
}
