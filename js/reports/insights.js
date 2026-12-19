/* ---------- insights ---------- */
function renderInsights(c){
  const sec=curSection(c),tc=$("#tabc");
  if(!sec){tc.innerHTML=`<div class="empty"><p>Add a section first.</p></div>`;return}
  const ts=taskStats(c,sec);
  const res=activeOf(sec).map(st=>{const r=calc(c,st);return{st,r,al:alertsOf(c,st,r,sec)}});
  const groups=["Cannot pass","Narrow path","Dropping","No score yet"].map(k=>[k,res.filter(x=>x.al.some(a=>a[0]===k)).map(x=>({x,d:x.al.find(a=>a[0]===k)}))]);
  const checks=dataChecks(c,sec);
  tc.innerHTML=`${sectionBar(c,sec)}
  <div class="card"><h2>Task analysis</h2><p class="hint">Passing means at least 60% of the points (a transmuted grade of 75). Blank scores are not counted.</p>
    <div class="tw"><table><thead><tr><th class="l">Task</th><th>ILO</th><th>Scored</th><th>Average</th><th>Highest</th><th>Lowest</th><th>Passing</th><th class="l">Flags</th></tr></thead><tbody>
    ${ts.map(s=>{const f=[];
      if(!s.n)f.push(`<span class="flag st-inc">No scores yet</span>`);
      else{if(s.passRate<50)f.push(`<span class="flag st-fail">Hard: only ${s.passN} of ${s.n} passed</span>`);else if(s.passRate>=90)f.push(`<span class="flag st-pass">Most passed</span>`)}
      if(s.given&&s.blanks)f.push(`<span class="flag st-rem">${s.blanks} blank</span>`);
      if(s.bad)f.push(`<span class="flag st-fail">${s.bad} invalid</span>`);
      return`<tr><td class="l"><b>${esc(taskLabel(c,s.t))}</b><div class="sm">${esc(wFmt(s.t.weight))}% · /${esc(s.t.total)}${s.given?" · Given":""}</div></td><td>${esc(iloCode(c,s.t.iloId))}</td>
        <td class="num">${s.n}</td><td class="num">${s.n?`${fmt(s.avg)} (${fmt(s.avg/s.T*100,1)}%)`:"–"}</td><td class="num">${s.n?s.hi:"–"}</td><td class="num">${s.n?s.lo:"–"}</td>
        <td class="num">${s.n?`${s.passN}/${s.n} (${fmt(s.passRate,1)}%)`:"–"}</td><td class="l" style="white-space:normal;min-width:150px">${f.join("")}</td></tr>`}).join("")}
    </tbody></table></div></div>
  <div class="card"><h2>Students needing attention</h2>
    <div class="two">${groups.map(([k,list])=>`<div><p class="hint" style="margin-bottom:4px"><b>${k}</b> (${list.length})</p>${list.length?`<ol class="plist">${list.map(({x,d})=>`<li>${esc(x.st.name||"(no name)")} <span class="sm">${esc(d[2])}</span></li>`).join("")}</ol>`:`<p class="sm">None</p>`}</div>`).join("")}</div></div>
  <div class="card"><h2>Data checks</h2>${checks.length?`<ul class="plist">${checks.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:`<p class="hint">No problems found in this section's records.</p>`}</div>`;
  bindSectionBar(c);
}
function renderExam(c){
  const sec=curSection(c),tc=$("#tabc");
  if(!sec){tc.innerHTML=`<div class="empty"><p>Add a section first.</p></div>`;return}
  tc.innerHTML=`${sectionBar(c,sec)}<div class="card" id="exCard"></div>`;
  bindSectionBar(c);renderExamCard(c,sec);
}
