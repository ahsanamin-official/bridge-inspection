/* report.js - one-page A4 summary report as PDF or Word. Covers all bridges; page filters are ignored.
   Times New Roman: title 16 bold centred, numbered headings 14 bold, everything else 12. */
(()=>{
function content(){
  const F=forecast(),n=R.length,reach=i=>R.filter(r=>ST.indexOf(r[5])>=i).length;
  const pct=v=>n?Math.round(v/n*100)+"%":"0%",today=new Date().toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"});
  const list=a=>a.length?a.slice(0,20).join(", ")+(a.length>20?` and ${a.length-20} more`:""):"none";
  const days=[...new Set(R.map(r=>r[0]))],size=Math.max(1,Math.ceil(days.length/6));
  const dayRows=[];
  for(let i=0;i<days.length;i+=size){const set=days.slice(i,i+size),x=R.filter(r=>set.includes(r[0])),after=x.filter(r=>ST.indexOf(r[5])>0).length;
    dayRows.push([set.length>1?`${set[0]} to ${set[set.length-1]}`:set[0],x.length,x.length-after,after,cnt(x,5,ST[6])])}
  const I=G.Inputs_README,major=[[10,"On-site inspections (bridges/day)"],[11,"Image sorting (hours/bridge)"],[12,"BMS upload (hours/bridge)"],[13,"EAPL check (hours/bridge)"],[14,"RAMS validation lag (working days)"],[23,"RAMS approval capacity (bridges/day)"],[21,"First-pass approval at RAMS"]]
    .map(([row,name])=>[name,...[1,2,3].map(k=>{const v=I[row-1][k];return row==21?Math.round(v*100)+"%":v})]);
  const work=F.model[F.model.length-1];
  return{title:"Sheikhupura Bridge Inspections: Summary Report",date:`Status as of ${today}`,parts:[
    ["Overview",[`${n} bridges have been inspected over ${days.length} field days. ${reach(1)} (${pct(reach(1))}) are sorted or later and ${cnt(R,5,ST[6])} (${pct(cnt(R,5,ST[6]))}) are approved by RAMS - C&W.`]],
    ["Status of Bridges",[{head:["Status","Bridges","Share"],rows:ST.map(s=>[s,cnt(R,5,s),pct(cnt(R,5,s))])}]],
    ["Day-wise Progress",[{head:["Day","Inspected","Pending","Sorted or later","Approved"],rows:dayRows}]],
    ["Access Issues",RM.slice(1).map(x=>`${x} (${cnt(R,6,x)}): ${list(R.filter(r=>r[6]==x).map(r=>r[1]))}.`)],
    ["Forecast",[`Expected completion of approvals is ${F.finish}. The chance of approving all inspected bridges by ${I[26][1]} is ${isFinite(F.chance)?Math.round(F.chance*100)+"%":"not available"}. Working days needed: ${work[1]} (best), ${work[2]} (expected), ${work[3]} (worst).`,
      `The forecast is calculated from the current bridge statuses and planning inputs, and updates when they change. It counts Monday to Friday as working days, does not allow for public holidays, and is a planning estimate.`,
      {head:["Major input","Best","Expected","Worst"],rows:major}]]]};
}
const NAME="Sheikhupura_Bridge_Summary";
function pdf(){
  const c=content(),d=new window.jspdf.jsPDF({unit:"mm",format:"a4"}),L=20,W=170;let y=22;
  const font=(size,bold)=>{d.setFont("times",bold?"bold":"normal");d.setFontSize(size)};
  const room=h=>{if(y+h>280){d.addPage();y=22}};
  font(16,true);d.text(c.title,105,y,{align:"center"});y+=7;font(12);d.text(c.date,105,y,{align:"center"});y+=9;
  c.parts.forEach(([head,body],i)=>{
    room(24);font(14,true);d.text(`${i+1}. ${head}`,L,y);y+=4;
    body.forEach(b=>{
      if(typeof b=="string"){font(12);const lines=d.splitTextToSize(b,W);room(lines.length*5+2);d.text(lines,L,y+2,{lineHeightFactor:1.15});y+=lines.length*5+2}
      else{d.autoTable({head:[b.head],body:b.rows,startY:y,margin:{left:L,right:L,top:20,bottom:17},theme:"grid",rowPageBreak:"avoid",
        styles:{font:"times",fontSize:12,cellPadding:.6,textColor:0,lineColor:120},headStyles:{fillColor:[225,230,240],textColor:0,fontStyle:"bold"}});y=d.lastAutoTable.finalY+2}
    });y+=5;
  });
  const pages=d.getNumberOfPages();for(let p=1;p<=pages;p++){d.setPage(p);font(12);d.text(`Page ${p} of ${pages}`,105,290,{align:"center"})}
  d.save(NAME+".pdf");
}
async function word(){
  const X=window.docx,c=content(),font="Times New Roman";
  const text=(t,o={})=>new X.TextRun({text:String(t),font,size:24,color:"000000",...o});
  const para=(t,run,o={})=>new X.Paragraph({children:[text(t,run)],...o});
  const table=b=>new X.Table({width:{size:9638,type:X.WidthType.DXA},columnWidths:b.head.map((_,i)=>{const rest=b.head.length-1,first=Math.round(9638*.4);return i?Math.floor((9638-first)/rest):first}),
    rows:[b.head,...b.rows].map((r,k)=>new X.TableRow({tableHeader:!k,cantSplit:true,children:r.map(v=>new X.TableCell({margins:{left:80,right:80},shading:k?undefined:{fill:"E1E6F0"},children:[para(v,{bold:!k})]}))}))});
  const kids=[para(c.title,{bold:true,size:32},{alignment:X.AlignmentType.CENTER}),para(c.date,{},{alignment:X.AlignmentType.CENTER})];
  c.parts.forEach(([head,body],i)=>{
    kids.push(new X.Paragraph({children:[text(`${i+1}. ${head}`,{bold:true,size:28})],heading:X.HeadingLevel.HEADING_1,keepNext:true,spacing:{before:160,after:60}}));
    body.forEach(b=>kids.push(typeof b=="string"?para(b,{},{spacing:{after:60}}):table(b)));
  });
  const doc=new X.Document({sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:1134,bottom:1134,left:1134,right:1134}}},
    footers:{default:new X.Footer({children:[new X.Paragraph({alignment:X.AlignmentType.CENTER,children:[new X.TextRun({children:["Page ",X.PageNumber.CURRENT," of ",X.PageNumber.TOTAL_PAGES],font,size:24})]})]})},children:kids}]});
  const a=document.createElement("a");a.href=URL.createObjectURL(await X.Packer.toBlob(doc));a.download=NAME+".docx";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
const run=(make,lib)=>async()=>{const say=t=>$("src").textContent=t;
  if(!G)return say("No data to report yet.");
  if(!lib())return say("The report tool did not load. Check the internet connection and reload.");
  try{await make();say("Report downloaded.")}catch(e){say("Report failed: "+e.message)}};
$("rpdf").onclick=run(pdf,()=>window.jspdf&&window.jspdf.jsPDF.API.autoTable);
$("rdoc").onclick=run(word,()=>window.docx);
})();
