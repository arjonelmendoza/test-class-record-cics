/* ---------- compare sections ---------- */
function renderCompare(c){
  const tc=$("#tabc");
  if(!c.sections.length){tc.innerHTML=`<div class="empty"><p>Add sections to compare them.</p></div>`;return}
  const S=c.sections.map(sec=>{
    const res=activeOf(sec).map(st=>({st,r:calc(c,st)}));const cnt=k=>res.filter(x=>x.r.status[0]===k).length;
    const av=res.map(x=>x.r.curAvg).filter(v=>v!==null);
    return{sec,n:res.length,drp:sec.students.length-res.length,avg:av.length?av.reduce((a,b)=>a+b,0)/av.length:null,
      passed:cnt("Passed"),rem:cnt("REM"),failed:cnt("Failed"),inc:cnt("INC"),cannot:res.filter(x=>!x.r.complete&&!x.r.bad&&x.r.hi<75).length,
      ts:taskStats(c,sec),ilos:iloStats(c,sec).ilos};
  });
  const avs=S.map(x=>x.avg).filter(v=>v!==null),best=Math.max(...avs),worst=Math.min(...avs);
  const shade=v=>v===null?"":v<50?"cell-no":v<75?"":"cell-ok";
  const heat=v=>v===null?"heat-na":v<50?"heat-lo":v<75?"heat-mid":"heat-hi";
  tc.innerHTML=`
  <div class="card"><h2>Sections at a glance</h2><p class="hint"><b>Current average</b> is each student's weighted average of transmuted grades on the tasks with scores so far, averaged over the section's active students. Sections can be at different points in the term, so compare tasks and ILOs below for a fair view.</p>
    <div class="cmpcards">${S.map(x=>{const tag=avs.length>1&&x.avg===best?["Highest","st-pass"]:avs.length>1&&x.avg===worst?["Lowest","st-fail"]:null;const T=x.n||1;
      return`<div class="cmpcard ${tag?tag[1]:""}"><div style="display:flex;gap:6px;align-items:center"><b>${esc(x.sec.name)}</b>${tag?`<span class="pill ${tag[1]}" style="font-size:11px">${tag[0]}</span>`:""}</div>
        <b class="big">${x.avg===null?"–":fmt(x.avg,1)}</b><span class="sm">current average · ${x.n} active${x.drp?` · ${x.drp} DRP`:""}</span>
        <div class="sbar" style="height:8px">${[[x.passed,"var(--pass)"],[x.rem,"var(--warn)"],[x.failed,"var(--fail)"],[x.inc,"var(--line)"]].map(([n,col])=>n?`<span style="width:${n/T*100}%;background:${col}"></span>`:"").join("")}</div>
        <span class="sm">Passed ${x.passed} · REM ${x.rem} · Failed ${x.failed} · INC ${x.inc}${x.cannot?` · <b class="no">${x.cannot} can't pass</b>`:""}</span></div>`}).join("")}</div></div>
  <div class="card"><h2>Passing rate per task</h2><p class="hint">Share of students with at least 60% of the points (a transmuted grade of 75), out of those with a score.</p>
    <div class="tw"><table class="heat"><thead><tr><th class="l">Task</th>${S.map(x=>`<th>${esc(x.sec.name)}</th>`).join("")}</tr></thead><tbody>
    ${c.tasks.map((t,i)=>`<tr><td class="l"><b>${esc(taskLabel(c,t))}</b><div class="sm">${esc(iloCode(c,t.iloId))} · ${esc(wFmt(t.weight))}%</div></td>${S.map(x=>{const st=x.ts[i];
      return st.n?`<td class="${heat(st.passRate)}" title="${st.passN} of ${st.n} passed · average ${fmt(st.avg/st.T*100,0)}% of the points">${fmt(st.passRate,0)}%</td>`:`<td class="heat-na" title="${st.given?"No scores yet":"Not yet given"}">${st.given?"–":""}</td>`}).join("")}</tr>`).join("")}
    </tbody></table></div>
    <div class="legend"><span><i class="heat-lo"></i>below 50%</span><span><i class="heat-mid"></i>50–74%</span><span><i class="heat-hi"></i>75% and up</span><span><i class="heat-na"></i>not yet given or no scores</span><span>Hover a cell for details.</span></div></div>
  <div class="card"><h2>ILO attainment per section</h2><p class="hint">Share of students who attained each ILO. ✓ means the target was met.</p>
    <div class="tw"><table class="heat"><thead><tr><th class="l">ILO</th>${S.map(x=>`<th>${esc(x.sec.name)}</th>`).join("")}</tr></thead><tbody>
    ${c.ilos.map((il,i)=>`<tr><td class="l"><b>${esc(il.code)}</b><div class="sm">pass ${iloPass(c,il)} · target ${iloTarget(c,il)}%</div></td>${S.map(x=>{const y=x.ilos[i];
      return y.result==="Pending"?`<td class="heat-na">Pending</td>`:`<td class="${y.result==="Met"?"heat-hi":"heat-lo"}" title="${y.att} of ${y.n} attained">${fmt(y.pct,0)}% ${y.result==="Met"?"✓":"✗"}</td>`}).join("")}</tr>`).join("")}
    </tbody></table></div></div>`;
}
