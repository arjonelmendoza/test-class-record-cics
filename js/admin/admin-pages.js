/* ---------- admin pages ---------- */
let admCache=null;
async function admLoad(force){
  if(admCache&&!force)return admCache;
  const [dir,blocked,ann]=await Promise.all([ADM.listDir(),ADM.listBlocked(),ADM.listAnn()]);
  admCache={dir,blocked,ann,at:Date.now()};return admCache;
}
function renderAdmin(){
  const page=view.adminPage||"users";
  app.innerHTML=`<header class="bar pad adminbar"><div class="brand">Class Record</div><span class="admtag">ADMIN</span><span class="grow" style="flex:1"></span>
      ${modeSwitch()}<span class="who">${esc(user.email)}</span><button class="iconbtn" id="themeBtn"></button>${user.demo?"":`<button id="signout">Sign out</button>`}</header>
    ${DEMO?`<div class="demo pad">Demo mode: the admin pages show fictional faculty and are saved only in this browser.</div>`:""}
    <div class="adm pad"><nav class="admnav" aria-label="Administration"><div class="mhead">Administration</div>
      ${[["users","Faculty and usage"],["ann","Announcements"],["blocked","Blocked accounts"]].map(([k,l])=>`<button data-apage="${k}" class="${page===k?"on":""}">${l}<span id="badge-${k}"></span></button>`).join("")}
      <div class="admnote"><b>Privacy.</b> Admin sees usage counts only. Other faculty members' students, scores and grades are never shown here.</div></nav>
      <main class="main" id="admMain"><div class="empty">Loading…</div></main></div>`;
  bindModeSwitch();const tb=$("#themeBtn");themeBtnPaint(tb);tb.onclick=()=>setTheme(isDark()?"light":"dark");
  if($("#signout"))$("#signout").onclick=async()=>{if(pending.size)await flush();firebase.auth().signOut()};
  app.querySelectorAll("[data-apage]").forEach(b=>b.onclick=()=>{view.adminPage=b.dataset.apage;saveView();renderAdmin()});
  admLoad().then(d=>{
    if(!$("#admMain")||!inAdmin()||(view.adminPage||"users")!==page)return;
    const live=d.ann.filter(a=>annStatus(a)==="Live").length;
    $("#badge-ann").innerHTML=live?`<span class="pill st-pass" style="font-size:11px;padding:0 7px;margin-left:6px">${live} live</span>`:"";
    $("#badge-blocked").innerHTML=d.blocked.length?`<span class="pill st-inc" style="font-size:11px;padding:0 7px;margin-left:6px">${d.blocked.length}</span>`:"";
    ({users:admUsers,ann:admAnn,blocked:admBlocked}[page]||admUsers)(d);
  }).catch(e=>{console.error(e);if($("#admMain"))$("#admMain").innerHTML=`<div class="warnbox">Could not load the admin data. Check that the updated Firestore rules are published, then reload. (${esc(e.code||e.message||"error")})</div>`});
}
const ago=t=>{if(!t)return"–";const m=Math.floor((Date.now()-t)/60000);if(m<2)return"Just now";if(m<60)return`${m} min ago`;const h=Math.floor(m/60);if(h<24)return`${h} hour${h===1?"":"s"} ago`;const d=Math.floor(h/24);return d===1?"Yesterday":`${d} days ago`};
const dFmt=t=>t?new Date(t).toLocaleDateString("en-US",{month:"short",day:"numeric",year:new Date(t).getFullYear()===new Date().getFullYear()?undefined:"numeric"}):"–";
function admUsers(d){
  const m=$("#admMain"),blk=new Map(d.blocked.map(b=>[b.uid,b])),D=86400000,now=Date.now();
  const dir=d.dir.slice().sort((a,b)=>(b.lastActive||0)-(a.lastActive||0));
  const today=new Date();today.setHours(0,0,0,0);
  const act7=dir.filter(x=>now-(x.lastActive||0)<7*D),actT=dir.filter(x=>(x.lastActive||0)>=today.getTime()),new7=dir.filter(x=>now-(x.firstAt||0)<7*D);
  const sum=k=>dir.reduce((a,x)=>a+(+x[k]||0),0),kb=sum("approxKB"),mb=kb/1024,pct=mb/1024*100;
  const f=view.admF||"all",col=view.admCol||"",q=normT(view.admQ||"");
  const cols=[...new Set(dir.map(x=>x.college).filter(Boolean))].sort();
  const pass=x=>(f==="all"||f==="act"&&now-(x.lastActive||0)<7*D||f==="inact"&&now-(x.lastActive||0)>=30*D||f==="blk"&&blk.has(x.uid))&&(!col||x.college===col)&&(!q||normT(x.name).includes(q)||normT(x.email).includes(q));
  const rows=dir.filter(pass);
  const bk=x=>!x.lastBackup||now-x.lastBackup>7*D;
  const pal=ILO_COLORS;
  m.innerHTML=`<div class="chead"><h1>Faculty and usage</h1><p>Each faculty member's counts update when they sign in. Loaded ${esc(new Date(d.at).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"}))} · <button class="link" id="admRefresh">Refresh</button></p></div>
    <div class="restiles">${[["Faculty",dir.length,new7.length?`+${new7.length} this week`:"",new7.length?"okc":""],["Active today",actT.length,dir.length?`${Math.round(actT.length/dir.length*100)}% of faculty`:"",""],["Active this week",act7.length,dir.length?`${Math.round(act7.length/dir.length*100)}% of faculty`:"",""],["Courses",sum("activeCourses"),`${sum("courses")-sum("activeCourses")} archived`,""],["Students",sum("students").toLocaleString(),`in ${sum("sections")} sections`,""]].map(([l,n,s,k])=>`<div class="rtile"><span>${l}</span><b>${n}</b><small class="${k}" style="font-weight:${k?600:400}">${s}</small></div>`).join("")}</div>
    <section class="card"><div style="display:flex;gap:6px 12px;align-items:baseline;flex-wrap:wrap"><h2>Firebase free plan</h2><span class="sm">Stored data is estimated from each faculty member's records. Reads and writes per day are shown only in the Firebase console.</span></div>
      <div class="two"><div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between"><b>Stored data (estimate)</b><span class="num sm">${mb<1?Math.round(kb)+" KB":fmt(mb,1)+" MB"} of 1 GB</span></div>
        <div class="prog" style="height:10px"><span style="width:${Math.max(.5,Math.min(100,pct))}%;background:${pct>=80?"var(--fail)":pct>=60?"var(--warn)":"var(--pass)"}"></span></div><span class="sm" style="font-weight:600;color:${pct>=80?"var(--fail)":pct>=60?"var(--warn)":"var(--pass)"}">${pct>=80?"Close to the limit":pct>=60?"Getting full":"Plenty of room"}</span></div>
        <div class="sm" style="display:flex;flex-direction:column;gap:6px;justify-content:center">Free each day: 50,000 reads, 20,000 writes, 20,000 deletes, reset at about 4 PM Manila time.${DEMO?"":` <a href="https://console.firebase.google.com/project/${esc(FIREBASE_CONFIG.projectId)}/firestore/usage" target="_blank" rel="noopener">Open Firebase usage ↗</a>`}</div></div></section>
    <section class="card"><div class="tools"><h2 style="margin-right:auto">Faculty <span class="sm" style="font-family:var(--body)">${dir.length}</span></h2>
        <div class="seg" role="group" aria-label="Filter">${[["all","All",dir.length],["act","Active this week",act7.length],["inact","Inactive 30+ days",dir.filter(x=>now-(x.lastActive||0)>=30*D).length],["blk","Blocked",d.blocked.length]].map(([k,l,n])=>`<button data-admf="${k}" class="${f===k?"on":""}">${l} ${n}</button>`).join("")}</div>
        <select id="admCol" style="width:auto"><option value="">All colleges</option>${cols.map(x=>`<option ${x===col?"selected":""}>${esc(x)}</option>`).join("")}</select>
        <input id="admQ" type="search" placeholder="Search name or email" value="${esc(view.admQ||"")}" style="width:220px">
        <button id="admCsv">Export CSV</button></div>
      <div class="tw"><table class="admtbl"><thead><tr><th class="l">Faculty</th><th class="l">College</th><th class="l">Last active</th><th>Courses</th><th>Sections</th><th>Students</th><th class="l">Last backup</th><th class="l">First sign-in</th><th class="l">Access</th><th></th></tr></thead><tbody>
      ${rows.map((x,i)=>{const b=blk.get(x.uid),me=x.uid===myUid(),days=Math.floor((now-(x.lastActive||0))/D);
        return`<tr class="${b?"blk":bk(x)?"oldbk":""}"><td class="l"><div class="fac"><span class="av" style="background:${b?"var(--line)":pal[i%pal.length]}">${esc((x.name||x.email||"?").split(/\s+/).filter(w=>!/\./.test(w)).map(w=>w[0]).slice(0,2).join("").toUpperCase())}</span><div><b>${esc(x.name||"(no name yet)")}</b><div class="sm">${esc(x.email)}</div></div></div></td>
          <td class="l sm">${esc(x.college||"–")}</td><td class="l" style="white-space:nowrap"><span class="dot" style="background:${days<1?"var(--pass)":days<=7?"#e0a03a":"var(--line)"};margin-right:6px"></span>${ago(x.lastActive)}</td>
          <td class="num">${+x.activeCourses||0}</td><td class="num">${+x.sections||0}</td><td class="num">${+x.students||0}</td>
          <td class="l ${bk(x)&&!b?"bkold":""}">${x.lastBackup?dFmt(x.lastBackup):"Never"}</td><td class="l sm">${dFmt(x.firstAt)}</td>
          <td class="l"><span class="pill ${me?"st-adm":b?"st-inc":"st-pass"}">${me?"Admin":b?"Blocked":"Active"}</span></td>
          <td>${me?"":b?`<button data-unblock="${esc(x.uid)}" class="okbtn">Unblock</button>`:`<button data-block="${esc(x.uid)}" class="dangerbtn">Block…</button>`}</td></tr>`}).join("")||`<tr><td colspan="10" class="sm">No faculty match.</td></tr>`}
      </tbody></table></div>
      <p class="sm" style="margin:0">Showing ${rows.length} of ${dir.length} · sorted by last active. Orange: no backup in over 7 days. Gray: blocked. A faculty member appears here after they sign in with this version.</p></section>`;
  const re=()=>admUsers(d);
  $("#admRefresh").onclick=()=>{admCache=null;renderAdmin()};
  m.querySelectorAll("[data-admf]").forEach(b=>b.onclick=()=>{view.admF=b.dataset.admf;saveView();re()});
  $("#admCol").onchange=e=>{view.admCol=e.target.value;saveView();re()};
  $("#admQ").oninput=e=>{view.admQ=e.target.value;const p=e.target.selectionStart;re();const n=$("#admQ");n.focus();n.setSelectionRange(p,p)};
  $("#admCsv").onclick=()=>downloadCSV([["Name","Email","College","Last active","Courses","Archived courses","Sections","Students","Last backup","First sign-in","Access"],...rows.map(x=>[x.name||"",x.email,x.college||"",x.lastActive?new Date(x.lastActive).toLocaleString():"",+x.activeCourses||0,(+x.courses||0)-(+x.activeCourses||0),+x.sections||0,+x.students||0,x.lastBackup?new Date(x.lastBackup).toLocaleDateString():"Never",x.firstAt?new Date(x.firstAt).toLocaleDateString():"",x.uid===myUid()?"Admin":blk.has(x.uid)?"Blocked":"Active"])],`class-record-faculty_${todayISO()}`);
  m.querySelectorAll("[data-block]").forEach(b=>b.onclick=()=>openBlock(d.dir.find(x=>x.uid===b.dataset.block)));
  m.querySelectorAll("[data-unblock]").forEach(b=>b.onclick=()=>doUnblock(b.dataset.unblock,b));
}
function openBlock(x){
  if(!x||x.uid===myUid())return;
  const dlg=document.createElement("div");dlg.className="dlg-bg";document.body.appendChild(dlg);
  dlg.innerHTML=`<div class="card dlg" role="dialog" aria-modal="true" aria-labelledby="bkT"><h2 id="bkT">Block ${esc(x.name||x.email)}?</h2>
    <p class="hint">${esc(x.email)} won't be able to open the class record. Their ${+x.courses||0} course${+x.courses===1?"":"s"} and ${+x.students||0} students stay saved. You can unblock anytime.</p>
    <label class="f">Reason (shown only to you)<input id="bkR" placeholder="e.g. No longer teaching this semester"></label>
    <label class="f">Message they will see (optional)<input id="bkM" placeholder="e.g. Please contact the college office if you need access."></label>
    <div class="tools" style="justify-content:flex-end"><button id="bkX">Cancel</button><button class="dangerfill" id="bkGo">Block account</button></div></div>`;
  const q=s=>dlg.querySelector(s);q("#bkX").onclick=()=>dlg.remove();q("#bkR").focus();
  q("#bkGo").onclick=async()=>{q("#bkGo").disabled=true;try{await ADM.block(x.uid,{email:x.email,name:x.name||"",message:q("#bkM").value.trim(),at:Date.now()},q("#bkR").value.trim());dlg.remove();admCache=null;renderAdmin();toast(`${x.name||x.email} blocked.`)}catch(e){console.error(e);q("#bkGo").disabled=false;toast("Could not block. Check the Firestore rules and your connection.")}};
}
function doUnblock(uid,btn){arm(btn,async()=>{try{await ADM.unblock(uid);admCache=null;renderAdmin();toast("Access restored.")}catch(e){console.error(e);toast("Could not unblock. Check your connection.")}},"Tap again to unblock")}
function admBlocked(d){
  const m=$("#admMain");
  m.innerHTML=`<div class="chead"><h1>Blocked accounts</h1><p>Blocking stops sign-in to the class record. Their courses, students and scores stay saved, and unblocking restores everything. Block someone from the Faculty list.</p></div>
    <section class="card">${d.blocked.length?d.blocked.sort((a,b)=>(b.at||0)-(a.at||0)).map(b=>`<div class="tplrow"><span class="av" style="background:var(--line)">${esc((b.name||b.email||"?").split(/\s+/).filter(w=>!/\./.test(w)).map(w=>w[0]).slice(0,2).join("").toUpperCase())}</span><div><b>${esc(b.name||b.email)}</b><div class="sm">${esc(b.email||"")}</div><div class="sm">Blocked ${dFmt(b.at)}${b.reason?` · “${esc(b.reason)}”`:""}${b.message?` · Message: “${esc(b.message)}”`:""}</div></div><button class="okbtn" data-unblock="${esc(b.uid)}">Unblock</button></div>`).join(""):`<p class="hint">No blocked accounts.</p>`}</section>`;
  m.querySelectorAll("[data-unblock]").forEach(b=>b.onclick=()=>doUnblock(b.dataset.unblock,b));
}
function admAnn(d){
  const m=$("#admMain"),ed=view.annDraft||{type:"info",msg:"",from:todayISO(),until:"",sticky:false};
  const posts=d.ann.slice().sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)),N=d.dir.length;
  const T=ANN_TYPES[ed.type]||ANN_TYPES.info;
  m.innerHTML=`<div class="chead"><h1>Announcements</h1><p>Shown to every faculty member as a banner under the header, between the start and end dates.</p></div>
    <div class="two" style="align-items:start">
    <section class="card"><h2>${ed.id?"Edit announcement":"New announcement"}</h2>
      <div class="f">Type<div class="seg" role="group" aria-label="Type">${Object.entries(ANN_TYPES).map(([k,[l,ic]])=>`<button data-atype="${k}" class="${ed.type===k?"on":""}" aria-pressed="${ed.type===k}">${ic} ${l}</button>`).join("")}</div></div>
      <label class="f">Message<textarea id="annMsg" rows="3" maxlength="400" placeholder="e.g. The class record will be unavailable on Saturday, 8–10 PM for an update.">${esc(ed.msg)}</textarea></label>
      <div class="row2" style="grid-template-columns:1fr 1fr"><label class="f">Show from<input type="date" id="annFrom" value="${esc(ed.from||"")}"></label><label class="f">Until (optional)<input type="date" id="annUntil" value="${esc(ed.until||"")}"></label></div>
      <label style="display:flex;gap:8px;align-items:center;font-size:13.5px"><input type="checkbox" id="annSticky" style="width:auto" ${ed.sticky?"checked":""}> Faculty can't dismiss it (keep it visible until the end date)</label>
      <div class="f">Preview: what faculty see<div class="annb ${T[2]}" id="annPrev"><b>${T[1]} ${T[0]}</b><span>${esc(ed.msg||"Your message appears here.")}</span>${ed.sticky?"":"<span aria-hidden=\"true\">✕</span>"}</div></div>
      <div class="tools" style="justify-content:flex-end">${ed.id?`<button id="annNew">Cancel editing</button>`:""}<button class="primary" id="annPub">${ed.id?"Save changes":"Publish to all faculty"}</button></div></section>
    <section class="card"><h2>Posted</h2>${posts.length?posts.map(a=>{const st=annStatus(a),TT=ANN_TYPES[a.type]||ANN_TYPES.info;
      return`<article class="annpost ${st==="Live"?"live":st==="Ended"?"ended":""}"><div class="tools"><span class="annchip ${TT[2]}">${TT[1]} ${TT[0]}</span><span class="annst ${st}">${st}</span>${a.sticky?`<span class="sm">can't dismiss</span>`:""}<span class="grow"></span><span class="sm">${esc(a.from||"")}${a.until?" – "+esc(a.until):""}</span></div>
        <div style="font-size:13.5px">${esc(a.msg)}</div>
        <div class="tools"><span class="sm grow" data-seen="${esc(a.id)}">…</span>${st==="Live"?`<button class="dangerbtn" data-aend="${esc(a.id)}">End now</button>`:""}${st!=="Ended"?`<button data-aedit="${esc(a.id)}">Edit</button>`:`<button data-arepost="${esc(a.id)}">Repost</button>`}<button class="rm" data-adel="${esc(a.id)}" title="Delete">×</button></div></article>`}).join(""):`<p class="hint">Nothing posted yet.</p>`}</section></div>`;
  const q=s=>m.querySelector(s),keep=()=>{view.annDraft=ed;saveView()};
  const prev=()=>{const TT=ANN_TYPES[ed.type]||ANN_TYPES.info,p=q("#annPrev");p.className="annb "+TT[2];p.innerHTML=`<b>${TT[1]} ${TT[0]}</b><span>${esc(ed.msg||"Your message appears here.")}</span>${ed.sticky?"":"<span aria-hidden=\"true\">✕</span>"}`};
  m.querySelectorAll("[data-atype]").forEach(b=>b.onclick=()=>{ed.type=b.dataset.atype;keep();admAnn(d)});
  q("#annMsg").oninput=e=>{ed.msg=e.target.value;keep();prev()};
  q("#annFrom").onchange=e=>{ed.from=e.target.value;keep()};q("#annUntil").onchange=e=>{ed.until=e.target.value;keep()};
  q("#annSticky").onchange=e=>{ed.sticky=e.target.checked;keep();prev()};
  if(q("#annNew"))q("#annNew").onclick=()=>{view.annDraft=null;saveView();admAnn(d)};
  q("#annPub").onclick=async()=>{
    if(!ed.msg.trim()){toast("Type the message first.");q("#annMsg").focus();return}
    if(ed.until&&ed.from&&ed.until<ed.from){toast("The end date is before the start date.");return}
    const a={id:ed.id||uid(),type:ed.type,msg:ed.msg.trim(),from:ed.from||todayISO(),until:ed.until||"",sticky:!!ed.sticky,ended:false,createdAt:ed.createdAt||Date.now(),by:user.email||""};
    q("#annPub").disabled=true;
    try{await ADM.saveAnn(a);view.annDraft=null;saveView();admCache=null;toast(ed.id?"Announcement updated.":"Announcement published.");renderAdmin();loadAnnouncements()}catch(e){console.error(e);q("#annPub").disabled=false;toast("Could not publish. Check the Firestore rules and your connection.")}
  };
  const find=id=>d.ann.find(x=>x.id===id);
  m.querySelectorAll("[data-aend]").forEach(b=>b.onclick=()=>arm(b,async()=>{await ADM.saveAnn({...find(b.dataset.aend),ended:true});admCache=null;renderAdmin();toast("Announcement ended.")},"Tap again to end"));
  m.querySelectorAll("[data-aedit]").forEach(b=>b.onclick=()=>{const a=find(b.dataset.aedit);view.annDraft={...a};saveView();admAnn(d);window.scrollTo({top:0,behavior:"smooth"})});
  m.querySelectorAll("[data-arepost]").forEach(b=>b.onclick=()=>{const a=find(b.dataset.arepost);view.annDraft={type:a.type,msg:a.msg,from:todayISO(),until:"",sticky:!!a.sticky};saveView();admAnn(d);window.scrollTo({top:0,behavior:"smooth"})});
  m.querySelectorAll("[data-adel]").forEach(b=>b.onclick=()=>arm(b,async()=>{await ADM.delAnn(b.dataset.adel);admCache=null;renderAdmin();toast("Announcement deleted.")},"Delete?"));
  m.querySelectorAll("[data-seen]").forEach(el=>ADM.seenCounts(el.dataset.seen).then(s=>{el.textContent=`Seen by ${s.seen} of ${N}${s.dismissed?` · ${s.dismissed} dismissed`:""}`}).catch(()=>{el.textContent=""}));
}
