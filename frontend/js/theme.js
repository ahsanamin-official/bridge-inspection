(()=>{
const sets=[CO,RC,PAL],dark=sets.map(a=>[...a]);
const light=[["#7b1e2b","#b4565f","#d2b48c","#8c7355","#8fb0d0","#4a7aab","#173f6b"],["#1f4e80","#7b1e2b","#c2a176"],["#1f4e80","#7b1e2b","#c2a176","#6f93b8","#a8505a","#8c7355","#173f6b","#d4a5a9","#9aa7b5"]];
const glass=[["#c2416b","#e58a4e","#d9b13f","#8fb4ee","#8b83e6","#4f63d2","#0f8a7e"],["#4f63d2","#c2416b","#d9b13f"],["#4f63d2","#0f8a7e","#c2416b","#8b83e6","#e58a4e","#3b8fd4","#2f3b80","#e79ac0","#9aa7c7"]];
const colorful=[["#e11d48","#ea580c","#d97706","#0284c7","#7c3aed","#db2777","#059669"],["#7c3aed","#e11d48","#d97706"],["#7c3aed","#db2777","#ea580c","#059669","#0284c7","#d97706","#e11d48","#0d9488","#4f46e5"]];
const win=[["#c42b1c","#e07b20","#d4a514","#7fb4ea","#3a8fd9","#0a5cbf","#107c10"],["#0a5cbf","#c42b1c","#d4a514"],["#0a5cbf","#107c10","#e07b20","#c42b1c","#744da9","#038387","#35618f","#d4a514","#8a9bb0"]];
const modern=[["#e5484d","#f08a3c","#e2b33b","#a5b4fc","#818cf8","#4f46e5","#10a37f"],["#4f46e5","#e5484d","#e2b33b"],["#4f46e5","#10a37f","#f08a3c","#e5484d","#0ea5e9","#8b5cf6","#1f2937","#e2b33b","#9ca3af"]];
const b=$("theme");
const names={light:"Light",glass:"Glass",colorful:"Colorful",window:"Window",modern:"Modern",dark:"Dark",blueprint:"Blueprint"};
const swatch={light:"#7b1e2b",glass:"#a9b8ff",colorful:"conic-gradient(#e11d48,#d97706,#059669,#0284c7,#7c3aed,#e11d48)",window:"#0a5cbf",modern:"#4f46e5",dark:"#0d1b33",blueprint:"#0f4a7a"};
const blue=[["#ff8a80","#ffb74d","#ffe082","#ffffff","#b3e5fc","#cfd8dc","#a5d6a7"],["#ffffff","#ff8a80","#ffe082"],["#ffffff","#ffe082","#a5d6a7","#ffb74d","#b3e5fc","#ff8a80","#80deea","#f8bbd0","#cfd8dc"]];
b.insertAdjacentHTML("beforeend",Object.entries(names).map(([v,n])=>`<button type="button" value="${v}"><i style="background:${swatch[v]}"></i>${n}</button>`).join(""));
function apply(t){if(!names[t])t="light";const h=document.documentElement;h.dataset.theme=t;h.dataset.mode=t=="dark"||t=="blueprint"?"dark":"light";const set={light,glass,colorful,window:win,modern,dark,blueprint:blue}[t];sets.forEach((a,i)=>a.splice(0,a.length,...set[i]));b.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x.value==t));try{localStorage.setItem("theme",t)}catch(e){}draw()}
b.onclick=e=>{const x=e.target.closest("button");if(x)apply(x.value)};
let t="light";try{t=localStorage.getItem("theme")||t}catch(e){}apply(t);
$("tbtn").onclick=()=>{const o=$("theme").hidden;$("theme").hidden=!o;$("tbtn").setAttribute("aria-expanded",o)};
let wait;$("q").oninput=()=>{clearTimeout(wait);wait=setTimeout(draw,200)};
})();
