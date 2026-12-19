/* ---------- share and import course setups ---------- */
const SETUP_PREFIX="CRSETUP1.";
function setupPayload(c){
  return{app:"batstateu-class-record-setup",version:1,exportedAt:new Date().toISOString(),
    course:{code:c.code||"",desc:c.desc||"",defPass:c.defPass??75,defTarget:c.defTarget??70,
      ilos:c.ilos.map(i=>({id:i.id,code:i.code||"",desc:i.desc||"",pass:i.pass??"",target:i.target??""})),
      tasks:c.tasks.map(t=>({id:t.id,name:t.name||"",iloId:t.iloId||"",weight:t.weight??"",total:t.total??"",...(Array.isArray(t.parts)&&t.parts.length?{parts:t.parts}:{}),...(t.grp&&t.grp.id?{grp:{id:t.grp.id,w:t.grp.w??"",mode:t.grp.mode||"points",v:t.grp.v??""}}:{}),...(t.so?{so:t.so}:{}),...(t.soT?{soT:t.soT}:{})}))}};
}
function setupCode(c){const json=JSON.stringify(setupPayload(c));const u8=new TextEncoder().encode(json);return SETUP_PREFIX+bytesToB64(u8)}
function parseSetup(text){
  text=String(text||"").trim();if(!text)throw new Error("Paste a setup code or choose a setup file first.");
  let d;
  if(text.startsWith(SETUP_PREFIX)){try{d=JSON.parse(new TextDecoder().decode(b64ToBytes(text.slice(SETUP_PREFIX.length).replace(/\s+/g,""))))}catch(e){throw new Error("This setup code is incomplete or damaged. Ask for it again, or use the setup file.")}}
  else{try{d=JSON.parse(text)}catch(e){throw new Error("This is not a setup code or setup file.")}}
  if(d&&Array.isArray(d.courses))throw new Error("This is a full backup file. Use Restore under Backup instead.");
  const s=d&&d.course;
  if(!d||d.app!=="batstateu-class-record-setup"||!s||!Array.isArray(s.tasks)||!Array.isArray(s.ilos))throw new Error("This is not a Class Record setup.");
  return s;
}
function buildFromSetup(s){
  const map={};const ilos=s.ilos.map(i=>{const id=uid();map[i.id]=id;return{id,code:String(i.code||""),desc:String(i.desc||""),pass:i.pass??"",target:i.target??""}});
  const gmap={};
  const tasks=s.tasks.map(t=>{const o={id:uid(),name:String(t.name||""),iloId:map[t.iloId]||"",weight:t.weight??"",total:t.total??""};if(t.grp&&t.grp.id)o.grp={id:gmap[t.grp.id]||(gmap[t.grp.id]=uid()),w:t.grp.w??"",mode:t.grp.mode==="percent"?"percent":"points",v:t.grp.v??""};if(t.so)o.so=String(t.so);if(t.soT)o.soT=String(t.soT);if(Array.isArray(t.parts)&&t.parts.every(x=>Number.isInteger(+x.n)&&+x.p>0))o.parts=t.parts.map(x=>({n:+x.n,p:+x.p}));return o});
  return{ilos,tasks,defPass:s.defPass??75,defTarget:s.defTarget??70};
}
function openImportSetup(target){
  const dlg=document.createElement("div");dlg.className="dlg-bg";document.body.appendChild(dlg);
  let S=null,err="",raw="";
  const draw=()=>{
    const tw=S?S.tasks.reduce((a,t)=>{const w=num(t.weight);return a+(w>0?w:0)},0):0;
    const iloCodeOf=id=>S.ilos.find(i=>i.id===id)?.code||"–";
    dlg.innerHTML=`<div class="card dlg wide" role="dialog" aria-modal="true" aria-labelledby="imT"><div class="ph"><h2 id="imT">Import setup${target?` into ${esc(target.code||"this course")}`:""}</h2></div>
      <p class="hint">Paste the setup code you received, or choose the setup file (.json). You get your own copy to edit freely; the original is not affected.</p>
      <textarea id="imCode" rows="3" placeholder="CRSETUP1.…" style="font-family:var(--mono);font-size:12px">${esc(raw)}</textarea>
      <div class="tools"><button id="imCheck">Preview</button><button id="imFile">Choose setup file</button><span class="grow"></span><button id="imX">Cancel</button></div>
      ${err?`<div class="warnbox">${esc(err)}</div>`:""}
      ${S?`<div class="card" style="gap:8px"><h2>${esc(S.code||"Untitled course")} · ${esc(S.desc||"")}</h2>
        <p class="sm" style="margin:0">${S.ilos.length} ILO${S.ilos.length===1?"":"s"} · ${S.tasks.length} task${S.tasks.length===1?"":"s"} · total weight <b class="${Math.abs(tw-100)<1e-6?"ok":"no"}">${pc(tw)}%</b> · default passing level ${esc(S.defPass)} · target ${esc(S.defTarget)}%</p>
        ${S.ilos.length?`<ul class="plist">${S.ilos.map(i=>`<li><b>${esc(i.code)}</b> ${esc(i.desc)}</li>`).join("")}</ul>`:""}
        <div class="tw"><table><thead><tr><th class="l">Task</th><th>ILO</th><th>Weight</th><th>Total pts</th><th>Exam parts</th></tr></thead><tbody>
          ${S.tasks.map(t=>`<tr><td class="l">${esc(t.name)}</td><td>${esc(iloCodeOf(t.iloId))}</td><td class="num">${esc(wFmt(t.weight))}%</td><td class="num">${esc(t.total)}</td><td class="num sm">${esc(partsText(t.parts))||"–"}</td></tr>`).join("")}
        </tbody></table></div></div>
        ${target?`<p class="hint" style="margin:0">The ILOs, tasks and attainment settings will be added to <b>${esc(target.code||"this course")}</b>. Its sections and students stay as they are.</p>`:
          `<div class="fmgrid"><label class="f">Term (optional)<input id="imTerm" list="termlist2" placeholder="e.g. 1st Semester 2026–2027"></label><label class="f">First section name<input id="imSec" value="Section 1"></label></div>
           <datalist id="termlist2">${[...new Set(courses.map(x=>(x.term||"").trim()).filter(Boolean))].map(t=>`<option value="${esc(t)}">`).join("")}</datalist>`}
        <div class="tools"><button class="primary" id="imGo">Use this setup</button></div>`:""}
    </div>`;
    const q=x=>dlg.querySelector(x);
    q("#imX").onclick=()=>dlg.remove();
    q("#imCode").oninput=e=>{raw=e.target.value};
    q("#imCheck").onclick=()=>{raw=q("#imCode").value;try{S=parseSetup(raw);err=""}catch(e){S=null;err=e.message}draw()};
    q("#imFile").onclick=()=>{const inp=document.createElement("input");inp.type="file";inp.accept=".json,application/json";
      inp.onchange=async()=>{const f=inp.files[0];if(!f)return;raw=await f.text();try{S=parseSetup(raw);err=""}catch(e){S=null;err=e.message}if(raw.length>4000)raw=`(loaded from ${f.name})`;draw()};inp.click()};
    if(q("#imGo"))q("#imGo").onclick=()=>{
      const B=buildFromSetup(S);
      if(target){
        if(target.tasks.length){toast("This course already has tasks. Import into a new course instead.");return}
        target.ilos=B.ilos;target.tasks=B.tasks;target.defPass=B.defPass;target.defTarget=B.defTarget;
        if(!target.code)target.code=S.code;if(!target.desc)target.desc=S.desc;
        target.sections.forEach(s=>{s.given={}});dirty(target);dlg.remove();render();toast("Setup imported into this course.");return;
      }
      const n={id:uid(),code:S.code,desc:S.desc,term:(q("#imTerm").value||"").trim(),defPass:B.defPass,defTarget:B.defTarget,ilos:B.ilos,tasks:B.tasks,
        sections:[{id:uid(),name:(q("#imSec").value||"").trim()||"Section 1",students:[],given:{}}]};
      courses.push(n);view.courseId=n.id;view.tab="setup";view.sectionId=null;view.page=null;saveView();dirty(n);dlg.remove();render();
      toast(`${n.code||"Course"} created from the shared setup. Add your sections and students next.`);
    };
  };
  draw();
}
