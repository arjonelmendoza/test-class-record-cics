/* ---------- paste scores ---------- */
const normT=v=>String(v??"").toLowerCase().replace(/\s+/g," ").trim();
function parseScorePaste(c,sec,txt){
  const lines=txt.replace(/\r/g,"").split("\n").filter(l=>l.trim());
  const rows=lines.map(l=>l.includes("\t")?l.split("\t").map(x=>x.trim()):l.trim().split(/\s+/));
  if(!rows.length)return{error:"Paste at least one row first."};
  const bySr=new Map(sec.students.filter(s=>s.sr.trim()).map(s=>[normT(s.sr),s]));
  const byName=new Map(sec.students.filter(s=>s.name.trim()).map(s=>[normT(s.name),s]));
  const ncol=Math.max(...rows.map(r=>r.length));
  let srCol=-1,nmCol=-1,bs=0,bn=0;
  for(let j=0;j<ncol;j++){
    const a=rows.filter(r=>bySr.has(normT(r[j]))).length;if(a>bs){bs=a;srCol=j}
    const b=rows.filter(r=>byName.has(normT(r[j]))).length;if(b>bn){bn=b;nmCol=j}
  }
  if(srCol<0&&nmCol<0)return{error:"None of the SR-Codes or names in the pasted text match students in this section. Check that you selected the right section, and that the SR-Code or Name column is included."};
  const keyCol=srCol>=0?srCol:nmCol,idEnd=Math.max(srCol,nmCol);
  const match=r=>(srCol>=0&&bySr.get(normT(r[srCol])))||(nmCol>=0&&byName.get(normT(r[nmCol])))||null;
  const firstData=rows.findIndex(r=>match(r));
  const head=rows.slice(0,Math.max(0,firstData));
  const data=rows.slice(Math.max(0,firstData));
  const cols=[];
  for(let j=idEnd+1;j<ncol;j++){
    const vals=data.filter(r=>match(r)).map(r=>(r[j]??"").trim()).filter(v=>v!=="");
    if(!vals.length)continue;
    const numeric=vals.filter(v=>!Number.isNaN(num(v))&&num(v)!==null).length;
    if(numeric/vals.length<0.7)continue;
    const htxt=head.map(r=>r[j]||"").join(" ");
    cols.push({j,head:htxt.trim(),taskId:guessTask(c,htxt)});
  }
  if(!cols.length)return{error:"No score columns were found. Include at least one column of scores to the right of the SR-Code or Name column."};
  const items=[],unmatched=[];
  data.forEach(r=>{
    const st=match(r);
    if(st){items.push({st,vals:cols.map(cl=>(r[cl.j]??"").trim())});return}
    const k=(r[keyCol]||"").trim();
    if(k&&(srCol>=0?/\d/.test(k):/[a-z]/i.test(k))&&cols.some(cl=>(r[cl.j]??"").trim()!==""))unmatched.push(k);
  });
  return{cols,items,unmatched};
}
function guessTask(c,h){
  const H=normT(h);if(!H)return"";
  const words=H.split(/[^a-z0-9]+/).filter(w=>w.length>=3&&!/^\d+$/.test(w));
  let best="",bsc=0;
  c.tasks.forEach(t=>{
    const tn=normT(t.name);if(!tn)return;
    let sc=H.includes(tn)?5:0;words.forEach(w=>{if(tn.includes(w))sc+=1});
    if(sc&&H.includes(normT(iloCode(c,t.iloId))))sc+=3;
    if(sc>bsc){bsc=sc;best=t.id}
  });
  return best;
}
function scorePreview(c,sec){
  const out=$("#scOut"),P=parseScorePaste(c,sec,$("#scTxt").value);
  if(P.error){out.innerHTML=`<div class="warnbox">${esc(P.error)}</div>`;return}
  const draw=()=>{
    const rep=$("#scReplace")?$("#scReplace").checked:true;
    let nNew=0,nRep=0,nSame=0,nBad=0,nKeep=0,nLock=0;
    const cell=(it,i)=>{
      const cl=P.cols[i],t=c.tasks.find(x=>x.id===cl.taskId),v=it.vals[i];
      if(!t)return`<td class="sm">–</td>`;
      if(isDrp(it.st))return`<td class="sm" title="Dropped student, skipped">DRP, skipped</td>`;
      if(!isGiven(sec,t)){if(v!=="")nLock++;return`<td class="sm" title="Mark this task Given for this section first">Not yet given, skipped</td>`}
      if(v==="")return`<td class="sm">–</td>`;
      const n=num(v),T=num(t.total),cur=it.st.scores?.[t.id];const has=num(cur)!==null;
      if(Number.isNaN(n)||n<0||(T>0&&n>T)){nBad++;return`<td class="cell-no" title="Invalid score">${esc(v)} ✗</td>`}
      if(has&&num(cur)===n){nSame++;return`<td class="num">${esc(v)}</td>`}
      if(has&&!rep){nKeep++;return`<td class="num sm" title="Existing score kept">${esc(cur)} (kept)</td>`}
      if(has){nRep++;return`<td class="num" style="background:var(--warn-bg)">${esc(cur)} → <b>${esc(v)}</b></td>`}
      nNew++;return`<td class="num"><b>${esc(v)}</b></td>`;
    };
    const used=P.cols.map(cl=>cl.taskId).filter(Boolean);const dup=used.filter((x,i)=>used.indexOf(x)!==i).length;
    const rowsH=P.items.map(it=>`<tr><td class="l num" style="white-space:nowrap">${esc(it.st.sr)}</td><td class="l">${esc(it.st.name)}</td>${P.cols.map((_,i)=>cell(it,i)).join("")}</tr>`).join("");
    out.innerHTML=`<div class="tw"><table><thead><tr><th class="l">SR-Code</th><th class="l">Name</th>${P.cols.map((cl,i)=>`<th style="min-width:150px;text-transform:none;letter-spacing:0">
        <select data-map="${i}" aria-label="Task for column ${i+1}"><option value="">— Skip column —</option>${c.tasks.map(t=>`<option value="${t.id}" ${t.id===cl.taskId?"selected":""}>${esc(taskLabel(c,t))} (/${esc(t.total)})</option>`).join("")}</select>
        ${cl.head?`<div class="sm" style="margin-top:3px;white-space:normal">Pasted header: ${esc(cl.head)}</div>`:""}</th>`).join("")}</tr></thead><tbody>${rowsH}</tbody></table></div>
      <p class="hint"><b>${P.items.length}</b> students matched · <b>${nNew}</b> new score${nNew===1?"":"s"} · <b>${nRep}</b> will replace existing${nSame?` · ${nSame} unchanged`:""}${nKeep?` · ${nKeep} kept`:""}${nBad?` · <span class="no">${nBad} invalid, skipped</span>`:""}${nLock?` · <span class="no">${nLock} in tasks not yet given, skipped</span>`:""}${P.unmatched.length?` · <span class="no">${P.unmatched.length} not in this section: ${esc(P.unmatched.slice(0,8).join(", "))}${P.unmatched.length>8?"…":""}</span>`:""}</p>
      ${!used.length?`<div class="warnbox">Choose a task above each score column you want to import.</div>`:""}
      ${dup?`<div class="warnbox">Two columns are set to the same task. The column further right wins.</div>`:""}
      <div class="tools"><label style="display:flex;gap:6px;align-items:center;font-size:13.5px"><input type="checkbox" id="scReplace" style="width:auto" ${rep?"checked":""}> Replace existing scores</label><span class="grow"></span>
        <button class="primary" id="scApply" ${(nNew+nRep)?"":"disabled"}>Apply ${nNew+nRep} score${nNew+nRep===1?"":"s"}</button></div>`;
    out.querySelectorAll("[data-map]").forEach(s=>s.onchange=()=>{P.cols[+s.dataset.map].taskId=s.value;draw()});
    $("#scReplace").onchange=draw;
    $("#scApply").onclick=()=>{
      const rep2=$("#scReplace").checked;let n=0;const before=snap(c);
      P.items.forEach(it=>{if(isDrp(it.st))return;P.cols.forEach((cl,i)=>{const t=c.tasks.find(x=>x.id===cl.taskId);const v=it.vals[i];if(!t||v===""||!isGiven(sec,t))return;
        const x=num(v),T=num(t.total);if(Number.isNaN(x)||x<0||(T>0&&x>T))return;
        it.st.scores=it.st.scores||{};const cur=num(it.st.scores[t.id]);if(cur!==null&&!rep2)return;if(cur===x)return;
        it.st.scores[t.id]=String(x);markEnc(sec,t.id);n++})});
      dirty(c);renderMain();toast(`${n} score${n===1?"":"s"} applied.`,n?undoer(c,before,"Pasted scores removed."):null);
    };
  };
  draw();
}
function updateChecks(c,sec){
  const el=$("#checks");if(!el)return;const list=dataChecks(c,sec);
  el.hidden=!list.length;if(!list.length)return;
  $("#checksSum").textContent=`${list.length} data check${list.length===1?"":"s"} to review`;
  $("#checksList").innerHTML=list.slice(0,30).map(x=>`<li>${esc(x)}</li>`).join("")+(list.length>30?`<li>…and ${list.length-30} more</li>`:"");
}
function renderPanel(c,sec){
  const el=$("#panel");if(!el)return;const st=sec.students.find(s=>s.id===openStudent),grid=$("#recgrid");
  document.querySelectorAll("tr[data-st].sel,.stcard.sel").forEach(x=>x.classList.remove("sel"));
  if(!st){el.innerHTML="";el.hidden=true;grid&&grid.classList.remove("has-side");return}
  el.hidden=false;grid&&grid.classList.add("has-side");
  document.querySelectorAll(`tr[data-st="${st.id}"],.stcard[data-st="${st.id}"]`).forEach(x=>x.classList.add("sel"));
  const order=[...document.querySelectorAll("table.rec tbody tr[data-st]:not([hidden]),.stcard[data-st]:not([hidden])")].map(x=>x.dataset.st);
  const ix=order.indexOf(st.id),prevId=ix>0?order[ix-1]:null,nextId=ix>=0?order[ix+1]:null;
  const ini=String(st.name||"?").split(/[,\s]+/).filter(Boolean).slice(0,2).map(w=>w[0]).join("").toUpperCase()||"?";
  const drp=isDrp(st),r=drp?null:calc(c,st),al=drp?[]:alertsOf(c,st,r,sec),top=drp?null:(AL_TYPES.find(t=>al.some(a=>a[0]===t[0]))||AL_OK);
  const at=attTotals(c,sec,st),L=attLimit(c),hasAtt=sec.att&&Array.isArray(sec.att.meets)&&sec.att.meets.length,over=attOver(c,sec,st);
  const m=midOf(c,sec,st),[mg,me]=midText(m);
  let need="";
  if(!drp){const tg=targetsFor(c,r,75);
    if(r.bad)need=`<p class="hint">Fix the invalid scores first.</p>`;
    else if(r.complete)need=`<p class="hint">All scores are complete. Final grade: <b>${r.final} (${r.eq})</b>.</p>`;
    else if(!tg)need="";
    else if(tg.secured)need=`<p class="hint"><b class="ok">Will pass even with 0 on the remaining tasks.</b> Lowest possible grade: ${tg.lo} (${equiv(tg.lo)}).</p>`;
    else if(tg.unreachable){const rm=targetsFor(c,r,70);
      need=`<p class="hint"><b class="no">Cannot reach 75 anymore.</b> Best possible: ${r.hi} (${equiv(r.hi)}).</p>`+(
      rm&&rm.list?`<p class="hint">To reach REM (70), about <b>${Math.ceil(rm.f*100)}% of the points</b> on each remaining task:</p><ul class="tgts">${rm.list.map(x=>`<li><span>${esc(taskLabel(c,x.t))}</span><b>${x.need} / ${x.T}</b></li>`).join("")}</ul>`
      :rm&&rm.secured?`<p class="hint"><b>Will reach at least REM (70)</b> even with 0 on the remaining tasks.</p>`
      :`<p class="hint"><b class="no">Cannot reach REM (70) either.</b></p>`)}
    else need=`<p class="hint">To pass (75), about <b>${Math.ceil(tg.f*100)}% of the points</b> on each remaining task:</p><ul class="tgts">${tg.list.map(x=>`<li><span>${esc(taskLabel(c,x.t))}</span><b>${x.need} / ${x.T}</b></li>`).join("")}</ul>`;}
  const gk=m&&m.status==="ok"?gradeCls(m.grade):"";
  const tile=(lbl,val,k="")=>`<div class="ptile ${k}"><span>${lbl}</span><b>${val}</b></div>`;
  const scoreRows=c.tasks.map(t=>{const g=isGiven(sec,t),v=num(st.scores?.[t.id]),T=num(t.total);
    const right=!g?`<span class="sm">not given yet</span>`:v===null?`<b class="pblank">blank</b>`:(Number.isNaN(v)||v<0||(T>0&&v>T))?`<b class="no">check</b>`:`<span class="num ptr">${esc(st.scores[t.id])}/${esc(t.total)} → </span><b class="num">${fmt(trans(v,T))}</b>`;
    return`<li class="${g?"":"ngr"}"><span>${esc(taskLabel(c,t))}<small> · ${esc(wFmt(t.weight))}%</small></span>${right}</li>`}).join("");
  const miss=c.tasks.find(t=>isGiven(sec,t)&&num(st.scores?.[t.id])===null);
  el.innerHTML=`<div class="phd"><span class="pav ${top?"al-"+top[1]:""}" aria-hidden="true">${esc(ini)}</span><div class="grow" style="min-width:0"><b class="pnm">${esc(st.name||"(no name)")}</b><div class="sm num">${esc(st.sr||"no SR-Code")} · ${esc(sec.name)}</div></div><button class="iconbtn" id="pclose" aria-label="Close student details">✕</button></div>
    ${drp?`<div class="palert al-bg-inc"><b>Dropped (DRP)</b><span>Scores are kept but locked and left out of class results. Set the status back to Active to edit them.</span></div>`
    :al.length?al.map(([l,cls,d])=>{const k=AL_TYPES.find(t=>t[0]===l)||AL_OK;return`<div class="palert al-bg-${k[1]}">${alIcon(k,0)}<div><b>${esc(k[3])}</b><span>${esc(d)}</span></div></div>`}).join(""):`<div class="palert al-bg-ok">${alIcon(AL_OK,0)}<div><b>On track</b><span>No alerts for this student.</span></div></div>`}
    ${drp?"":`<div class="ptiles">${tile(`Midterm${m&&m.locked?" 🔒":""}`,/^\d/.test(mg)?`${mg} · ${me}`:mg,gk)}${tile(r.complete?"Final":"Best possible",r.complete?`${r.final} · ${r.eq}`:r.bad?"–":`${r.hi}`,r.complete?gradeCls(r.final):r.bad?"":r.hi<70?"g-fail":r.hi<75?"g-rem":"")}${tile("Absent",hasAtt?`${fmt(at.hrs,1)} h`:"–",over?"g-fail":"")}</div>
    ${hasAtt?`<div class="sm">Unexcused absences ${fmt(at.hrs,1)} of ${fmt(L,1)} h allowed${at.l?` · ${at.l} late`:""}${at.e?` · ${at.e} excused`:""}</div>`:""}
    <div><div class="plbl">Scores</div><ul class="pscores">${scoreRows}</ul></div>
    ${need?`<div><div class="plbl">Needed</div>${need}</div>`:""}`}
    <div class="pedit"><label class="f">SR-Code<input id="pSr" class="num" value="${esc(st.sr||"")}" autocomplete="off"></label><label class="f">Name<input id="pNm" value="${esc(st.name||"")}" placeholder="SURNAME, First M." autocomplete="off"></label>
      <label class="f">Status<select id="pSt"><option value="">Active</option><option value="DRP" ${drp?"selected":""}>Dropped (DRP)</option></select></label></div>
    <div class="pact">${drp?"":`<button class="dark" id="pMsg" data-alpop>Message template</button>`}<button id="pslip">Grade slip</button>${!drp&&miss?`<button id="pEnc" class="span2">Encode ${esc(taskLabel(c,miss))}</button>`:""}</div>
    <div class="pnav"><button class="plink" id="pPrev" ${prevId?"":"disabled"}>‹ Previous student</button><button class="plink danger" id="pRm">Remove</button><button class="plink" id="pNext" ${nextId?"":"disabled"}>Next student ›</button></div>`;
  const q=s=>el.querySelector(s),go=id=>{openStudent=id;renderPanel(c,sec);document.querySelector(`tr[data-st="${id}"]`)?.scrollIntoView({block:"nearest"})};
  q("#pclose").onclick=()=>{const id=st.id;openStudent=null;renderPanel(c,sec);document.querySelector(`tr[data-st="${id}"] [data-open]`)?.focus()};
  if(prevId)q("#pPrev").onclick=()=>go(prevId);if(nextId)q("#pNext").onclick=()=>go(nextId);
  el.onkeydown=e=>{if(e.key==="Escape"&&!document.querySelector(".alpop")){e.preventDefault();q("#pclose").click()}};
  const tr=document.querySelector(`tr[data-st="${st.id}"]`);
  const ed=(sel,key)=>q(sel).oninput=e=>{st[key]=e.target.value;dirty(c);updateChecks(c,sec);
    if(tr){if(key==="name"){tr.querySelector(".nm").textContent=st.name||"(no name)"}else tr.querySelector("[data-srt]").textContent=st.sr||"no SR-Code"}
    if(key==="name")q(".pnm").textContent=st.name||"(no name)"};
  ed("#pSr","sr");ed("#pNm","name");
  q("#pSt").onchange=e=>{const before=snap(c);if(e.target.value)st.status=e.target.value;else delete st.status;dirty(c);renderMain();toast(isDrp(st)?`${st.name||"Student"} marked as dropped (DRP).`:`${st.name||"Student"} marked as active.`,undoer(c,before))};
  if(q("#pMsg"))q("#pMsg").onclick=e=>openAlertPop(c,sec,st,e.currentTarget);
  q("#pslip").onclick=()=>openSlips(c,sec,st.id);
  if(q("#pEnc"))q("#pEnc").onclick=()=>openFocus(c,sec,miss.id);
  const rm=q("#pRm");rm.onclick=()=>arm(rm,()=>{const before=snap(c);sec.students=sec.students.filter(s=>s.id!==st.id);openStudent=nextId||prevId||null;dirty(c);renderMain();toast(`${st.name||"Student"} removed.`,undoer(c,before,"Student restored."))},"Tap again to remove");
}
function midLive(c,sec,st){
  const tasks=c.tasks.filter(t=>isGiven(sec,t)&&num(t.weight)>0&&num(t.total)>0);
  if(!tasks.length)return null;
  let acc=0,W=0;const miss=[];let bad=false;
  tasks.forEach(t=>{const w=num(t.weight),T=num(t.total),v=num(st.scores?.[t.id]);
    if(v===null){miss.push(t);return}if(Number.isNaN(v)||v<0||v>T){bad=true;return}acc+=trans(v,T)*w/100;W+=w});
  const basisW=tasks.reduce((a,t)=>a+num(t.weight),0),basis=tasks.map(t=>taskLabel(c,t)).join(", ");
  if(bad)return{status:"Check",basis,basisW};
  if(miss.length)return{status:"INC",miss:miss.map(t=>taskLabel(c,t)),basis,basisW};
  const pct=acc/basisW*100,grade=gRound(pct);
  return{status:"ok",pct,grade,eq:equiv(grade),basis,basisW};
}
function midOf(c,sec,st){
  if(isDrp(st))return{status:"DRP"};
  if(sec.midLock){const g=sec.midLock.grades?.[st.id];return g?{...g,locked:true,basis:sec.midLock.basis,basisW:sec.midLock.basisW}:{status:"none",locked:true}}
  return midLive(c,sec,st);
}
const midText=m=>!m?["–","–","No tasks are marked Given in this section yet."]:m.status==="DRP"?["DRP","DRP",""]:m.status==="none"?["–","–","This student was added after the midterm grades were locked."]:m.status==="Check"?["Check","–","Fix the invalid scores first."]:m.status==="INC"?["INC","INC",m.miss?`No score yet: ${m.miss.join(", ")}`:"Incomplete"]:[String(m.grade),m.eq,`${fmt(m.pct)}% · based on ${m.basis} (${pc(m.basisW)}% of the weight)${m.locked?" · locked":""}`];
const gradeCls=g=>g>=75?"g-pass":g>=70?"g-rem":"g-fail";
function paintG(el,k){if(!el)return;el.classList.remove("g-pass","g-rem","g-fail","g-inc","t-fail","t-rem");if(k)el.classList.add(k)}
function updateRow(c,tr,st,sec){
  {const m=midOf(c,sec,st),[g,e,tip]=midText(m),om=tr.querySelector('[data-o="mid"]'),oe=tr.querySelector('[data-o="meq"]');if(om){om.textContent=om.classList.contains("midc")&&/^\d/.test(g)?`${g} · ${e}`:g;om.title=tip;if(oe){oe.textContent=e;oe.title=tip}const k=m&&m.status==="ok"?gradeCls(m.grade):m&&m.status==="INC"?"g-inc":"";paintG(om,k);paintG(oe,k)}}
  {const tg=tr.querySelector('[data-o="tags"]');if(tg)tg.innerHTML=recTags(c,sec,st)}
  if(isDrp(st)){const o=k=>tr.querySelector(`[data-o="${k}"]`);["mid","meq","fin","eq","hi"].forEach(k=>paintG(o(k),""));o("al").innerHTML=`<span class="pill st-fail" style="font-size:11px;padding:1px 7px">DRP</span>`;o("al").title="Dropped";tr.dataset.al="DRP";tr.querySelector("td.c0").style.boxShadow="";o("acc").textContent="–";o("fin").textContent="DRP";o("eq").textContent="DRP";o("st").innerHTML=`<span class="pill st-fail">DRP</span>`;o("hi").textContent="–";o("hi").title="";return}
  const r=calc(c,st);
  const alc=tr.querySelector('[data-o="al"]');if(alc){const al=alertsOf(c,st,r,sec),k=AL_TYPES.find(t=>al.some(a=>a[0]===t[0]))||AL_OK,d=al.find(a=>a[0]===k[0]);alc.innerHTML=alIcon(k,al.length);alc.title=`${k[3]}${d?": "+d[2].replace(/\.+$/,""):""}${al.length>1?` (+${al.length-1} more)`:""}. Click for details.`;alc.setAttribute("aria-label",alc.title);tr.dataset.al=k[0];tr.querySelector("td.c0").style.boxShadow=k===AL_OK?"":`inset 4px 0 0 var(--${k[1]==="inc"?"inc":k[1]==="warn"?"warn":"fail"})`}
  tr.querySelectorAll("input.sc").forEach(inp=>{const t=c.tasks.find(x=>x.id===inp.dataset.t);const s=num(inp.value),T=num(t.total);
    inp.classList.toggle("bad",s!==null&&(Number.isNaN(s)||s<0||(T>0&&s>T)));inp.classList.toggle("blank",s===null&&!isGiven(sec,t));inp.classList.toggle("miss",s===null&&isGiven(sec,t))});
  const o=k=>tr.querySelector(`[data-o="${k}"]`);
  o("acc").textContent=fmt(r.acc);o("fin").textContent=r.final!==null?r.final:"–";o("eq").textContent=r.eq||"–";
  {const k=r.final!==null?gradeCls(r.final):"";paintG(o("fin"),k);paintG(o("eq"),k);paintG(o("hi"),r.complete||r.bad?"":r.hi<70?"t-fail":r.hi<75?"t-rem":"")}
  o("st").innerHTML=`<span class="pill ${r.status[1]}">${r.status[0]}</span>`;
  o("hi").textContent=r.complete?"–":r.hi;o("hi").title=r.complete?"":`${equiv(r.hi)} if perfect on the rest`;
}
function csvCell(v){v=String(v??"");return /[",\n]/.test(v)?`"${v.replace(/"/g,'""')}"`:v}
function exportCSV(c,sec,includeAll=true,P=null){
  const {rows,cols}=exportColumns(c,sec,includeAll,P);
  const csv="﻿"+[cols.map(x=>x.hc||x.h),...rows.map(x=>cols.map(cl=>{const v=cl.v(x);return cl.fmt2&&typeof v==="number"?v.toFixed(2):v}))].map(r=>r.map(csvCell).join(",")).join("\r\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  a.download=`${(c.code||"course").replace(/[^\w-]+/g,"_")}_${(sec.name||"section").replace(/[^\w-]+/g,"_")}_${P&&P.kind==="midterm"?"midterm":"class_record"}.csv`;
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
