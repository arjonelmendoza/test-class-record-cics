/* ---------- section schedules ---------- */
const DAYS=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
function schedList(sec){if(!Array.isArray(sec.schedules)){sec.schedules=sec.schedule&&sec.schedule.trim()?[{text:sec.schedule.trim(),free:true}]:[]}return sec.schedules}
function t12(v){if(!v)return"";const [h,m]=v.split(":").map(Number);return{t:`${(h%12)||12}:${String(m).padStart(2,"0")}`,ap:h<12?"AM":"PM"}}
function schedLine(x){
  if(x.text&&x.text.trim())return x.text.trim();
  const d=(x.days||[]).join("/"),a=t12(x.start),b=t12(x.end);
  const tm=a&&b?(a.ap===b.ap?`${a.t}–${b.t} ${b.ap}`:`${a.t} ${a.ap}–${b.t} ${b.ap}`):a?`${a.t} ${a.ap}`:"";
  return[d,tm].filter(Boolean).join(" ")+(x.note&&x.note.trim()?` (${x.note.trim()})`:"");
}
const schedText=sec=>schedList(sec).map(schedLine).filter(Boolean).join("; ");
function schedSummaryHTML(sec){const t=schedText(sec);return`<span class="stxt ${t?"":"none"}">${t?esc(t):"No schedule yet"}</span>`}
function editSchedule(c,sec,onDone){
  const list=JSON.parse(JSON.stringify(schedList(sec)));if(!list.length)list.push({days:[],start:"",end:"",note:""});
  const dlg=document.createElement("div");dlg.className="dlg-bg";document.body.appendChild(dlg);
  const draw=()=>{
    dlg.innerHTML=`<div class="card dlg" role="dialog" aria-modal="true" aria-labelledby="sdT"><div class="ph"><h2 id="sdT">Schedule · ${esc(sec.name)}</h2></div>
      <p class="hint">Add one line per meeting. Pick the days and times, or type the schedule instead.</p>
      ${list.map((x,i)=>`<div class="srow" data-i="${i}">${x.free?`<input class="free" data-k="text" value="${esc(x.text||"")}" placeholder="e.g. Sat 8:00 AM–12:00 PM online, or TBA">`:
        `<div class="days">${DAYS.map(d=>`<button type="button" data-day="${d}" class="${(x.days||[]).includes(d)?"on":""}" aria-pressed="${(x.days||[]).includes(d)}">${d}</button>`).join("")}</div>
         <input type="time" data-k="start" value="${esc(x.start||"")}" aria-label="Start time"> to <input type="time" data-k="end" value="${esc(x.end||"")}" aria-label="End time">
         <input class="note" data-k="note" value="${esc(x.note||"")}" placeholder="Note, e.g. Lab, CL 3">`}
        <button type="button" class="link" data-free>${x.free?"Use day and time":"Type instead"}</button><button type="button" class="rm" data-del title="Remove line">×</button></div>`).join("")}
      <div class="tools"><button id="sdAdd">+ Add schedule</button><span class="grow"></span><span class="sm" id="sdPrev"></span></div>
      <div class="tools"><button class="primary" id="sdSave">Save schedule</button><button id="sdX">Cancel</button></div></div>`;
    const prev=()=>{dlg.querySelector("#sdPrev").textContent=list.map(schedLine).filter(Boolean).join("; ")||"No schedule"};prev();
    dlg.querySelectorAll(".srow").forEach(row=>{const x=list[+row.dataset.i];
      row.querySelectorAll("[data-day]").forEach(b=>b.onclick=()=>{x.days=x.days||[];const d=b.dataset.day;x.days=x.days.includes(d)?x.days.filter(y=>y!==d):DAYS.filter(y=>y===d||x.days.includes(y));b.classList.toggle("on");b.setAttribute("aria-pressed",x.days.includes(d));prev()});
      row.querySelectorAll("[data-k]").forEach(inp=>inp.oninput=()=>{x[inp.dataset.k]=inp.value;prev()});
      row.querySelector("[data-free]").onclick=()=>{x.free=!x.free;if(x.free&&!x.text)x.text=schedLine({...x,text:""});draw()};
      row.querySelector("[data-del]").onclick=()=>{list.splice(+row.dataset.i,1);draw()};
    });
    dlg.querySelector("#sdAdd").onclick=()=>{list.push({days:[],start:"",end:"",note:""});draw()};
    dlg.querySelector("#sdX").onclick=()=>dlg.remove();
    dlg.querySelector("#sdSave").onclick=()=>{sec.schedules=list.filter(x=>schedLine(x)).map(x=>x.free||(x.text&&!(x.days||[]).length&&!x.start)?{text:x.text,free:true}:{days:x.days||[],start:x.start||"",end:x.end||"",note:x.note||""});sec.schedule=schedText(sec);dirty(c);dlg.remove();toast("Schedule saved.");onDone&&onDone()};
  };
  draw();
}

/* ---------- attendance (per section) ----------
   CIS policy: total unexcused absences shall not exceed 10% of the maximum hours of the course per semester (18 weeks).
   c.att = {hpw, weeks, pct}; sec.att = {meets:[{id,date,hrs}], marks:{meetId:{stId:"P"|"A"|"L"|"E"}}, notes:{meetId:{stId:text}}}.
   Each unexcused absence (A) adds that meeting's hours. Excused (E) and late (L) are recorded but not counted. */
const ATT_DEF={hpw:3,weeks:18,pct:10};
const attCfg=c=>{const a=Object.assign({},ATT_DEF,c.att||{});["hpw","weeks","pct"].forEach(k=>{const v=num(a[k]);a[k]=v!==null&&!Number.isNaN(v)&&v>=0?v:ATT_DEF[k]});return a};
const attLimit=c=>{const a=attCfg(c);return a.hpw*a.weeks*a.pct/100};
function attData(sec){if(!sec.att||typeof sec.att!=="object")sec.att={};const A=sec.att;if(!Array.isArray(A.meets))A.meets=[];if(!A.marks)A.marks={};if(!A.notes)A.notes={};if(!Array.isArray(A.off))A.off=[];return A}
const attMeets=sec=>[...attData(sec).meets].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
/* no-class days (holiday, suspension…): not meetings, never counted as absences */
const NC_REASONS=["Holiday","Class suspension","School event","Other"];
const offOf=(sec,iso)=>attData(sec).off.find(o=>o.date===iso);
function openNoClass(c,sec,date,onDone,edit){
  const today=todayISO();let reason=edit?edit.reason:"Holiday",note=edit?edit.note||"":"",from=date,to=date;
  const pick=new Set([sec.id]);if(!edit)c.sections.forEach(s=>{if(s.id!==sec.id&&isClassDay(s,date))pick.add(s.id)});
  const dlg=document.createElement("div");dlg.className="dlg-bg";document.body.appendChild(dlg);
  const days=(s,a,b)=>{const out=[];if(!a||!b||b<a)return out;let d=a;for(let i=0;i<400&&d<=b;i++){if(isClassDay(s,d))out.push(d);d=addDays(d,1)}return out};
  const draw=()=>{
    const secs=c.sections.filter(s=>classDays(s).size),own=days(sec,from,to);
    let marks=0,hits=0;secs.filter(s=>pick.has(s.id)).forEach(s=>{const A=attData(s);days(s,from,to).forEach(d=>{const m=A.meets.find(x=>x.date===d);if(m){hits++;marks+=Object.keys(A.marks[m.id]||{}).length}})});
    const total=secs.filter(s=>pick.has(s.id)).reduce((a,s)=>a+days(s,from,to).length,0);
    dlg.innerHTML=`<div class="card dlg ncdlg" role="dialog" aria-modal="true" aria-labelledby="ncT"><div class="ph"><div><h2 id="ncT">${edit?"Edit no-class day":"Mark as no class"}</h2><p class="sm" style="margin:2px 0 0">Nobody gets an absence on these days.</p></div><button class="iconbtn" id="ncX" aria-label="Close">✕</button></div>
      <div class="ncsec"><span class="nclbl">Reason</span><div class="ncchips" role="radiogroup" aria-label="Reason">${NC_REASONS.map(r=>`<button role="radio" aria-checked="${reason===r}" class="${reason===r?"on":""}" data-r="${r}">${r}</button>`).join("")}</div></div>
      <label class="ncsec"><span class="nclbl">Note (optional)</span><input id="ncNote" value="${esc(note)}" placeholder="${reason==="Class suspension"?"e.g. Typhoon signal no. 2":reason==="Holiday"?"e.g. Rizal Day":"e.g. Intramurals"}" maxlength="80"></label>
      ${edit?"":`<div class="ncsec"><span class="nclbl">Dates</span><div class="ncdates"><label class="f">From<input type="date" id="ncFrom" value="${from}"></label><label class="f">To<input type="date" id="ncTo" value="${to}" min="${from}"></label><span class="sm">${own.length} class day${own.length===1?"":"s"} of ${esc(sec.name)} in this range</span></div>
        <span class="sm">For a suspension that lasts several days, set a later “To” date. Only class days in the range are marked.</span></div>
      ${secs.length>1?`<div class="ncsec"><span class="nclbl">Sections</span>${secs.map(s=>{const n=days(s,from,to).length;return`<label class="nccb"><input type="checkbox" data-s="${s.id}" ${pick.has(s.id)?"checked":""} ${n?"":"disabled"}><span><b>${esc(s.name||"Untitled")}</b><small>${s.id===sec.id?"This section":n?`${n} class day${n===1?"":"s"} in this range`:"No class days in this range"}${schedText(s)?` · ${esc(schedText(s))}`:""}</small></span></label>`}).join("")}</div>`:""}`}
      ${hits?`<div class="warnbox">${hits} of these days already ${hits===1?"has":"have"} attendance (${marks} mark${marks===1?"":"s"}). Marking ${hits===1?"it":"them"} as no class removes ${hits===1?"that meeting":"those meetings"}.</div>`:""}
      <div class="tools" style="justify-content:flex-end"><button id="ncCancel">Cancel</button><button class="primary" id="ncOk" ${edit||total?"":"disabled"}>${edit?"Save":pick.size>1?`Mark ${pick.size} sections`:total>1?`Mark ${total} days`:"Mark as no class"}</button></div></div>`;
    const q=x=>dlg.querySelector(x);
    q("#ncX").onclick=q("#ncCancel").onclick=()=>dlg.remove();
    dlg.querySelectorAll("[data-r]").forEach(b=>b.onclick=()=>{note=q("#ncNote").value;reason=b.dataset.r;draw()});
    q("#ncNote").oninput=e=>{note=e.target.value};
    if(q("#ncFrom")){q("#ncFrom").onchange=e=>{if(e.target.value){from=e.target.value;if(to<from)to=from}draw()};q("#ncTo").onchange=e=>{if(e.target.value&&e.target.value>=from)to=e.target.value;draw()}}
    dlg.querySelectorAll("[data-s]").forEach(b=>b.onchange=()=>{if(b.checked)pick.add(b.dataset.s);else pick.delete(b.dataset.s);draw()});
    const save=()=>{note=q("#ncNote").value.trim();
      if(edit){edit.reason=reason;edit.note=note;dirty(c);dlg.remove();toast("No-class day updated.");onDone&&onDone();return}
      const before=c.sections.map(s=>[s,JSON.stringify(attData(s))]);let n=0;
      secs.filter(s=>pick.has(s.id)).forEach(s=>{const A=attData(s);days(s,from,to).forEach(d=>{
        const m=A.meets.find(x=>x.date===d);if(m){A.meets=A.meets.filter(x=>x.id!==m.id);delete A.marks[m.id];delete A.notes[m.id]}
        A.off=A.off.filter(o=>o.date!==d);A.off.push({id:uid(),date:d,reason,note});n++})});
      dirty(c);dlg.remove();onDone&&onDone();
      const ns=secs.filter(s=>pick.has(s.id)&&days(s,from,to).length).length,one=from===to;toast(`${one?new Date(from+"T00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"}):`${n} class day${n===1?"":"s"}`} marked as no class${ns>1?` in ${ns} sections`:""}.`,()=>{before.forEach(([s,j])=>{s.att=JSON.parse(j)});dirty(c);onDone&&onDone()})};
    const ok=q("#ncOk");ok.onclick=()=>{if(hits&&!edit)arm(ok,save,"Tap again to remove attendance");else save()};
  };draw();
}
const ATT_LBL={P:"Present",A:"Absent",L:"Late",E:"Excused"};
function schedHours(sec,date){
  const L=schedList(sec).filter(x=>!x.free&&x.start&&x.end);if(!L.length)return null;
  const d=DAYS[(new Date(date+"T00:00").getDay()+6)%7],m=L.find(x=>(x.days||[]).includes(d));if(!m)return null;
  const mins=v=>{const[h,mm]=v.split(":").map(Number);return h*60+mm};const h=(mins(m.end)-mins(m.start))/60;return h>0?Math.round(h*100)/100:null;
}
/* class days come only from the section's schedule (days ticked); attendance can be taken only on those days, up to today */
function classDays(sec){const s=new Set();schedList(sec).forEach(x=>{if(!x.free)(x.days||[]).forEach(d=>{const i=DAYS.indexOf(d);if(i>=0)s.add(i)})});return s}
const dayIdx=iso=>(new Date(iso+"T00:00").getDay()+6)%7;
const isoOf=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const addDays=(iso,n)=>{const d=new Date(iso+"T00:00");d.setDate(d.getDate()+n);return isoOf(d)};
const isClassDay=(sec,iso)=>classDays(sec).has(dayIdx(iso));
function stepClassDay(sec,iso,dir,max){const cd=classDays(sec);if(!cd.size)return null;let d=iso;for(let i=0;i<7*60;i++){d=addDays(d,dir);if(max&&d>max)return null;if(cd.has(dayIdx(d)))return d}return null}
function lastClassDay(sec,iso){return isClassDay(sec,iso)?iso:stepClassDay(sec,iso,-1)}
function attCalendar(sec,anchor,cur,onPick){
  const cd=classDays(sec),rec=new Set(attData(sec).meets.map(m=>m.date)),offd=new Map(attData(sec).off.map(o=>[o.date,o])),today=todayISO();
  document.querySelectorAll(".calpop").forEach(x=>x.remove());
  const pop=document.createElement("div");pop.className="calpop";pop.setAttribute("role","dialog");pop.setAttribute("aria-label","Pick a class day");
  let ym=new Date(cur+"T00:00");ym.setDate(1);
  const close=()=>{pop.remove();document.removeEventListener("mousedown",out,true);document.removeEventListener("keydown",esc_,true);anchor.focus()};
  const out=e=>{if(!pop.contains(e.target)&&e.target!==anchor)close()};
  const esc_=e=>{if(e.key==="Escape"){e.preventDefault();close()}};
  const draw=()=>{const y=ym.getFullYear(),mo=ym.getMonth(),first=(new Date(y,mo,1).getDay()+6)%7,n=new Date(y,mo+1,0).getDate();
    let cells="";for(let i=0;i<first;i++)cells+=`<span></span>`;
    for(let dd=1;dd<=n;dd++){const iso=isoOf(new Date(y,mo,dd)),cls=cd.has(dayIdx(iso)),r=rec.has(iso),fut=iso>today,ok=cls&&!fut;
      const of=cls&&offd.get(iso);cells+=`<button type="button" class="cd${cls?" cls":""}${r?" rec":""}${of?" off":""}${iso===cur?" on":""}${iso===today?" td":""}" ${ok?`data-d="${iso}"`:"disabled"} aria-label="${esc(dLong(iso))}${r?", attendance recorded":""}${of?`, no class: ${esc(of.reason)}`:""}${!cls?", no class":fut?", not yet":""}" ${of?`title="No class · ${esc(of.reason)}${of.note?" · "+esc(of.note):""}"`:""}>${dd}${of?`<i>${of.reason==="Class suspension"?"Susp.":of.reason==="School event"?"Event":of.reason==="Holiday"?"Holiday":"Off"}</i>`:""}</button>`}
    pop.innerHTML=`<div class="calhd"><button type="button" class="iconbtn" data-m="-1" aria-label="Previous month">‹</button><b>${ym.toLocaleDateString("en-US",{month:"long",year:"numeric"})}</b><button type="button" class="iconbtn" data-m="1" aria-label="Next month">›</button></div>
      <div class="calgrid">${DAYS.map((d,i)=>`<span class="dw${cd.has(i)?" cls":""}">${d.slice(0,2)}</span>`).join("")}${cells}</div>
      <div class="calkey"><span><i class="k1"></i>Class day</span><span><i class="k2"></i>Recorded</span><span><i class="k3"></i>No class</span></div>`;
    pop.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>{ym.setMonth(ym.getMonth()+Number(b.dataset.m));draw()});
    pop.querySelectorAll("[data-d]").forEach(b=>b.onclick=()=>{const d=b.dataset.d;if(!(cd.has(dayIdx(d))&&d<=today))return;close();onPick(d)});
  };
  draw();document.body.appendChild(pop);
  const r=anchor.getBoundingClientRect();pop.style.top=(r.bottom+window.scrollY+6)+"px";pop.style.left=Math.max(8,Math.min(r.left+window.scrollX,window.scrollX+document.documentElement.clientWidth-pop.offsetWidth-8))+"px";
  setTimeout(()=>{document.addEventListener("mousedown",out,true);document.addEventListener("keydown",esc_,true);(pop.querySelector(".cd.on[data-d]")||pop.querySelector("[data-d]")||pop.querySelector("[data-m]")).focus()},0);
}
function attTotals(c,sec,st){
  const A=sec&&sec.att;const o={a:0,l:0,e:0,p:0,hrs:0,n:0};if(!A||!Array.isArray(A.meets))return o;
  A.meets.forEach(m=>{o.n++;const v=(A.marks[m.id]||{})[st.id];if(v==="A"){o.a++;o.hrs+=num(m.hrs)||0}else if(v==="L")o.l++;else if(v==="E")o.e++;else if(v==="P")o.p++});
  o.hrs=Math.round(o.hrs*100)/100;return o;
}
const attOver=(c,sec,st)=>{if(!sec||isDrp(st))return false;const L=attLimit(c);return L>0&&attTotals(c,sec,st).hrs>L+1e-9};
function attStatus(c,sec,st){const L=attLimit(c),t=attTotals(c,sec,st);const nextH=num((attMeets(sec).slice(-1)[0]||{}).hrs)||0;
  return t.hrs>L+1e-9?["over","Over the limit"]:(nextH&&t.hrs+nextH>L+1e-9)?["near","Next absence = over"]:["ok","OK"]}
const dLong=iso=>new Date(iso+"T00:00").toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric"});
function renderAttendance(c){
  const tc=$("#tabc"),sec=curSection(c);
  if(!sec){tc.innerHTML=`<div class="empty"><p>This course has no sections yet.</p><button class="primary" id="ns">+ Add section</button></div>`;$("#ns").onclick=()=>goTab("setup");return}
  const mode=view.attView==="sum"?"sum":"take";
  tc.innerHTML=`${sectionBar(c,sec,true)}
    <div class="attbar"><div class="pilltabs small" role="tablist" aria-label="Attendance view"><button role="tab" data-av="take" class="${mode==="take"?"on":""}" aria-selected="${mode==="take"}">Take attendance</button><button role="tab" data-av="sum" class="${mode==="sum"?"on":""}" aria-selected="${mode==="sum"}">Summary</button></div>
      <span class="grow"></span><span class="sm">Limit: unexcused absences up to <b>${fmt(attLimit(c),1)} hours</b> (${pc(attCfg(c).pct)}% of ${pc(attCfg(c).hpw*attCfg(c).weeks)} hours) · <button class="link" id="attRules">Change</button></span></div>
    <div id="attc" style="display:flex;flex-direction:column;gap:14px"></div>`;
  bindSectionBar(c);
  tc.querySelectorAll("[data-av]").forEach(b=>b.onclick=()=>{view.attView=b.dataset.av;saveView();renderAttendance(c)});
  $("#attRules").onclick=()=>openAttRules(c,()=>renderAttendance(c));
  if(mode==="sum")attSummary(c,sec);else attTake(c,sec);
}
function openAttRules(c,onDone){
  const a=attCfg(c);const dlg=document.createElement("div");dlg.className="dlg-bg";document.body.appendChild(dlg);
  const draw=()=>{const lim=a.hpw*a.weeks*a.pct/100;
    dlg.innerHTML=`<div class="card dlg" role="dialog" aria-modal="true" aria-labelledby="arlT"><div class="ph"><h2 id="arlT">Attendance rules · ${esc(c.code||"this course")}</h2></div>
      <div class="cisbox"><b>From the CIS</b>"Total unexcused absences shall not exceed ten (10) percent of the maximum number of hours required per course per semester." A semester has 18 weeks.</div>
      <div class="row3"><label class="f">Hours per week<input id="rHpw" inputmode="decimal" value="${esc(a.hpw)}"></label><label class="f">Weeks<input id="rWk" inputmode="decimal" value="${esc(a.weeks)}"></label><label class="f">Limit (%)<input id="rPct" inputmode="decimal" value="${esc(a.pct)}"></label></div>
      <div class="limbox"><span class="sm">${pc(a.hpw*a.weeks)} hours this semester × ${pc(a.pct)}%</span><b>${fmt(lim,1)} hours</b><span class="sm">allowed unexcused absence. Excused absences and lates are recorded but not counted.</span></div>
      <p class="hint">Hours per week: lecture plus lab hours of this course. Each meeting's length comes from the section's schedule.</p>
      <div class="tools"><button class="primary" id="rOk">Save</button><button id="rX">Cancel</button></div></div>`;
    const q=s=>dlg.querySelector(s);
    [["#rHpw","hpw"],["#rWk","weeks"],["#rPct","pct"]].forEach(([id,k])=>q(id).onchange=e=>{const v=num(e.target.value);if(v!==null&&!Number.isNaN(v)&&v>=0){a[k]=v}draw()});
    q("#rX").onclick=()=>dlg.remove();
    q("#rOk").onclick=()=>{c.att={hpw:a.hpw,weeks:a.weeks,pct:a.pct};dirty(c);dlg.remove();toast("Attendance rules saved.");onDone&&onDone()};
  };draw();
}
function attTake(c,sec){
  const box=$("#attc"),A=attData(sec),M=attMeets(sec);
  const cd=classDays(sec),today=todayISO();
  if(!cd.size){box.innerHTML=`<section class="card attstart"><h2>Add the class schedule first</h2>
      <p class="hint">Attendance can be taken only on class days. Set the days this section meets (for example Wed and Fri, 1:00–2:30 PM) so the calendar knows which dates to open.</p>
      <div class="tools"><button class="primary" id="mSched">Add the section schedule</button></div></section>`;
    box.querySelector("#mSched").onclick=()=>editSchedule(c,sec,()=>attTake(c,sec));return}
  if(!view.attDate||!/^\d{4}-\d{2}-\d{2}$/.test(view.attDate)||!isClassDay(sec,view.attDate)||view.attDate>today)view.attDate=lastClassDay(sec,today);
  const date=view.attDate,m=A.meets.find(x=>x.date===date),idx=m?M.findIndex(x=>x.id===m.id):-1,nc=!m&&offOf(sec,date);
  const S=activeOf(sec),marks=m?(A.marks[m.id]||(A.marks[m.id]={})):{},notes=m?(A.notes[m.id]||(A.notes[m.id]={})):{};
  const cnt={P:0,A:0,L:0,E:0};S.forEach(st=>{const v=marks[st.id];if(cnt[v]!==undefined)cnt[v]++});const left=S.length-cnt.P-cnt.A-cnt.L-cnt.E;
  const prev=stepClassDay(sec,date,-1),next=stepClassDay(sec,date,1,today);
  const sh=schedHours(sec,date);
  const off=M.filter(x=>!isClassDay(sec,x.date));
  const offHtml=off.length?`<section class="card offsched" role="status"><b>⚠ ${off.length} recorded meeting${off.length===1?" is":"s are"} not on the class schedule</b><span class="sm">These still count toward absences. Remove them if they were entered by mistake, or update the schedule.</span>
      <div class="tools">${off.map(x=>`<span class="offitem">${esc(dLong(x.date))} · ${pc(x.hrs)} h <button class="ghostdanger" data-offdel="${x.id}">Remove</button></span>`).join("")}</div></section>`:"";
  box.innerHTML=`${offHtml}<section class="card attmeet"><div class="attnav">
      <button class="iconbtn" id="mPrev" ${prev?"":"disabled"} aria-label="Previous class day" title="${prev?esc(dLong(prev)):""}">‹</button>
      <button class="datebtn" id="mDate" aria-haspopup="dialog" title="Pick a class day">📅 ${esc(new Date(date+"T00:00").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}))} ▾</button>
      <button class="iconbtn" id="mNext" ${next?"":"disabled"} aria-label="Next class day" title="${next?esc(dLong(next)):"No later class day yet"}">›</button>
      <div class="grow"><b>${esc(dLong(date))}</b><div class="sm">${nc?"No class · not counted as a meeting":m?`Meeting ${idx+1} of ${M.length} recorded`:`${M.length} meeting${M.length===1?"":"s"} recorded so far`}${schedText(sec)?` · ${esc(schedText(sec))}`:""}</div></div>
      ${m?`<label class="f inl">Hours<input id="mHrs" inputmode="decimal" value="${esc(m.hrs)}" style="width:80px"></label><button id="mNc" class="ncbtn sm2">No class?</button><button id="mDel" class="ghostdanger">Remove this meeting</button>`:""}
    </div></section>
    ${nc?(()=>{const also=c.sections.filter(s=>s.id!==sec.id&&offOf(s,date)).map(s=>esc(s.name));return`<section class="ncban" role="status"><span class="ncic" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 14l6 5M15 14l-6 5"/></svg></span>
      <div class="ncbody"><div class="nchd"><b>No class</b><span class="pill">${esc(nc.reason)}</span></div>${nc.note?`<span>${esc(nc.note)}</span>`:""}
        <span class="sm">${also.length?`Also marked in ${also.join(", ")}. `:""}Nobody gets an absence for this day.</span>
        <div class="tools"><button id="ncEdit">Edit</button><button id="ncHeld">Class was held after all</button></div></div></section>`})()
    :!m?`<section class="card attstart"><h2>No attendance yet for ${esc(dLong(date))}</h2>
      <p class="hint">${sh?`From the schedule, this meeting is <b>${pc(sh)} hours</b>.`:`The schedule has no class time for this day. Type the meeting's length in hours.`} Every student starts unmarked.</p>
      <div class="tools"><label class="f inl">Hours<input id="nHrs" inputmode="decimal" value="${sh?pc(sh):""}" placeholder="e.g. 1.5" style="width:90px"></label><button class="primary" id="mStart">Start attendance</button><span class="sm">or</span><button class="ncbtn" id="mNoClass"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 14l6 5M15 14l-6 5"/></svg>Mark as no class</button></div></section>`
    :`<div class="atttally">${["P","A","L","E"].map(k=>`<div class="tl"><span class="ak ${k}">${k}</span><span><b>${cnt[k]}</b><small>${ATT_LBL[k]}</small></span></div>`).join("")}<div class="tl"><span class="ak">–</span><span><b>${left}</b><small>Not marked</small></span></div>
        <button id="allP" class="okbtn" ${left?"":"disabled"}>Mark the rest present</button></div>
      <section class="card" style="padding:0;overflow:hidden"><div class="tw"><table class="atttbl" id="attT"><thead><tr><th class="l">Student</th><th class="l">Today</th><th class="l">Note</th><th>Unexcused absence · limit ${fmt(attLimit(c),1)} h</th></tr></thead><tbody>
        ${S.map(st=>{const v=marks[st.id]||"",t=attTotals(c,sec,st),[k,l]=attStatus(c,sec,st);return`<tr data-st="${st.id}"><td class="l"><b>${esc(st.name||"(no name)")}</b><div class="sm num">${esc(st.sr||"")}</div></td>
          <td class="l"><div class="pale" role="radiogroup" aria-label="${esc(st.name)}">${["P","A","L","E"].map(x=>`<button role="radio" aria-checked="${v===x}" class="${x} ${v===x?"on":""}" data-mk="${x}" title="${ATT_LBL[x]} (key ${x})">${x}<span> ${ATT_LBL[x]}</span></button>`).join("")}</div></td>
          <td class="l"><input class="anote" data-note value="${esc(notes[st.id]||"")}" placeholder="${v==="L"?"Time arrived":v==="E"?"Reason":"Note"}" aria-label="Note for ${esc(st.name)}"></td>
          <td><span class="ahrs ${k}" title="${l}">${fmt(t.hrs,1)} h${k!=="ok"?` · ${l}`:""}</span></td></tr>`}).join("")||`<tr><td colspan="4" class="sm">No active students. Add them in the Class record.</td></tr>`}
      </tbody></table></div></section>
      <p class="sm" style="margin:0">Keyboard: click a row, then press P, A, L or E; the next student is selected. Click a selected button again to clear it.</p>`}`;
  const q=s=>box.querySelector(s);
  const go=d=>{view.attDate=d;saveView();attTake(c,sec)};
  box.querySelectorAll("[data-offdel]").forEach(b=>b.onclick=()=>arm(b,()=>{const id=b.dataset.offdel,before=JSON.stringify(A);A.meets=A.meets.filter(x=>x.id!==id);delete A.marks[id];delete A.notes[id];dirty(c);attTake(c,sec);
    toast("Meeting removed.",()=>{sec.att=JSON.parse(before);dirty(c);attTake(c,sec)})},"Tap again to remove"));
  q("#mDate").onclick=e=>attCalendar(sec,e.currentTarget,date,go);
  if(prev)q("#mPrev").onclick=()=>go(prev);if(next)q("#mNext").onclick=()=>go(next);
  const reTake=()=>attTake(c,sec);
  if(nc){q("#ncEdit").onclick=()=>openNoClass(c,sec,date,reTake,nc);
    q("#ncHeld").onclick=()=>{const before=JSON.stringify(A.off);A.off=A.off.filter(o=>o.id!==nc.id);dirty(c);reTake();toast("No-class mark removed. You can take attendance now.",()=>{A.off=JSON.parse(before);dirty(c);reTake()})};
    return}
  if(!m)q("#mNoClass").onclick=()=>openNoClass(c,sec,date,reTake);
  if(m)q("#mNc").onclick=()=>openNoClass(c,sec,date,reTake);
  if(!m){q("#mStart").onclick=()=>{if(!isClassDay(sec,date)||date>today){toast("Attendance can be taken only on a class day, up to today.");return}
      const h=num(q("#nHrs").value);if(!(h>0)){toast("Type the meeting length in hours first.");q("#nHrs").focus();return}
      const nm={id:uid(),date,hrs:h};A.meets.push(nm);A.marks[nm.id]={};dirty(c);attTake(c,sec)};
    return}
  q("#mHrs").onchange=e=>{const h=num(e.target.value);if(h>0){m.hrs=h;dirty(c)}attTake(c,sec)};
  const del=q("#mDel");del.onclick=()=>arm(del,()=>{const before=JSON.stringify(A);A.meets=A.meets.filter(x=>x.id!==m.id);delete A.marks[m.id];delete A.notes[m.id];dirty(c);attTake(c,sec);
    toast("Meeting removed.",()=>{sec.att=JSON.parse(before);dirty(c);attTake(c,sec)})},"Tap again to remove");
  q("#allP").onclick=()=>{S.forEach(st=>{if(!marks[st.id])marks[st.id]="P"});dirty(c);attTake(c,sec);toast("The rest are marked present.")};
  const setMark=(stId,k,focusNext)=>{if(marks[stId]===k)delete marks[stId];else marks[stId]=k;dirty(c);
    const y=window.scrollY;attTake(c,sec);window.scrollTo(0,y);
    const rows=[...box.querySelectorAll("tr[data-st]")],i=rows.findIndex(r=>r.dataset.st===stId);
    const tgt=focusNext?rows[i+1]||rows[i]:rows[i];if(tgt){const b=tgt.querySelector(`[data-mk="${marks[tgt.dataset.st]||(focusNext?"P":k)}"]`)||tgt.querySelector("[data-mk]");b&&b.focus({preventScroll:!focusNext})}};
  box.querySelectorAll("tr[data-st]").forEach(tr=>{const id=tr.dataset.st;
    tr.querySelectorAll("[data-mk]").forEach(b=>b.onclick=()=>setMark(id,b.dataset.mk,false));
    tr.querySelector("[data-note]").oninput=e=>{const v=e.target.value;if(v)notes[id]=v;else delete notes[id];dirty(c)};
    tr.addEventListener("keydown",e=>{if(e.target.matches("input"))return;const k=e.key.toUpperCase();if(["P","A","L","E"].includes(k)){e.preventDefault();marks[id]=undefined;setMark(id,k,true)}});
  });
}
function attSummary(c,sec){
  const box=$("#attc"),M=attMeets(sec),A=attData(sec),S=activeOf(sec),L=attLimit(c);
  const f=view.attF||"all";
  const rows=S.map(st=>({st,t:attTotals(c,sec,st),s:attStatus(c,sec,st)}));
  const n={all:rows.length,over:rows.filter(r=>r.s[0]==="over").length,near:rows.filter(r=>r.s[0]==="near").length,late:rows.filter(r=>r.t.l>0).length};
  const show=rows.filter(r=>f==="all"||(f==="late"?r.t.l>0:r.s[0]===f)).sort((a,b)=>b.t.hrs-a.t.hrs||String(a.st.name).localeCompare(String(b.st.name)));
  const held=M.reduce((a,m)=>a+(num(m.hrs)||0),0);
  box.innerHTML=`<div class="tools">${[["all","Everyone"],["over","Over the limit"],["near","Next absence = over"],["late","Has lates"]].map(([k,l])=>`<button class="fchip ${f===k?"on":""}" data-af="${k}" aria-pressed="${f===k}">${l} · ${n[k]}</button>`).join("")}<span class="grow"></span><span class="sm">${M.length} meeting${M.length===1?"":"s"} · ${pc(held)} hours held${A.off.length?` · ${A.off.length} no-class day${A.off.length===1?"":"s"}`:""}</span><button id="attX">Download Excel</button></div>
    ${M.length?`<section class="card" style="padding:0;overflow:hidden"><div class="tw"><table class="attsum"><thead><tr><th class="l sticky c0">Student</th>${M.map(m=>{const d=new Date(m.date+"T00:00");return`<th class="dt" title="${esc(dLong(m.date))} · ${pc(m.hrs)} h">${d.toLocaleDateString("en-US",{month:"short"})}<b>${d.getDate()}</b></th>`}).join("")}<th>A</th><th>L</th><th>E</th><th class="l" style="min-width:220px">Unexcused hours · limit ${fmt(L,1)} h</th></tr></thead><tbody>
      ${show.map(({st,t,s})=>`<tr class="${s[0]==="over"?"overrow":""}"><td class="l sticky c0"><b>${esc(st.name||"(no name)")}</b><div class="sm num">${esc(st.sr||"")}</div></td>
        ${M.map(m=>{const v=(A.marks[m.id]||{})[st.id]||"",nt=(A.notes[m.id]||{})[st.id];return`<td class="dc"><button class="acell ${v}" data-cell="${m.id}|${st.id}" title="${esc(dLong(m.date))}: ${v?ATT_LBL[v]:"not marked"}${nt?" · "+esc(nt):""}. Click to change." aria-label="${esc(st.name)}, ${esc(dLong(m.date))}: ${v?ATT_LBL[v]:"not marked"}">${v&&v!=="P"?v:""}</button></td>`}).join("")}
        <td class="num">${t.a}</td><td class="num">${t.l}</td><td class="num">${t.e}</td>
        <td class="l"><div class="hbar"><span class="hb"><span class="${s[0]}" style="width:${L>0?Math.min(100,t.hrs/L*100):0}%"></span></span><b class="num">${fmt(t.hrs,1)} h</b><span class="astat ${s[0]}">${s[1]}</span></div></td></tr>`).join("")||`<tr><td colspan="${M.length+5}" class="sm">Nobody here.</td></tr>`}
      </tbody></table></div></section>
      <p class="sm" style="margin:0">Only unexcused absences count: each adds that meeting's hours. Excused absences and lates are recorded but not counted. Click a cell to cycle Present → Absent → Late → Excused → not marked. Students over the limit go to Category 1 in the Academic risk report.</p>`
    :`<div class="empty"><p>No meetings recorded yet for ${esc(sec.name)}.</p><button class="primary" id="attGoTake">Take attendance</button></div>`}
    ${A.off.length?`<section class="card nclist"><div class="atth"><h2>No-class days</h2><span class="pill">${A.off.length}</span></div>
      <ul>${[...A.off].sort((a,b)=>a.date<b.date?-1:1).map(o=>`<li><span class="num">${esc(new Date(o.date+"T00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"}))}</span><span><b>${esc(o.reason)}</b>${o.note?`<small>${esc(o.note)}</small>`:""}</span><button class="link" data-ncgo="${o.date}">Open</button></li>`).join("")}</ul>
      <p class="sm" style="margin:0">Not counted as meetings, so nobody gets an absence. The absence limit stays as set in the rules.</p></section>`:""}`;
  box.querySelectorAll("[data-ncgo]").forEach(b=>b.onclick=()=>{view.attDate=b.dataset.ncgo;view.attView="take";saveView();renderAttendance(c)});
  box.querySelectorAll("[data-af]").forEach(b=>b.onclick=()=>{view.attF=b.dataset.af;saveView();attSummary(c,sec)});
  if($("#attGoTake"))$("#attGoTake").onclick=()=>{view.attView="take";saveView();renderAttendance(c)};
  const cyc={"":"P",P:"A",A:"L",L:"E",E:""};
  box.querySelectorAll("[data-cell]").forEach(b=>b.onclick=()=>{const[mid,sid]=b.dataset.cell.split("|");const mk=A.marks[mid]||(A.marks[mid]={});const nv=cyc[mk[sid]||""];if(nv)mk[sid]=nv;else delete mk[sid];dirty(c);const y=window.scrollY;attSummary(c,sec);window.scrollTo(0,y);box.querySelector(`[data-cell="${mid}|${sid}"]`)?.focus({preventScroll:true})});
  $("#attX").onclick=()=>attExcel(c,sec);
}
async function attExcel(c,sec){
  try{toast("Preparing Excel file…");await loadExcelJS();
    const wb=new ExcelJS.Workbook(),M=attMeets(sec),A=attData(sec),L=attLimit(c),a=attCfg(c);
    const ws=wb.addWorksheet(sheetName(sec.name||"Attendance",new Set()),{pageSetup:{orientation:"landscape",fitToPage:true,fitToWidth:1,fitToHeight:0}});
    const base={name:"Calibri",size:11},last=4+M.length+4;
    ws.getCell("A1").value="ATTENDANCE SUMMARY";ws.getCell("A1").font={...base,bold:true,size:14};
    ws.getCell("A2").value=`${[c.code,c.desc].filter(Boolean).join(" · ")} · ${sec.name}${profile.instructor?" · "+profile.instructor:""}`;ws.getCell("A2").font=base;
    ws.getCell("A3").value=`Limit: unexcused absences up to ${fmt(L,1)} hours (${pc(a.pct)}% of ${pc(a.hpw)} h/week × ${pc(a.weeks)} weeks = ${pc(a.hpw*a.weeks)} h). Excused absences and lates are not counted.`;ws.getCell("A3").font={...base,italic:true};
    const H=["No.","SR Code","Name",...M.map(m=>{const d=new Date(m.date+"T00:00");return`${d.getMonth()+1}/${d.getDate()}`}),"Absent","Late","Excused","Unexcused hours","Status"];
    const hr=ws.getRow(5);H.forEach((v,i)=>{const cl=hr.getCell(i+1);cl.value=v;cl.font={...base,bold:true};cl.border=xBorder;cl.alignment={horizontal:"center",vertical:"middle",wrapText:true};cl.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFF3F2F1"}}});
    const FILL={A:"FFF8D7D7",L:"FFFDEBC8",E:"FFDCEEF2"};
    activeOf(sec).forEach((st,i)=>{const t=attTotals(c,sec,st),[k,l]=attStatus(c,sec,st),rr=ws.getRow(6+i);
      const vals=[i+1,st.sr||"",st.name||"",...M.map(m=>(A.marks[m.id]||{})[st.id]||""),t.a,t.l,t.e,t.hrs,k==="ok"?"":l];
      vals.forEach((v,j)=>{const cl=rr.getCell(j+1);cl.value=v;cl.font={...base,...(k==="over"&&j===vals.length-1?{bold:true,color:{argb:"FFB3261E"}}:{})};cl.border=xBorder;cl.alignment={horizontal:j>=3?"center":"left"};if(FILL[v]&&j>=3&&j<3+M.length)cl.fill={type:"pattern",pattern:"solid",fgColor:{argb:FILL[v]}}})});
    ws.columns.forEach((col,i)=>{col.width=i===0?5:i===1?13:i===2?32:i<3+M.length?6:i===H.length-1?18:10});
    ws.views=[{state:"frozen",xSplit:3,ySplit:5}];
    const buf=await wb.xlsx.writeBuffer(),blob=new Blob([buf],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
    const a2=document.createElement("a");a2.href=URL.createObjectURL(blob);a2.download=`Attendance_${(c.code||"course").replace(/[^\w-]+/g,"")}_${(sec.name||"section").replace(/[^\w-]+/g,"")}_${todayISO()}.xlsx`;document.body.appendChild(a2);a2.click();a2.remove();setTimeout(()=>URL.revokeObjectURL(a2.href),3000);toast("Attendance downloaded.")}
  catch(e){console.error(e);toast(e.message||"Could not create the Excel file.")}
}
