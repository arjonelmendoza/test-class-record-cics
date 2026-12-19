/* ---------- auth ---------- */
const allowed=e=>!!e&&ALLOWED_DOMAINS.some(d=>e.toLowerCase().endsWith("@"+d));
function renderLogin(msg){
  app.innerHTML=`<div class="login pad"><div class="card">
    <span class="rlogo lg" aria-hidden="true">CR</span>
    <h1>Class Record</h1>
    <p>Sign in with your BatStateU Google account to open your courses, sections and class records.</p>
    <button class="primary gbtn" id="gbtn">Sign in with Google</button>
    ${msg?`<p class="err">${esc(msg)}</p>`:""}
    <p class="fine">Only ${ALLOWED_DOMAINS.map(d=>"@"+esc(d)).join(" and ")} accounts can sign in. Each teacher can see only their own records.</p>
  </div></div>`;
  $("#gbtn").onclick=signIn;
}
async function signIn(){
  const p=new firebase.auth.GoogleAuthProvider();
  p.setCustomParameters(ALLOWED_DOMAINS.length===1?{hd:ALLOWED_DOMAINS[0],prompt:"select_account"}:{prompt:"select_account"});
  try{await firebase.auth().signInWithPopup(p)}
  catch(e){
    if(["auth/popup-blocked","auth/operation-not-supported-in-this-environment","auth/cancelled-popup-request"].includes(e.code))return firebase.auth().signInWithRedirect(p);
    if(e.code!=="auth/popup-closed-by-user")renderLogin("Sign-in failed: "+(e.message||e.code));
  }
}
function boot(){
  if(DEMO){
    store=localStore;user={email:"Demo mode",demo:true};ADM=demoAdmin();isAdminUser=true;
    localStore.loadAll().then(async d=>{courses=d||[sampleCourse()];if(!d)localStore.save().catch(()=>{});templates=await localStore.loadTemplates();profile=await localStore.loadProfile();start()});
    return;
  }
  firebase.initializeApp(FIREBASE_CONFIG);
  try{firebase.firestore().enablePersistence({synchronizeTabs:true}).catch(e=>console.warn("Offline cache not available:",e.code))}catch(e){}
  firebase.auth().onAuthStateChanged(async u=>{
    if(!u){user=null;renderLogin();return}
    if(!allowed(u.email)){const e=u.email;await firebase.auth().signOut();renderLogin(`${e} is not a BatStateU account. Sign in with your BatStateU Google account.`);return}
    user=u;store=fireStore(u);ADM=fireAdmin(u);isAdminUser=false;admCache=null;dirFirst=null;dirSyncAt=0;
    app.innerHTML=`<div class="login pad"><div class="card"><span class="rlogo lg" aria-hidden="true">CR</span><h1>Class Record</h1><p>Loading your records…</p></div></div>`;
    const within=(p,ms,v)=>Promise.race([p,new Promise(r=>setTimeout(()=>r(v),ms))]);
    try{const b=await within(ADM.blockedSelf(),5000,null);if(b){renderBlocked(b);return}}catch(e){/* rules not published yet, or offline */}
    try{isAdminUser=await within(ADM.check(),5000,false)}catch(e){isAdminUser=false}
    try{courses=await store.loadAll();try{templates=await store.loadTemplates();profile=await store.loadProfile()}catch(e){console.warn("Forms data not loaded",e)}start()}
    catch(e){console.error(e);renderLogin("Could not load your records. Check your connection and the Firebase setup, then try again.")}
  });
}
function start(){courses.forEach(c=>{if(migrate(c))dirty(c)});if(!courses.find(c=>c.id===view.courseId))view.courseId=courses[0]?.id||null;render();syncDir(true);loadAnnouncements()}
