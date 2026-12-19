const IA_SUM=[["type",/^type\s+of\s+exam/i],["course",/^course\b/i],["section",/^(program\s*\/\s*section|program|section|class)\b/i],["weight",/weight/i],["ilo",/^applicable\s+ilo/i],["iloT",/^ilo.*target/i],["so",/^applicable\s+so/i],["soT",/^so.*target/i],["n",/^(no\.?|number)\s+of\s+students\s*$/i],["total",/total\s+(item\s+)?points/i],["passing",/passing\s+score/i],["passed",/passed/i],["failed",/failed/i]];
function iaFind(nodes){
  const tbls=[];nodes.forEach(n=>{if(n.localName==="tbl")tbls.push(n);else if(n.getElementsByTagNameNS)tbls.push(...wAll(n,"tbl"))});
  let item=null,sum=null;
  tbls.forEach(tbl=>{
    const rows=wKids(tbl,"tr");if(!rows.length)return;
    const h=wCells(rows[0]).map(c=>c.text);
    const ci=h.findIndex(x=>/^correct/i.test(x)),fi=h.findIndex(x=>/^(failed|incorrect|wrong)/i.test(x)),ni=h.findIndex(x=>/^(no\.?|item(\s*no\.?)?|#)$/i.test(x));
    if(!item&&ci>=0&&fi>=0&&ni>=0&&rows.length>=3){
      const pi=h.findIndex(x=>/^points?$/i.test(x)),pct=h.map((x,i)=>/^percent/i.test(x)?i:-1).filter(i=>i>=0);
      item={tbl,rows:rows.slice(1),col:{no:ni,pts:pi,c:ci,cp:pct.find(i=>i>ci)??-1,f:fi,fp:pct.find(i=>i>fi)??-1}};return}
    if(!sum&&rows.some(r=>/^type\s+of\s+exam/i.test(wCells(r)[0]?.text||""))){
      const map={};let last=null;
      rows.forEach(r=>{const cs=wCells(r);if(cs.length<2)return;const k=cs[0].text;
        if(/^percent/i.test(k)){if(last&&!map[last+"P"])map[last+"P"]=cs[cs.length-1].tc;return}
        const f=IA_SUM.find(([,re])=>re.test(k));if(f&&!map[f[0]]){map[f[0]]=cs[cs.length-1].tc;last=f[0]}});
      sum={tbl,map}}
  });
  return item&&sum?{item,sum}:null;
}
function analyzeItemAnalysis(doc){
  const body=wAll(doc,"body")[0];if(!body)return null;
  const nodes=[...body.childNodes].filter(n=>n.nodeType===1&&n.localName!=="sectPr");
  const f=iaFind(nodes);if(!f)return null;
  return{kind:"item",items:f.item.rows.length,fields:Object.keys(f.sum.map),title:"Item analysis",rows:f.item.rows,examDates:[],colIdx:{},sigP:null};
}
const pct2=(a,b)=>b?(a/b*100).toFixed(2)+"%":"0.00%";
function iaFillPage(doc,nodes,P,noteOn){
  const f=iaFind(nodes);if(!f)return;
  const M=f.sum.map,set=(k,v)=>{if(M[k]&&v!==undefined&&v!==null)wSetCell(doc,M[k],String(v),"replace",{jc:"center"})};
  set("type",P.type);set("course",P.course);set("section",P.section);set("weight",P.weight);set("ilo",P.ilo);set("iloT",P.iloT);set("so",P.so);set("soT",P.soT);
  set("n",P.N);set("total",P.total);set("passing",P.passing);set("passed",P.passN);set("passedP",pct2(P.passN,P.N));set("failed",P.N-P.passN);set("failedP",pct2(P.N-P.passN,P.N));
  const rows=[...f.item.rows],K=P.items.length;
  while(rows.length<K){const last=rows[rows.length-1],cl=last.cloneNode(true);last.parentNode.insertBefore(cl,last.nextSibling);rows.push(cl)}
  while(rows.length>K&&rows.length>1){const r=rows.pop();r.parentNode.removeChild(r)}
  const C=f.item.col;
  P.items.forEach((it,i)=>{const cs=wCells(rows[i]);const put=(ix,v)=>{if(ix>=0&&cs[ix])wSetCell(doc,cs[ix].tc,String(v),"replace",{jc:"center"})};
    put(C.no,i+1);put(C.pts,pc(it.p));put(C.c,it.c);put(C.cp,pct2(it.c,P.N));put(C.f,P.N-it.c);put(C.fp,pct2(P.N-it.c,P.N))});
  if(noteOn){const p=doc.createElementNS(W_NS,"w:p"),pp=doc.createElementNS(W_NS,"w:pPr"),sp=doc.createElementNS(W_NS,"w:spacing");sp.setAttributeNS(W_NS,"w:before","60");pp.appendChild(sp);p.appendChild(pp);
    const rp=doc.createElementNS(W_NS,"w:rPr");const it=doc.createElementNS(W_NS,"w:i");rp.appendChild(it);const sz=doc.createElementNS(W_NS,"w:sz");sz.setAttributeNS(W_NS,"w:val","16");rp.appendChild(sz);
    p.appendChild(wRun(doc,"Item results estimated from total scores (not from item answers).",rp));f.item.tbl.parentNode.insertBefore(p,f.item.tbl.nextSibling)}
}
async function buildItemAnalysis(tpl,pages,noteOn){
  const {zip,doc}=await loadFormDoc(tpl.b64);const body=wAll(doc,"body")[0];
  const sect=[...body.childNodes].find(n=>n.localName==="sectPr");
  const orig=[...body.childNodes].filter(n=>n.nodeType===1&&n.localName!=="sectPr");
  const groups=pages.map((P,i)=>{if(i===0)return orig;const cl=orig.map(n=>n.cloneNode(true));
    const br=doc.createElementNS(W_NS,"w:p"),r=doc.createElementNS(W_NS,"w:r"),b=doc.createElementNS(W_NS,"w:br");b.setAttributeNS(W_NS,"w:type","page");r.appendChild(b);br.appendChild(r);
    body.insertBefore(br,sect||null);cl.forEach(n=>body.insertBefore(n,sect||null));return cl});
  pages.forEach((P,i)=>iaFillPage(doc,groups[i],P,noteOn));
  let out=new XMLSerializer().serializeToString(doc);if(!out.startsWith("<?xml"))out='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n'+out;
  zip.file("word/document.xml",out);
  return zip.generateAsync({type:"blob",mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
}
function rangeLabel(names){
  const m=names.map(n=>String(n).trim().match(/^(.*?)(\d+)$/));
  if(names.length>1&&m.every(x=>x&&x[1]===m[0][1]&&x[2].length===m[0][2].length)){const ns=m.map(x=>x[2]).sort();return`${m[0][1]}${ns[0]}-${ns[ns.length-1]}`}
  return names.join(", ");
}
function iaPages(c,t,secIds,o){
  const T=num(t.total),parts=Array.isArray(t.parts)&&t.parts.length?t.parts:(T>0&&Number.isInteger(T)?[{n:T,p:1}]:null);
  if(!parts)return{err:"Set this exam's total points (a whole number) or its exam parts in Course setup first."};
  const tot=parts.reduce((a,x)=>a+x.n*x.p,0);if(Math.abs(tot-T)>1e-9)return{err:`The exam parts add up to ${pc(tot)} points, but the exam is out of ${T}. Fix the parts in Analysis → Exam analysis.`};
  const il=c.ilos.find(i=>i.id===t.iloId),W=t.grp?t.grp.w:t.weight;
  const base={type:o.type,course:[c.code,c.desc].filter(Boolean).join(": "),weight:`${wFmt(W)}%`,ilo:il?il.code:"",iloT:il?`${iloTarget(c,il)}%`:"",so:t.so||"",soT:(t.soT===undefined?"70":String(t.soT).trim())?`${wFmt(t.soT===undefined?70:t.soT)}%`:"",total:pc(T),passing:pc(Math.round(T*0.6*100)/100)};
  const secs=c.sections.filter(s=>secIds.includes(s.id)),pages=[],sumItems=null;
  const per=secs.map(sec=>{const X=examStats(t,[sec]);if(!X.N)return{sec,X,items:null};
    const {items}=estimateItems(parts,X,"random",[t.id,sec.id,partsText(parts),[...X.S].sort((a,b)=>a-b).join(",")].join("|"));return{sec,X,items}});
  per.forEach(x=>{if(x.items)pages.push({...base,section:x.sec.name,N:x.X.N,passN:x.X.passN,items:x.items.map(it=>({p:it.p,c:it.c}))})});
  const ok=per.filter(x=>x.items);
  if(o.combined&&ok.length>1){const items=ok[0].items.map((it,i)=>({p:it.p,c:ok.reduce((a,x)=>a+x.items[i].c,0)}));
    pages.push({...base,section:o.comboLabel||rangeLabel(ok.map(x=>x.sec.name)),N:ok.reduce((a,x)=>a+x.X.N,0),passN:ok.reduce((a,x)=>a+x.X.passN,0),items,combined:true})}
  return{pages,per,parts};
}
function openItemAnalysis(c,sec,tpl,dlg,switchTo){
  const o=view.iaOpts||(view.iaOpts={});
  let t=c.tasks.find(x=>x.id===o.task)||c.tasks.find(x=>/exam|prelim|midterm|final/i.test(x.name))||c.tasks[0];
  if(!t){dlg.innerHTML=`<div class="card dlg" role="dialog" aria-modal="true"><h2>Item analysis</h2><p class="hint">Add the exam as an assessment task in Course setup first.</p><div class="tools"><button id="iaX">Close</button></div></div>`;dlg.querySelector("#iaX").onclick=()=>dlg.remove();return}
  if(!o.secs)o.secs=c.sections.map(s=>s.id);if(o.combined===undefined)o.combined=true;if(o.note===undefined)o.note=true;if(!o.kind)o.kind="Written";
  let prevTimer=null;
  const draw=()=>{
    const keepIA=dlg.querySelector(".iaside")?.scrollTop||0;
    const T=num(t.total),il=c.ilos.find(i=>i.id===t.iloId);
    const typeTxt=o.typeText||`${t.name||"Examination"} - ${o.kind}`;
    const R=iaPages(c,t,o.secs,{type:typeTxt,combined:o.combined,comboLabel:o.comboLabel});
    const nPages=R.pages?R.pages.length:0;
    const missing=c.sections.filter(s=>o.secs.includes(s.id)).map(s=>[s,activeOf(s).filter(st=>scoreOf(t,st)===null).length]).filter(x=>x[1]);
    dlg.innerHTML=`<div class="card dlg iadlg" role="dialog" aria-modal="true" aria-labelledby="iaT"><div class="iagrid"><div class="iaside">
      <div class="ph"><div><div class="sm">Reports → Forms</div><h2 id="iaT">Item analysis</h2></div><button id="iaX">Close</button></div>
      <div class="iatpl"><span class="badge ia">Item analysis</span><div><b>${esc(tpl.fileName||tpl.name)}</b><div class="sm">${esc(tpl.summary||"")}</div></div></div>
      <div class="tools" style="gap:6px"><label class="f" style="flex:1;min-width:0">Form<select id="iaTpl">${templates.map(x=>`<option value="${x.id}" ${x.id===tpl.id?"selected":""}>${esc(x.name)}</option>`).join("")}</select></label><button id="iaUp">Upload</button><button id="iaDel">Delete</button></div>
      <div class="row2" style="grid-template-columns:1.4fr 1fr"><label class="f">Exam<select id="iaTask">${c.tasks.map(x=>`<option value="${x.id}" ${x.id===t.id?"selected":""}>${esc(taskLabel(c,x))}</option>`).join("")}</select></label>
        <label class="f">Type<select id="iaKind">${["Written","Laboratory","Oral","Practical"].map(k=>`<option ${k===o.kind?"selected":""}>${k}</option>`).join("")}</select></label></div>
      <label class="f">Type of Exam (as printed)<input id="iaType" value="${esc(typeTxt)}"></label>
      <div class="sm iameta"><span>Weight <b>${esc(wFmt(t.grp?t.grp.w:t.weight))}%</b></span><span>ILO <b>${il?`${esc(il.code)} · target ${iloTarget(c,il)}%`:"none"}</b></span><span>Items <b>${R.parts?esc(partsText(R.parts)):"–"}</b></span><span>Passing <b>${T>0?`${pc(Math.round(T*0.6*100)/100)} of ${pc(T)}`:"–"}</b></span></div>
      <div class="row2" style="grid-template-columns:1.4fr 1fr"><label class="f">Applicable SO<input id="iaSo" value="${esc(t.so||"")}" placeholder="e.g. SO-A"></label>
        <label class="f">SO target<span class="unit"><input id="iaSoT" inputmode="decimal" value="${esc(t.soT??"70")}"><i>%</i></span></label></div>
      <p class="sm" style="margin:-6px 0 0">Saved with ${esc(taskLabel(c,t))}, so you type it once per course.</p>
      <div class="f">Sections (one form each)
        ${c.sections.map(s=>{const X=examStats(t,[s]);return`<label class="iasec"><input type="checkbox" data-ias="${s.id}" ${o.secs.includes(s.id)?"checked":""}><b>${esc(s.name)}</b><span class="sm">${X.N?`${X.N} took it · ${X.passN} passed`:"no scores yet"}</span></label>`}).join("")}
        ${c.sections.length>1?`<label class="iasec combo"><input type="checkbox" id="iaCombo" ${o.combined?"checked":""}><b>All my sections combined</b><input id="iaComboLbl" value="${esc(o.comboLabel||rangeLabel(c.sections.filter(s=>o.secs.includes(s.id)).map(s=>s.name)))}" aria-label="Combined page label" style="width:auto;flex:0 1 150px"></label>`:""}
      </div>
      ${missing.length?`<p class="sm" style="margin:0;color:var(--warn)">Left out (no score yet): ${missing.map(([s,n])=>`${n} in ${esc(s.name)}`).join(", ")}.</p>`:""}
      <div class="iaest"><b>Item results: estimated from total scores</b><span>The Correct and Failed counts per item are spread to match each student's total score, so every page adds up. They are not real item answers, and they match Analysis → Exam analysis (Randomized) for each section.</span>
        <label><input type="checkbox" id="iaNote" ${o.note?"checked":""}> Print a small note on each page: "Item results estimated from total scores"</label></div>
      ${R.err?`<div class="warnbox">${esc(R.err)}</div>`:!nPages?`<div class="warnbox">No selected section has scores for ${esc(taskLabel(c,t))} yet.</div>`:""}
      <div class="tools iafoot"><span class="grow"></span><button id="iaPdf" ${nPages?"":"disabled"}>Print</button><button class="primary" id="iaDoc" ${nPages?"":"disabled"}>Download Word (${nPages} form${nPages===1?"":"s"})</button></div>
    </div>
    <div class="iaprev"><div class="sm iaph"><b>Preview</b>${nPages?` · ${nPages} form${nPages===1?"":"s"}: ${R.pages.map(p=>esc(p.section)).join(" · ")}`:""}</div><div id="iaPrev"><p class="hint">${nPages?"Preparing preview…":"Nothing to preview yet."}</p></div></div></div></div>`;
    const q=s=>dlg.querySelector(s);
    if(q(".iaside"))q(".iaside").scrollTop=keepIA;
    q("#iaX").onclick=()=>dlg.remove();
    q("#iaTpl").onchange=e=>switchTo(e.target.value);q("#iaUp").onclick=()=>uploadTemplate(x=>switchTo(x.id));
    const del=q("#iaDel");del.onclick=()=>arm(del,async()=>{templates=templates.filter(x=>x.id!==tpl.id);try{await store.removeTemplate(tpl.id)}catch(e){}toast("Template deleted.");switchTo(null)},"Tap again to delete");
    q("#iaTask").onchange=e=>{t=c.tasks.find(x=>x.id===e.target.value);o.task=t.id;o.typeText="";saveView();draw()};
    q("#iaKind").onchange=e=>{o.kind=e.target.value;o.typeText="";saveView();draw()};
    q("#iaType").onchange=e=>{o.typeText=e.target.value;saveView();draw()};
    q("#iaSo").onchange=e=>{t.so=e.target.value.trim();dirty(c);draw()};
    q("#iaSoT").onchange=e=>{t.soT=e.target.value.trim();dirty(c);draw()};
    dlg.querySelectorAll("[data-ias]").forEach(cb=>cb.onchange=()=>{o.secs=cb.checked?[...new Set([...o.secs,cb.dataset.ias])]:o.secs.filter(x=>x!==cb.dataset.ias);o.comboLabel="";saveView();draw()});
    if(q("#iaCombo"))q("#iaCombo").onchange=e=>{o.combined=e.target.checked;saveView();draw()};
    if(q("#iaComboLbl"))q("#iaComboLbl").onchange=e=>{o.comboLabel=e.target.value.trim();saveView();draw()};
    q("#iaNote").onchange=e=>{o.note=e.target.checked;saveView();draw()};
    if(!nPages)return;
    const fileBase=`${c.code||"course"}_${taskLabel(c,t)}_item_analysis`.replace(/[^\w-]+/g,"_").slice(0,120);
    const build=()=>buildItemAnalysis(tpl,R.pages,o.note);
    q("#iaDoc").onclick=async()=>{try{const blob=await build();const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=fileBase+".docx";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000);toast("Item analysis downloaded.")}catch(e){console.error(e);toast(e.message||"Could not create the item analysis.")}};
    q("#iaPdf").onclick=async()=>{try{if(typeof docx==="undefined"||!docx.renderAsync)throw new Error("The print preview tools did not load. Download the Word file and print it from Word.");
      const blob=await build();const pa=$("#printArea");pa.innerHTML="";await docx.renderAsync(blob,pa,null,{inWrapper:true,breakPages:true,ignoreLastRenderedPageBreak:true,experimental:true});
      const old=document.title;document.title=fileBase;setTimeout(()=>{window.print();document.title=old;setTimeout(()=>{pa.innerHTML=""},1500)},300)}catch(e){console.error(e);toast(e.message||"Could not prepare printing.")}};
    clearTimeout(prevTimer);prevTimer=setTimeout(async()=>{const box=q("#iaPrev");if(!box)return;
      try{if(typeof docx==="undefined"||!docx.renderAsync){box.innerHTML=`<p class="hint">The preview tools did not load. You can still download the Word file.</p>`;return}
        const blob=await build();if(!dlg.isConnected)return;box.innerHTML="";await docx.renderAsync(blob,box,null,{inWrapper:true,breakPages:true,ignoreLastRenderedPageBreak:true,experimental:true})}
      catch(e){console.error(e);box.innerHTML=`<p class="hint">Preview unavailable. You can still download the Word file.</p>`}},150);
  };
  draw();
}
