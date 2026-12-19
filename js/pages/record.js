/* ---------- class record ---------- */
function recTags(c,sec,st){
  if(isDrp(st))return`<span class="rtag drp">Dropped</span>`;
  const t=[],m=midOf(c,sec,st);
  if(m&&m.status==="INC"&&m.miss&&m.miss.length)t.push(`<span class="rtag inc">INC · ${esc(m.miss.length>1?m.miss.length+" tasks blank":m.miss[0]+" blank")}</span>`);
  if(attOver(c,sec,st))t.push(`<span class="rtag att">Over absence limit</span>`);
  return t.join("");
}
const REC_HELP=["Cannot pass","Narrow path","Dropping"];
function renderRecord(c){
  const sec=curSection(c),tc=$("#tabc");
  if(!sec){tc.innerHTML=`<div class="empty"><p>This course has no sections yet.</p><button class="primary" id="ns">+ Add section</button></div>`;$("#ns").onclick=()=>{const s={id:uid(),name:"Section 1",students:[]};c.sections.push(s);view.sectionId=s.id;dirty(c);renderMain()};return}
  const tasks=c.tasks,wOk=weightOk(c),cards=cardsMode(),det=!!view.recDet;
  const A=activeOf(sec),nDrp=sec.students.length-A.length;
  const kinds={};A.forEach(st=>{const k=alertKind(c,st,sec).top[0];kinds[k]=(kinds[k]||0)+1});
  const nHelp=REC_HELP.reduce((a,k)=>a+(kinds[k]||0),0);
  const f=view.filter||"all",af=view.alFilter||"";
  const ALL=[...AL_TYPES,AL_OK];
  const showLbl=af==="__help"?"Need help":af?((ALL.find(k=>k[0]===af)||[])[3]||af):f==="active"?"Active only":f==="drp"?"Dropped only":"Everyone";
  const vis=tasks.filter(t=>isGiven(sec,t)||view.showNG),fold=tasks.filter(t=>!isGiven(sec,t)&&!view.showNG);
  const E=taskEntries(c),full=e=>e.members.every(m=>isGiven(sec,m)),gN=E.filter(full).length,nextE=E.find(e=>!full(e));
  if(openStudent&&!sec.students.some(s=>s.id===openStudent))openStudent=null;
  // class stats
  let sum=0,n=0,pass=0,rem=0,low=0,inc=0;A.forEach(st=>{const m=midOf(c,sec,st);if(m&&m.status==="ok"){sum+=m.grade;n++;m.grade>=75?pass++:m.grade>=70?rem++:low++}else if(m&&m.status==="INC")inc++});
  const showItem=(key,label,count,extra="")=>{const on=(key==="f:"+f&&!af)||key==="a:"+af&&af;return`<button data-show="${key}" class="${on?"on":""}${count?"":" zero"}" aria-pressed="${!!on}" data-keep>${extra}<span class="sil">${label}</span><b class="cnt">${count}</b></button>`};
  const thTask=t=>{const g=isGiven(sec,t),done=A.filter(st=>num(st.scores?.[t.id])!==null).length;
    return`<th class="tk ${g?"":"ng"}" ${t.grp?`style="box-shadow:inset 0 3px 0 ${iloColor(c,t.iloId)}"`:""}><div class="tn">${esc(t.name||"Task")}</div><div class="tm">${esc(iloCode(c,t.iloId))} · ${esc(wFmt(t.weight))}%${t.grp?` of ${esc(wFmt(t.grp.w))}%`:""} · /${esc(t.total)}</div><button class="gsw ${g?"on":""}" data-given="${t.id}" role="switch" aria-checked="${g}" title="${g?`Given${givenDate(sec,t)?" on "+esc(givenDate(sec,t)):""} in this section. Tap twice to undo.`:"Not yet given. Tap to mark it given."}"><i></i>${g?"Given":"Not yet"}</button>${g?`<div class="gprog" title="${done} of ${A.length} encoded"><span style="width:${A.length?done/A.length*100:0}%;background:${done===A.length?"var(--pass)":"#e0a03a"}"></span></div>`:""}</th>`};
  tc.innerHTML=`${sectionBar(c,sec,true)}
    <div class="rtools">
      ${E.length?`<button class="tprog ${view.stripOpen?"open":""}" id="tpBtn" title="${nextE?`Next: ${esc(nextE.members[0].name||"Task")}`:"All tasks given"}" aria-expanded="${!!view.stripOpen}" aria-controls="tpStrip"><span class="tpl">Tasks given</span><b class="num">${gN}/${E.length}</b><span class="tpbars" aria-hidden="true">${E.map(e=>`<i class="${full(e)?"on":e.members.some(m=>isGiven(sec,m))?"half":""}"></i>`).join("")}</span><span aria-hidden="true">▾</span></button>`:""}
      <div class="rtright">
      ${sec.students.length?`<label class="rsearch"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path></svg><input id="q" type="search" placeholder="Find a student" value="${esc(searchQ)}" aria-label="Find a student by name or SR-Code"></label>
      <details class="menu right showm"><summary title="Show" aria-label="Show: ${esc(showLbl)}"><svg class="fic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4 2v-8z"/></svg>${esc(showLbl)}${nHelp?` <span class="helpb">${nHelp} need${nHelp===1?"s":""} help</span>`:""}</summary><div class="mlist">
        <div class="mhead">Students</div>
        <div class="showseg" role="group" aria-label="Students">${showItem("f:all","Everyone",sec.students.length)}${showItem("f:active","Active",A.length)}${nDrp?showItem("f:drp","Dropped",nDrp):""}</div>
        <div class="mhead">Alerts <span>active students</span></div>
        <div class="alrows" role="group" aria-label="Alerts">${showItem("a:__help","Need help",nHelp,`<span class="alic al-fail" aria-hidden="true">!</span>`)}
        ${ALL.map(k=>showItem("a:"+k[0],k[3],kinds[k[0]]||0,alIcon(k,0))).join("")}</div>
        <button id="alHelp" class="alhelp" data-keep><span aria-hidden="true">?</span>What the icons mean</button></div></details>`:""}
      <details class="menu right"><summary>+ Students</summary><div class="mlist">
        <button id="addSt">Add a student<small>Type the SR-Code and name in the side panel</small></button>
        <button id="pasteBtn">Paste student list<small>SR-Code and Name columns from Excel or Google Sheets</small></button>
        <button id="sortBtn">Sort by name<small>A to Z. You can undo this.</small></button></div></details>
      <details class="menu right"><summary>More</summary><div class="mlist">
        <div class="mhead">Scores</div>
        <button id="pasteScBtn">Paste scores<small>Matched by SR-Code, from Excel, Forms or your LMS</small></button>
        <button id="midLockBtn" data-keep>${sec.midLock?"Unlock midterm grades":"Lock midterm grades"}<small>${sec.midLock?`Locked ${esc(new Date(sec.midLock.at).toLocaleDateString())}. Unlock to follow the current scores again.`:"Save the current midterm grades so later scores don't change them"}</small></button>
        <div class="mhead">Reports</div>
        <button id="csvBtn">Export class record<small>Excel with highlights and signatures, or CSV</small></button>
        <button id="slipBtn">Grade slips<small>One page per student for consultations</small></button>
        <button id="formsBtn">Forms<small>Acknowledgment receipts, seat plans and other Word templates</small></button>
        <div class="mhead">View</div>
        <label><input type="radio" name="rv" value="table" ${!cards?"checked":""}> Table</label>
        <label><input type="radio" name="rv" value="cards" ${cards?"checked":""}> Student cards</label>
        <label><input type="checkbox" id="detTgl" ${det?"checked":""}> Show details (accumulated, final, highest)</label>
        <label><input type="checkbox" id="ngTgl" ${view.showNG?"checked":""}> Show tasks not yet given</label></div></details>
    </div></div>
    ${E.length&&view.stripOpen?`<div id="tpStrip">${taskStrip(c,sec)}</div>`:""}
    <div class="card" id="pastePanel" hidden><h2>Paste student list</h2>
      <p class="hint">Copy the SR-Code and Name columns from Excel or Google Sheets and paste them here, one student per line. A leading "No." column is ignored, and students already in this section are skipped.</p>
      <textarea id="pasteTxt" rows="6" placeholder="26-05700&#9;ALCANTARA, ALLEA RICH D.&#10;26-06728&#9;ALDAY, VERA CHRISTINA A."></textarea>
      <div class="tools"><button class="primary" id="pasteAdd">Add students</button><button id="pasteCancel">Cancel</button></div></div>
    <div class="card" id="scPanel" hidden><h2>Paste scores</h2>
      <p class="hint">Copy the SR-Code (or Name) column together with one or more score columns from Excel, Google Sheets, Google Forms or your LMS, and paste them here. Header rows are fine. Scores are matched by SR-Code, so the row order doesn't matter. Blank cells are skipped, and a typed 0 is saved as 0.</p>
      <textarea id="scTxt" rows="7" placeholder="SR-CODE&#9;MIDTERM&#10;26-05700&#9;32&#10;26-06728&#9;31&#10;26-04194&#9;0"></textarea>
      <div class="tools"><button class="primary" id="scPrev">Preview</button><button id="scCancel">Cancel</button></div>
      <div id="scOut"></div></div>
    ${!tasks.length?`<div class="warnbox">This course has no assessment tasks yet. Add them in <button class="link" data-go="setup">Course setup</button>.</div>`:!wOk?`<div class="warnbox">Task weights add up to ${pc(weightSum(c))}%. Final grades appear only when they total 100%. Fix them in <button class="link" data-go="setup">Course setup</button>.</div>`:""}
    <div id="qmsg" class="sm" hidden></div>
    ${sec.midLock?`<div class="sm">🔒 Midterm grades locked on ${esc(new Date(sec.midLock.at).toLocaleString())}, based on ${esc(sec.midLock.basis)} (${pc(sec.midLock.basisW)}% of the weight). Scores entered later do not change them.</div>`:""}
    <details class="checks" id="checks" hidden><summary id="checksSum"></summary><ul id="checksList"></ul></details>
    ${sec.students.length&&(n||inc)?`<div class="rsum" aria-label="Class summary">${n?`<span>Class average <b class="num">${fmt(sum/n,1)}</b></span>`:""}<span class="st-pass"><b>${pass}</b> passing</span><span class="st-rem"><b>${rem}</b> REM</span><span class="st-fail"><b>${low}</b> below 70</span>${inc?`<span class="st-inc"><b>${inc}</b> INC</span>`:""}</div>`:""}
    <div class="recgrid ${openStudent?"has-side":""}" id="recgrid"><div class="recmain">
    ${sec.students.length?(cards?cardsHTML(c,sec):`<section class="card rcard"><div class="tw"><table class="rec rec2 ${det?"":"h-fin"}"><thead><tr>
      <th class="sticky c0 l">Student</th>
      ${vis.map(thTask).join("")}
      ${fold.length?`<th class="foldh"><button id="foldBtn" title="${esc(fold.map(t=>taskLabel(c,t)).join(", "))}: not given yet. Click to show." aria-label="${fold.length} tasks not given yet. Show them.">+${fold.length}</button></th>`:""}
      <th class="ob col-mid midh" title="Midterm grade from the tasks given so far in this section">Midterm grade${sec.midLock?" 🔒":""}</th><th class="ob col-fin">Accum.</th><th class="col-fin">Final</th><th class="col-fin">Equiv.</th><th class="col-fin">Status</th><th class="col-fin">Highest</th></tr></thead>
      <tbody>${sec.students.map((st,i)=>`<tr data-st="${st.id}" class="${isDrp(st)?"drp":""} ${st.id===openStudent?"sel":""}" ${f==="active"&&isDrp(st)||f==="drp"&&!isDrp(st)?"hidden":""}>
        <td class="sticky c0 stc"><button class="stbtn" data-open aria-label="Open details for ${esc(st.name||"student "+(i+1))}"><span class="alcell" data-o="al"></span><span class="stx"><b class="nm">${esc(st.name||"(no name)")}</b><span class="srx"><span class="num" data-srt>${esc(st.sr||"no SR-Code")}</span><span data-o="tags">${recTags(c,sec,st)}</span></span></span></button></td>
        ${vis.map((t,j)=>`<td class="${isGiven(sec,t)?"":"ng"}"><input class="sc" data-t="${t.id}" data-r="${i}" data-c="${j}" inputmode="decimal" value="${esc(st.scores?.[t.id]??"")}" aria-label="${esc(t.name)} score for ${esc(st.name||"")}" ${isDrp(st)||!isGiven(sec,t)?"disabled":""} ${!isGiven(sec,t)&&!isDrp(st)?'placeholder="Locked" title="Not yet given in this section. Click Not yet above this column to mark it Given and unlock."':""}></td>`).join("")}
        ${fold.length?`<td class="foldc" aria-hidden="true"></td>`:""}
        <td class="o ob col-mid midc" data-o="mid"></td><td class="o ob col-fin" data-o="acc"></td><td class="o col-fin" data-o="fin"></td><td class="o col-fin" data-o="eq"></td><td class="col-fin" data-o="st"></td><td class="o col-fin" data-o="hi"></td></tr>`).join("")}</tbody></table></div>
      <div class="rfoot"><span><b>Enter</b> moves down · <b>Tab</b> moves right · blank is not 0 · click a name for details</span></div></section>`)
    :`<div class="empty"><p>No students in this section yet.</p><p class="sm">Use <b>+ Students</b> to add one or paste your list.</p></div>`}
    </div><aside id="panel" class="sidep card" aria-label="Student details" ${openStudent?"":"hidden"}></aside></div>`;
  bindSectionBar(c);
  {const ha=$("#hacts");if(ha)ha.innerHTML=`<button class="primary" id="focusBtn" ${vis.some(t=>isGiven(sec,t))?"":`title="Mark a task as given first"`}>Encode a task</button>`;}
  tc.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>{view.tab=b.dataset.go;saveView();renderMain()});
  bindMenus(tc);
  $("#formsBtn").onclick=()=>openForms(c,sec);
  $("#slipBtn").onclick=()=>openSlips(c,sec);
  $("#focusBtn").onclick=()=>openFocus(c,sec);
  if($("#tpBtn"))$("#tpBtn").onclick=()=>{view.stripOpen=!view.stripOpen;saveView();renderMain()};
  tc.querySelectorAll("[data-show]").forEach(b=>b.onclick=()=>{const[k,v]=[b.dataset.show.slice(0,1),b.dataset.show.slice(2)];if(k==="f"){view.filter=v;view.alFilter=""}else{view.alFilter=v;view.filter="all"}saveView();renderMain()});
  tc.querySelectorAll('input[name="rv"]').forEach(r=>r.onchange=()=>{view.recView=r.value;saveView();renderMain()});
  $("#detTgl").onchange=e=>{view.recDet=e.target.checked;saveView();const tb=tc.querySelector("table.rec");if(tb)tb.classList.toggle("h-fin",!e.target.checked)};
  $("#ngTgl").onchange=e=>{view.showNG=e.target.checked;saveView();renderMain()};
  if($("#foldBtn"))$("#foldBtn").onclick=()=>{view.showNG=true;saveView();renderMain()};
  tc.querySelectorAll("[data-card]").forEach(b=>b.onclick=()=>{openStudent=b.dataset.card;renderPanel(c,sec)});
  if($("#cardEnc"))$("#cardEnc").onclick=()=>openFocus(c,sec);
  if($("#cardSlip"))$("#cardSlip").onclick=()=>openSlips(c,sec);
  {const mb=$("#midLockBtn");mb.title=sec.midLock?`Locked on ${new Date(sec.midLock.at).toLocaleString()} · based on ${sec.midLock.basis}`:"Save the current midterm grades so later scores do not change them";
   mb.onclick=()=>arm(mb,()=>{
    if(sec.midLock){delete sec.midLock;dirty(c);renderMain();toast("Midterm grades unlocked. They follow the current records again.");return}
    const tasks=c.tasks.filter(t=>isGiven(sec,t)&&num(t.weight)>0&&num(t.total)>0);if(!tasks.length){toast("Mark at least one task as Given in this section first.");return}
    const grades={};sec.students.forEach(st=>{if(isDrp(st))return;const m=midLive(c,sec,st);if(m)grades[st.id]={status:m.status,pct:m.pct??null,grade:m.grade??null,eq:m.eq??null,miss:m.miss||null}});
    sec.midLock={at:Date.now(),basis:tasks.map(t=>taskLabel(c,t)).join(", "),basisW:tasks.reduce((a,t)=>a+num(t.weight),0),grades};
    dirty(c);renderMain();toast(`Midterm grades locked for ${sec.name}.`);
   },sec.midLock?"Tap again to unlock":"Tap again to lock")}
  $("#addSt").onclick=()=>{const before=snap(c);const s={id:uid(),sr:"",name:"",scores:{}};sec.students.push(s);dirty(c);view.filter="all";view.alFilter="";saveView();openStudent=s.id;renderMain();$("#pSr")?.focus();toast("Student added. Type the SR-Code and name.",undoer(c,before,"New student removed."))};
  $("#pasteBtn").onclick=()=>{$("#pastePanel").hidden=false;$("#pasteTxt").focus()};
  $("#pasteCancel").onclick=()=>{$("#pastePanel").hidden=true};
  $("#pasteScBtn").onclick=()=>{$("#scPanel").hidden=false;$("#scTxt").focus()};
  $("#scCancel").onclick=()=>{$("#scPanel").hidden=true;$("#scOut").innerHTML=""};
  $("#scPrev").onclick=()=>scorePreview(c,sec);
  $("#pasteAdd").onclick=()=>{
    const before=snap(c);const have=new Set(sec.students.map(s=>s.sr.trim().toLowerCase()).filter(Boolean));let added=0,skipped=0;
    $("#pasteTxt").value.replace(/\r/g,"").split("\n").forEach(line=>{
      if(!line.trim())return;
      let parts=line.includes("\t")?line.split("\t").map(x=>x.trim()):(m=>m?[m[1],m[2]]:[line.trim()])(line.trim().match(/^(\S+)\s+(.+)$/));
      if(parts.length>=3&&/^\d+$/.test(parts[0]))parts=parts.slice(1);
      const [sr,name]=parts;if(!sr&&!name)return;
      if(/^sr-?code$/i.test(sr||""))return;
      if(sr&&have.has(sr.toLowerCase())){skipped++;return}
      sec.students.push({id:uid(),sr:sr||"",name:name||"",scores:{}});if(sr)have.add(sr.toLowerCase());added++;
    });
    dirty(c);renderMain();toast(`${added} student${added===1?"":"s"} added${skipped?`, ${skipped} already in the list`:""}.`,added?undoer(c,before,"Pasted students removed."):null);
  };
  $("#sortBtn").onclick=()=>{const before=snap(c);sec.students.sort((a,b)=>a.name.localeCompare(b.name));dirty(c);renderMain();toast("Sorted by name.",undoer(c,before,"Back to the previous order."))};
  $("#csvBtn").onclick=()=>openExport(c,sec);
  if($("#q")){$("#q").oninput=e=>{searchQ=e.target.value;applyFilter(c,sec)};applyFilter(c,sec)}
  tc.querySelectorAll("[data-given]").forEach(b=>b.onclick=()=>{const t=c.tasks.find(x=>x.id===b.dataset.given);if(!isGiven(sec,t))return openMarkGiven(c,sec,t);arm(b,()=>{setGiven(c,sec,t,false,null,[t]);dirty(c);renderMain();toast(`${taskLabel(c,t)} set back to Not yet given.`)},"Undo given?")});
  tc.querySelectorAll("[data-markgiven]").forEach(b=>b.onclick=()=>openMarkGiven(c,sec,c.tasks.find(x=>x.id===b.dataset.markgiven)));
  tc.querySelectorAll("[data-encode]").forEach(b=>b.onclick=()=>openFocus(c,sec,b.dataset.encode));
  if($("#alHelp"))$("#alHelp").onclick=e=>{e.currentTarget.closest("details").open=false;openAlertHelp($(".showm summary"))};
  tc.querySelectorAll("tbody tr").forEach(tr=>{
    const st=sec.students.find(s=>s.id===tr.dataset.st);updateRow(c,tr,st,sec);
    tr.querySelector("[data-open]").onclick=()=>{openStudent=openStudent===st.id?null:st.id;renderPanel(c,sec)};
    tr.querySelectorAll("input.sc").forEach(inp=>{
      inp.oninput=()=>{st.scores=st.scores||{};st.scores[inp.dataset.t]=inp.value;markEnc(sec,inp.dataset.t);dirty(c);updateRow(c,tr,st,sec);updateChecks(c,sec);if(openStudent===st.id)renderPanel(c,sec)};
      inp.onkeydown=e=>{if(e.key==="Enter"||(e.key==="ArrowDown")||(e.key==="ArrowUp")){e.preventDefault();const dir=e.key==="ArrowUp"||(e.key==="Enter"&&e.shiftKey)?-1:1;let r=+inp.dataset.r+dir,nx;
        while((nx=tc.querySelector(`input.sc[data-r="${r}"][data-c="${inp.dataset.c}"]`))&&(nx.disabled||nx.closest("tr").hidden))r+=dir;nx?.focus()}};
      inp.onpaste=e=>{
        const txt=(e.clipboardData||window.clipboardData).getData("text");if(!/[\t\n]/.test(txt.replace(/\s+$/,"")))return;
        e.preventDefault();const before=snap(c);const r0=+inp.dataset.r,c0=+inp.dataset.c;let n=0;
        txt.replace(/\r/g,"").replace(/\n+$/,"").split("\n").forEach((row,i)=>{const s2=sec.students[r0+i];if(!s2||isDrp(s2))return;s2.scores=s2.scores||{};row.split("\t").forEach((v,j)=>{const t=vis[c0+j];if(t&&isGiven(sec,t)){s2.scores[t.id]=v.trim();markEnc(sec,t.id);n++}})});
        dirty(c);renderMain();toast(`${n} score${n===1?"":"s"} pasted.`,n?undoer(c,before,"Pasted scores removed."):null);
      };
    });
  });
  updateChecks(c,sec);renderPanel(c,sec);
}
