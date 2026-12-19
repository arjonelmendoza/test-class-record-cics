/* ---------- alert icons, alert popup and message templates ---------- */
const AL_TYPES=[["Cannot pass","fail","!","Can't pass"],["Narrow path","warn","▲","Narrow path"],["Dropping","warn","↓","Dropping"],["No score yet","inc","–","No score yet"]];
const AL_OK=["On track","ok","✓","On track"];
function alertKind(c,st,sec){
  if(isDrp(st))return null;
  const r=calc(c,st),al=alertsOf(c,st,r,sec);
  const top=AL_TYPES.find(t=>al.some(a=>a[0]===t[0]))||AL_OK;
  return{r,al,top,n:al.length};
}
const alIcon=(k,n,big)=>`<span class="alic al-${k[1]}${big?" big":""}" aria-hidden="true">${k[2]}${n>1?`<b>${n}</b>`:""}</span>`;
function firstName(name){
  let g=String(name||"").split(",")[1]||String(name||"");g=g.trim().split(/\s+/).filter(w=>!/^[A-Z]\.?$/i.test(w)&&!/^(JR|SR|II|III|IV)\.?$/i.test(w));
  return g.slice(0,2).map(w=>w.charAt(0).toUpperCase()+w.slice(1).toLowerCase()).join(" ")||"there";
}
function alertSummary(c,sec,st,r){
  const sc=c.tasks.filter(t=>isGiven(sec,t)).map(t=>[t,num(st.scores?.[t.id])]).filter(([,v])=>v!==null&&!Number.isNaN(v));
  const miss=c.tasks.filter(t=>isGiven(sec,t)&&num(st.scores?.[t.id])===null);
  const parts=[];
  if(sc.length)parts.push(sc.slice(-3).map(([t,v])=>`${taskLabel(c,t)} ${v}/${t.total}`).join(" → ")+".");
  if(miss.length)parts.push(`${miss.map(t=>taskLabel(c,t)).join(", ")} ${miss.length===1?"has":"have"} no score yet.`);
  if(r.complete)parts.push(`Final grade: ${r.final} (${r.eq}).`);
  else if(!r.bad&&r.miss.length)parts.push(`With perfect scores on the ${r.miss.length} remaining task${r.miss.length===1?"":"s"}, the best possible grade is ${r.hi} (${equiv(r.hi)}).`);
  return parts.join(" ");
}
function alertMessage(c,sec,st,r,al,lang){
  const fn=firstName(st.name),me=profile.instructor||"",fil=lang==="fil";
  const miss=c.tasks.filter(t=>isGiven(sec,t)&&num(st.scores?.[t.id])===null).map(t=>taskLabel(c,t));
  const has=k=>al.some(a=>a[0]===k),cl=[];
  const tg=targetsFor(c,r,75);
  if(miss.length)cl.push(fil?`wala pa akong naitalang score mo sa ${miss.join(", ")}`:`your score for ${miss.join(", ")} is not yet recorded`);
  if(has("Cannot pass"))cl.push(r.hi>=70?(fil?"hindi na aabot sa 75 ang grade mo, pero puwede ka pang mag-qualify sa removal (REM)":"your grade can no longer reach 75, but you may still qualify for a removal (REM)"):(fil?"hindi na aabot sa passing grade ang grade mo":"your grade can no longer reach a passing mark"));
  else if(has("Narrow path")&&tg&&tg.f)cl.push(fil?`kailangan mo ng mga ${Math.ceil(tg.f*100)}% ng puntos sa natitirang mga gawain para pumasa`:`you need about ${Math.ceil(tg.f*100)}% of the points on the remaining tasks to pass`);
  if(has("Dropping"))cl.push(fil?"bumaba ang huli mong score":"your latest score went down");
  if(!cl.length)return fil?`Hi ${fn}, maganda ang takbo ng grades mo sa ${c.code||"klase"}. Ituloy mo lang! – ${me}`:`Hi ${fn}, you're doing well in ${c.code||"class"} so far. Keep it up! – ${me}`;
  const body=cl.join(fil?", at ":", and ");
  return fil?`Hi ${fn}, ${body}. Pakipuntahan mo ako sa consultation hours ngayong linggo para mapag-usapan natin ang mga puwede mong gawin. – ${me}`
    :`Hi ${fn}, ${body}. Please see me during consultation hours this week so we can talk about your options. – ${me}`;
}
function closePops(){document.querySelectorAll(".alpop").forEach(p=>p.remove())}
document.addEventListener("click",e=>{if(!e.target.closest(".alpop")&&!e.target.closest("[data-alpop]")&&!e.target.closest("#alHelp"))closePops()});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closePops()});
function placePop(pop,anchor){
  document.body.appendChild(pop);const a=anchor.getBoundingClientRect(),w=pop.offsetWidth,h=pop.offsetHeight;
  let x=Math.min(Math.max(8,a.left),window.innerWidth-w-8),y=a.bottom+6;if(y+h>window.innerHeight-8)y=Math.max(8,a.top-h-6);
  pop.style.left=x+"px";pop.style.top=y+"px";
}
function openAlertPop(c,sec,st,anchor){
  closePops();const K=alertKind(c,st,sec);if(!K)return;const {r,al}=K,m=midOf(c,sec,st),[mg,me]=midText(m);
  let lang=view.msgLang==="fil"?"fil":"en";
  const pop=document.createElement("div");pop.className="alpop card";pop.setAttribute("role","dialog");pop.setAttribute("aria-label",`Alerts for ${st.name}`);
  const miss=c.tasks.find(t=>isGiven(sec,t)&&num(st.scores?.[t.id])===null);
  const draw=()=>{
    pop.innerHTML=`<div class="aph"><div><b>${esc(st.name||"(no name)")}</b><div class="sm num">${esc(st.sr)} · Midterm ${esc(/^\d/.test(mg)?`${mg} (${me})`:mg)}</div></div><button class="iconbtn" data-x aria-label="Close">✕</button></div>
      ${al.length?al.map(([l,cls,d])=>{const k=AL_TYPES.find(t=>t[0]===l)||AL_OK;return`<div class="apa al-bg-${k[1]}">${alIcon(k,0)}<div><b>${esc(k[3])}</b><div>${esc(d)}</div></div></div>`}).join(""):`<div class="apa al-bg-ok">${alIcon(AL_OK,0)}<div><b>On track</b><div>No alerts for this student.</div></div></div>`}
      <div class="apsum"><div><b>Summary</b> <span class="sm">written from the scores</span></div><p>${esc(alertSummary(c,sec,st,r))}</p>
        <div class="aplab">Message template</div><div class="apmsg" id="apMsg">${esc(alertMessage(c,sec,st,r,al,lang))}</div>
        <div class="tools"><button class="primary" data-copy>Copy message</button><select data-lang aria-label="Language"><option value="en">English</option><option value="fil" ${lang==="fil"?"selected":""}>Filipino</option></select></div></div>
      <div class="tools">${miss?`<button class="primary" data-enc>Encode ${esc(taskLabel(c,miss))}</button>`:""}<button data-det>Student details</button><button data-slip>Grade slip</button></div>`;
    const q=s=>pop.querySelector(s);
    q("[data-x]").onclick=closePops;
    q("[data-lang]").onchange=e=>{lang=e.target.value;view.msgLang=lang;saveView();draw()};
    q("[data-copy]").onclick=()=>{const t=alertMessage(c,sec,st,r,al,lang);try{navigator.clipboard.writeText(t).then(()=>toast("Message copied."),()=>toast("Select the message and copy it."))}catch(e){toast("Select the message and copy it.")}};
    if(q("[data-enc]"))q("[data-enc]").onclick=()=>{closePops();openFocus(c,sec,miss.id)};
    q("[data-det]").onclick=()=>{closePops();openStudent=st.id;renderPanel(c,sec);$("#panel").scrollIntoView({behavior:"smooth",block:"nearest"})};
    q("[data-slip]").onclick=()=>{closePops();openSlips(c,sec,st.id)};
  };
  draw();placePop(pop,anchor);q0(pop);
}
const q0=p=>p.querySelector("[data-x]")?.focus();
function openAlertHelp(anchor){
  closePops();const pop=document.createElement("div");pop.className="alpop card";pop.setAttribute("role","dialog");pop.setAttribute("aria-label","Alert icons");
  pop.innerHTML=`<div class="aph"><b>What the alert icons mean</b><button class="iconbtn" data-x aria-label="Close">✕</button></div>
    ${[[AL_TYPES[0],"Even perfect scores on the remaining tasks won't reach 75."],[AL_TYPES[1],"Needs at least 80% of the points on every remaining task to pass."],[AL_TYPES[2],"Dropped 15 or more points between two tasks of the same weight."],[AL_TYPES[3],"A task marked Given has no score yet. Type 0 if there was no output."],[AL_OK,"No alerts."]].map(([k,d])=>`<div class="apa">${alIcon(k,0)}<div><b>${k[3]}</b><div>${d}</div></div></div>`).join("")}
    <p class="sm" style="margin:0">A small number on an icon means the student has more than one alert. Click an icon for details and a message template.</p>`;
  pop.querySelector("[data-x]").onclick=closePops;placePop(pop,anchor);q0(pop);
}
function alertChips(c,sec){
  const A=activeOf(sec),cnt={};A.forEach(st=>{const k=alertKind(c,st,sec).top[0];cnt[k]=(cnt[k]||0)+1});
  const f=view.alFilter||"";
  return`<div class="alchips" role="group" aria-label="Show students by alert"><span class="sm"><b>Alerts</b></span>
    <button class="alchip ${!f?"on":""}" data-alf="" aria-pressed="${!f}">All active <b>${A.length}</b></button>
    ${[...AL_TYPES,AL_OK].map(k=>`<button class="alchip ${f===k[0]?"on":""}" data-alf="${k[0]}" aria-pressed="${f===k[0]}" ${cnt[k[0]]?"":"disabled"}>${alIcon(k,0)}${k[3]} <b>${cnt[k[0]]||0}</b></button>`).join("")}
    <button class="iconbtn" id="alHelp" aria-label="What the alert icons mean" title="What the alert icons mean" style="width:28px;height:28px;border-radius:50%">?</button></div>`;
}
