/* ---------- results: one page ---------- */
function cqiActs(c,x,ts){
  const rows=ts.filter(s=>s.t.iloId===x.i.id&&s.n>0).sort((a,b)=>a.passRate-b.passRate);
  const low=rows[0],high=rows[rows.length-1],gap=x.target-x.pct,notAtt=x.n-x.att,acts=[];
  if(low&&low.passRate<50)acts.push(`Hold a review or re-teach the topics assessed in <b>${esc(taskLabel(c,low.t))}</b>, where only ${low.passN} of ${low.n} students passed (${fmt(low.passRate,1)}%).`);
  if(rows.length>1&&high.passRate-low.passRate>=20)acts.push(`Check whether <b>${esc(taskLabel(c,low.t))}</b> matches the difficulty of the other ${esc(x.i.code)} tasks. ${esc(taskLabel(c,high.t))} had ${fmt(high.passRate,1)}% passing.`);
  const miss=rows.reduce((a,s)=>a+(s.given?s.blanks:0),0);if(miss)acts.push(`Encode or follow up on ${miss} blank score${miss===1?"":"s"} in given ${esc(x.i.code)} tasks. Attainment is based only on the scores entered.`);
  acts.push(gap<=10?`The class is ${fmt(gap,1)} points below the ${x.target}% target. Targeted reinforcement for the ${notAtt} student${notAtt===1?"":"s"} who did not attain it may be enough.`:`The class is ${fmt(gap,1)} points below the ${x.target}% target. Add practice activities aligned to ${esc(x.i.code)} and revisit how it is taught.`);
  return{acts,rows};
}
function scopeSection(c,secs){
  if(secs.length===1)return secs[0];
  const given={};secs.forEach(s=>Object.keys(s.given||{}).forEach(k=>given[k]=true));
  return{id:"all",name:"All sections",students:secs.flatMap(s=>s.students),given};
}
function renderResults(c){
  const tc=$("#tabc");
  if(!c.sections.length){tc.innerHTML=`<div class="empty"><p>Add a section first.</p></div>`;return}
  let sc=view.resScope;if(sc!=="all"&&!c.sections.some(s=>s.id===sc))sc=curSection(c)?.id||c.sections[0].id;
  const secs=sc==="all"?c.sections:c.sections.filter(s=>s.id===sc),P=scopeSection(c,secs),one=secs.length===1?secs[0]:null;
  const auto=secs.some(s=>c.tasks.some(t=>!isGiven(s,t)))?"mid":"final",basis=view.resBasis==="mid"||view.resBasis==="final"?view.resBasis:auto;
  const S=[];secs.forEach(sec=>activeOf(sec).forEach(st=>{const r=calc(c,st);let g=null;
    if(basis==="mid"){const m=midOf(c,sec,st);if(m&&m.status==="ok")g=m.grade}else if(r.complete)g=r.final;
    S.push({st,sec,r,g,K:alertKind(c,st,sec)})}));
  const N=S.length,G=S.filter(x=>x.g!==null),n75=G.filter(x=>x.g>=75).length,nRem=G.filter(x=>x.g>=70&&x.g<75).length,nLow=G.filter(x=>x.g<70).length,nInc=N-G.length;
  const avg=G.length?G.reduce((a,x)=>a+x.g,0)/G.length:null,drp=secs.reduce((a,s)=>a+s.students.length-activeOf(s).length,0);
  const cannot=S.filter(x=>x.K.al.some(a=>a[0]==="Cannot pass")).length;
  const sentence=!N?"No active students yet.":!G.length?`No ${basis==="mid"?"midterm":"final"} grades yet. ${nInc} student${nInc===1?" is":"s are"} incomplete.`:
    `<b>${n75} of ${N} students are at 75 or higher.</b> <span class="muted">${[nRem?`${nRem} in the REM range (70–74).`:"",nLow?`${nLow} below 70${cannot?`; ${cannot} can no longer reach 75`:""}.`:"",nInc?`${nInc} incomplete because of blank or missing scores.`:""].filter(Boolean).join(" ")}</span>`;
  const seg=(n,col)=>n&&N?`<span style="width:${n/N*100}%;background:${col}"></span>`:"";
  const dist=SCALE.map(([lo,e])=>[e,G.filter(x=>equiv(x.g)===e).length]),mx=Math.max(1,...dist.map(d=>d[1]));
  const sev=x=>AL_TYPES.findIndex(t=>t[0]===x.K.top[0]);
  const FU=S.filter(x=>x.K.al.length).sort((a,b)=>sev(a)-sev(b)||a.st.name.localeCompare(b.st.name));
  const {ilos}=iloStats(c,P),ts=taskStats(c,P);
  const nm=ilos.filter(x=>x.result==="Not met").length;
  const iloCard=x=>{const col=x.result==="Met"?"var(--pass)":x.result==="Not met"?"var(--fail)":"var(--inc)";const cq=x.result==="Not met"?cqiActs(c,x,ts):null;
    return`<article class="ilocard ${x.result==="Not met"?"nm":""}"><div class="ich"><b>${esc(x.i.code)}</b><span class="pill ${x.result==="Met"?"st-pass":x.result==="Not met"?"st-fail":"st-inc"}">${x.result}</span><b class="num" style="margin-left:auto;font-size:19px;color:${col}">${x.pct===null?"–":fmt(x.pct,0)+"%"}</b></div>
      <div class="sm ell">${esc(x.i.desc||"")}</div>
      <div class="ibar"><span style="width:${x.pct||0}%;background:${col}"></span><i style="left:${Math.min(100,x.target)}%" title="Target ${x.target}%"></i></div>
      <div class="sm" style="display:flex;justify-content:space-between"><span>${x.n?`${x.att} of ${x.n} attained · passing level ${x.pass}`:"Not assessed yet"}</span><span>target ${x.target}%</span></div>
      <div class="chips">${x.tasks.map(t=>`<span class="tchip">${esc(t.name)}${t.grp?` (${esc(iloCode(c,t.iloId))})`:""}</span>`).join("")||`<span class="sm">No aligned tasks</span>`}</div>
      ${cq?`<div class="cqibox"><b>Suggested CQI actions</b><ol>${cq.acts.map(a=>`<li>${a}</li>`).join("")}</ol><div class="tools"><button data-cqicopy="${x.i.id}">Copy for CQI report</button></div></div>`:""}</article>`};
  const nav=[["rg","At a glance"],["rd","Grade distribution"],["rf","Students to follow up",FU.length,"warn"],["ri","ILO attainment and CQI",nm,"fail"],["rt","Task results"]];
  tc.innerHTML=`<div class="resbar"><b class="sm" style="color:var(--ink)">Showing</b>
      <div class="seg" role="group" aria-label="Section">${c.sections.length>1?`<button data-rsc="all" class="${sc==="all"?"on":""}">All sections</button>`:""}${c.sections.map(s=>`<button data-rsc="${s.id}" class="${sc===s.id?"on":""}">${esc(s.name)}</button>`).join("")}</div>
      <label class="sm" style="display:flex;gap:8px;align-items:center">based on<select id="resBasis" style="width:auto"><option value="mid" ${basis==="mid"?"selected":""}>Midterm grades${auto==="mid"?" (so far)":""}</option><option value="final" ${basis==="final"?"selected":""}>Final grades</option></select></label>
      <span class="grow"></span>${one?`<button id="resExp">Export class record</button>`:""}</div>
    <div class="reslay"><nav class="resnav" aria-label="On this page"><div class="mhead">On this page</div>${nav.map(([id,l,n,k])=>`<button data-jump2="${id}">${l}${n?` <span class="pill st-${k==="fail"?"fail":"rem"}" style="font-size:11px;padding:0 7px">${n}</span>`:""}</button>`).join("")}</nav>
    <div class="resmain">
      <section class="card" id="rg"><h2>At a glance <span class="sm" style="font-family:var(--body);font-weight:400">· ${N} active student${N===1?"":"s"}${drp?` · ${drp} dropped`:""} · ${basis==="mid"?"midterm":"final"} grades</span></h2>
        <div class="restiles">${[["75 and up",n75,"on track","st-pass"],["REM 70–74",nRem,"can take removals","st-rem"],["Below 70",nLow,nLow&&cannot?`${Math.min(cannot,nLow)} can't reach 75`:"",'st-fail'],["INC",nInc,"blank or missing scores","st-inc"]].map(([l,n,s,k])=>`<div class="rtile ${k}"><span>${l}</span><b>${n}</b><small>${s}</small></div>`).join("")}
          <div class="rtile"><span>Class average</span><b>${avg===null?"–":fmt(avg,1)}</b><small>${avg===null?"":`${basis==="mid"?"midterm":"final"}, ${equiv(gRound(avg))}`}</small></div></div>
        <div class="sbar" style="height:14px;border-radius:7px" role="img" aria-label="${n75} at 75 and up, ${nRem} REM, ${nLow} below 70, ${nInc} incomplete">${seg(n75,"var(--pass)")}${seg(nRem,"var(--warn)")}${seg(nLow,"var(--fail)")}${seg(nInc,"var(--line)")}</div>
        <p style="margin:0;font-size:13.5px">${sentence}</p></section>
      <div class="two" style="align-items:start">
        <section class="card" id="rd"><h2>Grade distribution</h2>
          <div class="vdist">${dist.map(([e,n])=>`<div><span class="num">${n||""}</span><i style="height:${n/mx*130}px;background:${e==="5.00"?"var(--fail)":e==="REM"?"var(--warn)":"var(--pass)"}"></i><small class="num">${e}</small></div>`).join("")}</div>
          <p class="hint">${G.length} of ${N} students have a ${basis==="mid"?"midterm":"final"} grade.</p></section>
        <section class="card" id="rf"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><h2 style="margin-right:auto">Students to follow up</h2><button id="arOpen">Academic risk report</button></div>
          ${FU.length?`<div class="fulist">${FU.slice(0,view.fuAll?999:8).map(x=>{const d=x.K.al.find(a=>a[0]===x.K.top[0]);const miss=x.K.al.some(a=>a[0]==="No score yet")?c.tasks.find(t=>isGiven(x.sec,t)&&num(x.st.scores?.[t.id])===null):null;
            return`<div class="furow" style="box-shadow:inset 3px 0 0 var(--${x.K.top[1]==="inc"?"inc":x.K.top[1]})">${alIcon(x.K.top,x.K.al.length)}<div><b>${esc(x.st.name||"(no name)")}</b><div class="sm">${secs.length>1?esc(x.sec.name)+" · ":""}${d?esc(d[2]):esc(x.K.top[3])}</div></div>
              ${miss?`<button data-fuenc="${x.sec.id}|${miss.id}">Encode</button>`:`<button data-fuslip="${x.sec.id}|${x.st.id}">Grade slip</button>`}<button data-fudet="${x.sec.id}|${x.st.id}">Details</button></div>`}).join("")}</div>
            ${FU.length>8?`<button class="link" id="fuMore">${view.fuAll?"Show fewer":`Show all ${FU.length}`}</button>`:""}`:`<p class="hint">No alerts. Every active student is on track.</p>`}</section>
      </div>
      <section class="card" id="ri"><div style="display:flex;gap:6px 12px;align-items:baseline;flex-wrap:wrap"><h2>ILO attainment and CQI</h2><span class="sm">The line on each bar is the target. An ILO is met when the share of students who attained it reaches the line.</span></div>
        ${ilos.length?`<div class="ilogrid">${ilos.map(iloCard).join("")}</div>`:`<p class="hint">Add ILOs in Course setup.</p>`}
        ${one&&ilos.length&&activeOf(one).length?`<details class="ilostu"><summary>ILO results per student</summary><div class="tw"><table class="rec"><thead><tr><th class="sticky c0">#</th><th class="sticky c1 l">SR-Code</th><th class="sticky c2 l">Name</th>${ilos.map(x=>`<th>${esc(x.i.code)}<div class="tm">pass ${x.pass}</div></th>`).join("")}</tr></thead><tbody>
          ${S.map(({st,r},n)=>`<tr><td class="sticky c0">${n+1}</td><td class="sticky c1 l num">${esc(st.sr)}</td><td class="sticky c2 l">${esc(st.name)}</td>${ilos.map(x=>{const v=r.iloS[x.i.id];if(v===undefined)return`<td class="sm">–</td>`;const ok=gRound(v)>=x.pass;return`<td class="att ${ok?"cell-ok":"cell-no"}">${fmt(v)} <span class="${ok?"ok":"no"}">${ok?"✓":"✗"}</span></td>`}).join("")}</tr>`).join("")}
        </tbody></table></div></details>`:""}</section>
      <section class="card" id="rt"><h2>Task results</h2><p class="hint">Passing means at least 60% of the points (a transmuted grade of 75). Blank scores are not counted.</p>
        <div class="trlist">${ts.map(s=>{const k=!s.n?"inc":s.passRate<50?"fail":s.passRate<75?"warn":"pass";const flags=[];
          if(!s.n)flags.push(["st-inc",s.given?"No scores yet":"Not yet given"]);else if(s.passRate<50)flags.push(["st-fail",`Hard: ${s.passN} of ${s.n} passed`]);else if(s.passRate>=90)flags.push(["st-pass","Most passed"]);
          if(s.given&&s.blanks)flags.push(["st-rem",`${s.blanks} blank`]);if(s.bad)flags.push(["st-fail",`${s.bad} invalid`]);
          return`<div class="trrow"><div><b>${esc(taskLabel(c,s.t))}</b><div class="sm num">${esc(iloCode(c,s.t.iloId))} · ${wFmt(s.t.weight)}% · /${esc(s.t.total)}${s.n?` · avg ${fmt(s.avg/s.T*100,0)}%`:""}</div></div>
            <div class="ibar"><span style="width:${s.n?s.passRate:0}%;background:var(--${k==="inc"?"line":k==="warn"?"warn":k})"></span></div><b class="num" style="text-align:right">${s.n?fmt(s.passRate,0)+"%":"–"}</b>
            <div class="chips">${flags.map(([cl,t])=>`<span class="pill ${cl}" style="font-size:11.5px">${t}</span>`).join("")}</div></div>`}).join("")}</div></section>
    </div></div>`;
  tc.querySelectorAll("[data-rsc]").forEach(b=>b.onclick=()=>{view.resScope=b.dataset.rsc;if(b.dataset.rsc!=="all")view.sectionId=b.dataset.rsc;saveView();renderResults(c)});
  $("#resBasis").onchange=e=>{view.resBasis=e.target.value;saveView();renderResults(c)};
  if($("#resExp"))$("#resExp").onclick=()=>openExport(c,one);
  tc.querySelectorAll("[data-jump2]").forEach(b=>b.onclick=()=>$("#"+b.dataset.jump2).scrollIntoView({behavior:"smooth",block:"start"}));
  const ss=v=>{const [a,b]=v.split("|");return[c.sections.find(s=>s.id===a),b]};
  tc.querySelectorAll("[data-fuenc]").forEach(b=>b.onclick=()=>{const [sec,t]=ss(b.dataset.fuenc);view.sectionId=sec.id;saveView();openFocus(c,sec,t)});
  if($("#arOpen"))$("#arOpen").onclick=()=>{const rt=templates.find(isRiskTpl);if(rt){view.formTpl=rt.id;saveView();openForms(c,one||curSection(c)||c.sections[0])}else{toast("Upload your Academic Risk Monitoring Excel template first (Upload template).");view.formTpl=null;openForms(c,one||curSection(c)||c.sections[0])}};
  tc.querySelectorAll("[data-fuslip]").forEach(b=>b.onclick=()=>{const [sec,id]=ss(b.dataset.fuslip);openSlips(c,sec,id)});
  tc.querySelectorAll("[data-fudet]").forEach(b=>b.onclick=()=>{const [sec,id]=ss(b.dataset.fudet);openStudent=id;goTab("record",sec.id);setTimeout(()=>$("#panel")?.scrollIntoView({behavior:"smooth",block:"nearest"}),50)});
  if($("#fuMore"))$("#fuMore").onclick=()=>{view.fuAll=!view.fuAll;saveView();renderResults(c)};
  tc.querySelectorAll("[data-cqicopy]").forEach(b=>b.onclick=()=>{const x=ilos.find(y=>y.i.id===b.dataset.cqicopy),cq=cqiActs(c,x,ts);
    const txt=`${x.i.code}: ${x.i.desc||""}\nAttainment: ${x.att} of ${x.n} students (${fmt(x.pct,1)}%), target ${x.target}%. Not met.\nScope: ${secs.map(s=>s.name).join(", ")}\nSuggested actions:\n${cq.acts.map((a,i)=>`${i+1}. ${a.replace(/<[^>]+>/g,"")}`).join("\n")}`;
    try{navigator.clipboard.writeText(txt).then(()=>toast("Copied. Paste it into your CQI report."),()=>toast("Copy failed. Select the text and copy it."))}catch(e){toast("Copy failed.")}});
}
