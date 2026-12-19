/* ---------- course setup: assessment tasks editor ---------- */
function removePart(c,t){
  const gid=t.grp&&t.grp.id;
  c.tasks=c.tasks.filter(x=>x.id!==t.id);
  c.sections.forEach(s=>{if(s.given)delete s.given[t.id];s.students.forEach(st=>{if(st.scores)delete st.scores[t.id]})});
  if(!gid)return;
  const M=c.tasks.filter(x=>x.grp&&x.grp.id===gid);
  if(M.length===1){const m=M[0],W=m.grp.w,mode=m.grp.mode;m.weight=W;if(mode==="points"&&num(m.grp.v)>0)m.total=m.grp.v;delete m.grp}
  else regroup(c,gid);
}
function renderTasks(c){
  const card=$("#taskCard"),bd=$("#bdCard");if(!card)return;
  const E=taskEntries(c),ws=weightSum(c),ok=Math.abs(ws-100)<1e-6;
  if(view.editTask&&!E.some(e=>e.id===view.editTask))view.editTask=null;
  const chip=id=>{const col=iloColor(c,id);return`<span class="ichip" style="--ic:${col}">${esc(iloCode(c,id))}</span>`};
  const share=e=>{const M=e.members;if(!e.grp)return M[0].iloId?[{id:M[0].iloId,f:1}]:[];const v=M.map(m=>{const x=num(m.grp.v);return x>0?x:0}),S=v.reduce((a,b)=>a+b,0);return M.map((m,i)=>({id:m.iloId,f:S>0?v[i]/S:0}))};
  const compact=e=>{const t=e.members[0],W=entryWeight(e),sh=share(e);
    const pts=e.grp?e.members.reduce((a,m)=>a+(num(m.total)>0?num(m.total):0),0):t.total;
    return`<div class="trow">
      <div class="tnm"><b>${esc(t.name||"Untitled task")}</b><span class="sm">${e.grp?`${e.members.length} ILOs · split by ${t.grp.mode==="percent"?"percent":"points"}`:t.iloId?"One ILO":'<span style="color:var(--warn)">No ILO yet</span>'}</span></div>
      <div class="tchips">${sh.map(x=>chip(x.id)).join("")}</div>
      <div><div class="tsplit">${sh.map(x=>`<span style="width:${x.f*100}%;background:${iloColor(c,x.id)}"></span>`).join("")}</div><div class="sm num">${sh.length?sh.map(x=>`${esc(iloCode(c,x.id))} ${wFmt(W*x.f)}%`).join(" · "):"–"}</div></div>
      <div class="num tw8">${wFmt(W)}%</div><div class="num tw8 sm">${esc(pts===""?"–":pts)}</div>
      <button data-edit="${e.id}">Edit</button></div>`};
  const editor=e=>{
    const M=e.members,t=M[0],W=entryWeight(e),mode=e.grp?(t.grp.mode==="percent"?"percent":"points"):"single";
    const covered=M.map(m=>m.iloId).filter(Boolean),sh=share(e);
    const vals=e.grp?M.map(m=>{const x=num(m.grp.v);return x>0?x:0}):[],S=vals.reduce((a,b)=>a+b,0);
    const totalPts=e.grp?(mode==="points"?S:M.reduce((a,m)=>a+(num(m.total)>0?num(m.total):0),0)):num(t.total);
    const warn=[];
    if(e.grp&&M.some(m=>!(num(m.grp.v)>0)))warn.push(mode==="points"?"Type the points for every ILO, or remove the ILOs this task doesn't cover.":"Type the percent for every ILO.");
    if(mode==="percent"&&S>0&&Math.abs(S-100)>1e-6)warn.push(`The ILO percents add up to ${wFmt(S)}%. They must total 100%.`);
    if(mode==="percent"&&M.some(m=>!(num(m.total)>0)))warn.push("Type the total points of every ILO part.");
    if(!(W>0))warn.push("Type the task's weight.");
    const top=sh.slice().sort((a,b)=>b.f-a.f)[0];
    const insight=e.grp&&S>0&&W>0?(sh.every(x=>Math.abs(x.f-sh[0].f)<1e-9)?`Each ILO gets an equal share: ${wFmt(W*sh[0].f)}% each.`:`${esc(iloCode(c,top.id))} carries most of this task: ${wFmt(W*top.f)} of its ${wFmt(W)}%.`):"";
    return`<div class="tedit" data-entry="${e.id}">
      <div class="trow1">
        <label class="f grow1">Task name<input data-fk="name" value="${esc(t.name)}" placeholder="e.g. Laboratory Activities"></label>
        <label class="f">Weight<span class="unit"><input data-fk="w" inputmode="decimal" value="${esc(e.grp?t.grp.w:t.weight)}"><i>%</i></span></label>
        ${mode==="single"?`<label class="f">Total points<input data-fk="tot" class="num" inputmode="decimal" value="${esc(t.total)}" style="width:110px"></label>`
          :`<div class="f">Total points<span class="calc num">${totalPts||"–"} <small>computed</small></span></div>`}
      </div>
      <div class="f">ILOs this task covers <span class="sm" style="text-transform:none;letter-spacing:0;font-weight:400">Tap to add or remove</span>
        <div class="ichips">${c.ilos.length?c.ilos.map(il=>{const on=covered.includes(il.id);return`<button class="itog ${on?"on":""}" style="--ic:${iloColor(c,il.id)}" data-tog="${il.id}" aria-pressed="${on}" title="${esc(il.desc||"")}"><i></i>${esc(il.code||"ILO")}<b>${on?"✓":"+"}</b></button>`}).join(""):`<span class="sm">Add ILOs above first.</span>`}</div></div>
      ${e.grp?`<div class="f"><div class="tsplith"><span>${mode==="points"?"Points per ILO, from your syllabus":"Percent of the task per ILO"}</span>
          <div class="seg sm2" role="group" aria-label="Split by"><button data-mode="points" class="${mode==="points"?"on":""}">Points</button><button data-mode="percent" class="${mode==="percent"?"on":""}">Percent of task</button></div></div>
        <div class="tlines"><div class="tline th ${mode==="percent"?"pc":""}"><div>ILO</div><div>${mode==="points"?"Points":"Percent"}</div>${mode==="percent"?"<div>Total pts</div>":""}<div>Share of this task</div><div class="r">Of task</div><div class="r">Of final grade</div></div>
          ${M.map((m,i)=>{const il=c.ilos.find(x=>x.id===m.iloId),f=S>0?vals[i]/S:0;return`<div class="tline ${mode==="percent"?"pc":""}"><div class="tilo"><span class="sq" style="background:${iloColor(c,m.iloId)}"></span><div><b>${esc(il?.code||"ILO")}</b><div class="sm ell">${esc(il?.desc||"")}</div></div></div>
            <div><input class="num" data-fk="v:${m.id}" inputmode="decimal" value="${esc(m.grp.v??"")}" aria-label="${esc(il?.code||"ILO")} ${mode==="points"?"points":"percent"}" placeholder="–"></div>
            ${mode==="percent"?`<div><input class="num" data-fk="pt:${m.id}" inputmode="decimal" value="${esc(m.total??"")}" aria-label="${esc(il?.code||"ILO")} total points" placeholder="–"></div>`:""}
            <div class="sbar2"><span style="width:${f*100}%;background:${iloColor(c,m.iloId)}"></span></div><div class="num r muted">${S>0?wFmt(f*100)+"%":"–"}</div><div class="num r strong">${S>0&&W>0?wFmt(W*f)+"%":"–"}</div></div>`}).join("")}
          <div class="tline tot ${mode==="percent"?"pc":""}"><div>Total</div><div class="num">${mode==="points"?(S||"–"):(S?wFmt(S)+"%":"–")}</div>${mode==="percent"?`<div class="num">${totalPts||"–"}</div>`:""}<div></div><div class="num r ${S>0&&(mode!=="percent"||Math.abs(S-100)<1e-6)?"okc":"noc"}">${S>0?(mode==="percent"?wFmt(S):"100")+"%":"–"}</div><div class="num r ${S>0&&W>0?"okc":"noc"}">${W>0?wFmt(W)+"%":"–"}</div></div>
        </div></div>
        ${S>0&&W>0?`<div class="f">How this task's ${wFmt(W)}% of the final grade is shared<div class="bigbar">${sh.map(x=>`<span style="width:${x.f*100}%;background:${iloColor(c,x.id)}">${x.f>=.15?`${esc(iloCode(c,x.id))} · `:""}${wFmt(W*x.f)}%</span>`).join("")}</div>
          <p class="hint" style="margin:0"><b style="color:var(--ink)">${insight}</b> Each part is scored separately in the Class record, out of its own points.</p></div>`:""}`
      :`<div class="f">Exam parts <span class="sm" style="text-transform:none;letter-spacing:0;font-weight:400">optional, for Exam analysis</span><input data-parts value="${esc(partsText(t.parts))}" placeholder="e.g. 50x1 or 40x1 + 2x5" style="max-width:280px"></div>`}
      ${warn.length?`<div class="warnbox">${warn.map(esc).join("<br>")}</div>`:""}
      <div class="tfoot"><button class="link danger" id="tRemove">Remove task</button><span class="grow"></span><button class="primary" id="tDone">Done</button></div></div>`;
  };
  card.innerHTML=`<div class="thead1"><div><h2>Assessment tasks</h2><p class="hint">For each task: its weight, the ILOs it covers, and, when it covers several ILOs, each ILO's points from your syllabus. Everything else is computed. Scores are transmuted with (Score ÷ Total) × 62.5 + 37.5 at 60% and above, and (Score ÷ Total) × 41.6667 + 50 below 60%. Final grades are rounded to the nearest whole number.</p></div>
      <div class="wmeter"><div><span>Total weight</span><b class="${ok?"okc":"noc"}">${wFmt(ws)} of 100%${ok?" ✓":""}</b></div><div class="wbar">${E.map(e=>`<span title="${esc(e.members[0].name||"Task")} ${wFmt(entryWeight(e))}%" style="width:${Math.min(entryWeight(e),100)}%;${e.id===view.editTask?"background:var(--accent)":""}"></span>`).join("")}</div></div></div>
    ${E.length?`<div class="trow th"><div>Task</div><div>ILOs</div><div>Split of the task</div><div class="tw8">Weight</div><div class="tw8">Points</div><div></div></div>
      ${E.map(e=>e.id===view.editTask?editor(e):compact(e)).join("")}`:`<p class="sm">No tasks yet.</p>`}
    <div><button id="addTask" class="dashed">+ Add task</button></div>`;
  renderBreakdown(c,bd,E);
  const q=s=>card.querySelector(s);
  card.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>{view.editTask=b.dataset.edit;saveView();renderTasks(c);q(".tedit input")?.focus()});
  q("#addTask").onclick=()=>{const t={id:uid(),name:"",iloId:c.ilos[0]?.id||"",weight:"",total:""};c.tasks.push(t);view.editTask=t.id;saveView();dirty(c);renderTasks(c);q('[data-fk="name"]')?.focus()};
  const ed=q(".tedit");if(!ed)return;
  const e=E.find(x=>x.id===ed.dataset.entry),M=e.members,t=M[0];
  const redraw=fk=>{const a=document.activeElement,pos=a&&a.selectionStart;renderTasks(c);if(fk){const n=card.querySelector(`[data-fk="${fk}"]`);if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(x){}}}};
  ed.querySelectorAll("[data-fk]").forEach(inp=>inp.oninput=()=>{
    const fk=inp.dataset.fk,v=inp.value;
    if(fk==="name"){M.forEach(m=>m.name=v);dirty(c);return}
    if(fk==="w"){if(e.grp){M.forEach(m=>m.grp.w=v);regroup(c,e.id)}else t.weight=v;dirty(c);return redraw(fk)}
    if(fk==="tot"){t.total=v;dirty(c);return redraw(fk)}
    const [k,id]=fk.split(":"),m=M.find(x=>x.id===id);if(!m)return;
    if(k==="v")m.grp.v=v;else if(k==="pt")m.total=v;
    regroup(c,e.id);dirty(c);redraw(fk);
  });
  ed.querySelector('[data-fk="name"]').onchange=()=>renderTasks(c);
  ed.querySelectorAll("[data-tog]").forEach(b=>b.onclick=()=>{
    const id=b.dataset.tog,has=M.find(m=>m.iloId===id);
    if(has){
      if(!e.grp){t.iloId="";dirty(c);return renderTasks(c)}
      const n=c.sections.reduce((a,s)=>a+s.students.filter(st=>num(st.scores?.[has.id])!==null).length,0);
      const go=()=>{removePart(c,has);if(!c.tasks.some(x=>x.grp&&x.grp.id===e.id))view.editTask=c.tasks.find(x=>x.id===M.find(m=>m!==has)?.id)?.id||view.editTask;dirty(c);renderTasks(c)};
      if(n)return arm(b,go,`Remove ${iloCode(c,id)} and its ${n} score${n===1?"":"s"}?`);
      return go();
    }
    if(!e.grp&&!t.iloId){t.iloId=id;dirty(c);return renderTasks(c)}
    let gid=e.id;
    if(!e.grp){gid=uid();t.grp={id:gid,w:t.weight,mode:"points",v:t.total??""};view.editTask=gid}
    const nt={id:uid(),name:t.name,iloId:id,weight:0,total:"",grp:{id:gid,w:t.grp.w,mode:t.grp.mode,v:""}};
    c.sections.forEach(s=>{if(s.given&&s.given[t.id])s.given[nt.id]=true});
    const order=c.ilos.map(x=>x.id),last=c.tasks.indexOf(M[M.length-1]);c.tasks.splice(last+1,0,nt);
    const grpM=c.tasks.filter(x=>x.grp&&x.grp.id===gid);grpM.sort((a,b)=>order.indexOf(a.iloId)-order.indexOf(b.iloId));
    const first=c.tasks.indexOf(grpM.reduce((a,b)=>c.tasks.indexOf(a)<c.tasks.indexOf(b)?a:b));c.tasks=c.tasks.filter(x=>!grpM.includes(x));c.tasks.splice(first,0,...grpM);
    regroup(c,gid);saveView();dirty(c);renderTasks(c);card.querySelector(`[data-fk="v:${nt.id}"]`)?.focus();
  });
  ed.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{const md=b.dataset.mode;if(t.grp.mode===md)return;
    M.forEach(m=>{if(md==="percent"){m.grp.mode="percent";m.grp.v=wFmt(num(m.weight)/entryWeight(e)*100)}else{m.grp.mode="points";m.grp.v=m.total??""}});regroup(c,e.id);dirty(c);renderTasks(c)});
  const pi=ed.querySelector("[data-parts]");if(pi)pi.onchange=()=>{const v=pi.value.trim();if(!v){delete t.parts;dirty(c);return}const ps=parseParts(v);if(!ps){toast('Write exam parts like "50x1" or "40x1 + 2x5".');pi.value=partsText(t.parts);return}t.parts=ps;pi.value=partsText(ps);dirty(c);const tot=ps.reduce((a,x)=>a+x.n*x.p,0);if(num(t.total)>0&&Math.abs(tot-num(t.total))>1e-9)toast(`Exam parts add up to ${pc(tot)} points, but the total is ${t.total}.`)};
  q("#tDone").onclick=()=>{view.editTask=null;saveView();renderMain()};
  const rm=q("#tRemove");rm.onclick=()=>{const n=c.sections.reduce((a,s)=>a+s.students.filter(st=>M.some(m=>num(st.scores?.[m.id])!==null)).length,0);
    arm(rm,()=>{const before=snap(c);M.forEach(m=>removePart(c,m));view.editTask=null;saveView();dirty(c);renderMain();toast(`${t.name||"Task"} removed.`,undoer(c,before,"Task restored."))},n?`Tap again: ${n} student${n===1?" has":"s have"} scores in it`:"Tap again to remove")};
}
function renderBreakdown(c,el,E){
  if(!el)return;
  if(!E.length||!c.ilos.length){el.hidden=true;return}el.hidden=false;
  const tot={};c.ilos.forEach(i=>tot[i.id]=0);let none=0;const noIlo=[];
  const rows=E.map(e=>{const cells={};let any=false;
    e.members.forEach(m=>{const w=num(m.weight)>0?num(m.weight):0;if(m.iloId&&tot[m.iloId]!==undefined){cells[m.iloId]=(cells[m.iloId]||0)+w;tot[m.iloId]+=w;any=true}});
    if(!any){const w=entryWeight(e);if(w){none+=w;noIlo.push(e.members[0].name||"Untitled task")}}
    return{e,cells}});
  const sum=Object.values(tot).reduce((a,b)=>a+b,0)+none,ok=Math.abs(sum-100)<1e-6&&!none;
  el.innerHTML=`<h2>Weight breakdown by ILO</h2><p class="hint">Computed from the tasks above. Compare it with your syllabus before the term starts.</p>
    <div class="tw"><table><thead><tr><th class="l">Task</th><th>Weight</th>${c.ilos.map(i=>`<th><span class="sq" style="background:${iloColor(c,i.id)}"></span> ${esc(i.code)}</th>`).join("")}</tr></thead><tbody>
    ${rows.map(({e,cells})=>`<tr><td class="l">${esc(e.members[0].name||"Untitled task")}</td><td class="num"><b>${wFmt(entryWeight(e))}%</b></td>${c.ilos.map(i=>`<td class="num">${cells[i.id]?wFmt(cells[i.id])+"%":""}</td>`).join("")}</tr>`).join("")}
    <tr class="bdtot"><td class="l">Total</td><td class="num ${Math.abs(weightSum(c)-100)<1e-6?"okc":"noc"}">${wFmt(weightSum(c))}%${Math.abs(weightSum(c)-100)<1e-6?" ✓":""}</td>${c.ilos.map(i=>`<td class="num">${wFmt(tot[i.id])}%</td>`).join("")}</tr></tbody></table></div>
    <div class="wbar big">${c.ilos.map(i=>tot[i.id]?`<span style="width:${tot[i.id]}%;background:${iloColor(c,i.id)}" title="${esc(i.code)} ${wFmt(tot[i.id])}%"></span>`:"").join("")}${none?`<span style="width:${none}%;background:var(--line)" title="No ILO ${wFmt(none)}%"></span>`:""}</div>
    <div class="legend">${c.ilos.map(i=>`<span><i style="background:${iloColor(c,i.id)}"></i>${esc(i.code)} ${wFmt(tot[i.id])}%</span>`).join("")}</div>
    ${!ok?`<div class="warnbox">${[Math.abs(weightSum(c)-100)>1e-6?`Task weights add up to ${wFmt(weightSum(c))}%. Final grades appear only when they total 100%.`:"",none?`${esc(noIlo.join(", "))} ${noIlo.length===1?"has":"have"} no ILO, so ${wFmt(none)}% is not counted toward any ILO.`:""].filter(Boolean).join("<br>")}</div>`:""}`;
}
