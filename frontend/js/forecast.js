/* forecast.js - the workbook's Calc / Inputs_README forecast, recalculated in the browser.
   Uses the current planning inputs (G) and all current bridge records (R).
   Working days are Monday to Friday, with no holidays, as in the workbook. */
function forecast(){
  const I=G.Inputs_README,M="Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  const day=s=>{const [d,m,y]=String(s).split(" ");return new Date(Date.UTC(+y,M.indexOf(m),+d))};
  const workday=(d,n)=>{const x=new Date(d);while(n>0){x.setUTCDate(x.getUTCDate()+1);if(x.getUTCDay()%6)n--}return x};
  const between=(a,b)=>{let n=0;for(const x=new Date(a);x<=b;x.setUTCDate(x.getUTCDate()+1))if(x.getUTCDay()%6)n++;return n};
  const cdf=(x,mean,sd)=>{const z=(x-mean)/sd,t=1/(1+.2316419*Math.abs(z)),p=Math.exp(-z*z/2)/Math.sqrt(2*Math.PI)*t*(.31938153+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));return z>0?1-p:p};
  const reach=i=>R.filter(r=>ST.indexOf(r[5])>=i).length;
  const E=R.length,done=[reach(1),reach(2),reach(3)],J=cnt(R,5,ST[6]);
  const cases=[1,2,3].map(c=>{const v=row=>+I[row-1][c];
    const sort=v(15)*v(18)/v(11),up=v(16)*v(18)/v(12)*v(19),check=v(17)*v(18)/v(13)*v(19),lag=v(14)+(1-v(21))*v(22);
    const days=E==J?0:Math.ceil(Math.max((E-done[0])/sort,(E-done[1])/up,(E-done[2])/check,v(20)+(E-J)/v(23))+lag-1e-9);
    return{sort,up,check,lag,days}});
  const [best,exp,worst]=cases,start=day(I[25][1]),target=day(I[26][1]);
  const available=between(new Date(+start+864e5),target),sd=Math.max((worst.days-best.days)/4,1);
  const chance=h=>exp.days==0?1:cdf(h,exp.days,sd);
  const insp=+I[9][2],weather=+I[23][2],cap=+I[22][2],delay=+I[19][2],top=Math.max(+I[27][1],E),eapl=[done[2]];
  let prev=[E,done[0],done[1],done[2],J],date=start;
  const rows=[];
  for(let h=0;h<=180;h++){
    if(h){date=workday(date,1);
      const loss=+I[30+date.getUTCMonth()][1],b=Math.min(top,prev[0]+insp*(1-Math.min(1,loss*weather)));
      const c=Math.min(b,prev[1]+exp.sort),d=Math.min(c,prev[2]+exp.up),e=Math.min(d,prev[3]+exp.check);
      eapl.push(e);
      const f=h<=delay?prev[4]:Math.max(prev[4],Math.min(prev[4]+cap,eapl[Math.max(1,h+1-Math.round(exp.lag))-1]));
      prev=[b,c,d,e,f]}
    rows.push([`${String(date.getUTCDate()).padStart(2,"0")}-${M[date.getUTCMonth()]}`,...prev,chance(h)]);
  }
  const finish=isFinite(exp.days)&&exp.days<5000?workday(start,exp.days).toDateString():"n/a";
  const both=(f,d=1)=>cases.map(x=>isFinite(x[f])?+x[f].toFixed(d):"n/a");
  return{rows,finish,chance:chance(available),available,sd,cases,
    model:[["Sorting capacity/day",...both("sort")],["Upload capacity/day",...both("up")],["EAPL check capacity/day",...both("check")],["RAMS lag incl. rework (days)",...both("lag",2)],["Working days to approve all inspected",...both("days",0)]]};
}
