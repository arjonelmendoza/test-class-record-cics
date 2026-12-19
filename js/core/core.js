const SCALE=[[98,"1.00"],[94,"1.25"],[90,"1.50"],[88,"1.75"],[85,"2.00"],[83,"2.25"],[80,"2.50"],[78,"2.75"],[75,"3.00"],[70,"REM"],[0,"5.00"]];
const DEMO=FIREBASE_CONFIG.apiKey.startsWith("PASTE")||typeof firebase==="undefined";
const uid=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-4);
const esc=s=>String(s??"").replace(/[&<>"]/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[ch]));
const num=v=>{if(v===null||v===undefined)return null;v=String(v).replace(/[\s​-‍﻿]/g,"");if(v==="")return null;const n=Number(v);return Number.isFinite(n)?n:NaN};
const fmt=(n,d=2)=>Number(n).toFixed(d);
const pc=n=>+Number(n).toFixed(2);
const equiv=p=>SCALE.find(([lo])=>p>=lo)[1];
/* Transmutation (two-part, as in the college workbook), rounded to 2 decimals like Excel's ROUND(…,2):
   score/total >= 0.60 → 62.5 × ratio + 37.5 ; below 0.60 → 41.6667 × ratio + 50. Final grades are rounded to the nearest whole number. */
const TR_HI=62.5,TR_LO=41.6667;
const trans=(s,T)=>{const x=s/T;return Math.round(((x>=0.6?TR_HI*x+37.5:TR_LO*x+50))*100+1e-6)/100};
const trInv=g=>g>=75?(g-37.5)/TR_HI:(g-50)/TR_LO;
const gRound=v=>Math.round(v+1e-9);
const statusOf=p=>p>=75?["Passed","st-pass"]:p>=70?["REM","st-rem"]:["Failed","st-fail"];
const $=s=>document.querySelector(s);
const app=$("#app");

let user=null,courses=[],store=null,templates=[],profile={};
let view={courseId:null,tab:"record",sectionId:null};
try{Object.assign(view,JSON.parse(localStorage.getItem("classrecord.view"))||{})}catch(e){}
const saveView=()=>{try{localStorage.setItem("classrecord.view",JSON.stringify(view))}catch(e){}};
const cur=()=>courses.find(c=>c.id===view.courseId)||courses[0]||null;
const curSection=c=>c?(c.sections.find(s=>s.id===view.sectionId)||c.sections[0]||null):null;

/* ---------- sample + blank ---------- */
function blankCourse(){return{id:uid(),code:"",desc:"",defPass:75,defTarget:70,
  ilos:[{id:uid(),code:"ILO1",desc:"",pass:"",target:""}],tasks:[],sections:[{id:uid(),name:"Section 1",students:[],given:{}}]}}
function sampleCourse(){
  const I=[["ILO1","Design solutions to problems using IPO, algorithms, pseudocode and flowcharts"],["ILO2","Write C++ programs using selection and repetition structures"],["ILO3","Develop C++ programs using functions and arrays"],["ILO4","Present and document program design clearly"]].map(([code,desc])=>({id:uid(),code,desc,pass:"",target:""}));
  const T=(name,i,weight,total,given)=>({id:uid(),name,iloId:I[i].id,weight,total,given});
  const tasks=[T("Prelim",0,20,50,true),T("Midterm",1,20,50,true),T("Finals",2,20,50,false),T("Lab Act 1",0,5,20,true),T("Lab Act 1",3,5,20,false),T("Lab Act 2",1,10,50,false),T("Lab Act 3",2,10,50,false),T("Final Project",2,5,50,false),T("Final Project",3,5,50,false)];
  const sc=[[40,30,20],[34,36,12],[7,32,18],[22,31,11],[2,0,""],[45,42,19]];
  const students=sc.map((r,i)=>({id:uid(),sr:`00-0000${i+1}`,name:`SAMPLE, STUDENT ${String.fromCharCode(65+i)}.`,scores:{[tasks[0].id]:r[0],[tasks[1].id]:r[1],[tasks[3].id]:r[2]}}));
  const sc0={id:uid(),code:"CC101",desc:"Computer Programming (sample with fictional students)",defPass:75,defTarget:70,ilos:I,tasks,sections:[{id:uid(),name:"Sample Section",students}]};migrate(sc0);return sc0;
}

/* ---------- storage ---------- */
const LK="classrecord.demo.v1";
const localStore={
  async loadAll(){try{const d=JSON.parse(localStorage.getItem(LK));if(Array.isArray(d))return d}catch(e){}return null},
  async save(){localStorage.setItem(LK,JSON.stringify(courses))},
  async remove(){localStorage.setItem(LK,JSON.stringify(courses))},
  async loadTemplates(){try{return JSON.parse(localStorage.getItem(LK+".templates"))||[]}catch(e){return[]}},
  async saveTemplate(){localStorage.setItem(LK+".templates",JSON.stringify(templates))},
  async removeTemplate(){localStorage.setItem(LK+".templates",JSON.stringify(templates))},
  async loadProfile(){try{return JSON.parse(localStorage.getItem(LK+".profile"))||{}}catch(e){return{}}},
  async saveProfile(){localStorage.setItem(LK+".profile",JSON.stringify(profile))}
};
function fireStore(u){
  const base=firebase.firestore().collection("users").doc(u.uid),col=base.collection("courses"),tcol=base.collection("templates"),pdoc=base.collection("meta").doc("profile");
  return{
    async loadAll(){const s=await col.get();return s.docs.map(d=>d.data())},
    save(c){c.updatedAt=Date.now();return queued(col.doc(c.id).set(JSON.parse(JSON.stringify(c))))},
    remove(id){return queued(col.doc(id).delete())},
    async loadTemplates(){const s=await tcol.get();return s.docs.map(d=>d.data())},
    saveTemplate(t){return queued(tcol.doc(t.id).set(JSON.parse(JSON.stringify(t))))},
    removeTemplate(id){return queued(tcol.doc(id).delete())},
    async loadProfile(){const d=await pdoc.get();return d.exists?d.data():{}},
    saveProfile(){return queued(pdoc.set(JSON.parse(JSON.stringify(profile))))}
  };
}
const pending=new Set();let saveTimer,unsynced=0;
function queued(pr){
  /* With the offline cache, a write is stored on this device at once; the promise only settles when the server confirms. */
  return Promise.race([pr.then(()=>"ok"),new Promise(r=>setTimeout(()=>r("queued"),4000))]).then(x=>{
    if(x==="queued"){unsynced++;pr.then(()=>{unsynced=Math.max(0,unsynced-1);if(!unsynced&&!pending.size)setSave("All changes saved")}).catch(e=>{console.error(e);setSave("Some changes were not saved. Reload the page.",true)})}
    return x});
}
function savedLabel(){return DEMO?"Saved on this device":(!navigator.onLine||unsynced)?"Offline: saved on this device, will sync when online":"All changes saved"}
function netBanner(){const b=$("#netbar");if(b)b.hidden=DEMO||navigator.onLine}
window.addEventListener("online",()=>{netBanner();setTimeout(()=>{if(!pending.size)setSave(savedLabel())},1500)});
window.addEventListener("offline",()=>{netBanner();if(!pending.size)setSave(savedLabel())});
function setSave(t,err){const el=$("#save");if(el){el.textContent=t;el.classList.toggle("err",!!err)}}
function dirty(c=cur()){if(!c)return;pending.add(c.id);setSave("Saving…");clearTimeout(saveTimer);saveTimer=setTimeout(flush,700)}
async function flush(){
  const ids=[...pending];pending.clear();
  try{for(const id of ids){const c=courses.find(x=>x.id===id);if(c)await store.save(c)}if(!pending.size)setSave(savedLabel())}
  catch(e){console.error(e);ids.forEach(i=>pending.add(i));setSave("Not saved. Check your connection.",true);clearTimeout(saveTimer);saveTimer=setTimeout(flush,5000)}
}
window.addEventListener("beforeunload",e=>{if(pending.size){e.preventDefault();e.returnValue=""}});
window.addEventListener("pagehide",()=>{if(pending.size)flush()});
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"){if(pending.size)flush();if(typeof syncDir==="function"&&courses.length)syncDir(false)}});
function toast(t,undo){
  const el=$("#toast");el.innerHTML="";const s=document.createElement("span");s.textContent=t;el.appendChild(s);
  if(undo){const b=document.createElement("button");b.textContent="Undo";b.onclick=()=>{el.hidden=true;clearTimeout(toast.t);undo()};el.appendChild(b)}
  el.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>el.hidden=true,undo?9000:2400);
}
/* Undo for bulk changes: keep a copy of the course before the change, put it back on Undo. */
const snap=c=>JSON.stringify(c);
function undoer(c,before,msg="Change undone."){
  return()=>{const i=courses.findIndex(x=>x.id===c.id);if(i<0)return;const x=JSON.parse(before);courses[i]=x;dirty(x);if(openStudent&&!x.sections.some(s=>s.students.some(st=>st.id===openStudent)))openStudent=null;renderMain();toast(msg)};
}
const markEnc=(sec,tid)=>{sec.lastEnc={t:tid,at:Date.now()}};

/* ---------- theme (light / dark / follow the device) ---------- */
function themePref(){try{return localStorage.getItem("classrecord.theme")||"system"}catch(e){return"system"}}
function applyTheme(){const t=themePref();if(t==="system")delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=t}
function setTheme(t){try{localStorage.setItem("classrecord.theme",t)}catch(e){}applyTheme();const b=$("#themeBtn");if(b)themeBtnPaint(b)}
const isDark=()=>{const t=themePref();return t==="dark"||(t==="system"&&window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches)};
const SUN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>';
const MOON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
function themeBtnPaint(b){const d=isDark();b.innerHTML=d?SUN:MOON;b.title=d?"Switch to light mode":"Switch to dark mode";b.setAttribute("aria-label",b.title)}
applyTheme();
try{matchMedia("(prefers-color-scheme: dark)").addEventListener("change",()=>{const b=$("#themeBtn");if(b)themeBtnPaint(b)})}catch(e){}

/* ---------- menus: close when clicking elsewhere ---------- */
document.addEventListener("click",e=>{document.querySelectorAll("details.menu[open]").forEach(d=>{if(!d.contains(e.target))d.open=false})});
document.addEventListener("keydown",e=>{if(e.key==="Escape")document.querySelectorAll("details.menu[open]").forEach(d=>{d.open=false;d.querySelector("summary")?.focus()})});
function bindMenus(root){
  root.querySelectorAll("details.menu").forEach(d=>d.addEventListener("toggle",()=>{if(d.open)root.querySelectorAll("details.menu[open]").forEach(o=>{if(o!==d)o.open=false})}));
  root.querySelectorAll(".menu .mlist button:not([data-keep])").forEach(b=>b.addEventListener("click",()=>{const d=b.closest("details");if(d)d.open=false}));
}

/* ---------- backup reminder ---------- */
const DAY=86400000;
function backupDue(){
  if(!courses.some(c=>c.sections.some(s=>s.students.length)))return null;
  let snooze=0;try{snooze=+localStorage.getItem("classrecord.bkSnooze")||0}catch(e){}
  if(Date.now()<snooze)return null;
  const last=+profile.lastBackup||0;
  if(!last)return"You haven't downloaded a backup yet. Keep a copy of your records outside the system.";
  const d=Math.floor((Date.now()-last)/DAY);
  return d>=7?`Your last backup was ${d} days ago (${new Date(last).toLocaleDateString("en-US",{month:"long",day:"numeric"})}).`:null;
}
function paintReminder(){
  const el=$("#bkRemind");if(!el)return;const msg=backupDue();el.hidden=!msg;if(!msg)return;
  el.innerHTML=`<span><b>Backup reminder.</b> ${esc(msg)}</span><button class="primary" id="bkNow">Download backup</button><button id="bkLater">Remind me tomorrow</button>`;
  $("#bkNow").onclick=backup;
  $("#bkLater").onclick=()=>{try{localStorage.setItem("classrecord.bkSnooze",String(Date.now()+DAY))}catch(e){}el.hidden=true};
}
const lastBackupText=()=>{const l=+profile.lastBackup||0;if(!l)return["No backup downloaded yet.",true];const d=Math.floor((Date.now()-l)/DAY);return[`Last backup: ${new Date(l).toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"})} (${d===0?"today":d===1?"yesterday":d+" days ago"})`,d>=7]};
