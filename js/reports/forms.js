/* ---------- forms (Word templates filled with the class list) ---------- */
const W_NS="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const wAll=(el,n)=>[...el.getElementsByTagNameNS(W_NS,n)];
const wKids=(el,n)=>[...el.childNodes].filter(x=>x.namespaceURI===W_NS&&x.localName===n);
const wText=el=>wAll(el,"t").map(t=>t.textContent).join("");
const FIELD_LABELS=[["college",/^college\b/i],["code",/^course\s*code\b/i],["title",/^course\s*(title|description)\b/i],["section",/^(class\s*\/\s*section|section|class)\b/i],["instructor",/^(instructor|faculty|teacher)\b/i],["schedule",/^schedule\b/i],["date",/^date\s*:?$/i]];
const FIELD_NAMES={college:"College",code:"Course code",title:"Course title",section:"Section",instructor:"Instructor",schedule:"Schedule",date:"Date"};
function wCells(tr){
  let g=+(wAll(tr,"gridBefore")[0]?.getAttributeNS(W_NS,"val")||0);
  return wKids(tr,"tc").map(tc=>{const sp=+(wAll(tc,"gridSpan")[0]?.getAttributeNS(W_NS,"val")||1);const o={tc,start:g,end:g+sp,text:wText(tc).trim(),num:wAll(tc,"numPr").length>0};g+=sp;return o});
}
const isNumRow=tr=>{const c=wCells(tr)[0];return!!c&&(c.num||/^\d+\.?$/.test(c.text))};
function analyzeForm(doc){
  const ia=analyzeItemAnalysis(doc);if(ia)return ia;
  const body=wAll(doc,"body")[0];const tables=wAll(body,"tbl");
  let best=null;
  tables.forEach(tbl=>{const rows=wKids(tbl,"tr");let i=0;while(i<rows.length){if(isNumRow(rows[i])){let j=i;while(j<rows.length&&isNumRow(rows[j]))j++;if(!best||j-i>best.rows.length)best={tbl,rows:rows.slice(i,j),first:i,all:rows};i=j}else i++}});
  if(!best||best.rows.length<3)return analyzeSeatPlan(doc);
  const R=best.all;let hIdx=-1;for(let k=best.first-1;k>=0;k--){if(wCells(R[k]).some(c=>/name/i.test(c.text))){hIdx=k;break}}
  const head=hIdx>=0?wCells(R[hIdx]):[];
  const roleOf=t=>/name/i.test(t)?"name":/student\s*(no|num|#|id)|sr[\s-]*code|id\s*no/i.test(t)?"sr":/^section/i.test(t)?"section":null;
  const roles={};head.forEach(h=>{const r=roleOf(h.text);if(r&&!roles[r])roles[r]=h});
  const sample=wCells(best.rows[0]);
  const pick=h=>{let b=-1,bo=0;sample.forEach((c,i)=>{const o=Math.min(c.end,h.end)-Math.max(c.start,h.start);if(o>bo){bo=o;b=i}});return b};
  const colIdx={};Object.entries(roles).forEach(([k,h])=>colIdx[k]=pick(h));
  if(colIdx.name===undefined)colIdx.name=0;
  /* labelled fields before the column header */
  const before=[];tables.forEach(tbl=>{if(tbl===best.tbl)before.push(...R.slice(0,hIdx>=0?hIdx:best.first));else if(tbl.compareDocumentPosition(best.tbl)&Node.DOCUMENT_POSITION_FOLLOWING)before.push(...wKids(tbl,"tr"))});
  const fields={};const examDates=[];
  before.forEach((tr,ri)=>{
    const cells=wCells(tr);
    cells.forEach((c,ci)=>{
      if(!c.text||c.text.length>40)return;
      if(/^date\s+(administered|returned|given|submitted)/i.test(c.text)){
        let hdr=null;for(let k=ri-1;k>=0;k--){const hc=wCells(before[k]).filter(x=>/prelim|midterm|semi|final/i.test(x.text));if(hc.length>=2){hdr=hc;break}}
        if(hdr)hdr.forEach(h=>{const cell=cells.find(x=>x.start===h.start);if(cell)examDates.push({kind:c.text.replace(/\s+/g," "),exam:h.text,key:c.text.toLowerCase()+"|"+h.text.toLowerCase(),tcIdx:cells.indexOf(cell),tr})});
        return;
      }
      const f=FIELD_LABELS.find(([,re])=>re.test(c.text));if(!f||fields[f[0]])return;
      const nxt=cells.slice(ci+1).find(x=>!x.text||!x.text.trim());
      const nxtIsBefore=nxt&&!cells.slice(ci+1,cells.indexOf(nxt)).some(x=>FIELD_LABELS.some(([,re])=>re.test(x.text)));
      fields[f[0]]=nxt&&nxtIsBefore?{tr,tcIdx:cells.indexOf(nxt),mode:"replace"}:{tr,tcIdx:ci,mode:"append"};
    });
  });
  /* instructor signature line after the list */
  let sigP=null;const lastRow=best.rows[best.rows.length-1];
  wAll(body,"p").forEach(p=>{if(sigP)return;if(!(lastRow.compareDocumentPosition(p)&Node.DOCUMENT_POSITION_FOLLOWING))return;if(/^(instructor|faculty|teacher)$/i.test(wText(p).trim()))sigP=p});
  const title=(wCells(R[0])[0]?.text||"").slice(0,90);
  return{tbl:best.tbl,rows:best.rows,colIdx,fields,examDates,sigP,title};
}
function formSummary(A){
  if(A.kind==="item")return`Item analysis · summary table (${A.fields.length} fields) · item table (${A.items} rows) · signatures kept as written`;
  if(A.kind==="seat")return`Seat plan · ${A.seatRows.length*A.seatCols.length} seats (${A.seatRows.length} rows × ${A.seatCols.length})`+(A.ph.length?` · Fields: ${A.ph.map(x=>x.label).join(", ")}`:"");
  const parts=[];
  const f=Object.keys(A.fields).map(k=>FIELD_NAMES[k]);if(f.length)parts.push("Fields: "+f.join(", "));
  if(A.examDates.length){const kinds=[...new Set(A.examDates.map(x=>x.kind))],ex=[...new Set(A.examDates.map(x=>x.exam))];parts.push(`${kinds.join(" / ")} for ${ex.join(", ")}`)}
  parts.push(`${A.rows.length} student rows`);
  parts.push("Columns: "+["name","sr","section"].filter(k=>A.colIdx[k]!==undefined).map(k=>({name:"Name",sr:"Student number",section:"Section"})[k]).join(", "));
  if(A.sigP)parts.push("Instructor signature line");
  return parts.join(" · ");
}
function wRun(doc,text,rPrSrc,opts={}){
  const r=doc.createElementNS(W_NS,"w:r");
  if(rPrSrc){const rp=rPrSrc.cloneNode(true);if(opts.noBold)[...rp.childNodes].filter(x=>x.localName==="b"||x.localName==="bCs").forEach(x=>rp.removeChild(x));r.appendChild(rp)}
  else if(opts.underline||opts.bold){const rp=doc.createElementNS(W_NS,"w:rPr");r.appendChild(rp)}
  const rp=wKids(r,"rPr")[0];
  if(opts.underline&&rp&&!wKids(rp,"u").length){const u=doc.createElementNS(W_NS,"w:u");u.setAttributeNS(W_NS,"w:val","single");rp.appendChild(u)}
  const t=doc.createElementNS(W_NS,"w:t");t.setAttributeNS("http://www.w3.org/XML/1998/namespace","xml:space","preserve");t.textContent=text;r.appendChild(t);return r;
}
function wCleanRPr(doc,rp){
  /* keep only font and size, so filled text is plain and consistent */
  const out=doc.createElementNS(W_NS,"w:rPr");if(!rp)return out;
  ["rFonts","sz","szCs","lang"].forEach(n=>{const x=wKids(rp,n)[0];if(x)out.appendChild(x.cloneNode(true))});return out;
}
function wSetJc(doc,p,val){
  if(wAll(p,"numPr").length)return;
  let pp=wKids(p,"pPr")[0];if(!pp){pp=doc.createElementNS(W_NS,"w:pPr");p.insertBefore(pp,p.firstChild)}
  let jc=wKids(pp,"jc")[0];if(!jc){jc=doc.createElementNS(W_NS,"w:jc");const rp=wKids(pp,"rPr")[0];pp.insertBefore(jc,rp||null)}
  jc.setAttributeNS(W_NS,"w:val",val);
}
function wSetCell(doc,tc,text,mode,opts={}){
  const ps=wKids(tc,"p");let p=ps[0];if(!p){p=doc.createElementNS(W_NS,"w:p");tc.appendChild(p)}
  if(mode==="append"){
    const tp=ps.find(x=>wText(x).trim())||p;const runs=wKids(tp,"r");const src=runs.length?wKids(runs[runs.length-1],"rPr")[0]:null;
    tp.appendChild(wRun(doc,(wText(tp).endsWith(" ")?"":" ")+text,src,{noBold:true}));return;
  }
  const markR=wAll(wKids(p,"pPr")[0]||p,"rPr")[0];const firstRun=wAll(tc,"r")[0];const src=opts.src||(firstRun&&wKids(firstRun,"rPr")[0])||markR||null;
  ps.forEach(x=>wKids(x,"r").forEach(r=>x.removeChild(r)));
  if(opts.jc)wSetJc(doc,p,opts.jc);
  p.appendChild(wRun(doc,text,wCleanRPr(doc,src)));
}
function wSetSig(doc,sigP,name){
  let prev=sigP.previousSibling;while(prev&&!(prev.namespaceURI===W_NS&&prev.localName==="p"))prev=prev.previousSibling;
  if(!prev||wText(prev).replace(/[\s_\-]/g,"")){prev=doc.createElementNS(W_NS,"w:p");const pp=wKids(sigP,"pPr")[0];if(pp)prev.appendChild(pp.cloneNode(true));sigP.parentNode.insertBefore(prev,sigP)}
  const runs=wKids(prev,"r");const src=runs.length?wKids(runs[0],"rPr")[0]:(wAll(wKids(prev,"pPr")[0]||prev,"rPr")[0]||null);
  runs.forEach(r=>prev.removeChild(r));prev.appendChild(wRun(doc,name,src,{underline:true}));
}
const b64ToBytes=b=>Uint8Array.from(atob(b),ch=>ch.charCodeAt(0));
function bytesToB64(u8){let s="";for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s)}
async function loadFormDoc(b64){const zip=await JSZip.loadAsync(b64ToBytes(b64));const f=zip.file("word/document.xml");if(!f)throw new Error("This is not a Word (.docx) file.");const xml=await f.async("string");const doc=new DOMParser().parseFromString(xml,"application/xml");if(doc.getElementsByTagName("parsererror").length)throw new Error("The Word file could not be read.");return{zip,doc}}
async function buildForm(tpl,V){
  const {zip,doc}=await loadFormDoc(tpl.b64);const A=analyzeForm(doc);if(!A)throw new Error("No numbered student list or seat grid was found in this template.");
  if(A.kind==="seat"){fillSeatPlan(doc,A,V);let out=new XMLSerializer().serializeToString(doc);if(!out.startsWith("<?xml"))out='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n'+out;zip.file("word/document.xml",out);return zip.generateAsync({type:"blob",mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"})}
  const val={college:V.college,code:V.code,title:V.title,section:V.section,instructor:V.instructor,schedule:V.schedule,date:V.date};
  Object.entries(A.fields).forEach(([k,f])=>{const v=val[k];if(!v)return;wSetCell(doc,wCells(f.tr)[f.tcIdx].tc,v,f.mode)});
  A.examDates.forEach(d=>{const v=V.examDates[d.key];if(v)wSetCell(doc,wCells(d.tr)[d.tcIdx].tc,v,"replace")});
  const rows=[...A.rows];
  while(rows.length<V.students.length){
    const last=rows[rows.length-1],cl=last.cloneNode(true);
    wCells(cl).forEach(c=>{const keepNum=c.num;wKids(c.tc,"p").forEach(p=>wKids(p,"r").forEach(r=>p.removeChild(r)));if(!keepNum&&/^\d+\.?$/.test(c.text))wSetCell(doc,c.tc,`${rows.length+1}.`,"replace")});
    last.parentNode.insertBefore(cl,last.nextSibling);rows.push(cl);
  }
  const c0=wCells(rows[0])[A.colIdx.name];const p0=c0&&wKids(c0.tc,"p")[0];
  const rowSrc=(p0&&(wAll(p0,"r")[0]?wKids(wAll(p0,"r")[0],"rPr")[0]:null))||(p0&&wAll(wKids(p0,"pPr")[0]||p0,"rPr")[0])||null;
  V.students.forEach((st,i)=>{const cells=wCells(rows[i]);
    const put=(k,v)=>{const ix=A.colIdx[k];if(ix===undefined||!cells[ix]||!v)return;const c=cells[ix];
      if(!c.num&&/^\d+\.?$/.test(c.text))wSetCell(doc,c.tc,v,"append");else wSetCell(doc,c.tc,v,"replace",{src:rowSrc,jc:k==="name"?"left":"center"})};
    put("name",st.name);put("sr",st.sr);put("section",st.section)});
  if(A.sigP&&V.instructor)wSetSig(doc,A.sigP,V.instructor);
  let out=new XMLSerializer().serializeToString(doc);if(!out.startsWith("<?xml"))out='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n'+out;
  zip.file("word/document.xml",out);
  return zip.generateAsync({type:"blob",mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
}
const fmtLong=v=>v?new Date(v+"T00:00:00").toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"}):"";
const fmtShort=v=>{if(!v)return"";const [y,m,d]=v.split("-");return`${m}/${d}/${y}`};
function saveProfileSoon(){clearTimeout(saveProfileSoon.t);saveProfileSoon.t=setTimeout(()=>{Promise.resolve(store.saveProfile()).catch(e=>console.error(e))},700)}
/* Word files often carry embedded fonts (several MB). Remove them so the template fits in the database. */
async function slimDocx(u8){
  const zip=await JSZip.loadAsync(u8);let changed=false;
  Object.keys(zip.files).forEach(n=>{if(/^word\/fonts\//i.test(n)||/^word\/_rels\/fontTable\.xml\.rels$/i.test(n)){zip.remove(n);changed=true}});
  if(!changed)return null;
  const ed=async(n,fn)=>{const f=zip.file(n);if(f)zip.file(n,fn(await f.async("string")))};
  await ed("word/fontTable.xml",x=>x.replace(/<w:embed(Regular|Bold|Italic|BoldItalic)\b[^>]*\/>/g,""));
  await ed("word/settings.xml",x=>x.replace(/<w:(embedTrueTypeFonts|embedSystemFonts|saveSubsetFonts)\b[^>]*\/>/g,""));
  await ed("[Content_Types].xml",x=>x.replace(/<Default\s+Extension="odttf"[^>]*\/>/gi,""));
  return zip.generateAsync({type:"uint8array",compression:"DEFLATE",compressionOptions:{level:9}});
}
function uploadTemplate(onDone){
  const inp=document.createElement("input");inp.type="file";inp.accept=".docx,.xlsx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  inp.onchange=async()=>{const f=inp.files[0];if(!f)return;
    try{
      if(/\.xlsx$/i.test(f.name)){
        const u8=new Uint8Array(await f.arrayBuffer()),b64=bytesToB64(u8);
        if(b64.length>900000)throw new Error("This Excel file is too large for a template (over about 650 KB). Delete unused sheets and try again.");
        toast("Reading the Excel file…");let R=null;try{const wb=await loadRiskBook(b64);R=analyzeRiskBook(wb)}catch(e){if(/could not load/i.test(e.message||""))throw e;console.error(e)}
        if(!R)throw new Error("This Excel file has no list with SR Code, Name and Category columns, so it can't be used as an academic risk report template.");
        const name=`Academic risk report – ${f.name.replace(/\.xlsx$/i,"").replace(/[_-]+/g," ")}`.replace(/\s+/g," ").trim().slice(0,120);
        const t={id:uid(),name,fileName:f.name,b64,uploadedAt:Date.now(),summary:riskSummary(R),kind:"xlsx"};
        templates.push(t);await store.saveTemplate(t);toast(`Template added: ${name}`);onDone(t);return;
      }
      if(typeof JSZip==="undefined")throw new Error("The Word tools did not load. Check your internet connection and reload the page.");
      let u8=new Uint8Array(await f.arrayBuffer()),slim=false;
      if(u8.length>400000){const s2=await slimDocx(u8);if(s2&&s2.length<u8.length){u8=s2;slim=true}}
      const b64=bytesToB64(u8);
      if(b64.length>900000)throw new Error("This file is too large for a template (over about 650 KB). Remove large images and try again.");
      const {doc}=await loadFormDoc(b64);const A=analyzeForm(doc);
      if(!A)throw new Error("No numbered student list (rows like 1., 2., 3.…), empty seat grid, or item analysis tables were found in this file.");
      const name=(A.kind==="seat"?`Seat plan – ${f.name.replace(/\.docx$/i,"").replace(/[_-]+/g," ")}`:A.kind==="item"?`Item analysis – ${f.name.replace(/\.docx$/i,"").replace(/[_-]+/g," ")}`:(A.title||f.name.replace(/\.docx$/i,""))).replace(/\s+/g," ").trim();
      const t={id:uid(),name,fileName:f.name,b64,uploadedAt:Date.now(),summary:formSummary(A)};
      templates.push(t);await store.saveTemplate(t);toast(`Template added: ${name}${slim?". Embedded fonts were removed to save space; Word uses the fonts installed on your computer.":""}`);onDone(t);
    }catch(e){console.error(e);toast(e.message||"That file could not be used as a template.")}
  };
  inp.click();
}
function openForms(c,sec){
  const dlg=document.createElement("div");dlg.className="dlg-bg";document.body.appendChild(dlg);
  let tplId=view.formTpl;
  const draw=async()=>{
    const tpl=templates.find(x=>x.id===tplId)||templates[0];tplId=tpl?.id;
    if(!tpl){dlg.innerHTML=`<div class="card dlg wide" role="dialog" aria-modal="true"><div class="ph"><h2>Forms</h2><button id="fmX">Close</button></div>
      <p class="hint">Upload a Word (.docx) form once, such as an Acknowledgment Receipt Form. The system finds its labelled fields and the numbered student rows, then fills them with this section's class list whenever you need it.</p>
      <div><button class="primary" id="fmUp">Upload template</button></div></div>`;
      dlg.querySelector("#fmX").onclick=()=>dlg.remove();dlg.querySelector("#fmUp").onclick=()=>uploadTemplate(t=>{tplId=t.id;view.formTpl=t.id;saveView();draw()});return}
    if(isRiskTpl(tpl))return openRiskReport(c,sec,tpl,dlg,id=>{tplId=id;view.formTpl=id;saveView();draw()});
    let A=null;try{A=analyzeForm((await loadFormDoc(tpl.b64)).doc)}catch(e){}
    if(A&&A.kind==="item")return openItemAnalysis(c,sec,tpl,dlg,id=>{tplId=id;view.formTpl=id;saveView();draw()});
    const F=A?A.fields:{},hasSec=A&&A.colIdx.section!==undefined;
    const st=view.formOpts||(view.formOpts={scope:"sec",order:"alpha",date:""});
    sec.formDates=sec.formDates||{};
    const exams=A?[...new Set(A.examDates.map(x=>x.exam))]:[],kinds=A?[...new Set(A.examDates.map(x=>x.kind))]:[];
    dlg.innerHTML=`<div class="card dlg wide" role="dialog" aria-modal="true" aria-labelledby="fmT"><div class="ph"><h2 id="fmT">Forms</h2><button id="fmX">Close</button></div>
      <div class="tools"><label class="f" style="flex:1;min-width:240px">Form<select id="fmSel">${templates.map(x=>`<option value="${x.id}" ${x.id===tpl.id?"selected":""}>${esc(x.name)}</option>`).join("")}</select></label>
        <button id="fmUp">Upload template</button><button id="fmDel">Delete template</button></div>
      <p class="sm" style="margin:0">${esc(tpl.fileName||"")} · ${A?esc(formSummary(A)):'<span class="no">This template could not be read.</span>'}</p>
      ${A?`<div class="fmgrid">
        <label class="f">Students<select id="fmScope"><option value="sec" ${st.scope!=="all"?"selected":""}>${esc(sec.name)} (${sec.students.length})</option>${hasSec&&c.sections.length>1?`<option value="all" ${st.scope==="all"?"selected":""}>All sections (${c.sections.reduce((a,s)=>a+s.students.length,0)})</option>`:""}</select></label>
        ${A.kind==="seat"?`<label class="f">Seat order<select id="fmSeat"><option value="bottom" ${st.seatOrder!=="top"?"selected":""}>Start at the last row (front)</option><option value="top" ${st.seatOrder==="top"?"selected":""}>Start at the first row (top)</option></select></label>`:""}
        <label class="f">Order<select id="fmOrder"><option value="alpha" ${st.order!=="list"?"selected":""}>Alphabetical</option><option value="list" ${st.order==="list"?"selected":""}>Class-list order</option></select></label>
        ${F.college?`<label class="f">College<input id="fmCollege" value="${esc(profile.college||"")}" placeholder="College of Informatics and Computing Sciences"></label>`:""}
        ${F.instructor||A.sigP?`<label class="f">${A.kind==="seat"?"Facilitator (printed in uppercase)":"Instructor"}<input id="fmInstr" value="${esc(profile.instructor||"")}" placeholder="e.g. Arjonel M. Mendoza"></label>`:""}
        ${F.schedule?`<div class="f" style="display:flex;flex-direction:column;gap:4px;font-size:12px;letter-spacing:.05em;text-transform:uppercase;color:var(--muted);font-weight:600">Schedule (${esc(sec.name)})<div class="schedbox" style="text-transform:none;letter-spacing:0;font-weight:400">${schedSummaryHTML(sec)}<button id="fmSched">Edit</button></div></div>`:""}
        ${F.date?`<label class="f">Date<input type="date" id="fmDate" value="${esc(st.date||"")}"></label>`:""}
      </div>
      ${A.examDates.length?`<div><p class="hint" style="margin-bottom:6px">Dates for ${esc(sec.name)}. Leave a date blank to write it by hand.</p><div class="tw"><table class="dtab"><thead><tr><th></th>${exams.map(e=>`<th>${esc(e)}</th>`).join("")}</tr></thead><tbody>
        ${kinds.map(k=>`<tr><td class="l">${esc(k)}</td>${exams.map(e=>{const d=A.examDates.find(x=>x.kind===k&&x.exam===e);return d?`<td><input type="date" data-fd="${esc(d.key)}" value="${esc(sec.formDates[d.key]||"")}"></td>`:"<td></td>"}).join("")}</tr>`).join("")}
      </tbody></table></div></div>`:""}
      <p class="sm" style="margin:0">Filled automatically: ${[F.code?`Course code ${esc(c.code||"–")}`:"",F.title?`Course title ${esc(c.desc||"–")}`:"",F.section?`Section ${esc(st.scope==="all"?"all sections":sec.name)}`:""].filter(Boolean).join(" · ")||"Student list only"}. All students are listed, including dropped (DRP) students. Rows are added when there are more students than the form has.</p>
      <div class="tools"><button class="primary" id="fmDoc">Download Word (.docx)</button><button id="fmPdf">Print / Save as PDF</button></div>`:""}
    </div>`;
    const q=s=>dlg.querySelector(s);
    q("#fmX").onclick=()=>dlg.remove();
    q("#fmSel").onchange=e=>{tplId=e.target.value;view.formTpl=tplId;saveView();draw()};
    q("#fmUp").onclick=()=>uploadTemplate(t=>{tplId=t.id;view.formTpl=t.id;saveView();draw()});
    const del=q("#fmDel");del.onclick=()=>arm(del,async()=>{templates=templates.filter(x=>x.id!==tpl.id);try{await store.removeTemplate(tpl.id)}catch(e){}tplId=null;toast("Template deleted.");draw()},"Tap again to delete");
    if(!A)return;
    q("#fmScope").onchange=e=>{st.scope=e.target.value;saveView();draw()};
    q("#fmOrder").onchange=e=>{st.order=e.target.value;saveView()};
    if(q("#fmSeat"))q("#fmSeat").onchange=e=>{st.seatOrder=e.target.value;saveView()};
    if(q("#fmCollege"))q("#fmCollege").oninput=e=>{profile.college=e.target.value;saveProfileSoon()};
    if(q("#fmInstr"))q("#fmInstr").oninput=e=>{profile.instructor=e.target.value;saveProfileSoon()};
    if(q("#fmSched"))q("#fmSched").onclick=()=>editSchedule(c,sec,()=>{renderMain();draw()});
    if(q("#fmDate"))q("#fmDate").onchange=e=>{st.date=e.target.value;saveView()};
    dlg.querySelectorAll("[data-fd]").forEach(inp=>inp.onchange=()=>{if(inp.value)sec.formDates[inp.dataset.fd]=inp.value;else delete sec.formDates[inp.dataset.fd];dirty(c)});
    const values=()=>{
      const secs=st.scope==="all"&&hasSec?c.sections:[sec];
      let list=[];secs.forEach(s=>s.students.forEach(x=>list.push({name:x.name,sr:x.sr,section:s.name})));
      if(st.order!=="list")list.sort((a,b)=>a.name.localeCompare(b.name));
      const ed={};A.examDates.forEach(d=>{if(sec.formDates[d.key])ed[d.key]=fmtShort(sec.formDates[d.key])});
      return{college:profile.college||"",code:c.code||"",title:c.desc||"",section:secs.map(s=>s.name).join(", "),instructor:profile.instructor||"",schedule:st.scope==="all"?"":schedText(sec),date:fmtLong(st.date),examDates:ed,students:list,seatOrder:st.seatOrder||"bottom"};
    };
    const fileBase=()=>`${c.code||"course"}_${st.scope==="all"?"all-sections":sec.name}_${tpl.name}`.replace(/[^\w-]+/g,"_").slice(0,120);
    q("#fmDoc").onclick=async()=>{try{const blob=await buildForm(tpl,values());const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=fileBase()+".docx";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000);toast("Form downloaded.")}catch(e){console.error(e);toast(e.message||"Could not create the form.")}};
    q("#fmPdf").onclick=async()=>{
      try{
        if(typeof docx==="undefined"||!docx.renderAsync)throw new Error("The print preview tools did not load. Check your internet connection and reload, or download the Word file and save it as PDF from Word.");
        const blob=await buildForm(tpl,values());const pa=$("#printArea");pa.innerHTML="";
        await docx.renderAsync(blob,pa,null,{inWrapper:true,ignoreWidth:false,ignoreHeight:false,breakPages:true,ignoreLastRenderedPageBreak:true,experimental:true});
        const old=document.title;document.title=fileBase();
        setTimeout(()=>{window.print();document.title=old;setTimeout(()=>{pa.innerHTML=""},1500)},300);
      }catch(e){console.error(e);toast(e.message||"Could not prepare the PDF.")}
    };
  };
  draw();
}
