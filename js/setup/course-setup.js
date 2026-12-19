/* ---------- setup ---------- */
function renderSetup(c){
  const tc=$("#tabc");
  const iloOpts=sel=>`<option value="">— None —</option>`+c.ilos.map(i=>`<option value="${i.id}" ${i.id===sel?"selected":""}>${esc(i.code||"ILO")}</option>`).join("");
  tc.innerHTML=`${gsCard(c,"setup")}
  <div class="card"><h2>Course details</h2>
    <div class="row2"><label class="f">Course code<input id="f-code" value="${esc(c.code)}" placeholder="e.g. CC101"></label>
    <label class="f">Course description<input id="f-desc" value="${esc(c.desc)}" placeholder="e.g. Computer Programming"></label></div>
    <div class="row2"><label class="f">Term<input id="f-term" list="termlist" value="${esc(c.term||"")}" placeholder="e.g. 1st Semester 2026–2027"></label>
      <div class="f" style="justify-content:end;display:flex;flex-direction:column;gap:4px"><span class="sm">${c.archived?"This course is archived and hidden from your main list.":"Archive the course when the term is over. It stays saved and can be unarchived anytime."}</span><div><button id="arcBtn">${c.archived?"Unarchive course":"Archive course"}</button></div></div></div>
    <datalist id="termlist">${[...new Set(courses.map(x=>(x.term||"").trim()).filter(Boolean))].map(t=>`<option value="${esc(t)}">`).join("")}</datalist></div>

  <div class="card"><h2>Grading and attendance</h2>
    <div class="rulegrid"><div><span class="lbl2">60% of the total and above</span><b>62.5 × (score ÷ total) + 37.5</b></div><div><span class="lbl2">Below 60%</span><b>41.6667 × (score ÷ total) + 50</b></div><div><span class="lbl2">Final grade</span><b>Rounded · 75 passes · 70–74 REM</b></div></div>
    <div class="row3"><label class="f">Attendance: hours per week<input id="f-hpw" inputmode="decimal" value="${esc(attCfg(c).hpw)}"></label><label class="f">Weeks in the semester<input id="f-wk" inputmode="decimal" value="${esc(attCfg(c).weeks)}"></label><label class="f">Unexcused absence limit (%)<input id="f-pct" inputmode="decimal" value="${esc(attCfg(c).pct)}"></label></div>
    <p class="hint" id="f-attlim">Allowed unexcused absence: <b>${fmt(attLimit(c),1)} hours</b> per student (CIS: no more than 10% of the course hours in an 18-week semester). Each meeting's length comes from the section's schedule.</p></div>

  <div class="card setup"><h2>Intended learning outcomes</h2>
    <p class="hint">Default attainment settings apply to every ILO. Type a value on an ILO's row to override it for that ILO only.</p>
    <div class="inline"><label class="f">Default passing level<input id="f-dp" class="num" inputmode="decimal" value="${esc(c.defPass)}"></label>
      <label class="f">Default target (% of students)<input id="f-dt" class="num" inputmode="decimal" value="${esc(c.defTarget)}"></label></div>
    <div class="tw"><table><thead><tr><th class="l" style="width:110px">Code</th><th class="l">Description</th><th>Passing</th><th>Target %</th><th></th></tr></thead><tbody>
    ${c.ilos.map(i=>`<tr data-ilo="${i.id}"><td><input data-k="code" value="${esc(i.code)}"></td><td style="min-width:240px"><input data-k="desc" value="${esc(i.desc)}" placeholder="What students should be able to do"></td>
      <td class="w"><input data-k="pass" inputmode="decimal" value="${esc(i.pass)}" placeholder="${esc(c.defPass)}"></td><td class="w"><input data-k="target" inputmode="decimal" value="${esc(i.target)}" placeholder="${esc(c.defTarget)}"></td>
      <td><button class="rm" data-rm title="Remove ILO">×</button></td></tr>`).join("")}
    </tbody></table></div>
    <div class="foot"><button id="addIlo">+ Add ILO</button></div></div>

  <div class="card" id="taskCard"></div>
  <div class="card" id="bdCard"></div>

  ${c.tasks.length&&c.sections.length?`<div class="card setup"><h2>Given per section</h2>
    <p class="hint">Tick a section once it has taken the task. For tasks with several ILOs, tick each ILO part separately. Blank scores in ticked sections are flagged as <b>No score yet</b>. Grades are not affected, since blank scores are never counted. You can also toggle this above each task column in the Class record.</p>
    <div class="tw"><table><thead><tr><th class="l">Task</th>${c.sections.map(s=>`<th>${esc(s.name||"Untitled")}</th>`).join("")}<th></th></tr></thead><tbody>
    ${taskEntries(c).map(e=>{const t=e.members[0];return`<tr data-gt="${t.id}"><td class="l"><b>${esc(t.name||"Task")}</b>${e.grp?`<div class="sm">${e.members.map(m=>esc(iloCode(c,m.iloId))).join(" · ")}</div>`:""}</td>${c.sections.map(s=>`<td>${e.grp?`<div class="gparts">${e.members.map(m=>`<label title="${esc(iloCode(c,m.iloId))} part given in ${esc(s.name)}"><input type="checkbox" data-gs="${s.id}" data-gm="${m.id}" ${isGiven(s,m)?"checked":""} aria-label="${esc(t.name)} ${esc(iloCode(c,m.iloId))} given in ${esc(s.name)}">${esc(iloCode(c,m.iloId))}</label>`).join("")}</div>`:`<input type="checkbox" style="width:18px;height:18px" data-gs="${s.id}" ${isGiven(s,t)?"checked":""} aria-label="${esc(t.name)} given in ${esc(s.name)}">`}</td>`).join("")}
      <td><button data-gall>${c.sections.every(s=>e.members.every(m=>isGiven(s,m)))?"Clear all":e.grp?"All parts, all sections":"All sections"}</button></td></tr>`}).join("")}
    </tbody></table></div></div>`:""}

  <div class="card setup"><h2>Sections</h2><p class="hint">All sections share this course's ILOs and assessment tasks.</p>
    <div class="tw"><table><thead><tr><th class="l">Section name</th><th class="l">Schedule</th><th>Students</th><th></th></tr></thead><tbody>
    ${c.sections.map(s=>`<tr data-sec="${s.id}"><td><input data-k="name" value="${esc(s.name)}"></td><td><div class="schedbox">${schedSummaryHTML(s)}<button data-sk>Edit</button></div></td><td class="num">${s.students.length}</td><td><button class="rm" data-rm title="Delete section">×</button></td></tr>`).join("")||`<tr><td colspan="4" class="sm">No sections yet.</td></tr>`}
    </tbody></table></div>
    <div class="foot"><button id="addSec">+ Add section</button></div></div>

  <div class="card"><h2>Share this setup</h2>
    <p class="hint">Give other faculty a copy of this course's setup: course code and description, ILOs with attainment settings, and assessment tasks with weights, total points and exam parts. Sections, students, scores and your personal details are never included.</p>
    <div class="tools"><button id="shFile">Download setup file</button><button id="shCode">Copy setup code</button>${c.tasks.length?"":`<button id="shImp">Import a setup into this course</button>`}</div>
    <textarea id="shCodeBox" rows="3" readonly hidden style="font-family:var(--mono);font-size:12px"></textarea></div>
  <div class="card"><h2>Delete course</h2><p class="hint">Removes this course with all its sections, students and scores. This cannot be undone.</p>
    <div><button id="delCourse">Delete ${esc(c.code||"this course")}</button></div></div>`;

  renderTasks(c);
  const hdr=()=>{$("#hdesc").textContent=[c.code||"Untitled course",c.desc,c.term].filter(Boolean).join(" · ");
    const b=app.querySelector(`.citem[data-cid="${c.id}"]`);if(b){b.querySelector("b").textContent=c.code||"Untitled course";b.querySelector("small").textContent=c.desc||""}
    app.querySelectorAll(".cpick>summary").forEach(sm=>{const x=sm.querySelector("b"),y=sm.querySelector(".cdesc");if(x)x.textContent=c.code||"Untitled course";if(y)y.textContent=c.desc||""})};
  $("#f-code").oninput=e=>{c.code=e.target.value;dirty(c);hdr()};
  $("#f-desc").oninput=e=>{c.desc=e.target.value;dirty(c);hdr()};
  $("#f-term").onchange=e=>{c.term=e.target.value.trim();dirty(c);render()};
  $("#arcBtn").onclick=()=>{c.archived=!c.archived;if(c.archived)view.showArc=true;dirty(c);render();toast(c.archived?"Course archived.":"Course unarchived.")};
  [["#f-hpw","hpw"],["#f-wk","weeks"],["#f-pct","pct"]].forEach(([id,k])=>{$(id).oninput=e=>{const v=num(e.target.value);if(v===null||Number.isNaN(v)||v<0)return;c.att=Object.assign({},attCfg(c),{[k]:v});dirty(c);$("#f-attlim").innerHTML=`Allowed unexcused absence: <b>${fmt(attLimit(c),1)} hours</b> per student (CIS: no more than 10% of the course hours in an 18-week semester). Each meeting's length comes from the section's schedule.`}});
  $("#f-dp").oninput=e=>{c.defPass=e.target.value;dirty(c);tc.querySelectorAll('[data-k="pass"]').forEach(i=>i.placeholder=e.target.value)};
  $("#f-dt").oninput=e=>{c.defTarget=e.target.value;dirty(c);tc.querySelectorAll('[data-k="target"]').forEach(i=>i.placeholder=e.target.value)};
  tc.querySelectorAll("tr[data-ilo]").forEach(tr=>{const i=c.ilos.find(x=>x.id===tr.dataset.ilo);
    tr.querySelectorAll("[data-k]").forEach(inp=>inp.oninput=()=>{i[inp.dataset.k]=inp.value;dirty(c);if(inp.dataset.k==="code")tc.querySelectorAll(`select[data-k="iloId"] option[value="${i.id}"]`).forEach(o=>o.textContent=inp.value||"ILO")});
    const rm=tr.querySelector("[data-rm]");rm.onclick=()=>arm(rm,()=>{c.ilos=c.ilos.filter(x=>x.id!==i.id);c.tasks.slice().forEach(t=>{if(t.iloId!==i.id)return;if(t.grp)removePart(c,t);else t.iloId=""});dirty(c);renderMain()},"Remove")});
  tc.querySelectorAll("tr[data-gt]").forEach(tr=>{const id=tr.dataset.gt;
    const M=groupOfTask(c,c.tasks.find(x=>x.id===id));
    const allOn=()=>c.sections.every(x=>M.every(m=>x.given&&x.given[m.id]));
    tr.querySelectorAll("[data-gs]").forEach(cb=>cb.onchange=()=>{const s=c.sections.find(x=>x.id===cb.dataset.gs);const P=cb.dataset.gm?M.filter(m=>m.id===cb.dataset.gm):M;setGiven(c,s,M[0],cb.checked,cb.checked?todayISO():null,P);dirty(c);tr.querySelector("[data-gall]").textContent=allOn()?"Clear all":M.length>1?"All parts, all sections":"All sections"});
    tr.querySelector("[data-gall]").onclick=()=>{const all=allOn();c.sections.forEach(x=>setGiven(c,x,M[0],!all,all?null:todayISO(),M));dirty(c);renderMain()}});
  tc.querySelectorAll("tr[data-sec]").forEach(tr=>{const s=c.sections.find(x=>x.id===tr.dataset.sec);
    tr.querySelector("[data-k]").oninput=e=>{s.name=e.target.value;dirty(c)};
    tr.querySelector("[data-sk]").onclick=()=>editSchedule(c,s,()=>renderMain());
    const rm=tr.querySelector("[data-rm]");rm.onclick=()=>arm(rm,()=>{c.sections=c.sections.filter(x=>x.id!==s.id);dirty(c);renderMain()},s.students.length?`Delete ${s.students.length} students?`:"Delete")});
  $("#addIlo").onclick=()=>{c.ilos.push({id:uid(),code:`ILO${c.ilos.length+1}`,desc:"",pass:"",target:""});dirty(c);renderMain()};
  $("#addSec").onclick=()=>{c.sections.push({id:uid(),name:`Section ${c.sections.length+1}`,students:[],given:{}});dirty(c);renderMain()};
  $("#shFile").onclick=()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(setupPayload(c),null,1)],{type:"application/json"}));a.download=`${(c.code||"course").replace(/[^\w-]+/g,"_")}_setup.json`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);toast("Setup file downloaded.")};
  $("#shCode").onclick=()=>{const code=setupCode(c),box=$("#shCodeBox");box.value=code;box.hidden=false;
    const done=()=>toast("Setup code copied. Paste it in a message to your co-faculty.");const fallback=()=>{box.focus();box.select();toast("Select the code below and copy it (Ctrl + C).")};
    try{navigator.clipboard.writeText(code).then(done,fallback)}catch(e){fallback()}};
  if($("#shImp"))$("#shImp").onclick=()=>openImportSetup(c);
  bindGs(c);
  const del=$("#delCourse");del.onclick=()=>arm(del,async()=>{
    const id=c.id;courses=courses.filter(x=>x.id!==id);pending.delete(id);view.courseId=courses[0]?.id||null;view.tab="record";view.sectionId=null;saveView();render();
    try{await store.remove(id);toast("Course deleted.")}catch(e){toast("Could not delete. Check your connection.")}
  },"Tap again to delete the course");
}
