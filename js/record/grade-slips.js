/* ---------- grade slips ---------- */
function slipHTML(c,sec,st,o){
  const r=calc(c,st),m=midOf(c,sec,st),[mg,me]=midText(m),date=new Date().toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"});
  const rows=c.tasks.filter(t=>o.notGiven||isGiven(sec,t)||num(st.scores?.[t.id])!==null).map(t=>{
    const v=num(st.scores?.[t.id]),tr=trOf(t,st);
    const sc=v===null?(isGiven(sec,t)?"No score yet":"Not yet given"):Number.isNaN(v)||tr===null?`${esc(st.scores[t.id])} (check)`:`${esc(st.scores[t.id])} / ${esc(t.total)}`;
    return`<tr><td>${esc(taskLabel(c,t))}</td><td>${esc(iloCode(c,t.iloId))}</td><td>${esc(wFmt(t.weight))}%</td><td>${sc}</td><td>${tr===null?"–":fmt(tr)}</td></tr>`}).join("");
  const list=x=>x.list.map(y=>`${esc(taskLabel(c,y.t))} ${y.need}/${y.T}`).join("; ");
  let need;const tg=targetsFor(c,r,75);
  if(r.bad)need="Some scores need checking before targets can be computed.";
  else if(r.complete)need=`Final grade: <b>${r.final} (${r.eq})</b> · ${statusOf(r.final)[0]}.`;
  else if(!tg)need="";
  else if(tg.secured)need=`Will reach at least 75 even with 0 on the remaining tasks (lowest possible: ${tg.lo}, ${equiv(tg.lo)}).`;
  else if(tg.unreachable){const rm=targetsFor(c,r,70);need=`Can no longer reach 75. `+(rm&&rm.list?`To reach REM (70), needs about <b>${Math.ceil(rm.f*100)}% of the points</b> on each remaining task: ${list(rm)}.`:rm&&rm.secured?"Will reach at least REM (70).":"Cannot reach REM (70) either.")}
  else need=`To reach 75, needs about <b>${Math.ceil(tg.f*100)}% of the points</b> on each remaining task: ${list(tg)}.`;
  const midShow=/^\d/.test(mg)?`${mg} (${me})`:mg;
  return`<div class="slip"><div class="sh"><div><b>GRADE SLIP</b>${profile.college?`<div>${esc(profile.college)}</div>`:""}</div><div>${date}</div></div>
    <table class="si"><tr><td>Name</td><td><b>${esc(st.name)}</b></td><td>SR-Code</td><td>${esc(st.sr)}</td></tr>
      <tr><td>Course</td><td>${esc(c.code)}${c.desc?" – "+esc(c.desc):""}</td><td>Section</td><td>${esc(sec.name)}</td></tr>
      ${c.term||schedText(sec)?`<tr><td>Term</td><td>${esc(c.term||"")}</td><td>Schedule</td><td>${esc(schedText(sec))}</td></tr>`:""}</table>
    <table class="stb"><thead><tr><th>Assessment task</th><th>ILO</th><th>Weight</th><th>Score</th><th>Transmuted</th></tr></thead><tbody>${rows||`<tr><td colspan="5">No tasks given yet.</td></tr>`}</tbody></table>
    <div class="sg"><div><span>Midterm grade</span><b>${esc(midShow)}</b></div><div><span>Accumulated (out of 100)</span><b>${fmt(r.acc)}</b></div><div><span>${r.complete?"Final grade":"Highest possible"}</span><b>${r.complete?`${r.final} (${r.eq})`:`${r.hi} (${equiv(r.hi)})`}</b></div></div>
    ${need?`<p>${need}</p>`:""}
    <div class="sig"><span>${esc((profile.instructor||"").toUpperCase())||"&nbsp;"}<br>Faculty Member</span></div>
    <p class="fine">Computed from the scores recorded as of ${date}. Transmuted grade = (Score ÷ Total) × 62.5 + 37.5 when the score is 60% or more of the total, and (Score ÷ Total) × 41.6667 + 50 below 60%. For consultation only; this is not an official grade report.</p></div>`;
}
function openSlips(c,sec,stId){
  const act=activeOf(sec);
  if(!act.length){toast("No active students in this section.");return}
  const o={who:stId&&act.some(s=>s.id===stId)?stId:"all",notGiven:!!view.slipNG};
  const dlg=document.createElement("div");dlg.className="dlg-bg";document.body.appendChild(dlg);
  const draw=()=>{
    dlg.innerHTML=`<div class="card dlg" role="dialog" aria-modal="true" aria-labelledby="slT"><div class="ph"><h2 id="slT">Grade slips · ${esc(sec.name)}</h2></div>
      <p class="hint">Each slip shows the student's scores, midterm grade, accumulated grade, highest possible grade, and the scores they need to pass. Slips print one after another with a cut line. Choose <b>Save as PDF</b> in the print window to keep a file.</p>
      <label class="f">Students<select id="slWho"><option value="all">All active students (${act.length})</option>${act.map(s=>`<option value="${s.id}" ${o.who===s.id?"selected":""}>${esc(s.name||s.sr)}</option>`).join("")}</select></label>
      <label class="f">Faculty name (printed below the signature line)<input id="slFac" value="${esc(profile.instructor||"")}" placeholder="e.g. Juan A. Dela Cruz"></label>
      <label style="display:flex;gap:8px;align-items:center;font-size:13.5px"><input type="checkbox" id="slNG" style="width:auto" ${o.notGiven?"checked":""}> Include tasks not yet given</label>
      <p class="sm" style="margin:0">Dropped (DRP) students are not included. Each slip shows only that student's grades.</p>
      <div class="tools"><button class="primary" id="slGo">Print / Save as PDF</button><button id="slX">Close</button></div></div>`;
    const q=s=>dlg.querySelector(s);
    q("#slWho").value=o.who;q("#slWho").onchange=e=>{o.who=e.target.value};
    q("#slFac").oninput=e=>{profile.instructor=e.target.value;saveProfileSoon()};
    q("#slNG").onchange=e=>{o.notGiven=e.target.checked;view.slipNG=o.notGiven;saveView()};
    q("#slX").onclick=()=>dlg.remove();
    q("#slGo").onclick=()=>{
      const list=o.who==="all"?act:act.filter(s=>s.id===o.who);
      const pa=$("#printArea");pa.innerHTML=list.map(st=>slipHTML(c,sec,st,o)).join("");
      const old=document.title;document.title=`${c.code||"course"}_${sec.name}_grade_slip${list.length===1?"_"+(list[0].name||list[0].sr):"s"}`.replace(/[^\w-]+/g,"_").slice(0,120);
      setTimeout(()=>{window.print();document.title=old;setTimeout(()=>{pa.innerHTML=""},1500)},200);
    };
  };
  draw();
}
