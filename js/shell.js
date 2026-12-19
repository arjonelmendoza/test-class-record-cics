/* ---------- shell ---------- */
/* ---------- app shell (redesign): dark icon rail, course picker, Today home ---------- */
const RAIL_ICONS={overview:'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',today:'M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1z',record:'M4 4h16v16H4zM4 10h16M10 4v16',attend:'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 15l2 2 4-4',reports:'M5 20V10M12 20V4M19 20v-7',setup:'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M14 4v4M8 10v4M16 16v4',settings:'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 00-2-1.2L14 3h-4l-.5 2.6a7 7 0 00-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 005 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 002 1.2L10 21h4l.5-2.6a7 7 0 002-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z'};
const ricon=k=>`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${RAIL_ICONS[k]}"/></svg>`;
const initials=()=>{const n=(profile.instructor||user.email||"").replace(/^(mr|ms|mrs|dr|prof|engr)\.?\s+/i,"").replace(/@.*/,"");const w=n.split(/[\s._-]+/).filter(x=>x&&!/^[A-Z]\.$/.test(x));return((w[0]||"?")[0]+((w.length>1?w[w.length-1]:"")[0]||"")).toUpperCase()};
const cbadge=c=>esc(((c&&c.code)||"?").replace(/[^A-Za-z]/g,"").slice(0,2).toUpperCase()||"?");
function railKey(){if(view.page==="today")return"today";if(view.page==="settings")return"settings";return groupOf(view.tab)[0]}
function render(){
  if(inAdmin()){renderAdmin();return}
  const c=cur();
  if(!view.v2){view.v2=1;if(view.page!=="settings")view.page="today";saveView()}
  const act=courses.filter(x=>!x.archived),arc=courses.filter(x=>x.archived);
  const groups=[];act.forEach(x=>{const k=(x.term||"").trim()||"No term set";let g=groups.find(g=>g[0]===k);if(!g)groups.push(g=[k,[]]);g[1].push(x)});
  const item=x=>`<button class="citem ${x.id===c?.id?"on":""} ${x.archived?"archived":""}" data-cid="${x.id}" data-keep><span class="cb">${cbadge(x)}</span><span class="ct"><b>${esc(x.code||"Untitled course")}</b><small>${esc(x.desc||"")}</small></span></button>`;
  const rk=railKey();
  const rbtn=(k,l,s)=>`<button class="ritem ${rk===k?"on":""}" data-rail="${k}" aria-current="${rk===k?"page":"false"}" title="${l}">${ricon(k)}<span class="rl">${l}</span><span class="rs" aria-hidden="true">${s||l}</span></button>`;
  const acct=`<details class="menu acct"><summary aria-label="Account menu" title="${esc(user.email)}"><span class="av0">${esc(initials())}</span><span class="acn"><b>${esc(profile.instructor||"Faculty")}</b><small>${esc(user.email)}</small></span></summary><div class="mlist">
      <div class="acchd"><b>${esc(profile.instructor||"Faculty")}</b><span>${esc(user.email)}</span></div>
      <button id="acTheme">${isDark()?"Light mode":"Dark mode"}<small>${isDark()?"Switch to light colors":"Easier on the eyes at night"}</small></button>
      ${isAdminUser?`<button data-mode2="admin">Switch to Admin<small>Faculty list, announcements, blocked accounts</small></button>`:""}
      <button id="acBk">Download backup<small>${esc(lastBackupText()[0])}</small></button>
      <button id="acSet">Settings</button>
      ${user.demo?"":`<button id="signout">Sign out</button>`}</div></details>`;
  const cpk=pos=>`<details class="menu cpick ${pos}"><summary aria-label="Choose course">${c?`<span class="cb">${cbadge(c)}</span><b>${esc(c.code||"Untitled course")}</b><span class="cdesc">${esc(c.desc||"")}</span>`:`<b>No course yet</b>`}</summary><div class="mlist">
        <div class="clist2">${groups.map(([k,l])=>`${groups.length>1||k!=="No term set"?`<div class="termh">${esc(k)}</div>`:""}${l.map(item).join("")}`).join("")||`<p class="sm" style="padding:8px 10px;margin:0">No courses yet.</p>`}
        ${arc.length?`<button class="arch" id="showArc" data-keep>${view.showArc?"Hide":"Show"} archived (${arc.length})</button>${view.showArc?arc.map(item).join(""):""}`:""}</div>
        <button class="newc" id="addCourse">+ New course</button></div></details>`;
  app.innerHTML=`<div class="shell">
  <nav class="rail" aria-label="Main">
    <div class="rbrand"><span class="rlogo" aria-hidden="true">CR</span><span class="rbt"><b>Class Record</b><small>BatStateU</small></span></div>
    ${rbtn("today","Today")}
    <div class="rhead">Course</div>
    ${cpk("side")}
    ${rbtn("overview","Course home","Home")}${rbtn("record","Class record","Record")}${rbtn("attend","Attendance","Attend")}${rbtn("reports","Reports")}${rbtn("setup","Course setup","Setup")}
    <span class="rgrow"></span>${rbtn("settings","Settings")}${acct}
  </nav>
  <div class="smain">
    <header class="topbar">
      ${cpk("top")}
      <span class="grow"></span>
      <span class="save" id="save">${savedLabel()}</span>
      <span class="mobacct">${acct.replace('class="menu acct"','class="menu acct right"')}</span>
    </header>
    <div class="offline" id="netbar" hidden>You're offline. Keep working: changes are saved on this device and will sync when your connection is back. Don't sign out until then.</div>
    <div id="annBar" hidden></div>
    <div class="remind" id="bkRemind" hidden></div>
    ${DEMO?`<div class="demo">Demo mode: Firebase is not set up yet, so records are saved only in this browser. The sample students are fictional.</div>`:""}
    <main class="main" id="main"></main>
  </div></div>`;
  app.querySelectorAll("[data-cid]").forEach(b=>b.onclick=()=>{view.courseId=b.dataset.cid;view.sectionId=null;if(view.page==="settings")view.page=null;saveView();render()});
  app.querySelectorAll("#addCourse").forEach(b=>b.onclick=()=>{const n=blankCourse();courses.push(n);view.courseId=n.id;view.tab="setup";view.sectionId=null;view.page=null;saveView();dirty(n);render();$("#f-code")?.focus()});
  app.querySelectorAll("#signout").forEach(b=>b.onclick=async()=>{if(pending.size)await flush();firebase.auth().signOut()});
  app.querySelectorAll("#showArc").forEach(b=>b.onclick=e=>{const pos=e.currentTarget.closest(".cpick").classList.contains("side")?"side":"top";view.showArc=!view.showArc;saveView();render();const d=app.querySelector(".cpick."+pos);if(d)d.open=true});
  app.querySelectorAll("#acTheme").forEach(b=>b.onclick=()=>{setTheme(isDark()?"light":"dark");render()});
  app.querySelectorAll("#acBk").forEach(b=>b.onclick=backup);
  app.querySelectorAll("#acSet").forEach(b=>b.onclick=()=>{view.page="settings";saveView();render()});
  app.querySelectorAll("[data-rail]").forEach(b=>b.onclick=()=>{const k=b.dataset.rail;
    if(k==="today"||k==="settings"){view.page=k;saveView();render();return}
    const gr=GROUPS.find(x=>x[0]===k),ls=(view.lastSub||{})[k];goTab(gr[2].includes(ls)?ls:gr[2][0])});
  bindMenus(app);netBanner();paintReminder();paintAnnouncements();bindModeSwitch();
  renderMain();
}
/* Rail groups; view.tab always holds the leaf. */
const GROUPS=[["overview","Course home",["overview"]],["record","Class record",["record"]],["attend","Attendance",["attend"]],["reports","Reports",["results","exam","rank","compare","print"]],["setup","Setup",["setup"]]];
const LEAF={overview:"Course home",record:"Class record",attend:"Attendance",results:"Results",exam:"Exam analysis",rank:"Rankings",compare:"Compare sections",print:"Print and export",setup:"Course setup"};
const groupOf=leaf=>GROUPS.find(g=>g[2].includes(leaf))||GROUPS[0];
function goTab(leaf,sectionId){view.tab=leaf;view.page=null;if(sectionId)view.sectionId=sectionId;view.lastSub=view.lastSub||{};view.lastSub[groupOf(leaf)[0]]=leaf;saveView();render();window.scrollTo(0,0)}
function renderMain(){
  const c=cur(),m=$("#main");if(!m)return;
  if(view.page==="settings"){renderSettings(m);return}
  if(view.page==="today"){renderToday(m);return}
  if(!c){m.innerHTML=`<div class="empty"><h2>No courses yet</h2><p>Create your first course to set up its ILOs, assessment tasks and sections.</p><div class="tools" style="justify-content:center"><button class="primary" id="first">+ New course</button><button id="firstImp">Import a co-faculty's setup</button></div></div>`;$("#first").onclick=()=>$("#addCourse").click();$("#firstImp").onclick=()=>openImportSetup(null);return}
  if(["summary","ilo","insights"].includes(view.tab))view.tab="results";
  if(!LEAF[view.tab])view.tab="record";
  const g=groupOf(view.tab);
  m.innerHTML=`<div class="chead"><div><p id="hdesc">${esc(c.code||"Untitled course")}${c.desc?` · ${esc(c.desc)}`:""}${c.term?` · ${esc(c.term)}`:""}</p><h1 id="hcode">${g[2].length>1?esc(LEAF[view.tab]):esc(g[0]==="setup"?"Course setup":LEAF[view.tab])}</h1></div>
      ${g[2].length>1?`<div class="pilltabs" role="tablist" aria-label="${esc(g[1])}">${g[2].map(x=>`<button role="tab" class="${view.tab===x?"on":""}" data-tab="${x}" aria-selected="${view.tab===x}">${LEAF[x]}</button>`).join("")}</div>`:""}<div class="hacts" id="hacts"></div></div>
    ${c.archived?`<div class="archbar"><b>This course is archived.</b><span>It is hidden from your main course list but kept with all its records.</span><button id="unarc">Unarchive</button></div>`:""}
    <div id="tabc" style="display:flex;flex-direction:column;gap:16px"></div>`;
  m.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>goTab(b.dataset.tab));
  if($("#unarc"))$("#unarc").onclick=()=>{c.archived=false;dirty(c);render();toast("Course unarchived.")};
  ({overview:renderOverview,record:renderRecord,attend:renderAttendance,results:renderResults,exam:renderExam,rank:renderRankings,compare:renderCompare,print:renderPrint,setup:renderSetup}[view.tab]||renderRecord)(c);
}
