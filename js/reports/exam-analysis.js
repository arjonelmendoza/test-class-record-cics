/* ---------- exam analysis (estimated from total scores) ---------- */
const pLevel=v=>v>0.8?"Very easy":v>0.6?"Easy":v>0.4?"Moderate":v>0.2?"Difficult":"Very difficult";
const dLevel=d=>d>=0.4?"Very good":d>=0.3?"Good":d>=0.2?"Fair, revise":d>=0?"Poor":"Negative, check the exam";
const rLevel=r=>r>=0.9?"High":r>=0.8?"Good":r>=0.7?"Acceptable":"Low";
const mastery=m=>m>=75?"Mastered":m>=50?"Nearly mastered":"Least mastered";
function examStats(t,secs){
  const T=num(t.total);const S=[];secs.forEach(sec=>activeOf(sec).forEach(st=>{const v=scoreOf(t,st);if(v!==null)S.push(v)}));
  const N=S.length;if(!N||!(T>0))return{N,T};
  const mean=S.reduce((a,b)=>a+b,0)/N,varc=S.reduce((a,b)=>a+(b-mean)**2,0)/N,sd=Math.sqrt(varc);
  const srt=[...S].sort((a,b)=>b-a),g=Math.max(1,Math.round(N*0.27));
  const up=srt.slice(0,g).reduce((a,b)=>a+b,0)/g/T,lo=srt.slice(-g).reduce((a,b)=>a+b,0)/g/T;
  const passN=S.filter(v=>v/T>=0.6).length;
  const w=T/5,bins=[0,0,0,0,0];S.forEach(v=>bins[Math.min(4,Math.floor(v/w+1e-9))]++);
  const binLbl=[0,1,2,3,4].map(i=>{const a=Math.ceil(i*w-1e-9),b=i===4?T:Math.ceil((i+1)*w-1e-9)-1;return`${pc(a)}–${pc(b)}`});
  return{N,T,S,sum:S.reduce((a,b)=>a+b,0),mean,sd,varc,hi:srt[0],lo:srt[N-1],mps:mean/T*100,passN,g,up,low:lo,D:up-lo,bins,binLbl};
}
function seededRng(str){let h=1779033703^str.length;for(let i=0;i<str.length;i++){h=Math.imul(h^str.charCodeAt(i),3432918353);h=h<<13|h>>>19}
  let a=h>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function estimateItems(parts,X,mode,seedKey){
  const items=[];parts.forEach(pt=>{for(let i=0;i<pt.n;i++)items.push({p:pt.p})});
  const N=X.N,T=X.T,P=X.sum/(N*T),base=Math.max(0,Math.min(N,Math.floor(P*N+1e-9)));
  let R;
  if(mode==="random"){
    /* Randomized split: each item's share correct varies around the section's overall share, then counts are adjusted so the totals match the actual scores exactly. */
    const rnd=seededRng(seedKey);
    items.forEach(it=>{const z=(rnd()+rnd()+rnd()-1.5)*0.36;it.c=Math.max(0,Math.min(N,Math.round(Math.max(0.02,Math.min(0.98,P+z))*N)))});
    R=X.sum-items.reduce((a,it)=>a+it.c*it.p,0);
    for(let k=0;k<200000&&Math.abs(R)>1e-9;k++){
      const it=items[Math.floor(rnd()*items.length)];
      if(R>0&&it.c<N&&it.p<=R+1e-9){it.c++;R-=it.p}
      else if(R<0&&it.c>0&&it.p<=-R+1e-9){it.c--;R+=it.p}
      else if(!items.some(x=>R>0?x.c<N&&x.p<=R+1e-9:x.c>0&&x.p<=-R+1e-9))break;
    }
  }else{
    items.forEach(it=>it.c=base);R=X.sum-items.reduce((a,it)=>a+it.c*it.p,0);
    for(const it of items){if(R<it.p-1e-9)continue;if(it.c<N){it.c++;R-=it.p}}
  }
  items.forEach((it,i)=>{it.no=i+1;it.w=N-it.c;it.pv=it.c/N});
  return{items,diff:R};
}
function kr21(parts,X){
  const K=parts.reduce((a,x)=>a+x.n,0);if(K<2||!(X.varc>0))return null;
  const f=K/X.T,M=X.mean*f,V=X.varc*f*f;return{v:(K/(K-1))*(1-M*(K-M)/(K*V)),approx:parts.some(x=>x.p!==1)};
}
function renderExamCard(c,sec){
  const el=$("#exCard");if(!el)return;
  if(!c.tasks.length){el.innerHTML=`<h2>Exam analysis</h2><p class="hint">Add assessment tasks first.</p>`;return}
  let t=c.tasks.find(x=>x.id===view.exTask);
  if(!t)t=c.tasks.find(x=>/exam|prelim|midterm|final/i.test(x.name))||c.tasks[0];
  const all=view.exScope==="all",secs=all?c.sections:[sec];
  const T=num(t.total);
  let parts=Array.isArray(t.parts)&&t.parts.length?t.parts:(T>0&&Number.isInteger(T)?[{n:T,p:1}]:[{n:1,p:1}]);
  const isDefault=!(Array.isArray(t.parts)&&t.parts.length);
  el.innerHTML=`<h2>Exam analysis</h2>
    <div class="exctl"><label class="f">Exam<select id="exTask">${c.tasks.map(x=>`<option value="${x.id}" ${x.id===t.id?"selected":""}>${esc(taskLabel(c,x))} (/${esc(x.total)})</option>`).join("")}</select></label>
      <label class="f">Spread<select id="exMode"><option value="random" ${view.exMode!=="even"?"selected":""}>Randomized</option><option value="even" ${view.exMode==="even"?"selected":""}>Even</option></select></label>
      <label class="f">Scope<select id="exScope"><option value="sec" ${all?"":"selected"}>${esc(sec.name)}</option><option value="all" ${all?"selected":""}>All sections</option></select></label>
      <span class="grow"></span><button id="exCsv">Export CSV</button></div>
    <div><p class="hint" style="margin-bottom:6px"><b>Exam parts</b>: number of items and points per item${isDefault?" (assumed until you change it)":""}. Saved with the task.</p>
      <div class="parts" id="exParts">${parts.map((x,i)=>`<div class="prow"><input data-pn="${i}" inputmode="numeric" value="${x.n}" aria-label="Number of items"> items × <input data-pp="${i}" inputmode="decimal" value="${x.p}" aria-label="Points per item"> point${x.p===1?"":"s"} each ${parts.length>1?`<button class="rm" data-pr="${i}" title="Remove part">×</button>`:""}</div>`).join("")}</div>
      <div class="prow" style="margin-top:6px"><button id="exAdd">+ Add part</button><span id="exCheck"></span></div></div>
    <div id="exOut"></div>`;
  const out=$("#exOut");
  const readParts=()=>{const ps=[];el.querySelectorAll("[data-pn]").forEach(inp=>{const i=+inp.dataset.pn;const n=num(inp.value),pp=num(el.querySelector(`[data-pp="${i}"]`).value);ps.push({n,p:pp})});return ps};
  const draw=()=>{
    const ps=readParts(),valid=ps.every(x=>Number.isInteger(x.n)&&x.n>0&&x.p>0),tot=valid?ps.reduce((a,x)=>a+x.n*x.p,0):NaN;
    const ck=$("#exCheck");
    if(!valid){ck.className="badline";ck.textContent="Enter whole numbers of items and points above 0.";out.innerHTML="";return}
    if(!(T>0)){ck.className="badline";ck.textContent="Set this task's total points in Course setup first.";out.innerHTML="";return}
    if(Math.abs(tot-T)>1e-9){ck.className="badline";ck.textContent=`Parts add up to ${pc(tot)} points, but ${taskLabel(c,t)} is out of ${T}. Adjust the parts so they match.`;out.innerHTML="";return}
    ck.className="okline";ck.textContent=`= ${pc(tot)} points, matches the total of ${T} ✓`;
    const X=examStats(t,secs);
    if(!X.N){out.innerHTML=`<p class="hint">No students have a score for ${esc(taskLabel(c,t))} ${all?"in any section":"in "+esc(sec.name)} yet.</p>`;return}
    const mode=view.exMode==="even"?"even":"random";
    const {items,diff}=estimateItems(ps,X,mode,[t.id,all?"all":sec.id,partsText(ps),[...X.S].sort((a,b)=>a-b).join(",")].join("|")),kr=kr21(ps,X),totC=items.reduce((a,it)=>a+it.c,0),totW=items.reduce((a,it)=>a+it.w,0),earned=items.reduce((a,it)=>a+it.c*it.p,0);
    const avgP=items.reduce((a,it)=>a+it.pv*it.p,0)/T;
    const interp=`The ${esc(taskLabel(c,t))} was of ${pLevel(X.mps/100).toLowerCase()} overall difficulty (MPS ${fmt(X.mps)}%, ${mastery(X.mps).toLowerCase()})`+
      `${X.D>=0.3?" and separated high and low performers well":X.D>=0.2?", with fair separation between high and low performers":", but did not separate high and low performers well"} (D = ${fmt(X.D)}). `+
      `${X.passN} of ${X.N} students (${fmt(X.passN/X.N*100,1)}%) reached 60% of the points. `+
      (X.mps<75?`Since the MPS is below the 75% mastery level, the topics covered need reinforcement${/final/i.test(t.name)?"":" before the next major exam"}.`:`Most students showed mastery of the topics covered.`)+
      (kr?` Reliability is ${rLevel(kr.v).toLowerCase()} (KR-21 = ${fmt(kr.v)}${kr.approx?", approximate for mixed point values":""}).`:"");
    const perSec=all&&c.sections.length>1?c.sections.map(s=>[s,examStats(t,[s])]):null;
    const tone=k=>k==="ok"?"st-pass":k==="mid"?"st-rem":k==="bad"?"st-fail":"st-inc",pr=X.passN/X.N*100;
    const cards=[["Average score",`${fmt(X.mean,1)} / ${pc(T)}`,mastery(X.mps),X.mps>=75?"ok":X.mps>=50?"mid":"bad",`MPS ${fmt(X.mps)}%`],
      ["Passed",`${X.passN} of ${X.N}`,`${fmt(pr,0)}%`,pr>=75?"ok":pr>=50?"mid":"bad","At least 60% of the points"],
      ["Highest · Lowest",`${pc(X.hi)} · ${pc(X.lo)}`,X.sd/T>0.2?"Wide spread":X.sd/T>0.1?"Moderate spread":"Close together","",`Standard deviation ${fmt(X.sd)}`],
      ["Discrimination",fmt(X.D),dLevel(X.D),X.D>=0.3?"ok":X.D>=0.2?"mid":"bad","How well it separates high and low scorers"],
      ["Reliability (KR-21)",kr?fmt(kr.v):"–",kr?rLevel(kr.v):"Not enough data",kr?(kr.v>=0.8?"ok":kr.v>=0.7?"mid":"bad"):"",kr&&kr.approx?"Approximate (mixed points)":"How consistent the scores are"]];
    out.innerHTML=`<div class="exglance">${cards.map(([l,v,tag,k,n])=>`<div class="rtile"><span>${l}</span><b style="font-size:24px">${v}</b><em class="pill ${tone(k)}">${tag}</em><small>${n}</small></div>`).join("")}</div>
      <p class="hint" style="margin:0"><b style="color:var(--ink)">In short:</b> ${interp}</p>
      <details class="exfull" id="exFull" ${view.exFull===false?"":"open"}><summary>Item table, summary and score distribution</summary>
      <div class="two" style="align-items:start">
      <div style="display:flex;flex-direction:column;gap:10px;min-width:0">
        <h2 style="font-size:16px">Item table · ${esc(taskLabel(c,t))} · ${all?"All sections":esc(sec.name)}</h2>
        <p class="estnote">${mode==="random"?"<b>Randomized estimate.</b> The correct and wrong counts per item are randomly distributed based only on the students' total scores for this assessment. The totals match the actual scores, but the counts for each item are not actual results and do not show which specific items were difficult.":"<b>Even estimate.</b> The correct answers from the students' total scores are spread evenly across items. This shows overall performance, not which specific items were difficult."}</p>
        <div class="tw" style="max-height:520px;overflow:auto"><table><thead><tr><th>Item No.</th><th>Item points</th><th>No. correct${mode==="random"?"*":""}</th><th>No. wrong${mode==="random"?"*":""}</th><th>Difficulty (p)</th><th class="l">Level</th></tr></thead><tbody>
          ${items.map(it=>`<tr><td class="num">${it.no}</td><td class="num">${pc(it.p)}</td><td class="num">${it.c}</td><td class="num">${it.w}</td><td class="num">${fmt(it.pv)}</td><td class="l sm">${pLevel(it.pv)}</td></tr>`).join("")}
          <tr><td class="l"><b>Total</b></td><td class="num"><b>${pc(T)}</b></td><td class="num"><b>${totC}</b></td><td class="num"><b>${totW}</b></td><td class="num"><b>${fmt(avgP)}</b></td><td class="l sm"><b>${pLevel(avgP)}</b></td></tr>
        </tbody></table></div>
        <p class="sm">${mode==="random"?"*Randomized from total scores. ":""}Every row: correct + wrong = ${X.N} students who took the exam. Points from correct answers = ${pc(earned)}${Math.abs(diff)>1e-9?`, ${pc(diff)} point${Math.abs(diff)===1?"":"s"} short of`:", equal to"} the students' total score of ${pc(X.sum)}${Math.abs(diff)>1e-9?" because of partial credit or whole-number rounding":""}.</p>
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;min-width:0">
        <h2 style="font-size:16px">Exam summary</h2>
        <div class="tw"><table><tbody>
          <tr><td class="l">Students who took it</td><td class="num">${X.N}</td><td class="l sm">${all?"All sections":esc(sec.name)}, excluding blanks and DRP</td></tr>
          <tr><td class="l">Mean score</td><td class="num">${fmt(X.mean)} / ${pc(T)}</td><td></td></tr>
          <tr><td class="l">Mean Percentage Score</td><td class="num">${fmt(X.mps)}%</td><td class="l sm"><b>${mastery(X.mps)}</b></td></tr>
          <tr><td class="l">Standard deviation</td><td class="num">${fmt(X.sd)}</td><td class="l sm">${X.sd/T>0.2?"Wide spread of scores":X.sd/T>0.1?"Moderate spread":"Scores are close together"}</td></tr>
          <tr><td class="l">Highest / Lowest</td><td class="num">${pc(X.hi)} / ${pc(X.lo)}</td><td></td></tr>
          <tr><td class="l">Passing rate (≥ 60%)</td><td class="num">${X.passN} of ${X.N}</td><td class="l sm">${fmt(X.passN/X.N*100,1)}%</td></tr>
          <tr><td class="l">Upper 27% (${X.g})</td><td class="num">${fmt(X.up*100,0)}%</td><td class="l sm">average share of points</td></tr>
          <tr><td class="l">Lower 27% (${X.g})</td><td class="num">${fmt(X.low*100,0)}%</td><td class="l sm">average share of points</td></tr>
          <tr><td class="l">Discrimination (D)</td><td class="num">${fmt(X.D)}</td><td class="l sm"><b>${dLevel(X.D)}</b></td></tr>
          <tr><td class="l">Reliability (KR-21)</td><td class="num">${kr?fmt(kr.v):"–"}</td><td class="l sm">${kr?`<b>${rLevel(kr.v)}</b>${kr.approx?" · approximate (mixed points)":""}`:"Needs 2+ items and varied scores"}</td></tr>
        </tbody></table></div>
        <h2 style="font-size:15px">Score distribution</h2>
        <div class="dist">${X.bins.map((n,i)=>`<div class="dr" style="grid-template-columns:70px minmax(0,1fr) 34px"><span>${X.binLbl[i]}</span><div class="track"><div class="fill" style="width:${n/Math.max(1,...X.bins)*100}%"></div></div><span>${n}</span></div>`).join("")}</div>
        <p class="hint"><b>Interpretation.</b> ${interp}</p>
      </div></div>
      ${perSec?`<h2 style="font-size:16px;margin-top:6px">Per section</h2><div class="tw"><table><thead><tr><th class="l">Measure</th>${perSec.map(([s])=>`<th>${esc(s.name)}</th>`).join("")}</tr></thead><tbody>
        ${[["Took the exam",x=>x.N],["Mean",x=>fmt(x.mean)],["MPS",x=>fmt(x.mps)+"%"],["Mastery",x=>mastery(x.mps)],["Passing rate",x=>fmt(x.passN/x.N*100,1)+"%"],["Discrimination (D)",x=>fmt(x.D)],["KR-21",x=>{const k=kr21(ps,x);return k?fmt(k.v):"–"}]]
          .map(([l,f])=>`<tr><td class="l">${l}</td>${perSec.map(([,x])=>`<td class="num">${x.N?f(x):"–"}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`:""}</details>`;
    $("#exFull").ontoggle=e=>{view.exFull=e.target.open;saveView()};
    $("#exCsv").onclick=()=>downloadCSV([
      [`Item analysis: ${taskLabel(c,t)}`,all?"All sections":sec.name],
      [mode==="random"?"Note: Randomized estimate. Correct and wrong counts per item are randomly distributed based only on the students' total scores for this assessment. Totals match the actual scores, but per-item counts are not actual results.":"Note: Even estimate. Correct answers from the students' total scores are spread evenly across items. Per-item counts are not actual results."],[],
      ["Item No.","Item points",mode==="random"?"No. correct (randomized)":"No. correct (estimated)",mode==="random"?"No. wrong (randomized)":"No. wrong (estimated)","Difficulty (p)","Level"],
      ...items.map(it=>[it.no,pc(it.p),it.c,it.w,fmt(it.pv),pLevel(it.pv)]),["Total",pc(T),totC,totW,fmt(avgP),pLevel(avgP)],[],
      ["Students who took it",X.N],["Mean score",fmt(X.mean)],["MPS (%)",fmt(X.mps)],["Mastery",mastery(X.mps)],["Standard deviation",fmt(X.sd)],["Highest",pc(X.hi)],["Lowest",pc(X.lo)],
      ["Passing rate (%)",fmt(X.passN/X.N*100,1)],["Upper 27% (%)",fmt(X.up*100,1)],["Lower 27% (%)",fmt(X.low*100,1)],["Discrimination (D)",fmt(X.D),dLevel(X.D)],["KR-21",kr?fmt(kr.v):"",kr?rLevel(kr.v):""],[],
      ["Interpretation",interp.replace(/<[^>]+>/g,"")]],`${c.code||"course"}_${all?"all-sections":sec.name}_${taskLabel(c,t)}_item_analysis`);
  };
  const save=()=>{const ps=readParts();if(ps.every(x=>Number.isInteger(x.n)&&x.n>0&&x.p>0)){t.parts=ps;dirty(c)}};
  el.querySelectorAll("[data-pn],[data-pp]").forEach(inp=>inp.oninput=()=>{draw();save()});
  el.querySelectorAll("[data-pr]").forEach(b=>b.onclick=()=>{const ps=readParts();ps.splice(+b.dataset.pr,1);t.parts=ps;dirty(c);renderExamCard(c,sec)});
  $("#exAdd").onclick=()=>{const ps=readParts();ps.push({n:1,p:1});t.parts=ps;dirty(c);renderExamCard(c,sec)};
  $("#exTask").onchange=e=>{view.exTask=e.target.value;saveView();renderExamCard(c,sec)};
  $("#exScope").onchange=e=>{view.exScope=e.target.value;saveView();renderExamCard(c,sec)};
  $("#exMode").onchange=e=>{view.exMode=e.target.value;saveView();renderExamCard(c,sec)};
  draw();
}
