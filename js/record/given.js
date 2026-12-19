/* ---------- given / not yet: task strip and confirm dialog ---------- */
const todayISO=()=>{const d=new Date(),p=n=>String(n).padStart(2,"0");return`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`};
const givenDate=(sec,t)=>sec.givenAt&&sec.givenAt[t.id];
function setGiven(c,sec,t,on,date,parts){
  sec.given=sec.given||{};sec.givenAt=sec.givenAt||{};
  (parts||groupOfTask(c,t)).forEach(m=>{if(on){sec.given[m.id]=true;if(date)sec.givenAt[m.id]=date}else{delete sec.given[m.id];delete sec.givenAt[m.id]}});
}
function taskStrip(c,sec){
  const E=taskEntries(c);if(!E.length)return"";
  const A=activeOf(sec),gOf=e=>e.members.filter(m=>isGiven(sec,m)),nextIdx=E.findIndex(e=>gOf(e).length<e.members.length);
  const gN=E.filter(e=>gOf(e).length===e.members.length).length;
  let blanks=0;
  const cards=E.map((e,i)=>{const t=e.members[0],G=gOf(e),k=G.length,n=e.members.length;
    if(!k)return`<button class="tstep ${i===nextIdx?"next":"not"}" data-markgiven="${t.id}"><div class="tsh"><span class="tsb">${i===nextIdx?"→":""}</span><b>${esc(t.name||"Task")}</b></div><div class="sm num">${wFmt(entryWeight(e))}%${e.grp?` · ${n} ILO parts`:""}</div><div class="tsf">${i===nextIdx?"Up next · Mark as given":"Not yet given"}</div></button>`;
    const done=A.filter(st=>G.every(m=>num(st.scores?.[m.id])!==null)).length,b=A.length-done;blanks+=A.filter(st=>true).reduce((a,st)=>a+G.filter(m=>num(st.scores?.[m.id])===null).length,0);const d=givenDate(sec,G[0]);
    if(k<n){const rest=e.members.filter(m=>!isGiven(sec,m)).map(m=>iloCode(c,m.iloId)).join(", ");
      return`<button class="tstep part" data-markgiven="${e.members.find(m=>!isGiven(sec,m)).id}" title="Mark the remaining part as given"><div class="tsh"><span class="tsb">½</span><b>${esc(t.name||"Task")}</b></div><div class="sm num">${wFmt(entryWeight(e))}% · ${k} of ${n} parts given</div><div class="tsbar"><span style="width:${k/n*100}%"></span></div><div class="tsf">${b?`${b} blank · `:""}Mark ${esc(rest)} as given</div></button>`}
    return`<button class="tstep ${b?"part":"full"}" ${b?`data-encode="${G.find(m=>A.some(st=>num(st.scores?.[m.id])===null))?.id||t.id}"`:""} title="${b?"Encode the blank scores":"All scores encoded"}"><div class="tsh"><span class="tsb">${b?"!":"✓"}</span><b>${esc(t.name||"Task")}</b></div><div class="sm num">${wFmt(entryWeight(e))}%${e.grp?` · ${n} ILO parts`:""}</div><div class="tsbar"><span style="width:${A.length?done/A.length*100:0}%"></span></div><div class="tsf">Given${d?" "+esc(dShort(d+"T00:00:00")):""} · ${b?`${b} blank`:"all encoded"}</div></button>`}).join("");
  return`<section class="card tstrip" aria-label="Tasks in this section"><div class="tsth"><h2>Tasks in this section</h2><span class="sm"><b style="color:var(--ink)">${gN} of ${E.length}</b> given${blanks?` · <b style="color:var(--warn)">${blanks} score${blanks===1?"":"s"}</b> still blank`:""}</span></div><div class="tsrow">${cards}</div></section>`;
}
function openMarkGiven(c,sec,t){
  const dlg=document.createElement("div");dlg.className="dlg-bg";document.body.appendChild(dlg);
  const M=groupOfTask(c,t),multi=M.length>1,todo=M.filter(m=>!isGiven(sec,m));
  const others=c.sections.filter(s=>s.id!==sec.id&&M.some(m=>!isGiven(s,m)));
  dlg.innerHTML=`<div class="card dlg" role="dialog" aria-modal="true" aria-labelledby="mgT"><h2 id="mgT">Mark ${esc(t.name||"this task")} as given?</h2>
    <p class="hint">Score boxes unlock in ${esc(sec.name)}. Blank scores will be flagged as <b>No score yet</b> until you encode them. Blanks are never counted as 0.</p>
    ${multi?`<div class="exopt"><b class="sm" style="text-transform:uppercase;letter-spacing:.05em">ILO parts given</b>${M.map(m=>{const g=isGiven(sec,m);return`<label><input type="checkbox" data-mgp="${m.id}" ${g?"checked disabled":"checked"}> <span class="sq" style="background:${iloColor(c,m.iloId)}"></span> ${esc(iloCode(c,m.iloId))} · ${wFmt(m.weight)}% · /${esc(m.total)}${g?` <span class="sm">already given${givenDate(sec,m)?" "+esc(givenDate(sec,m)):""}</span>`:""}</label>`}).join("")}
      <p class="sm" style="margin:0">Untick a part to keep it locked for now. You can give it later from its column or the task strip.</p></div>`:""}
    <label class="f">Date given<input type="date" id="mgDate" value="${todayISO()}" style="width:auto"></label>
    ${others.length?`<div class="exopt"><b class="sm" style="text-transform:uppercase;letter-spacing:.05em">Also mark in</b>${others.map(s=>`<label><input type="checkbox" data-mgs="${s.id}"> ${esc(s.name)}</label>`).join("")}</div>`:""}
    <div class="tools" style="justify-content:flex-end"><button id="mgX">Cancel</button><button class="primary" id="mgGo">Mark as given</button></div></div>`;
  const q=s=>dlg.querySelector(s);
  q("#mgX").onclick=()=>dlg.remove();
  q("#mgGo").onclick=()=>{
    const parts=multi?M.filter(m=>{const cb=dlg.querySelector(`[data-mgp="${m.id}"]`);return cb&&cb.checked&&!cb.disabled}):M;
    if(!parts.length){toast("Tick at least one ILO part, or Cancel.");return}
    const d=q("#mgDate").value||todayISO();setGiven(c,sec,t,true,d,parts);let n=1;
    dlg.querySelectorAll("[data-mgs]:checked").forEach(cb=>{setGiven(c,c.sections.find(s=>s.id===cb.dataset.mgs),t,true,d,parts);n++});
    dlg.remove();dirty(c);renderMain();
    toast(`${t.name||"Task"}${multi&&parts.length<M.length?` (${parts.map(m=>iloCode(c,m.iloId)).join(", ")})`:""} marked as given${n>1?` in ${n} sections`:""}.`)};
  q("#mgGo").focus();
}
