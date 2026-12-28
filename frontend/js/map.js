(()=>{
const opt={mc:"5",mi:"dot",ms:18,ml:false,mf:12};let map,layer,view,host;
function markers(){
  const rows=mapRows(),i=+opt.mc,names=i==5?ST:RM,col=i==5?CO:RC,n=+opt.ms;layer.clearLayers();
  rows.forEach(r=>{const lat=+r[4],lon=+r[3];if(!lat||!lon)return;const c=col[names.indexOf(r[i])]||"#888";
    const mark=opt.mi=="dot"?`<b style="width:${n}px;height:${n}px;background:${c}"></b>`:`<b style="width:${n+8}px;height:${n+8}px;font-size:${n}px;border:3px solid ${c}">${opt.mi}</b>`;
    const m=L.marker([lat,lon],{title:r[1],icon:L.divIcon({className:"mk",html:mark,iconSize:[n+8,n+8]})}).addTo(layer);
    m.bindPopup(`<strong>${esc(r[1])}</strong>, ref ${esc(r[2])}<br>${esc(r[5])}<br>${esc(r[6])}<br><a target="_blank" rel="noopener" href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lon}">Street View</a><br><a target="_blank" rel="noopener" href="https://earth.google.com/web/@${lat},${lon},0a,400d,35y,0h,65t,0r">3D view in Google Earth</a>`);
    if(opt.ml)m.bindTooltip(`<span style="font-size:${+opt.mf}px">${esc(r[1])}</span>`,{permanent:true,direction:"top"})});
  $("mleg").innerHTML=legend(names,col);
}
const fit=()=>{const p=layer.getLayers().map(m=>m.getLatLng());p.length?map.fitBounds(p,{padding:[30,30]}):map.setView([31.71,73.98],10)};
function init(){
  const el=$("lmap");if(el===host)return;
  if(map){view=[map.getCenter(),map.getZoom()];map.remove();map=null}
  host=el;if(!el)return;
  if(!window.L){el.textContent="The map needs an internet connection. Connect, then reload the page.";return}
  const sat=L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",{maxZoom:19,attribution:"Imagery © Esri and contributors"});
  const street=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap contributors"});
  map=L.map(el,{preferCanvas:true,layers:[sat]});L.control.layers({Satellite:sat,Streets:street}).addTo(map);L.control.scale().addTo(map);layer=L.layerGroup().addTo(map);
  for(const k in opt){const c=$(k);k=="ml"?c.checked=opt[k]:c.value=opt[k];c.oninput=()=>{opt[k]=k=="ml"?c.checked:c.value;cancelAnimationFrame(c.f);c.f=requestAnimationFrame(markers)}}
  $("fit").onclick=fit;markers();view?map.setView(...view):fit();
}
new MutationObserver(init).observe($("v"),{childList:true});init();
const size=$("fs");size.oninput=()=>document.body.style.fontSize=size.value+"px";
const hero=()=>$("hero").textContent=`${R.length} bridges inspected, ${cnt(R,5,ST[6])} approved by RAMS - C&W`;
window.hero=hero;hero();
})();
