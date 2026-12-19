/* ================= ADMIN ================= */
/* Admin rights are decided by the Firebase security rules (by email), not by this page.
   The page only asks Firebase whether the signed-in account may read config/admin. */
let isAdminUser=false,ADM=null;
const modePref=()=>{try{return localStorage.getItem("classrecord.mode")==="admin"?"admin":"faculty"}catch(e){return"faculty"}};
const setMode=m=>{try{localStorage.setItem("classrecord.mode",m)}catch(e){}};
const inAdmin=()=>isAdminUser&&modePref()==="admin";
function fireAdmin(u){
  const db=firebase.firestore();
  return{
    async check(){try{await db.collection("config").doc("admin").get();return true}catch(e){return false}},
    async blockedSelf(){const d=await db.collection("blocked").doc(u.uid).get();return d.exists?d.data():null},
    async readDirSelf(){const d=await db.collection("directory").doc(u.uid).get();return d.exists?d.data():null},
    writeDir(rec){return queued(db.collection("directory").doc(u.uid).set(rec,{merge:true}))},
    async listDir(){const s=await db.collection("directory").get();return s.docs.map(d=>({uid:d.id,...d.data()}))},
    async listBlocked(){const [a,b]=await Promise.all([db.collection("blocked").get(),db.collection("blockedNotes").get()]);const notes={};b.docs.forEach(d=>notes[d.id]=d.data());return a.docs.map(d=>({uid:d.id,...d.data(),reason:notes[d.id]?.reason||""}))},
    async block(uid,info,reason){const bt=db.batch();bt.set(db.collection("blocked").doc(uid),info);bt.set(db.collection("blockedNotes").doc(uid),{reason});await bt.commit()},
    async unblock(uid){const bt=db.batch();bt.delete(db.collection("blocked").doc(uid));bt.delete(db.collection("blockedNotes").doc(uid));await bt.commit()},
    async listAnn(){const s=await db.collection("announcements").get();return s.docs.map(d=>({id:d.id,...d.data()}))},
    saveAnn(a){const {id,...rest}=a;return db.collection("announcements").doc(id).set(rest)},
    delAnn(id){return db.collection("announcements").doc(id).delete()},
    async seenCounts(id){const s=await db.collection("announcements").doc(id).collection("seen").get();let d=0;s.docs.forEach(x=>{if(x.data().dismissed)d++});return{seen:s.size,dismissed:d}},
    markSeen(id,dismissed){return db.collection("announcements").doc(id).collection("seen").doc(u.uid).set({at:Date.now(),...(dismissed?{dismissed:true}:{})},{merge:true}).catch(e=>console.warn(e))}
  };
}
/* Demo mode: a pretend admin with fictional faculty, saved only in this browser. */
function demoAdmin(){
  const K="classrecord.demo.v1.admin",now=Date.now(),D=86400000;
  const load=()=>{try{const d=JSON.parse(localStorage.getItem(K));if(d)return d}catch(e){}
    const F=[["Maria L. Santos","maria.santos","CICS",.01,3,7,281,3,95],["Jose R. Villanueva","jose.villanueva","CET",.05,2,5,198,12,90],["Angela P. Ramos","angela.ramos","CICS",1.2,3,6,240,1,88],["Carlo B. Reyes","carlo.reyes","CAS",3,2,4,160,24,70],["Patricia L. Cruz","patricia.cruz","CET",6,1,3,121,null,40],["Mark J. Dizon","mark.dizon","CICS",34,1,2,80,44,100],["Former Faculty","former.faculty","CAS",72,2,4,150,85,101]];
    const dir=F.map(([name,e,col,days,c,s,st,bk,first],i)=>({uid:"f"+i,email:e+"@g.batstate-u.edu.ph",name,college:col,lastActive:now-days*D,firstAt:now-first*D,courses:c,activeCourses:c,sections:s,students:st,lastBackup:bk===null?0:now-bk*D,approxKB:st*0.6+40}));
    return{dir,blocked:{f6:{email:"former.faculty@g.batstate-u.edu.ph",name:"Former Faculty",message:"Please contact the CAS office if you need access.",at:now-10*D}},notes:{f6:{reason:"Transferred to another campus"}},ann:[{id:"a1",type:"info",msg:"Welcome to the new class record! Download a backup at least once a week.",from:"2026-10-20",until:"2026-10-27",createdAt:now-24*D}],seen:{a1:{f0:{},f1:{},f2:{dismissed:true},f3:{}}}}};
  const save=d=>{try{localStorage.setItem(K,JSON.stringify(d))}catch(e){}};
  return{
    async check(){return true},async blockedSelf(){return null},
    async readDirSelf(){return load().dir.find(x=>x.uid==="demo")||null},
    async writeDir(rec){const d=load();const i=d.dir.findIndex(x=>x.uid==="demo");if(i>=0)d.dir[i]={...d.dir[i],...rec};else d.dir.push({uid:"demo",...rec});save(d)},
    async listDir(){return load().dir},
    async listBlocked(){const d=load();return Object.entries(d.blocked).map(([uid,v])=>({uid,...v,reason:d.notes[uid]?.reason||""}))},
    async block(uid,info,reason){const d=load();d.blocked[uid]=info;d.notes[uid]={reason};save(d)},
    async unblock(uid){const d=load();delete d.blocked[uid];delete d.notes[uid];save(d)},
    async listAnn(){return load().ann},
    async saveAnn(a){const d=load();const i=d.ann.findIndex(x=>x.id===a.id);if(i>=0)d.ann[i]=a;else d.ann.push(a);save(d)},
    async delAnn(id){const d=load();d.ann=d.ann.filter(x=>x.id!==id);save(d)},
    async seenCounts(id){const s=load().seen[id]||{};const v=Object.values(s);return{seen:v.length,dismissed:v.filter(x=>x.dismissed).length}},
    async markSeen(id,dismissed){const d=load();d.seen[id]=d.seen[id]||{};d.seen[id].demo={...(d.seen[id].demo||{}),...(dismissed?{dismissed:true}:{})};save(d)}
  };
}
const myUid=()=>user?.uid||"demo";

/* ---------- faculty side: directory record, announcements, blocked screen ---------- */
let dirSyncAt=0,dirFirst=null;
function dirRecord(){
  const all=courses,act=courses.filter(c=>!c.archived);
  const kb=Math.round((JSON.stringify(courses).length+templates.reduce((a,t)=>a+(t.b64||"").length,0)+JSON.stringify(profile).length)/1024);
  return{email:user.email||"",name:profile.instructor||user.displayName||"",college:profile.college||"",lastActive:Date.now(),
    courses:all.length,activeCourses:act.length,sections:act.reduce((a,c)=>a+c.sections.length,0),students:act.reduce((a,c)=>a+c.sections.reduce((b,s)=>b+activeOf(s).length,0),0),
    lastBackup:+profile.lastBackup||0,approxKB:kb};
}
async function syncDir(force){
  if(!ADM||!user)return;if(!force&&Date.now()-dirSyncAt<20*60000)return;dirSyncAt=Date.now();
  try{if(dirFirst===null){const d=await ADM.readDirSelf();dirFirst=d&&d.firstAt?d.firstAt:0}
    const rec=dirRecord();if(!dirFirst){rec.firstAt=Date.now();dirFirst=rec.firstAt}
    await ADM.writeDir(rec)}catch(e){console.warn("Directory not updated",e)}
}
const ANN_TYPES={info:["Info","ℹ","ann-info"],maint:["Maintenance","⚠","ann-maint"],feature:["New feature","★","ann-feature"],important:["Important","!","ann-important"]};
const annLive=a=>!a.ended&&(!a.from||a.from<=todayISO())&&(!a.until||a.until>=todayISO());
const annStatus=a=>a.ended?"Ended":a.from&&a.from>todayISO()?"Scheduled":a.until&&a.until<todayISO()?"Ended":"Live";
let liveAnn=[];
const lsSet=(k)=>{try{return new Set(JSON.parse(localStorage.getItem(k))||[])}catch(e){return new Set()}};
const lsAdd=(k,v)=>{const s=lsSet(k);s.add(v);try{localStorage.setItem(k,JSON.stringify([...s]))}catch(e){}};
async function loadAnnouncements(){
  if(!ADM)return;try{liveAnn=(await ADM.listAnn()).filter(annLive).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0))}catch(e){liveAnn=[]}
  paintAnnouncements();
}
function paintAnnouncements(){
  const el=$("#annBar");if(!el)return;const dis=lsSet("classrecord.ann.dismissed."+myUid()),seen=lsSet("classrecord.ann.seen."+myUid());
  const show=liveAnn.filter(a=>a.sticky||!dis.has(a.id));
  el.hidden=!show.length;
  el.innerHTML=show.map(a=>{const T=ANN_TYPES[a.type]||ANN_TYPES.info;return`<div class="annb ${T[2]} pad" role="status"><b>${T[1]} ${T[0]}</b><span>${esc(a.msg)}</span>${a.sticky?"":`<button class="iconbtn" data-anndis="${esc(a.id)}" aria-label="Dismiss announcement">✕</button>`}</div>`}).join("");
  show.forEach(a=>{if(!seen.has(a.id)){lsAdd("classrecord.ann.seen."+myUid(),a.id);ADM.markSeen(a.id,false)}});
  el.querySelectorAll("[data-anndis]").forEach(b=>b.onclick=()=>{const id=b.dataset.anndis;lsAdd("classrecord.ann.dismissed."+myUid(),id);ADM.markSeen(id,true);paintAnnouncements()});
}
function renderBlocked(info){
  app.innerHTML=`<div class="login pad"><div class="card">
    <h1>Class Record</h1><div style="font-size:30px" aria-hidden="true">🔒</div>
    <p><b style="color:var(--ink)">Your access is paused</b></p>
    <p>The administrator has paused access for ${esc(user?.email||"this account")}. Your records are kept safe and will be there when access is restored.</p>
    ${info&&info.message?`<p class="fine" style="padding:8px 10px;border:1px solid var(--line);border-radius:8px;color:var(--ink)">“${esc(info.message)}”</p>`:""}
    <button id="bsOut">Sign out</button></div></div>`;
  $("#bsOut").onclick=()=>firebase.auth().signOut();
}
const modeSwitch=()=>isAdminUser?`<div class="modesw" role="group" aria-label="Mode"><button data-mode2="faculty" class="${inAdmin()?"":"on"}" aria-pressed="${!inAdmin()}">Faculty</button><button data-mode2="admin" class="${inAdmin()?"on":""}" aria-pressed="${inAdmin()}">Admin</button></div>`:"";
function bindModeSwitch(){app.querySelectorAll("[data-mode2]").forEach(b=>b.onclick=()=>{setMode(b.dataset.mode2);render()})}
