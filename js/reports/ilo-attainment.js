/* ---------- ILO attainment ---------- */
function iloStats(c,sec){
  const res=activeOf(sec).map(st=>({st,r:calc(c,st)}));
  const ilos=c.ilos.map(i=>{
    const pass=iloPass(c,i),target=iloTarget(c,i);
    const scored=res.filter(x=>x.r.iloS[i.id]!==undefined);
    const att=scored.filter(x=>gRound(x.r.iloS[i.id])>=pass).length;
    const pct=scored.length?att/scored.length*100:null;
    const tasks=c.tasks.filter(t=>t.iloId===i.id);
    return{i,pass,target,tasks,n:scored.length,att,pct,result:pct===null?"Pending":pct>=target?"Met":"Not met"};
  });
  return{res,ilos};
}
function renderILO(c){
  const sec=curSection(c),tc=$("#tabc");
  if(!sec){tc.innerHTML=`<div class="empty"><p>Add a section first.</p></div>`;return}
  const {res,ilos}=iloStats(c,sec);
  tc.innerHTML=`${sectionBar(c,sec)}
  <div class="card"><h2>Class attainment · ${esc(sec.name)}</h2>
    <p class="hint">A student attains an ILO when their weighted average on the tasks aligned to it reaches the passing level. The ILO is <b>Met</b> when the share of students who attained it reaches the target. Only tasks with scores (or marked Given) are counted. Change the levels in Course setup.</p>
    <div class="tw"><table><thead><tr><th class="l">ILO</th><th class="l">Description</th><th class="l">Aligned tasks</th><th>Passing</th><th>Target</th><th>Attained</th><th>Result</th></tr></thead><tbody>
    ${ilos.map(x=>`<tr><td class="l"><b>${esc(x.i.code)}</b></td><td class="l" style="min-width:220px;white-space:normal">${esc(x.i.desc)||'<span class="sm">No description</span>'}</td>
      <td class="l sm" style="white-space:normal;min-width:160px">${x.tasks.map(t=>esc(t.name)+` (${esc(wFmt(t.weight))}%${t.grp?` of ${esc(wFmt(t.grp.w))}%`:""})`).join(", ")||"None"}</td>
      <td class="num">${x.pass}</td><td class="num">${x.target}%</td>
      <td class="att">${x.n?`${x.att} / ${x.n} (${fmt(x.pct,1)}%)`:"–"}</td>
      <td><span class="pill ${x.result==="Met"?"st-pass":x.result==="Not met"?"st-fail":"st-inc"}">${x.result}</span></td></tr>`).join("")}
    </tbody></table></div></div>
  ${cqiCard(c,sec,ilos)}
  ${res.length?`<div class="card"><h2>Per student</h2>${sec.students.length>res.length?`<p class="hint">${sec.students.length-res.length} dropped student${sec.students.length-res.length===1?" is":"s are"} not included.</p>`:""}
    <div class="tw"><table class="rec"><thead><tr><th class="sticky c0">#</th><th class="sticky c1 l">SR-Code</th><th class="sticky c2 l">Name</th>${ilos.map(x=>`<th>${esc(x.i.code)}<div class="tm">pass ${x.pass}</div></th>`).join("")}</tr></thead><tbody>
    ${res.map(({st,r},n)=>`<tr><td class="sticky c0">${n+1}</td><td class="sticky c1 l num">${esc(st.sr)}</td><td class="sticky c2 l">${esc(st.name)}</td>
      ${ilos.map(x=>{const v=r.iloS[x.i.id];if(v===undefined)return`<td class="sm">–</td>`;const ok=gRound(v)>=x.pass;return`<td class="att ${ok?"cell-ok":"cell-no"}">${fmt(v)} <span class="${ok?"ok":"no"}">${ok?"✓":"✗"}</span></td>`}).join("")}</tr>`).join("")}
    </tbody></table></div></div>`:""}`;
  bindSectionBar(c);
}

function cqiCard(c,sec,ilos){
  const assessed=ilos.filter(x=>x.result!=="Pending");if(!assessed.length)return"";
  const nm=ilos.filter(x=>x.result==="Not met");
  if(!nm.length)return`<div class="card"><h2>CQI insights</h2><p class="hint"><b class="ok">All assessed ILOs met their targets.</b> Keep the current strategies and continue monitoring the ILOs that are still pending.</p></div>`;
  const ts=taskStats(c,sec);
  return`<div class="card"><h2>CQI insights</h2><p class="hint">Suggested starting points for ILOs that did not meet the target. Review them against what happened in class before using them in your report.</p>
  ${nm.map(x=>{
    const rows=ts.filter(s=>s.t.iloId===x.i.id&&s.n>0).sort((a,b)=>a.passRate-b.passRate);
    const low=rows[0],high=rows[rows.length-1],gap=x.target-x.pct,notAtt=x.n-x.att;const acts=[];
    if(low&&low.passRate<50)acts.push(`Hold a review or re-teach the topics assessed in <b>${esc(taskLabel(c,low.t))}</b>, where only ${low.passN} of ${low.n} students passed (${fmt(low.passRate,1)}%).`);
    if(rows.length>1&&high.passRate-low.passRate>=20)acts.push(`Check whether <b>${esc(taskLabel(c,low.t))}</b> matches the difficulty of the other ${esc(x.i.code)} tasks. ${esc(taskLabel(c,high.t))} had ${fmt(high.passRate,1)}% passing.`);
    const miss=rows.reduce((a,s)=>a+(s.given?s.blanks:0),0);if(miss)acts.push(`Encode or follow up on ${miss} blank score${miss===1?"":"s"} in given ${esc(x.i.code)} tasks. Attainment is based only on the scores entered.`);
    acts.push(gap<=10?`The class is ${fmt(gap,1)} points below the ${x.target}% target. Targeted reinforcement for the ${notAtt} student${notAtt===1?"":"s"} who did not attain it may be enough.`:`The class is ${fmt(gap,1)} points below the ${x.target}% target. Add practice activities aligned to ${esc(x.i.code)} and revisit how it is taught.`);
    return`<div class="cqi"><h3>${esc(x.i.code)} · ${x.att} of ${x.n} attained (${fmt(x.pct,1)}%), target ${x.target}%</h3>
      ${rows.length?`<p class="sm" style="margin:0">Aligned tasks, lowest passing rate first: ${rows.map(s=>`${esc(taskLabel(c,s.t))} ${fmt(s.passRate,1)}%`).join(" · ")}</p>`:""}
      <ul>${acts.map(a=>`<li>${a}</li>`).join("")}</ul></div>`}).join("")}</div>`;
}
