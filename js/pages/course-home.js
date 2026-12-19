/* ---------- overview ---------- */
const dShort=t=>new Date(t).toLocaleDateString("en-US",{month:"short",day:"numeric"});
function renderOverview(c){
  const tc=$("#tabc"),A=[];
  if(c.tasks.length&&!weightOk(c))A.push(["var(--fail)",`Task weights add up to ${pc(weightSum(c))}%. Final grades appear only when they total 100%.`,"Fix weights",()=>goTab("setup")]);
  const cannot={};let blankTot=0;
  c.sections.forEach(sec=>{
    const act=activeOf(sec);
    const bl=c.tasks.filter(t=>isGiven(sec,t)).map(t=>[t,act.filter(st=>num(st.scores?.[t.id])===null).length]).filter(x=>x[1]);
    if(bl.length){const go=t=>()=>{view.sectionId=sec.id;saveView();openFocus(c,sec,t.id)};
      A.push(["var(--warn)",`<b>${esc(sec.name)}</b> <span class="atm">· ${bl.length} given task${bl.length===1?" has":"s have"} blank scores</span>`,"Encode blanks",go(bl[0][0]),bl.map(([t,b])=>[taskLabel(c,t),b,go(t)])]);
      blankTot+=bl.reduce((a,x)=>a+x[1],0)}
    let bad=0;act.forEach(st=>{const r=calc(c,st);if(r.bad)bad++;else if(!r.complete&&r.hi<75&&c.tasks.length)cannot[sec.id]=(cannot[sec.id]||0)+1});
    const ov=act.filter(st=>attOver(c,sec,st));if(ov.length)A.push(["var(--fail)",`<b>${esc(sec.name)}</b>: ${ov.length} student${ov.length===1?" is":"s are"} over the absence limit (${fmt(attLimit(c),1)} hours of unexcused absence): ${ov.slice(0,3).map(st=>esc(st.name)).join("; ")}${ov.length>3?"…":""}.`,"Attendance",()=>{view.attView="sum";goTab("attend",sec.id)}]);
    if(bad)A.push(["var(--fail)",`<b>${esc(sec.name)}</b>: ${bad} student${bad===1?" has":"s have"} an invalid score (not a number, or higher than the total).`,"Review",()=>goTab("record",sec.id)]);
  });
  const cn=Object.entries(cannot);
  if(cn.length){const tot=cn.reduce((a,x)=>a+x[1],0),top=cn.sort((a,b)=>b[1]-a[1])[0][0];
    A.push(["var(--fail)",`${tot} student${tot===1?"":"s"} can no longer reach 75 (${cn.map(([id,n])=>`${esc(c.sections.find(s=>s.id===id).name)}: ${n}`).join(", ")}). Talk with them about REM or other options.`,"See list",()=>{view.resScope=top;goTab("results",top)}])}
  const wg=c.sections.filter(s=>c.tasks.some(t=>isGiven(s,t))),lk=wg.filter(s=>s.midLock);
  if(lk.length&&lk.length<wg.length){const un=wg.filter(s=>!s.midLock);A.push(["var(--muted)",`Midterm grades are locked in ${lk.length} of ${wg.length} sections. Not locked yet: ${un.map(s=>esc(s.name)).join(", ")}.`,"Open",()=>goTab("record",un[0].id)])}
  const rank=col=>col==="var(--fail)"?0:col==="var(--warn)"?1:2;A.sort((a,b)=>rank(a[0])-rank(b[0]));
  const SH=8;
  const cards=c.sections.map(sec=>{
    const act=activeOf(sec),drp=sec.students.length-act.length;let on=0,rem=0,low=0,inc=0;const mids=[];
    act.forEach(st=>{const m=midOf(c,sec,st);if(m&&m.status==="ok"){mids.push(m.pct);if(m.grade>=75)on++;else if(m.grade>=70)rem++;else low++}else inc++});
    const gN=c.tasks.filter(t=>isGiven(sec,t)).length,T=act.length||1,seg=(n,col)=>n?`<span style="width:${n/T*100}%;background:${col}"></span>`:"";
    const le=sec.lastEnc&&c.tasks.find(t=>t.id===sec.lastEnc.t);
    return`<article class="card scard"><div class="shd"><h3>${esc(sec.name||"Untitled")}</h3><span class="sm">${esc(schedText(sec))}</span></div>
      <div class="stats"><div><span>Active</span><b>${act.length}</b></div>${drp?`<div><span>DRP</span><b>${drp}</b></div>`:""}<div><span>Midterm average</span><b>${mids.length?fmt(mids.reduce((a,b)=>a+b,0)/mids.length,1):"–"}</b></div><div><span>Tasks given</span><b>${gN} of ${c.tasks.length}</b></div>${attData(sec).meets.length?`<div><span>Over absence limit</span><b style="color:${act.some(st=>attOver(c,sec,st))?"var(--fail)":"var(--ink)"}">${act.filter(st=>attOver(c,sec,st)).length}</b></div>`:""}</div>
      ${gN&&act.length?`<div><div class="sbar" role="img" aria-label="${on} at 75 and up, ${rem} in REM range, ${low} below 70, ${inc} incomplete">${seg(on,"var(--pass)")}${seg(rem,"var(--warn)")}${seg(low,"var(--fail)")}${seg(inc,"var(--line)")}</div>
        <div class="legend" style="margin-top:6px"><span><b style="color:var(--pass)">${on}</b> 75 and up</span><span><b style="color:var(--warn)">${rem}</b> REM range</span><span><b style="color:var(--fail)">${low}</b> below 70</span><span><b style="color:var(--ink)">${inc}</b> INC</span><span>midterm grades${sec.midLock?" (locked)":" so far"}</span></div></div>`
        :`<p class="hint">${act.length?"No tasks are marked Given in this section yet.":"No students yet. Paste the class list in the Class record."}</p>`}
      <div class="sfoot"><span>Latest encoded: <b style="color:var(--ink)">${le?`${esc(taskLabel(c,le))} · ${dShort(sec.lastEnc.at)}`:"–"}</b></span>${act.length&&c.tasks.length?`<button data-enc="${sec.id}">Encode scores</button>`:""}<button data-att="${sec.id}">Attendance</button><button class="primary" data-osec="${sec.id}">Open class record</button></div></article>`;
  }).join("");
  const il=c.ilos.length&&c.sections.length?iloStats(c,{students:c.sections.flatMap(s=>s.students)}).ilos:[];
  tc.innerHTML=`${gsCard(c,"overview")}
    <section class="card attcard" aria-labelledby="atT"><div class="atth"><h2 id="atT">Needs your attention</h2>${blankTot?`<span class="pill st-rem">${blankTot} blank score${blankTot===1?"":"s"}</span>`:""}</div>
      ${A.length?`<ul class="attn">${A.slice(0,SH).map(([col,txt,lab,,ch],i)=>{const k=rank(col)===0?"fail":rank(col)===1?"warn":"info";return`<li class="at-${k}"><span class="atic" aria-hidden="true">${k==="info"?"i":"!"}</span><div class="atb"><div>${txt}</div>${ch?`<div class="atchips">${ch.map(([l,n],j)=>`<button class="atchip" data-ac="${i}:${j}" aria-label="Encode ${esc(l)}, ${n} blank">${esc(l)} <b>${n}</b></button>`).join("")}</div>`:""}</div><button class="${k==="info"?"":"primary"} atbtn" data-ai="${i}">${lab}</button></li>`}).join("")}</ul>${A.length>SH?`<p class="sm">…and ${A.length-SH} more. Open each section's Class record to see them.</p>`:""}`
        :`<p class="hint">Nothing needs your attention right now.</p>`}</section>
    ${c.sections.length?`<div class="seccards">${cards}</div>`:""}
    ${il.length?`<section class="card"><h2>ILO attainment, all sections</h2><div class="chips">${il.map(x=>`<span class="pill ${x.result==="Met"?"st-pass":x.result==="Not met"?"st-fail":"st-inc"}">${esc(x.i.code)} · ${x.result==="Pending"?"Pending":`${fmt(x.pct,0)}% · ${x.result}`}</span>`).join("")}</div>
      <p class="hint">Share of active students in all sections who attained each ILO, against its target. See Results for each section, with CQI suggestions.</p></section>`:""}`;
  tc.querySelectorAll("[data-ai]").forEach(b=>b.onclick=()=>A[+b.dataset.ai][3]());
  tc.querySelectorAll("[data-ac]").forEach(b=>b.onclick=()=>{const [i,j]=b.dataset.ac.split(":").map(Number);A[i][4][j][2]()});
  tc.querySelectorAll("[data-osec]").forEach(b=>b.onclick=()=>goTab("record",b.dataset.osec));
  tc.querySelectorAll("[data-att]").forEach(b=>b.onclick=()=>{view.attView="take";goTab("attend",b.dataset.att)});
  tc.querySelectorAll("[data-enc]").forEach(b=>b.onclick=()=>{view.sectionId=b.dataset.enc;saveView();openFocus(c,c.sections.find(s=>s.id===b.dataset.enc))});
  bindGs(c);
}

/* ---------- getting-started checklist ---------- */
function gsSteps(c){
  const nStu=c.sections.reduce((a,s)=>a+s.students.length,0),ws=weightSum(c);
  const scored=c.sections.some(s=>c.tasks.some(t=>isGiven(s,t))&&s.students.some(st=>c.tasks.some(t=>num(st.scores?.[t.id])!==null)));
  const nI=c.ilos.length;
  return[
    {t:"Course details",done:!!(c.code||"").trim()&&!!(c.desc||"").trim(),ok:`${c.code} · ${c.desc}${c.term?" · "+c.term:""}`,todo:"Add the course code, description and term.",go:["Open Course setup","setup"]},
    {t:"Intended learning outcomes",done:c.ilos.some(i=>(i.code||"").trim()&&(i.desc||"").trim()),ok:`${nI} ILO${nI===1?"":"s"} · passing level ${c.defPass} · target ${c.defTarget}% of students`,todo:"Write each ILO, then check the passing level and target.",go:["Open Course setup","setup"]},
    {t:"Assessment tasks and weights",done:weightOk(c),ok:`${c.tasks.length} task${c.tasks.length===1?"":"s"} · weights total 100%`,todo:c.tasks.length?`${c.tasks.length} task${c.tasks.length===1?"":"s"} added. Weights total ${pc(ws)}%; they must total 100% before final grades can appear.`:"Add the tasks with their ILO, weight and total points.",bar:true,go:["Open Course setup","setup"],imp:!c.tasks.length},
    {t:"Sections and students",done:nStu>0,ok:`${c.sections.length} section${c.sections.length===1?"":"s"} · ${nStu} student${nStu===1?"":"s"}`,todo:"Add a section, then paste the class list (SR-Code and Name) from Excel.",go:["Open Class record","record"]},
    {t:"First scores",done:scored,ok:"Scores are being recorded.",todo:"Mark a task as Given in a section, then type or paste its scores.",go:["Open Class record","record"]}
  ];
}
function gsCard(c,here){
  const S=gsSteps(c),n=S.filter(x=>x.done).length;if(n===S.length||c.gsHide)return"";
  const now=S.findIndex(x=>!x.done),ws=weightSum(c);
  return`<section class="card gs" aria-labelledby="gsT"><div class="gsh"><div><h2 id="gsT">Get this course ready</h2><p class="hint">Five steps. Each one ticks itself off, and this card goes away when all are done.</p></div>
    <div class="gsp"><span><b style="color:var(--ink)">${n} of ${S.length}</b> done</span><div class="prog"><span style="width:${n/S.length*100}%"></span></div><button class="link" id="gsHide" style="font-size:12.5px;font-weight:500">Hide this checklist</button></div></div>
    <ol>${S.map((x,i)=>`<li class="${x.done?"done":i===now?"now":""}"><span class="n" aria-hidden="true">${x.done?"✓":i+1}</span><div><b>${x.t}</b><span class="sm">${esc(x.done?x.ok:x.todo)}</span>
      ${i===now&&x.bar&&c.tasks.length?`<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><div class="prog" style="max-width:320px;height:10px;flex:1"><span style="width:${Math.min(100,ws)}%"></span></div><b class="num" style="color:var(--accent)">${pc(ws)}% of 100%</b></div>`:""}
      ${i===now&&(x.go[1]!==here||x.imp)?`<div class="tools">${x.go[1]!==here?`<button class="primary" data-gostep="${x.go[1]}">${x.go[0]}</button>`:""}${x.imp?`<button id="gsImp">Import a co-faculty's setup instead</button>`:""}</div>`:""}</div>
      ${x.done?`<span class="sm" style="color:var(--pass);font-weight:600">Done</span>`:""}</li>`).join("")}</ol></section>`;
}
function bindGs(c){
  const tc=$("#tabc");tc.querySelectorAll("[data-gostep]").forEach(b=>b.onclick=()=>goTab(b.dataset.gostep));
  if($("#gsImp"))$("#gsImp").onclick=()=>openImportSetup(c);
  if($("#gsHide"))$("#gsHide").onclick=()=>{c.gsHide=true;dirty(c);renderMain();toast("Checklist hidden. Everything is still in Course setup.")};
}
