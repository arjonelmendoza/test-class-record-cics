/* ---------- focus encoding: one task, big score boxes ---------- */
function openFocus(c,sec,taskId){
  if(!sec)return;
  if(!c.tasks.length){toast("Add assessment tasks in Course setup first.");return}
  const given=c.tasks.filter(t=>isGiven(sec,t));
  let tid=taskId||view.focusTask;
  if(!c.tasks.some(t=>t.id===tid)||(!taskId&&!isGiven(sec,c.tasks.find(t=>t.id===tid))))tid=(given.find(t=>activeOf(sec).some(st=>num(st.scores?.[t.id])===null))||given[given.length-1]||c.tasks[0]).id;
  const before=snap(c),touched=new Set();
  const el=document.createElement("div");el.className="focus";el.setAttribute("role","dialog");el.setAttribute("aria-modal","true");el.setAttribute("aria-label","Encode scores");document.body.appendChild(el);
  const ov=document.body.style.overflow;document.body.style.overflow="hidden";
  const onKey=e=>{if(e.key==="Escape"&&!document.querySelector(".dlg-bg"))close()};
  const close=()=>{el.remove();document.removeEventListener("keydown",onKey);document.body.style.overflow=ov;renderMain();
    if(touched.size)toast(`${touched.size} score${touched.size===1?"":"s"} saved.`,undoer(c,before,"Scores from that session removed."))};
  document.addEventListener("keydown",onKey);
  const draw=()=>{
    const t=c.tasks.find(x=>x.id===tid),T=num(t.total),act=activeOf(sec),g=isGiven(sec,t);
    el.innerHTML=`<div class="fh"><div class="fin">
        <div class="ftop"><button class="fx" id="fX" aria-label="Close"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
          <div><div class="sm">${esc(c.code||"Course")} · ${esc(sec.name)}</div><select id="fTask" aria-label="Task to encode">${c.tasks.map(x=>`<option value="${x.id}" ${x.id===tid?"selected":""}>${esc(taskLabel(c,x))}${isGiven(sec,x)?"":" (not yet given)"}</option>`).join("")}</select></div>
          <span class="pill st-inc num">/ ${esc(t.total)}</span></div>
        <div class="fprog"><div class="prog" style="flex:1"><span id="fBar"></span></div><span id="fCnt"></span></div></div></div>
      <div class="fl"><div class="fin">${!g?`<div class="empty"><p><b>${esc(taskLabel(c,t))}</b> is not yet given in ${esc(sec.name)}, so its scores are locked.</p><button class="primary" id="fGive">Mark ${t.grp?esc(iloCode(c,t.iloId))+" part":"it"} as given and start encoding</button></div>`
        :act.length?act.map((st,i)=>`<div class="fr"><div class="nm"><div>${esc(st.name||"(no name)")}</div><div>${esc(st.sr)}</div></div><input inputmode="decimal" autocomplete="off" data-i="${i}" value="${esc(st.scores?.[t.id]??"")}" placeholder="–" aria-label="Score for ${esc(st.name||st.sr)}"></div>`).join("")
        :`<div class="empty"><p>No active students in this section.</p></div>`}</div></div>
      <div class="ff"><div class="fin"><div class="sm" style="text-align:center">Saved as you type · Enter moves to the next student · A blank is not 0: type 0 when there was no output</div>
        <div class="fbtns"><button id="fNext" ${g?"":"disabled"}>Next blank</button><button class="primary" id="fDone">Done</button></div></div></div>`;
    const q=x=>el.querySelector(x),ins=[...el.querySelectorAll(".fr input")];
    const prog=()=>{const n=act.filter(st=>num(st.scores?.[t.id])!==null).length;q("#fCnt").innerHTML=`<b>${n}</b> of ${act.length} encoded`;q("#fBar").style.width=(act.length?n/act.length*100:0)+"%"};
    const paint=inp=>{const v=num(inp.value);inp.classList.toggle("blank",v===null);inp.classList.toggle("bad",v!==null&&(Number.isNaN(v)||v<0||(T>0&&v>T)))};
    ins.forEach(inp=>{const st=act[+inp.dataset.i];paint(inp);
      inp.oninput=()=>{st.scores=st.scores||{};st.scores[t.id]=inp.value;touched.add(st.id+"|"+t.id);markEnc(sec,t.id);dirty(c);paint(inp);prog()};
      inp.onkeydown=e=>{if(e.key==="Enter"||e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();const nx=ins[+inp.dataset.i+(e.key==="ArrowUp"||(e.key==="Enter"&&e.shiftKey)?-1:1)];if(nx){nx.focus();nx.select()}}};
      inp.onfocus=()=>inp.closest(".fr").scrollIntoView({block:"nearest"});
    });
    prog();
    q("#fX").onclick=close;q("#fDone").onclick=close;
    q("#fTask").onchange=e=>{tid=e.target.value;view.focusTask=tid;saveView();draw()};
    q("#fNext").onclick=()=>{const i=ins.indexOf(document.activeElement),order=[...ins.slice(i+1),...ins.slice(0,i+1)],nx=order.find(x=>num(x.value)===null);if(nx)nx.focus();else toast("No blank scores left in this task.")};
    if(q("#fGive"))q("#fGive").onclick=()=>{setGiven(c,sec,t,true,todayISO(),[t]);dirty(c);draw()};
    const first=ins.find(x=>num(x.value)===null)||ins[0];if(first)first.focus();else q("#fTask").focus();
  };
  draw();
}
