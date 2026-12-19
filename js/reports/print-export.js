/* ---------- Reports → Print and export ---------- */
function renderPrint(c){
  const tc=$("#tabc"),sec=curSection(c);
  const has=k=>templates.some(t=>k==="risk"?isRiskTpl(t):k==="ia"?(/^Item analysis/i.test(t.summary||"")||/^Item analysis/i.test(t.name||"")):!isRiskTpl(t)&&!/^Item analysis/i.test(t.summary||""));
  const C=[["DOC","Item analysis","Fills your Item Analysis form per section, plus all sections combined.",has("ia")?"Word · from your template":"Upload the Item Analysis template first","forms"],
    ["XLS","Academic risk report","Categories 1–3 per section, with Narrow Path and Validation sheets.",has("risk")?"Excel · from your template":"Upload the Academic Risk Monitoring template first","forms"],
    ["PDF","Grade slips","One slip per student with scores, grade and remarks.","Print or save as PDF","slips"],
    ["DOC","Class list forms","Acknowledgment receipts, seat plan and other Word forms.",has("list")?"Word · from your templates":"Upload a Word form first","forms"],
    ["XLS","Class record","The full record of a section with transmuted grades.","Excel or CSV","export"],
    ["XLS","Attendance summary","Every meeting, absence hours and the limit.","Excel","att"],
    ["CSV","Rankings","Top, Middle and Bottom lists.","Opens Rankings","rank"],
    ["ZIP","Backup","Everything in all your courses, to keep outside the system.",esc(lastBackupText()[0]),"backup"]];
  tc.innerHTML=`${c.sections.length>1?sectionBar(c,sec,false):""}
    <div class="pgrid"><div class="pcards">${C.map(([f,t,d,m,k],i)=>`<button class="pcard" data-pk="${k}" data-pi="${i}"><span class="ph2"><span class="fic ${f}">${f}</span><b>${t}</b></span><span class="pd">${d}</span><span class="pm">${m}</span></button>`).join("")}</div>
    <aside class="card"><h2>Your templates</h2><p class="hint">Uploaded once, used in every course.</p>
      ${templates.length?templates.map(t=>`<div class="tplmini"><span class="fic ${isRiskTpl(t)?"XLS":"DOC"}">${isRiskTpl(t)?"XLS":"DOC"}</span><span><b>${esc(t.name)}</b><small>${esc(t.fileName||"")}</small></span></div>`).join(""):`<p class="sm">No templates yet.</p>`}
      <button class="dashed" id="pUp">+ Upload Word or Excel template</button></aside></div>`;
  if(c.sections.length>1)bindSectionBar(c);
  tc.querySelectorAll("[data-pk]").forEach(b=>b.onclick=()=>{const k=b.dataset.pk,s=curSection(c);
    if(k==="backup")return backup();if(k==="rank")return goTab("rank");
    if(!s){toast("Add a section first.");return}
    if(k==="forms"){const i=+b.dataset.pi,want=i===0?"ia":i===1?"risk":"list";const tp=templates.find(t=>want==="risk"?isRiskTpl(t):want==="ia"?(/^Item analysis/i.test(t.summary||"")||/^Item analysis/i.test(t.name||"")):!isRiskTpl(t));if(tp){view.formTpl=tp.id;saveView()}return openForms(c,s)}
    if(k==="slips")return openSlips(c,s);if(k==="export")return openExport(c,s);if(k==="att")return attExcel(c,s)});
  $("#pUp").onclick=()=>uploadTemplate(()=>renderMain());
}
