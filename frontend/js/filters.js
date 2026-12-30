/* filters.js - Sort by and Filter controls above every table. */
(()=>{
const keep={};
const val=c=>{const f=c&&c.querySelector("input,select");return (f?f.value:c?c.textContent:"").trim()};
const cmp=(a,b)=>{const d=/^\d{1,2} \w{3} \d{4}/;return d.test(a)&&d.test(b)?Date.parse(a)-Date.parse(b):a.localeCompare(b,undefined,{numeric:true})};
function add(w,n){
  const table=w.querySelector("table"),body=table.tBodies[0],rows=[...body.rows].filter(r=>r.cells.length>1);
  if(rows.length<2)return;
  const heads=[...table.tHead.rows[0].cells].map(c=>c.textContent),st=keep[page+n]=keep[page+n]||{s:"",d:"1",f:"",v:""};
  const bar=document.createElement("div");bar.className="tf";
  const cols=first=>`<option value="">${first}</option>`+heads.map((h,i)=>h&&h!="Map"?`<option value="${i}">${esc(h)}</option>`:"").join("");
  bar.innerHTML=`<label>Sort by <select data-k="s">${cols("Default")}</select></label><select data-k="d" aria-label="Sort order"><option value="1">Ascending</option><option value="-1">Descending</option></select><label>Filter by <select data-k="f">${cols("No filter")}</select></label><select data-k="v" aria-label="Filter value"></select><button type="button">Reset</button>`;
  const el=k=>bar.querySelector(`[data-k=${k}]`);
  const values=()=>{const list=st.f===""?[]:[...new Set(rows.map(r=>val(r.cells[st.f])))].sort(cmp);
    if(!list.includes(st.v))st.v="";
    el("v").innerHTML=`<option value="">All</option>`+list.filter(Boolean).map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join("");el("v").disabled=st.f===""};
  const apply=()=>{
    const order=st.s===""?rows:[...rows].sort((a,b)=>+st.d*cmp(val(a.cells[st.s]),val(b.cells[st.s])));
    let shown=0;order.forEach(r=>{r.hidden=st.v!==""&&val(r.cells[st.f])!==st.v;if(!r.hidden)shown++;body.append(r)});
    const count=w.previousElementSibling.querySelector(".csv")&&w.previousElementSibling.querySelector("span");
    if(count)count.textContent=`${shown} rows`};
  const sync=()=>{values();for(const k of["s","d","f","v"])el(k).value=st[k];apply()};
  bar.onchange=e=>{st[e.target.dataset.k]=e.target.value;sync()};
  bar.querySelector("button").onclick=()=>{Object.assign(st,{s:"",d:"1",f:"",v:""});sync()};
  const tools=w.previousElementSibling;(tools&&tools.classList.contains("tools")?tools:w).before(bar);
  sync();
}
const run=()=>{if(!$("v").querySelector(".tf"))$("v").querySelectorAll(".w").forEach(add)};
new MutationObserver(run).observe($("v"),{childList:true});run();
})();

/* collapse or extend all filter and sort controls; remembered on this device */
(()=>{
const btn=$("ftog");let off=false;try{off=localStorage.getItem("filtersOff")=="1"}catch(e){}
const show=()=>{document.body.classList.toggle("nof",off);btn.setAttribute("aria-expanded",!off);
  const on=["d","s","r"].some(i=>!["","All"].includes($(i).value))||$("q").value;
  btn.textContent=off?`Show filters ▾${on?" (filters on)":""}`:"Hide filters ▴"};
btn.onclick=()=>{off=!off;try{localStorage.setItem("filtersOff",off?"1":"0")}catch(e){}show()};
new MutationObserver(show).observe($("v"),{childList:true});show();
})();
