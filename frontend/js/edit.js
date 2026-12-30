/* edit.js - in-app editing and the edit log.
   The uploaded workbook is never changed. Edits are stored on top of it, one record per bridge:
     sites/bridge-dashboard/dailyProgress/{bridge}  { fields:{name:{v, was}} }
   "was" is the workbook value at the time of editing. If a later workbook has a different
   value in that cell, the workbook wins.
   Each change also writes a log entry in sites/bridge-dashboard/reports. It is then marked
   Submitted, which the existing rules lock against non-admins. */
const Edit=(()=>{
/* name: [Comparison column, label, type] */
const F={day:[1,"Day","int"],date:[2,"Date","date"],ref:[4,"Reference","text"],lon:[5,"Longitude","num"],lat:[6,"Latitude","num"],status:[15,"Status","status"],remarks:[16,"Remarks","remark"],rs:[11,"Recorded span (m)","num"],rn:[12,"Recorded spans (no.)","num"],rl:[13,"Recorded length (m)","num"],rw:[14,"Recorded width (m)","num"]};
let base=null,over={},site=null,who=()=>null,logs=null,logStop=null,logError="",stops=[],busy=false;
const dirty=new Map();
const canEdit=()=>(who()||{}).role=="ADMIN";
const blank=v=>v==null||v==="";
const same=(a,b)=>String(a??"")===String(b??"");
const id=b=>encodeURIComponent(b);

/* ---------- workbook + edits ---------- */
function baseRows(){
  let day=1,date=null;
  return base.Comparison.slice(2).filter(r=>!blank(r[4])).map(r=>{
    const c=[...r];day=c[1]||day;date=c[2]||date;c[1]=day;c[2]=date;return c});
}
function merged(){
  const rows=baseRows(),seen=new Set(rows.map(r=>String(r[3])));
  for(const [b,d] of Object.entries(over))if(d.added&&!d.deleted&&!seen.has(b)){const r=Array(17).fill(null);r[0]=rows.length+1;r[3]=b;rows.push(r)}
  for(const r of rows){const d=over[String(r[3])];if(!d)continue;
    for(const [k,x] of Object.entries(d.fields||{}))if(F[k]&&same(r[F[k][0]],x.was))r[F[k][0]]=x.v;}
  return rows;
}
const KEY="~inputs";
function inputs(){
  const t=base.Inputs_README.map(r=>[...r]);
  for(const [k,x] of Object.entries((over[KEY]||{}).fields||{})){const [r,c]=k.split("_").map(Number);if(t[r]&&same(t[r][c],x.was))t[r][c]=x.v}
  return t;
}
const build=()=>({...base,Inputs_README:inputs(),Comparison:[...base.Comparison.slice(0,2),...merged().filter(r=>!(over[String(r[3])]||{}).deleted)]});

/* planning inputs: [row, column] cells of Inputs_README */
const span=(a,b,c)=>Array.from({length:b-a},(_,i)=>c.map(x=>[a+i,x])).flat();
const CELLS=()=>[...span(9,24,[1,2,3]),...span(25,28,[1]),...span(30,42,[1])];
function inputsCard(){
  const t=G.Inputs_README,head=["","Best","Expected","Worst"];
  const box=([r,c])=>{const v=t[r]?.[c],iso=toISO(v);return`<input data-c="${r}_${c}" aria-label="${esc(t[r]?.[0])} ${head[c]}" ${iso?`type="date" value="${iso}"`:`value="${esc(v)}" inputmode="decimal" size="7"`}>`};
  const tbl=(h,a,b,cols)=>`<div class="w edit"><table><thead><tr>${h.map(x=>`<th>${x}</th>`).join("")}</tr></thead><tbody>${t.slice(a,b).map((r,i)=>`<tr><td>${esc(String(r[0]))}</td>${cols.map(c=>`<td>${box([a+i,c])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  return card("Planning inputs",`<p>Shares are fractions: 0.35 means 35%. The forecast updates as soon as you save.</p><div class="tools mt"><button type="button" id="isave">Save inputs</button><span id="imsg" role="status"></span></div>${tbl(["Input","Best","Expected","Worst"],9,24,[1,2,3])}${tbl(["Setting","Value"],25,28,[1])}${tbl(["Month","Share of field days lost"],30,42,[1])}`);
}
async function saveInputs(){
  if(busy||!canEdit())return;
  const msg=t=>{const e=$("imsg");if(e)e.textContent=t},fields={},changes=[];
  try{
    for(const [r,c] of CELLS()){
      const el=$("v").querySelector(`[data-c="${r}_${c}"]`);if(!el||el.closest("tr")===null)continue;
      const old=G.Inputs_README[r][c],name=`${G.Inputs_README[r][0]}${r<24?" ("+["","Best","Expected","Worst"][c]+")":""}`;
      const v=el.type=="date"?fromISO(el.value):el.value.trim()===""?NaN:Number(el.value);
      if(v===""||(typeof v=="number"&&!(isFinite(v)&&v>=0)))throw new Error(`${name} needs a valid value.`);
      if(same(v,old))continue;
      fields[`${r}_${c}`]={v,was:base.Inputs_README[r][c]??null};changes.push({field:name,from:String(old??""),to:String(v)});
    }
    if(!changes.length)return msg("Nothing changed.");
    busy=true;msg("Saving...");
    await write(KEY,"edited",changes,{fields});busy=false;msg("Saved.");
  }catch(e){busy=false;msg(e.message)}
}
function refresh(){if(!base)return;G=build();read();hero()}
/* Used by auth.js when a workbook arrives; keeps the old one if the new one cannot be drawn. */
function setBase(next){
  const old=base,oldG=G,was=page;
  try{base=next;G=build();read();for(const p of PAGES){page=p;draw()}}
  catch(e){base=old;G=oldG;page=was;if(oldG)read();else draw();throw e}
  page=was;draw();hero();
}

/* ---------- saving ---------- */
async function write(bridge,action,changes,record){
  const me=who(),log=site.collection("reports").doc();
  await log.set({kind:"log",status:"Draft",createdBy:me.uid,name:me.name||me.email||"",email:me.email||"",bridge,action,changes,at:firebase.firestore.FieldValue.serverTimestamp()});
  const batch=site.firestore.batch();
  if(record)batch.set(site.collection("dailyProgress").doc(id(bridge)),{reportId:"edits",bridge,...record,updatedBy:me.uid,updatedByName:me.name||me.email||""},{merge:true});
  batch.update(log,{status:"Submitted"});
  try{await batch.commit()}catch(e){await log.delete().catch(()=>{});throw e}
}
const current=b=>G.Comparison.slice(2).find(r=>String(r[3])===b);
const shown=(r,k)=>{const v=r[F[k][0]];return blank(v)?(k=="status"?"Pending":k=="remarks"?"No remark":""):v};
function clean(k,text){
  const [,label,type]=F[k],t=String(text).trim();
  if(type=="int"){const n=Number(t);if(!Number.isInteger(n)||n<1)throw new Error(`${label} must be a whole number from 1.`);return n}
  if(type=="num"){if(t==="")return null;const n=Number(t),max=k=="lat"?90:k=="lon"?180:1e5;if(!isFinite(n)||Math.abs(n)>max||(k[0]=="r"&&n<0))throw new Error(`${label} is not a valid number.`);return n}
  if(k=="ref"&&!t)throw new Error("Reference cannot be empty.");
  if(type=="date")return fromISO(t)||t||null;
  return t;
}
const MON="Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const toISO=s=>{const m=/^(\d{1,2}) (\w{3}) (\d{4})$/.exec(s||"");return m&&MON.includes(m[2])?`${m[3]}-${String(MON.indexOf(m[2])+1).padStart(2,"0")}-${m[1].padStart(2,"0")}`:""};
const fromISO=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s);return m?`${m[3]} ${MON[m[2]-1]} ${m[1]}`:""};
const say=t=>{const e=$("emsg");if(e)e.textContent=t;$("src").textContent=t};

async function saveAll(){
  if(busy||!canEdit()||!dirty.size)return;
  let jobs;
  try{
    const originals=new Map(baseRows().map(r=>[String(r[3]),r]));
    jobs=[...dirty].map(([b,values])=>{
      const row=current(b),orig=originals.get(b),fields={},changes=[];
      if(!row)throw new Error(`${b} is no longer in the list. Discard and try again.`);
      for(const [k,text] of Object.entries(values)){
        let v;try{v=clean(k,text)}catch(e){throw new Error(`${b}: ${e.message}`)}
        if(same(v,shown(row,k)))continue;
        fields[k]={v,was:orig?orig[F[k][0]]??null:null};
        changes.push({field:F[k][1],from:String(shown(row,k)),to:String(v??"")});
      }
      return{b,fields,changes};
    });
  }catch(e){return say(e.message)}
  busy=true;let done=0;say("Saving...");
  try{
    for(const j of jobs){
      if(j.changes.length){await write(j.b,"edited",j.changes,{fields:j.fields});done++}
      dirty.delete(j.b);
    }
    busy=false;draw();say(`Saved ${done} bridge${done==1?"":"s"}.`);
  }catch(e){busy=false;draw();say(`Saved ${done}, then stopped: ${e.message}`)}
}

/* ---------- pages ---------- */
const options=(list,v)=>[...new Set([...list,v])].map(x=>`<option${same(x,v)?" selected":""}>${esc(x)}</option>`).join("");
function control(b,r,k){
  const type=F[k][2],pend=dirty.get(b),v=pend&&k in pend?pend[k]:shown(r,k),a=`data-b="${esc(b)}" data-f="${k}" aria-label="${esc(F[k][1]+" of "+b)}"`;
  if(type=="status"||type=="remark")return`<select ${a}>${options(type=="status"?ST:RM,v)}</select>`;
  if(type=="date"){const iso=toISO(v)||(toISO(fromISO(v))&&v);if(iso||!v)return`<input type="date" ${a} value="${iso||""}">`}
  return`<input ${a} value="${esc(v)}"${type=="num"||type=="int"?' inputmode="decimal" size="9"':' size="10"'}>`;
}
function editPage(L){
  if(!canEdit())return card("Edit data","<p>Your account can view only. Ask an administrator for editor access.</p>");
  const q=$("q").value.toLowerCase(),keys=Object.keys(F),list=L.filter(r=>[r[1],r[2],r[5],r[6]].join(" ").toLowerCase().includes(q));
  return card("Edit data",`<p>Change any cells, then press Save. Given data cannot be edited here.</p>
  <div class="tools mt"><button type="button" id="eadd">+ Add bridge</button><button type="button" id="esave">Save changes</button><button type="button" id="edrop">Discard</button><span id="emsg" role="status">${dirty.size?`${dirty.size} bridge(s) not saved`:`${list.length} rows`}</span></div>
  <div class="w edit"><table><thead><tr><th>Bridge</th>${keys.map(k=>`<th>${F[k][1]}</th>`).join("")}<th></th></tr></thead><tbody>${list.map(r=>{const b=String(r[1]);return`<tr><td>${esc(b)}</td>${keys.map(k=>`<td>${control(b,r[7],k)}</td>`).join("")}<td><button type="button" data-del="${esc(b)}">Remove</button></td></tr>`}).join("")}</tbody></table></div>`)+inputsCard();
}
function logPage(){
  if(!logStop&&site)logStop=site.collection("reports").orderBy("at","desc").limit(300).onSnapshot(s=>{
    logs=s.docs.map(d=>d.data()).filter(d=>d.kind=="log");logError="";if(page=="Edit log")draw()},e=>{logError=e.message;logStop=null});
  if(logError)return card("Edit log",`<p>Could not load the log: ${esc(logError)}</p>`);
  if(!logs)return card("Edit log","<p>Loading...</p>");
  const when=d=>d.at&&d.at.toDate?d.at.toDate().toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"}):"just now";
  const rows=logs.flatMap(d=>(d.changes&&d.changes.length?d.changes:[{}]).map(c=>[when(d),d.name,d.email,d.action,d.bridge,c.field||"",c.from??"",c.to??""]));
  return card("Edit log",`<p>Latest 300 saves, newest first.</p>`+table(["When","Who","Email","Action","Bridge","Field","Old value","New value"],rows));
}

/* ---------- events ---------- */
const track=e=>{const t=e.target,b=t.dataset&&t.dataset.b;if(!b)return;
  const p=dirty.get(b)||{};p[t.dataset.f]=t.value;dirty.set(b,p);$("emsg").textContent=`${dirty.size} bridge(s) not saved`};
$("v").addEventListener("input",track);$("v").addEventListener("change",track);
$("v").addEventListener("click",async e=>{const t=e.target;
  if(t.id=="esave")saveAll();
  else if(t.id=="isave")saveInputs();
  else if(t.id=="edrop"){dirty.clear();draw()}
  else if(t.id=="eadd"){$("aform").reset();$("amsg").textContent="";$("astatus").innerHTML=options(ST,"Pending");$("aremarks").innerHTML=options(RM,"No remark");$("adlg").showModal()}
  else if(t.dataset.del&&confirm(`Remove bridge ${t.dataset.del}?`)){
    try{await write(t.dataset.del,"removed",[],{deleted:true});dirty.delete(t.dataset.del);say("Removed "+t.dataset.del)}catch(err){say("Not removed. "+err.message)}}
});
$("acancel").onclick=()=>$("adlg").close();
$("aform").onsubmit=async e=>{
  e.preventDefault();const msg=$("amsg");
  try{
    const b=$("abridge").value.trim();
    if(!/^[A-Za-z0-9_-]{1,30}$/.test(b))throw new Error("Bridge number: letters, numbers, - and _ only.");
    if(current(b))throw new Error(b+" already exists. Edit it in the table.");
    const fields={},changes=[];
    for(const k in F){const v=clean(k,$("a"+k).value);fields[k]={v,was:null};if(!blank(v))changes.push({field:F[k][1],from:"",to:String(v)})}
    msg.textContent="Saving...";
    await write(b,"added",changes,{added:true,deleted:false,fields});
    $("adlg").close();say("Added "+b);
  }catch(err){msg.textContent=err.message}
};
addEventListener("beforeunload",e=>{if(dirty.size)e.preventDefault()});

/* ---------- lifecycle (called by auth.js) ---------- */
async function start(siteRef,me){
  stop();site=siteRef;who=me;
  stops.push(site.collection("dailyProgress").onSnapshot(s=>{
    over=Object.fromEntries(s.docs.map(d=>[d.data().bridge,d.data()]));refresh()},e=>say("Could not load edits: "+e.message)));
  if(who().role=="ADMIN"){ /* editors may only write while this record is a Draft */
    const marker=site.collection("reports").doc("edits");
    try{const s=await marker.get();if(!s.exists||s.data().status!="Draft")await marker.set({kind:"marker",status:"Draft",createdBy:who().uid})}
    catch(e){say("Editing could not be prepared: "+e.message)}
  }
}
function stop(){stops.forEach(f=>f());stops=[];if(logStop)logStop();logStop=null;logs=null;over={};dirty.clear()}
return{start,stop,setBase,canEdit,page:editPage,logPage,
  uploaded:name=>write("",`uploaded workbook ${name}`,[],null)};
})();
