/* ---------- Today: what to do next, across all courses ---------- */
function renderToday(m){
  const now=new Date(),h=now.getHours(),hi=h<12?"Good morning":h<18?"Good afternoon":"Good evening";
  const nm=(profile.instructor||"").replace(/^(mr|ms|mrs|dr|prof|engr)\.?\s+/i,"").split(/\s+/)[0]||"";
  const act=courses.filter(x=>!x.archived);
  let next=null;const todo=[];
  act.forEach(c=>c.sections.forEach(sec=>{const A=activeOf(sec);if(!A.length)return;
    c.tasks.forEach(t=>{if(next&&next.kind==="encode")return;if(!isGiven(sec,t))return;const b=A.filter(st=>num(st.scores?.[t.id])===null).length;if(b)next={kind:"encode",c,sec,t,b}});
  }));
  if(!next)act.some(c=>c.sections.some(sec=>{if(!activeOf(sec).length)return false;const t=c.tasks.find(t=>!isGiven(sec,t));if(t){next={kind:"give",c,sec,t};return true}return false}));
  act.forEach(c=>{let cant=0,over=0;c.sections.forEach(sec=>activeOf(sec).forEach(st=>{const r=calc(c,st);if(!r.bad&&!r.complete&&r.hi<75&&c.tasks.length)cant++;if(attOver(c,sec,st))over++}));
    if(cant)todo.push(["!","f",`${cant} student${cant===1?"":"s"} can no longer pass`,`${esc(c.code)} · talk with them before the finals`,()=>{view.courseId=c.id;goTab("results")}]);
    if(over)todo.push(["A","w",`${over} student${over===1?" is":"s are"} over the absence limit`,`${esc(c.code)} · unexcused absences over ${fmt(attLimit(c),1)} hours`,()=>{view.courseId=c.id;view.attView="sum";goTab("attend")}]);
    if(c.tasks.length&&!weightOk(c))todo.push(["%","w",`${esc(c.code)}: weights add up to ${pc(weightSum(c))}%`,"Final grades appear when they total 100%",()=>{view.courseId=c.id;goTab("setup")}])});
  const [lbt,old]=lastBackupText();if(old)todo.push(["↓","w","Backup is due",esc(lbt),backup]);
  const prog=c=>{const S=c.sections.filter(s=>activeOf(s).length);if(!S.length||!c.tasks.length)return 0;return Math.round(S.reduce((a,s)=>a+c.tasks.filter(t=>isGiven(s,t)).length/c.tasks.length,0)/S.length*100)};
  const tags=c=>{const t=[];t.push([`${c.sections.length} section${c.sections.length===1?"":"s"}`,""]);let cant=0;c.sections.forEach(sec=>activeOf(sec).forEach(st=>{const r=calc(c,st);if(!r.bad&&!r.complete&&r.hi<75&&c.tasks.length)cant++}));
    if(!weightOk(c))t.push(["Setup not finished",""]);else if(cant)t.push([`${cant} can't pass`,"f"]);else if(c.sections.some(s=>activeOf(s).length))t.push(["All can still pass","p"]);return t};
  const cols=["#c8102e","#0f5c6e","#a15c00","#2f6f8f","#6b4fa0","#4f8a3a"];
  m.innerHTML=`<div class="today">
    <div><p class="sm" style="margin:0">${now.toLocaleDateString("en-PH",{weekday:"long",month:"long",day:"numeric"})}</p><h1 class="hello">${hi}${nm?`, ${esc(nm)}`:""}</h1></div>
    <section class="tgrid">
      <div class="nextup">${next?`<span class="eyebrow">Next up</span>
        <h2>${next.kind==="encode"?`Encode ${esc(taskLabel(next.c,next.t))}`:`Next task: ${esc(taskLabel(next.c,next.t))}`}</h2>
        <p>${esc(next.c.code)} · ${esc(next.sec.name)} · ${next.kind==="encode"?`${next.b} score${next.b===1?"":"s"} still blank`:`not given yet, out of ${pc(num(next.t.total)||0)} points`}</p>
        <div class="tools"><button class="primary" id="nxGo">${next.kind==="encode"?"Start encoding":"Open class record"}</button>${next.kind==="give"?`<button class="ghost" id="nxGive">Mark as given</button>`:""}</div>`
        :`<span class="eyebrow">Next up</span><h2>${act.length?"You're all caught up":"Create your first course"}</h2><p>${act.length?"No blank scores in tasks that are marked Given.":"Set up the ILOs, tasks and sections, then paste your class list."}</p><div class="tools"><button class="primary" id="nxNew">${act.length?"Open class record":"+ New course"}</button></div>`}</div>
      <div class="todo"><h2 class="todoh">Needs your attention</h2>${todo.length?todo.slice(0,4).map((x,i)=>`<button class="tdo" data-todo="${i}"><span class="ti ${x[1]}">${x[0]}</span><span class="tt"><b>${x[2]}</b><small>${x[3]}</small></span><span aria-hidden="true">›</span></button>`).join(""):`<div class="tdo none"><span class="ti p">✓</span><span class="tt"><b>Nothing needs your attention</b><small>Alerts, absences and backups are all fine.</small></span></div>`}</div>
    </section>
    <section><div class="tsec"><h2>My courses</h2><button class="link" id="tNew">+ New course</button></div>
      <div class="ccards">${act.map((c,i)=>{const p=prog(c),col=cols[i%cols.length];return`<button class="ccard" data-open="${c.id}"><span class="ch"><span class="cb" style="background:${col}">${cbadge(c)}</span><span class="ct"><b>${esc(c.code||"Untitled course")}</b><small>${esc(c.desc||"")}</small></span></span>
        <span class="cp"><span>${p}% of tasks given</span></span><span class="cbar"><span style="width:${p}%;background:${col}"></span></span>
        <span class="ctags">${tags(c).map(([t,k])=>`<span class="ctag ${k}">${esc(t)}</span>`).join("")}</span></button>`}).join("")||`<p class="hint">No courses yet.</p>`}</div></section>
  </div>`;
  m.querySelectorAll("[data-todo]").forEach(b=>b.onclick=()=>todo[+b.dataset.todo][4]());
  m.querySelectorAll("[data-open]").forEach(b=>b.onclick=()=>{view.courseId=b.dataset.open;view.sectionId=null;goTab("overview")});
  const nw=()=>$("#addCourse")?.click();
  if($("#tNew"))$("#tNew").onclick=nw;
  if($("#nxNew"))$("#nxNew").onclick=()=>act.length?goTab("record"):nw();
  if($("#nxGo"))$("#nxGo").onclick=()=>{view.courseId=next.c.id;view.sectionId=next.sec.id;saveView();if(next.kind==="encode"){goTab("record",next.sec.id);openFocus(next.c,next.sec,next.t.id)}else goTab("record",next.sec.id)};
  if($("#nxGive"))$("#nxGive").onclick=()=>{view.courseId=next.c.id;view.sectionId=next.sec.id;goTab("record",next.sec.id);openMarkGiven(next.c,next.sec,next.t)};
}
function sectionBar(c,sec,withSet){
  return`<div class="secbar"><span class="lbl">Section</span>${c.sections.map(s=>`<button class="schip ${s.id===sec?.id?"on":""}" data-sid="${s.id}">${esc(s.name||"Untitled")}<small>${s.students.length}</small></button>`).join("")}<button class="schip" data-addsec>+ Section</button>${withSet&&sec?`<button class="schip set" id="secSetBtn" title="Section name and schedule">⚙ ${esc(schedText(sec)||"Section name and schedule")}</button>`:""}</div>`;
}
function bindSectionBar(c){
  $("#tabc").querySelectorAll("[data-sid]").forEach(b=>b.onclick=()=>{view.sectionId=b.dataset.sid;saveView();renderMain()});
  $("#tabc").querySelector("[data-addsec]").onclick=()=>{const s={id:uid(),name:`Section ${c.sections.length+1}`,students:[],given:{}};c.sections.push(s);view.sectionId=s.id;saveView();dirty(c);renderMain();if(view.tab==="record")openSectionSettings(c,s,true);else toast("Section added. Rename it in Course setup or with ⚙ in the Class record.")};
  const sb=$("#secSetBtn");if(sb)sb.onclick=()=>openSectionSettings(c,curSection(c));
}
function openSectionSettings(c,sec,isNew){
  const dlg=document.createElement("div");dlg.className="dlg-bg";document.body.appendChild(dlg);
  const draw=()=>{
    dlg.innerHTML=`<div class="card dlg" role="dialog" aria-modal="true" aria-labelledby="ssT"><div class="ph"><h2 id="ssT">${isNew?"New section":"Section settings"}</h2></div>
      <label class="f">Section name<input id="secname" value="${esc(sec.name)}"></label>
      <div class="f" style="display:flex;flex-direction:column;gap:4px;font-size:12px;letter-spacing:.05em;text-transform:uppercase;color:var(--muted);font-weight:600">Schedule<div class="schedbox" style="text-transform:none;letter-spacing:0;font-weight:400">${schedSummaryHTML(sec)}<button id="secsched">Edit</button></div></div>
      <p class="hint">${sec.students.length} student${sec.students.length===1?"":"s"} · ${c.tasks.filter(t=>isGiven(sec,t)).length} of ${c.tasks.length} tasks given. To delete this section, use Course setup.</p>
      <div class="tools"><button class="primary" id="ssDone">Done</button></div></div>`;
    const q=s=>dlg.querySelector(s);
    q("#secname").oninput=e=>{sec.name=e.target.value;dirty(c)};
    q("#secsched").onclick=()=>editSchedule(c,sec,()=>{draw()});
    q("#ssDone").onclick=()=>{dlg.remove();renderMain()};
    if(isNew){q("#secname").focus();q("#secname").select()}
  };
  draw();
}
function arm(btn,fn,label="Tap again to confirm"){
  if(btn.classList.contains("armed")){clearTimeout(btn._t);fn();return}
  const old=btn.textContent;btn.classList.add("armed");btn.textContent=label;
  btn._t=setTimeout(()=>{btn.classList.remove("armed");btn.textContent=old},3500);
}
