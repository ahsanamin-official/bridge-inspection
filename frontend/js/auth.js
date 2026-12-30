/* auth.js - Firebase sign-in, shared workbook in Firestore, viewer accounts.
   Uses the collections already allowed by the published firestore.rules:
     users/{uid}                          role, siteIds, active
     sites/bridge-dashboard               which workbook is current
     sites/bridge-dashboard/photos/...    the workbook itself, as base64 parts
   Only ADMIN can write. The rules enforce this; the buttons are only convenience. */
(()=>{
const SITE="bridge-dashboard",SHEETS=["Comparison","Given","Calc","Inputs_README","Dashboard"],PART=800000;
const cfg=window.WIR_CONFIG&&window.WIR_CONFIG.firebase,login=$("login");
const lock=html=>{document.body.classList.add("locked");login.innerHTML=`<h1>Bridge inspections</h1>${html}`};
if(!window.firebase){lock("<p>Could not reach Firebase. Check the internet connection and reload.</p>");return}
if(!cfg||!cfg.apiKey){lock("<p>Firebase is not configured. Check the repository variables and that the GitHub workflow ran.</p>");return}
firebase.initializeApp(cfg);
const auth=firebase.auth(),db=firebase.firestore(),site=db.doc("sites/"+SITE);
let me=null,bytes=null,fileName="",version=0,stop=[];

/* ---------- sign in ---------- */
function showLogin(){
  lock(`<p>Sign in with your account.</p><form id="lf"><input id="le" type="email" placeholder="Email" aria-label="Email" autocomplete="username" required><input id="lp" type="password" placeholder="Password" aria-label="Password" autocomplete="current-password" required><button>Sign in</button><button type="button" id="lr">Forgot password?</button></form><p id="lm" role="alert"></p>`);
  const say=t=>$("lm").textContent=t;
  $("lf").onsubmit=async e=>{e.preventDefault();say("Signing in...");
    try{await auth.signInWithEmailAndPassword($("le").value.trim(),$("lp").value)}
    catch(err){say(err.code=="auth/network-request-failed"?"No internet connection.":err.code=="auth/too-many-requests"?"Too many attempts. Try again later.":"Wrong email or password.")}};
  $("lr").onclick=async()=>{const m=$("le").value.trim();if(!m)return say("Type your email first.");
    try{await auth.sendPasswordResetEmail(m);say("Reset email sent. Check spam too.")}catch(err){say(err.message)}};
}
const denied=t=>{lock(`<p>${esc(t)}</p><button type="button" id="lo">Sign out</button>`);$("lo").onclick=()=>auth.signOut()};

auth.onAuthStateChanged(async user=>{
  stop.forEach(f=>f());stop=[];Edit.stop();
  if(!user){me=null;return showLogin()}
  lock("<p>Loading...</p>");
  stop.push(db.doc("users/"+user.uid).onSnapshot(snap=>{
    const p=snap.data();
    const ok=p&&p.active!==false&&(p.role=="ADMIN"||(p.siteIds||[]).includes(SITE));
    if(!ok){Edit.stop();stop.slice(1).forEach(f=>f());stop.length=1;return denied("This account has no access to the dashboard. Ask an administrator.")}
    const first=!me||stop.length<2;me={...p,uid:user.uid};
    const admin=me.role=="ADMIN";
    $("load").hidden=$("users").hidden=!admin;
    $("who").textContent=me.name||user.email;
    if(first){Edit.start(site,()=>me);watch()}else draw();
  },err=>denied("Could not read your account: "+err.message)));
});
$("out").onclick=async()=>{await auth.signOut();location.reload()};

/* ---------- workbook ---------- */
const b64=buf=>{const a=new Uint8Array(buf);let s="";for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const MONTHS="Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
function parse(data){
  const w=XLSX.read(data,{cellNF:true}),out={};
  for(const name of SHEETS){
    const sh=w.Sheets[name];if(!sh)throw new Error(`The sheet "${name}" is missing.`);
    for(const k in sh){const c=sh[k];
      if(k[0]!="!"&&c.t=="n"&&c.z&&XLSX.SSF.is_date(c.z)){
        const d=new Date(Date.UTC(1899,11,30)+Math.round(c.v*864e5));
        c.t="s";c.v=`${String(d.getUTCDate()).padStart(2,"0")} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;delete c.w}}
    out[name]=XLSX.utils.sheet_to_json(sh,{header:1,range:0,blankrows:true,defval:null});
  }
  const head=out.Comparison[0]||[];
  if(head[15]!=="Status"||head[16]!=="Remarks")throw new Error("The Comparison sheet columns have changed: Status must be in column P and Remarks in column Q.");
  return out;
}
const open=()=>{document.body.classList.remove("locked");$("dl").hidden=!bytes};

function watch(){
  stop.push(site.onSnapshot(async snap=>{
    const m=snap.data();
    if(!m||!m.parts){open();draw();$("src").textContent=me.role=="ADMIN"?"No data yet. Use Update data and choose the workbook.":"No data has been uploaded yet.";return}
    if(m.version===version){open();return}
    try{
      const got=await Promise.all(Array.from({length:m.parts},(_,i)=>site.collection("photos").doc("workbook-"+i).get()));
      const parts=got.map(d=>d.data());
      if(parts.some(x=>!x||x.version!==m.version))return; /* a newer upload is on its way */
      const data=unb64(parts.map(x=>x.dataUrl).join(""));
      bytes=data;fileName=m.file;version=m.version;open();Edit.setBase(parse(data));
      $("src").textContent=`Updated ${new Date(m.version).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"})}`;
    }catch(e){open();$("src").textContent="Could not load the data: "+e.message}
  },err=>denied("Could not load the dashboard: "+err.message)));
}

$("f").onchange=async e=>{
  const file=e.target.files[0];if(!file||me.role!="ADMIN")return;
  const say=t=>$("src").textContent=t;
  try{
    const data=new Uint8Array(await file.arrayBuffer()),text=b64(data);
    const n=Math.ceil(text.length/PART);
    if(n>8)throw new Error("The workbook is too large (limit about 4.5 MB).");
    say("Checking...");
    const v=Date.now(),batch=db.batch();
    Edit.setBase(parse(data));
    for(let i=0;i<n;i++)batch.set(site.collection("photos").doc("workbook-"+i),{reportId:"workbook",version:v,dataUrl:text.slice(i*PART,(i+1)*PART)});
    batch.set(site,{name:"Bridge dashboard",file:file.name,parts:n,version:v,updatedBy:me.uid});
    bytes=data;fileName=file.name;version=v;$("dl").hidden=false;
    say("Saving...");
    await batch.commit();
    say("Saved for everyone: "+file.name);
    await Edit.uploaded(file.name).catch(()=>say("Saved, but the log entry failed."));
  }catch(err){version=0;say("Not saved. "+err.message)}
  e.target.value="";
};

$("dl").onclick=()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([bytes],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));a.download=fileName||"Bridge_Dashboard_Map.xlsx";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};

/* ---------- viewer accounts (ADMIN) ---------- */
const box=$("udlg"),note=t=>$("um").textContent=t;
async function list(){
  const users=(await db.collection("users").get()).docs.map(d=>({uid:d.id,...d.data()}));
  $("ulist").innerHTML=`<table><tbody>${users.map(u=>{const has=(u.siteIds||[]).includes(SITE);return`<tr><td>${esc(u.name)}<br>${esc(u.email)}</td><td>${u.role!="ADMIN"&&has?`<select data-r="${esc(u.uid)}" aria-label="Role"><option value="VIEWER">Viewer</option>${u.role=="INSPECTOR"?'<option value="INSPECTOR" selected>Editor (view only now)</option>':""}</select>`:esc(u.role)}${u.active===false?" (inactive)":""}</td><td>${u.role=="ADMIN"?"Full access":`<button type="button" data-u="${esc(u.uid)}" data-has="${has?1:""}">${has?"Remove access":"Give access"}</button>`}</td></tr>`}).join("")}</tbody></table>`;
}
$("users").onclick=async()=>{note("");box.showModal();try{await list()}catch(e){note(e.message)}};
$("uc").onclick=()=>box.close();
$("ulist").onclick=async e=>{const t=e.target;if(!t.dataset.u)return;
  const change=firebase.firestore.FieldValue[t.dataset.has?"arrayRemove":"arrayUnion"](SITE);
  try{await db.doc("users/"+t.dataset.u).update({siteIds:change});await list()}catch(err){note(err.message)}};
$("ulist").onchange=async e=>{const t=e.target;if(!t.dataset.r)return;
  try{await db.doc("users/"+t.dataset.r).update({role:t.value});note("Role updated.")}catch(err){note(err.message)}};
$("uadd").onsubmit=async e=>{
  e.preventDefault();note("Creating...");
  const name=$("un").value.trim(),email=$("ue").value.trim().toLowerCase();
  try{
    /* a second app instance, so the admin stays signed in */
    const other=firebase.apps.find(a=>a.name=="second")||firebase.initializeApp(cfg,"second");
    await other.auth().setPersistence(firebase.auth.Auth.Persistence.NONE);
    const uid=(await other.auth().createUserWithEmailAndPassword(email,$("up").value)).user.uid;
    await other.auth().signOut();
    await db.doc("users/"+uid).set({name,email,role:$("ur").value,siteIds:[SITE],active:true,createdAt:new Date().toISOString(),createdBy:me.uid});
    e.target.reset();note("User added. Share the temporary password privately.");await list();
  }catch(err){note(err.code=="auth/email-already-in-use"?"That email already has an account. Use Give access in the list.":err.message)}
};
})();
