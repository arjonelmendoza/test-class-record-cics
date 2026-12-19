/* ---------- settings page ---------- */
function renderSettings(m){
  const [lbt,old]=lastBackupText(),th=themePref();
  const isSeat=t=>/^Seat plan/i.test(t.summary||"")||/^Seat plan/i.test(t.name||"");const isIA=t=>/^Item analysis/i.test(t.summary||"")||/^Item analysis/i.test(t.name||"");
  m.innerHTML=`<div class="chead"><h1>Settings</h1><p>Things you set once. They apply to all your courses.</p></div>
  <div class="setgrid">
    <section class="card"><h2>Profile</h2><p class="hint">Printed on forms, grade slips and exported reports.</p>
      <label class="f">Your name (Faculty Member)<input id="pfIns" value="${esc(profile.instructor||"")}" placeholder="e.g. Juan A. Dela Cruz"></label>
      <label class="f">Program Chair<input id="pfChair" value="${esc(profile.chair||"")}" placeholder="Leave blank to write by hand"></label>
      <label class="f">College<input id="pfCol" value="${esc(profile.college||"")}" placeholder="e.g. College of Informatics and Computing Sciences"></label></section>
    <div style="display:flex;flex-direction:column;gap:14px;min-width:0">
      <section class="card"><h2>Appearance</h2><p class="hint">Dark mode is easier on the eyes at night. Printed forms, slips and exports always use light colors.</p>
        <div><div class="seg" role="group" aria-label="Theme">${[["system","Same as device"],["light","Light"],["dark","Dark"]].map(([k,l])=>`<button data-th="${k}" class="${th===k?"on":""}" aria-pressed="${th===k}">${l}</button>`).join("")}</div></div>
        <p class="sm" style="margin:0">Saved on this device.</p></section>
      <section class="card"><h2>Backup and restore</h2><p class="hint">One file with all your courses, students, scores, form templates and profile.</p>
        <div class="okbox ${old?"warn":""}">${esc(lbt)}</div>
        <div class="tools"><button class="primary" id="bkBtn">Download backup</button><button id="rsBtn">Restore from file</button></div><input type="file" id="rsFile" accept=".json,application/json" hidden>
        <p class="sm" style="margin:0">A reminder appears when your last backup is more than 7 days old. Also keep an Excel copy of each section (Reports → Print and export → Class record).</p></section>
    </div>
  </div>
  <section class="card"><div class="tools"><div style="flex:1 1 260px"><h2>Form templates</h2><p class="hint">Word files filled with your class lists, and the Excel academic risk report. Use them from Reports → Print and export.</p></div><button class="primary" id="tplUp">Upload template</button></div>
    <div>${templates.length?templates.map(t=>`<div class="tplrow"><span class="badge ${isRiskTpl(t)?"xl":isSeat(t)?"seat":isIA(t)?"ia":""}">${isRiskTpl(t)?"Risk report":isSeat(t)?"Seat plan":isIA(t)?"Item analysis":"List"}</span><div><b>${esc(t.name)}</b><div class="sm">${esc(t.fileName||"")}${t.summary?" · "+esc(t.summary):""}</div></div><button data-tdel="${t.id}">Delete</button></div>`).join(""):`<p class="sm">No templates yet. Upload an Acknowledgment Receipt, seat plan or other Word form once and reuse it for every section.</p>`}</div></section>
  <div class="setgrid">
    <section class="card"><h2>Course setups</h2><p class="hint">Start a course from a co-faculty's ILOs, tasks and weights. Students and scores are never shared. To share one of yours, open that course's Course setup.</p>
      <div class="tools"><button id="impBtn">Import a setup</button></div></section>
    <section class="card"><h2>Account</h2><p class="hint">Signed in as <b>${esc(user.email)}</b>. Each faculty member can see only their own records.</p>
      <div class="tools"><button id="setBack">Back to ${esc(cur()?.code||"your courses")}</button></div></section>
  </div>`;
  const prof=(id,k)=>{$(id).oninput=e=>{profile[k]=e.target.value;saveProfileSoon()}};prof("#pfIns","instructor");prof("#pfChair","chair");prof("#pfCol","college");
  m.querySelectorAll("[data-th]").forEach(b=>b.onclick=()=>{setTheme(b.dataset.th);renderMain()});
  $("#bkBtn").onclick=backup;$("#rsBtn").onclick=()=>$("#rsFile").click();$("#rsFile").onchange=e=>{const f=e.target.files[0];e.target.value="";if(f)restoreFile(f)};
  $("#impBtn").onclick=()=>openImportSetup(null);
  $("#tplUp").onclick=()=>uploadTemplate(()=>renderMain());
  m.querySelectorAll("[data-tdel]").forEach(b=>b.onclick=()=>arm(b,async()=>{const id=b.dataset.tdel;templates=templates.filter(x=>x.id!==id);try{await store.removeTemplate(id)}catch(e){}toast("Template deleted.");renderMain()},"Tap again to delete"));
  $("#setBack").onclick=()=>{view.page=null;saveView();render()};
}
