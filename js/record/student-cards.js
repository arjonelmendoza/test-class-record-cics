/* ---------- student cards (phones) ---------- */
const NARROW=window.matchMedia?matchMedia("(max-width:700px)"):{matches:false};
const cardsMode=()=>view.recView==="cards"||(view.recView!=="table"&&NARROW.matches);
try{NARROW.addEventListener("change",()=>{if(view.recView||!cur()||view.page||view.tab!=="record"||!$("#main")||inAdmin())return;const a=document.activeElement;if(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))return;renderMain()})}catch(e){}
function cardsHTML(c,sec){
  const given=c.tasks.filter(t=>isGiven(sec,t));
  return`<div class="scards" id="recList">${sec.students.map(st=>{
    const hid=view.filter==="active"&&isDrp(st)||view.filter==="drp"&&!isDrp(st)?"hidden":"";
    const head=(k,big,small)=>`<div class="ct"><div><div class="nm">${esc(st.name||"(no name)")}</div><div class="sr">${esc(st.sr)}</div></div><div class="gbadge ${k}"><b>${big}</b><span>${small}</span></div></div>`;
    if(isDrp(st))return`<button class="stcard drp" data-card="${st.id}" data-st="${st.id}" ${hid}>${head("","DRP","dropped")}</button>`;
    const r=calc(c,st),m=midOf(c,sec,st);let big="–",small="no grade yet",k="";
    if(r.complete){big=r.eq;small=`Final ${r.final}%`;k=gradeCls(r.final)}
    else if(r.bad){big="Check";small="invalid score";k="g-fail"}
    else if(m&&m.status==="ok"){big=m.eq;small=`Midterm ${m.grade}%`;k=gradeCls(m.grade)}
    else if(m&&m.status==="INC"){big="INC";small="midterm";k="g-inc"}
    const al=alertsOf(c,st,r,sec)[0],done=given.filter(t=>num(st.scores?.[t.id])!==null).length;
    return`<button class="stcard ${k}" data-card="${st.id}" data-st="${st.id}" ${hid}>${head(k,esc(big),esc(small))}
      <div class="meta"><span>Scores <b>${done} of ${given.length}</b> given tasks</span><span>Highest possible <b>${r.complete?"–":`${r.hi}% · ${equiv(r.hi)}`}</b></span></div>
      ${al?`<div class="al ${al[1]}"><b>${esc(al[0])}.</b> ${esc(al[2])}</div>`:""}</button>`;
  }).join("")}</div>
  <p class="sm">Tap a student to see their details and the scores they need. Use <b>Encode scores</b> to enter a task's scores, or switch to the table in <b>View</b>.</p>
  <div class="recbottom"><button id="cardSlip">Grade slips</button><button class="primary" id="cardEnc">Encode scores</button></div>`;
}
