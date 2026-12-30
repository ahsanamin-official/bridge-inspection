(()=>{
const opt={mc:"5",mi:"dot",ms:18,ml:false,mf:12};let map,layer,view,host,picked={Satellite:1,"Place names":1,"Roads":1};
const esri=(n,o)=>L.tileLayer(`https://server.arcgisonline.com/ArcGIS/rest/services/${n}/MapServer/tile/{z}/{y}/{x}`,{maxZoom:19,attribution:"© Esri and contributors",...o});
async function find(text){
  const q=text.trim().toLowerCase(),out=$("mfmsg");if(!q)return;
  const m=layer.getLayers().find(m=>[m.options.title,m.options.ref].some(v=>String(v).toLowerCase()===q));
  if(m){out.textContent="";map.setView(m.getLatLng(),17);m.openPopup();return}
  out.textContent="Searching...";
  try{
    const res=await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=pk&accept-language=en&viewbox=73.5,32.2,74.8,31.3&q=${encodeURIComponent(q)}`);
    const [p]=await res.json();if(!p){out.textContent="Not found. Try another spelling.";return}
    const [s,n,w,e]=p.boundingbox.map(Number);map.fitBounds([[s,w],[n,e]],{maxZoom:17});out.textContent=p.display_name;
  }catch(e){out.textContent="Search is not available right now."}
}
function extras(el){
  const bar=document.createElement("div");bar.className="tools mt";
  bar.innerHTML=`<input id="mfind" type="search" list="mlist" placeholder="Town, road, bridge or ref no." aria-label="Find place or bridge"><datalist id="mlist">${mapRows().map(r=>`<option value="${esc(r[1])}">`).join("")}</datalist><button type="button" id="mgo">Find</button><button type="button" id="mme">My location</button><button type="button" id="mfull">Full screen</button><span id="mfmsg" role="status"></span>`;
  el.before(bar);
  $("mgo").onclick=()=>find($("mfind").value);
  $("mfind").onkeydown=e=>{if(e.key=="Enter")find(e.target.value)};
  $("mme").onclick=()=>map.locate({setView:true,maxZoom:16});
  map.on("locationfound",e=>L.circleMarker(e.latlng,{radius:8}).addTo(map).bindPopup("You are here"));
  map.on("locationerror",()=>$("mfmsg").textContent="Location is blocked or unavailable.");
  $("mfull").hidden=!el.requestFullscreen;$("mfull").onclick=()=>el.requestFullscreen();
}
function markers(){
  const rows=mapRows(),i=+opt.mc,names=i==5?ST:RM,col=i==5?CO:RC,n=+opt.ms;layer.clearLayers();
  rows.forEach(r=>{const lat=+r[4],lon=+r[3];if(!lat||!lon)return;const c=col[names.indexOf(r[i])]||"#888";
    const mark=opt.mi=="dot"?`<b style="width:${n}px;height:${n}px;background:${c}"></b>`:`<b style="width:${n+8}px;height:${n+8}px;font-size:${n}px;border:3px solid ${c}">${opt.mi}</b>`;
    const m=L.marker([lat,lon],{title:r[1],ref:r[2],icon:L.divIcon({className:"mk",html:mark,iconSize:[n+8,n+8]})}).addTo(layer);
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
  const bases={Satellite:esri("World_Imagery"),Streets:L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap contributors"}),Terrain:esri("World_Topo_Map")};
  const over={"Place names":esri("Reference/World_Boundaries_and_Places",{zIndex:3}),"Roads":esri("Reference/World_Transportation",{zIndex:2})};
  const all={...bases,...over};
  map=L.map(el,{preferCanvas:true,layers:Object.keys(all).filter(k=>picked[k]).map(k=>all[k])});
  L.control.layers(bases,over).addTo(map);L.control.scale().addTo(map);layer=L.layerGroup().addTo(map);
  map.on("baselayerchange",e=>{for(const k in bases)delete picked[k];picked[e.name]=1});
  map.on("overlayadd",e=>picked[e.name]=1);map.on("overlayremove",e=>delete picked[e.name]);
  extras(el);
  for(const k in opt){const c=$(k);k=="ml"?c.checked=opt[k]:c.value=opt[k];c.oninput=()=>{opt[k]=k=="ml"?c.checked:c.value;cancelAnimationFrame(c.f);c.f=requestAnimationFrame(markers)}}
  $("fit").onclick=fit;markers();view?map.setView(...view):fit();
}
new MutationObserver(init).observe($("v"),{childList:true});init();
const size=$("fs");size.oninput=()=>document.body.style.fontSize=size.value+"px";
const hero=()=>$("hero").textContent=`${R.length} bridges inspected, ${cnt(R,5,ST[6])} approved by RAMS - C&W`;
window.hero=hero;hero();
})();
