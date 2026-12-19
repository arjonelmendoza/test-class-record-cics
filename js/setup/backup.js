/* ---------- backup and restore ---------- */
function backup(){
  const data={app:"batstateu-class-record",version:1,exportedAt:new Date().toISOString(),account:user?.email||"",courses:JSON.parse(JSON.stringify(courses)),templates:JSON.parse(JSON.stringify(templates)),profile:JSON.parse(JSON.stringify(profile))};
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:"application/json"}));
  const d=new Date(),pad=n=>String(n).padStart(2,"0");
  a.download=`class-record-backup_${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}.json`;
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  profile.lastBackup=Date.now();saveProfileSoon();syncDir(true);try{localStorage.removeItem("classrecord.bkSnooze")}catch(e){}paintReminder();
  toast(`Backup downloaded: ${courses.length} course${courses.length===1?"":"s"}.`);
  if(view.page==="settings")renderMain();
}
function restoreFile(f){
  const rd=new FileReader();
  rd.onload=()=>{
    let d;try{d=JSON.parse(rd.result)}catch(e){toast("That file is not a valid backup.");return}
    const list=Array.isArray(d)?d:d&&Array.isArray(d.courses)?d.courses:null;
    if(!list||!list.length||!list.every(x=>x&&x.id&&Array.isArray(x.tasks)&&Array.isArray(x.sections))){toast("That file is not a Class Record backup.");return}
    const ex=new Set(courses.map(x=>x.id));
    const dlg=document.createElement("div");dlg.className="dlg-bg";
    const draw=()=>{const repl=dlg.querySelector("#rsRep")?dlg.querySelector("#rsRep").checked:true;
      dlg.innerHTML=`<div class="card dlg" role="dialog" aria-modal="true" aria-labelledby="rsT"><h2 id="rsT">Restore backup</h2>
      <p class="hint">${d.exportedAt?`Backup from <b>${esc(new Date(d.exportedAt).toLocaleString())}</b>`:"Backup file"}${d.account?` · ${esc(d.account)}`:""} · ${list.length} course${list.length===1?"":"s"}:</p>
      <ul>${list.map(x=>`<li><b>${esc(x.code||"Untitled course")}</b> ${esc(x.desc||"")} <span class="sm">(${x.sections.length} section${x.sections.length===1?"":"s"}, ${x.sections.reduce((a,s)=>a+(s.students||[]).length,0)} students) · ${ex.has(x.id)?(repl?'<span class="no">replaces your current copy</span>':"added as a separate copy"):"added"}</span></li>`).join("")}</ul>
      <label style="display:flex;gap:8px;align-items:center;font-size:13.5px"><input type="checkbox" id="rsRep" style="width:auto" ${repl?"checked":""}> Replace courses that already exist with the backup version</label>
      <p class="hint">Courses that are not in the backup are not changed.${d.templates&&d.templates.length?` Form templates in the backup (${d.templates.length}) are added if you don't have them yet.`:""}</p>
      <div class="tools"><button class="primary" id="rsGo">Restore ${list.length} course${list.length===1?"":"s"}</button><button id="rsX">Cancel</button></div></div>`;
      dlg.querySelector("#rsRep").onchange=draw;dlg.querySelector("#rsX").onclick=()=>dlg.remove();
      const go=dlg.querySelector("#rsGo");go.onclick=()=>arm(go,()=>{
        const r2=dlg.querySelector("#rsRep").checked;let n=0;
        list.forEach(x0=>{const x=JSON.parse(JSON.stringify(x0));migrate(x);
          const i=courses.findIndex(y=>y.id===x.id);
          if(i>=0&&r2)courses[i]=x;else{if(i>=0){x.id=uid();x.code=(x.code||"Course")+" (restored)"}courses.push(x)}
          pending.add(x.id);n++});
        let nt=0;if(d&&Array.isArray(d.templates))d.templates.forEach(t=>{if(t&&t.id&&t.b64&&!templates.find(x=>x.id===t.id)){templates.push(t);nt++;Promise.resolve(store.saveTemplate(t)).catch(()=>{})}});
        if(d&&d.profile&&typeof d.profile==="object"){let ch=false;["college","instructor"].forEach(k=>{if(d.profile[k]&&!profile[k]){profile[k]=d.profile[k];ch=true}});if(ch)saveProfileSoon()}
        dlg.remove();view.courseId=courses.find(y=>y.id===list[0].id)?list[0].id:view.courseId;view.page=null;saveView();
        setSave("Saving…");clearTimeout(saveTimer);flush();render();toast(`${n} course${n===1?"":"s"} restored.`);
      },"Tap again to restore");
    };
    draw();document.body.appendChild(dlg);
  };
  rd.readAsText(f);
}
