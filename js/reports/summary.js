/* ---------- summary ---------- */
function renderSummary(c){
  const sec=curSection(c),tc=$("#tabc");
  if(!sec){tc.innerHTML=`<div class="empty"><p>Add a section first.</p></div>`;return}
  const res=activeOf(sec).map(st=>({st,r:calc(c,st)}));const nDrp=sec.students.length-res.length;
  const count=k=>res.filter(x=>x.r.status[0]===k).length;
  const done=res.filter(x=>x.r.complete);
  const dist=SCALE.map(([lo,g])=>[g,done.filter(x=>x.r.eq===g).length]);const mx=Math.max(1,...dist.map(d=>d[1]));
  const cannot=res.filter(x=>!x.r.complete&&!x.r.bad&&x.r.hi<75);
  const narrow=res.filter(x=>!x.r.complete&&!x.r.bad&&x.r.hi>=75&&x.r.hi<80);
  const nm=x=>`${esc(x.st.name||"(no name)")} <span class="sm">${esc(x.st.sr)}</span>`;
  tc.innerHTML=`${sectionBar(c,sec)}
  <div class="tiles">
    <div class="tile"><span>Active students</span><b>${res.length}</b></div>
    <div class="tile"><span>Passed</span><b class="ok">${count("Passed")}</b></div>
    <div class="tile"><span>REM</span><b style="color:var(--warn)">${count("REM")}</b></div>
    <div class="tile"><span>Failed</span><b class="no">${count("Failed")}</b></div>
    <div class="tile"><span>INC</span><b>${count("INC")}</b></div>
    <div class="tile"><span>DRP</span><b>${nDrp}</b></div>
    <div class="tile"><span>Cannot pass</span><b class="no">${cannot.length}</b></div>
  </div>
  <div class="two">
    <div class="card"><h2>Grade distribution</h2><p class="hint">Students with complete scores only (${done.length} of ${res.length}).</p>
      <div class="dist">${dist.map(([g,n])=>`<div class="dr"><span>${g}</span><div class="track"><div class="fill" style="width:${n/mx*100}%"></div></div><span>${n}</span></div>`).join("")}</div></div>
    <div class="card"><h2>Students at risk</h2>
      <p class="hint"><b>Cannot pass</b>: below 75 even with perfect scores on the remaining tasks.</p>
      ${cannot.length?`<ol class="plist">${cannot.map(x=>`<li>${nm(x)} · highest ${x.r.hi}% (${equiv(x.r.hi)})</li>`).join("")}</ol>`:`<p class="sm">None</p>`}
      <p class="hint"><b>Narrow path</b>: can still pass, but the highest possible is below 80.</p>
      ${narrow.length?`<ol class="plist">${narrow.map(x=>`<li>${nm(x)} · highest ${x.r.hi}%</li>`).join("")}</ol>`:`<p class="sm">None</p>`}
    </div>
  </div>
  <div class="tools"><button id="csv2">Export class record</button></div>`;
  bindSectionBar(c);
  $("#csv2").onclick=()=>openExport(c,sec);
}
