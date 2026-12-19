/* ---------- class record export (Excel with highlights, or CSV) ---------- */
let excelLoading=null;
function loadExcelJS(){if(window.ExcelJS)return Promise.resolve();if(excelLoading)return excelLoading;
  excelLoading=new Promise((res,rej)=>{const sc=document.createElement("script");sc.src="https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js";sc.onload=()=>res();sc.onerror=()=>{excelLoading=null;rej(new Error("The Excel tools could not load. Check your internet connection, or export as CSV."))};document.head.appendChild(sc)});return excelLoading}
function recordRows(c,sec,includeAll){
  const tasks=c.tasks.filter(t=>includeAll||isGiven(sec,t)||sec.students.some(st=>num(st.scores?.[t.id])!==null));
  const rows=sec.students.map((st,i)=>{const r=calc(c,st),m=midOf(c,sec,st),drp=isDrp(st);
    const standing=drp?null:r.complete?r.final:(m&&m.status==="ok"?m.grade:null);
    return{i,st,r,m,drp,standing,hi:drp||r.complete?null:r.hi}});
  return{tasks,rows};
}
const band=v=>v===null||v===undefined||Number.isNaN(v)?null:v<70?"red":v<75?"orange":null;
function exportPlan(c,sec,type){
  const notGiven=c.tasks.filter(t=>!isGiven(sec,t));
  const auto=notGiven.length?"midterm":"final";const kind=type==="midterm"||type==="final"?type:auto;
  const measured=c.ilos.filter(il=>c.tasks.some(t=>t.iloId===il.id&&(isGiven(sec,t)||sec.students.some(st=>num(st.scores?.[t.id])!==null))));
  return{kind,auto,notGiven,ilos:kind==="midterm"?measured:c.ilos};
}
function openExport(c,sec){
  const dlg=document.createElement("div");dlg.className="dlg-bg";document.body.appendChild(dlg);
  const o=view.exportOpts||(view.exportOpts={fmt:"xlsx",all:false});if(o.sig===undefined)o.sig=true;if(!o.type)o.type="auto";
  const draw=()=>{
    const P=exportPlan(c,sec,o.type);
    dlg.innerHTML=`<div class="card dlg" role="dialog" aria-modal="true" aria-labelledby="xT"><div class="ph"><h2 id="xT">Export class record · ${esc(sec.name)}</h2></div>
    <div class="exopt">
      <label><input type="radio" name="xf" value="xlsx" ${o.fmt!=="csv"?"checked":""}> Excel (.xlsx) with highlights</label>
      <label><input type="radio" name="xf" value="csv" ${o.fmt==="csv"?"checked":""}> CSV (no colors, for other systems)</label>
      <label class="f" style="flex-direction:column;align-items:stretch">Report type<select id="xType"><option value="auto" ${o.type==="auto"?"selected":""}>Automatic: ${P.auto==="midterm"?"Midterm grade report":"Final grade report"}</option><option value="midterm" ${o.type==="midterm"?"selected":""}>Midterm grade report</option><option value="final" ${o.type==="final"?"selected":""}>Final grade report</option></select></label>
      <p class="hint" style="margin:0">${P.kind==="midterm"?`<b>Midterm grade report:</b> Final %, Equivalent and Status are left out${P.ilos.length<c.ilos.length?`, and only measured ILOs are included (${esc(P.ilos.map(i=>i.code).join(", ")||"none")})`:""}.`:"<b>Final grade report:</b> all grade and ILO columns are included."}${P.notGiven.length?` Not yet given in this section: ${esc(P.notGiven.map(t=>taskLabel(c,t)).join(", "))}.`:""}</p>
      <label><input type="checkbox" id="xAll" ${o.all?"checked":""}> Include tasks not yet given</label>
      <label><input type="checkbox" id="xSig" ${o.sig?"checked":""}> Include signature fields (Excel)</label>
      ${o.sig?`<div class="fmgrid"><label class="f">Prepared by (Faculty Member)<input id="xFac" value="${esc(profile.instructor||"")}" placeholder="e.g. Juan A. Dela Cruz"></label><label class="f">Reviewed by (Program Chair)<input id="xChair" value="${esc(profile.chair||"")}" placeholder="Leave blank to write by hand"></label></div>`:""}
      <p class="hint" style="margin:0">In Excel, names and grades below 70 (failing) are <b class="no">red</b> and 70–74 (REM) are <b style="color:var(--warn)">orange</b>, based on the final grade when complete, otherwise the midterm grade. Highest possible grades below 70 or 75 are colored the same way. Dropped students are gray.</p>
    </div>
    <div class="tools"><button class="primary" id="xGo">Export</button><button id="xX">Cancel</button></div></div>`;
    const q=x=>dlg.querySelector(x);
    q("#xX").onclick=()=>dlg.remove();
    dlg.querySelectorAll('input[name="xf"]').forEach(r=>r.onchange=()=>{o.fmt=r.value;saveView()});
    q("#xType").onchange=e=>{o.type=e.target.value;saveView();draw()};
    q("#xAll").onchange=e=>{o.all=e.target.checked;saveView()};
    q("#xSig").onchange=e=>{o.sig=e.target.checked;saveView();draw()};
    if(q("#xFac"))q("#xFac").oninput=e=>{profile.instructor=e.target.value;saveProfileSoon()};
    if(q("#xChair"))q("#xChair").oninput=e=>{profile.chair=e.target.value;saveProfileSoon()};
    q("#xGo").onclick=async()=>{
      const P2=exportPlan(c,sec,o.type);
      try{if(o.fmt==="csv")exportCSV(c,sec,o.all,P2);else await exportXLSX(c,sec,o.all,P2,o.sig);dlg.remove()}catch(e){console.error(e);toast(e.message||"Export failed.")}
    };
  };
  draw();
}
function exportColumns(c,sec,includeAll,P){
  const {tasks,rows}=recordRows(c,sec,includeAll);const mid=P&&P.kind==="midterm";const ilos=P?P.ilos:c.ilos;
  const midCell=(m,drp,which)=>drp?"DRP":!m?"":m.status==="ok"?(which==="g"?m.grade:m.eq):m.status==="none"?"":m.status;
  const cols=[
    {k:"no",h:"No.",v:x=>x.i+1},{k:"sr",h:"SR-Code",v:x=>x.st.sr},{k:"name",h:"Name",v:x=>x.st.name},{k:"enr",h:"Enrollment",v:x=>x.drp?"DRP":"Active"},
    ...tasks.map(t=>({k:"task",t,h:`${taskLabel(c,t)}\n${iloCode(c,t.iloId)} · ${wFmt(t.weight)}% · /${t.total}`,hc:`${taskLabel(c,t)} [${iloCode(c,t.iloId)} ${wFmt(t.weight)}% /${t.total}]`,v:x=>{const v=num(x.st.scores?.[t.id]);return v===null||Number.isNaN(v)?(x.st.scores?.[t.id]??""):v}})),
    {k:"mid",h:"Midterm Grade",hc:"Midterm Grade (%)",v:x=>midCell(x.m,x.drp,"g")},{k:"meq",h:"Midterm Equiv.",hc:"Midterm Equivalent",v:x=>midCell(x.m,x.drp,"e")},
    {k:"mbasis",h:"Midterm basis",csvOnly:true,v:x=>x.m&&x.m.basis?`${x.m.basis} (${pc(x.m.basisW)}%)${x.m.locked?" locked":""}`:""},
    {k:"acc",h:"Accumulated",fmt2:true,v:x=>x.drp?"":+fmt(x.r.acc)},
    ...(mid?[]:[{k:"fin",h:"Final %",v:x=>x.drp?"DRP":x.r.final??""},{k:"eq",h:"Equivalent",v:x=>x.drp?"DRP":x.r.eq??""},{k:"st",h:"Status",v:x=>x.drp?"DRP":x.r.status[0]}]),
    {k:"hi",h:"Highest possible",v:x=>x.hi??""},{k:"heq",h:"Highest Possible Equiv.",v:x=>x.hi!==null&&x.hi!==undefined?equiv(x.hi):""},
    ...ilos.map(il=>({k:"ilo",h:`${il.code} score`,fmt2:true,v:x=>!x.drp&&x.r.iloS[il.id]!==undefined?+fmt(x.r.iloS[il.id]):""}))
  ];
  return{tasks,rows,cols};
}
async function exportXLSX(c,sec,includeAll,P,withSig){
  toast("Preparing Excel file…");await loadExcelJS();
  P=P||exportPlan(c,sec,"auto");
  const {rows,cols:all}=exportColumns(c,sec,includeAll,P);const cols=all.filter(x=>!x.csvOnly);
  const wb=new ExcelJS.Workbook();wb.creator="Class Record";const ws=wb.addWorksheet((sec.name||"Section").replace(/[\\\/\?\*\[\]:]/g," ").slice(0,31));
  const RED="FFC00000",RED_BG="FFFDE2E2",OR="FFB45F06",OR_BG="FFFFF0D9",GRAY="FF8A8A8A";
  const now=new Date(),dateTxt=now.toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"});
  ws.addRow([P.kind==="midterm"?"Midterm Grade Report":"Final Grade Report"]).font={bold:true,size:14};
  ws.addRow([`${c.code||""} – ${c.desc||""}`]).font={bold:true,size:12};
  ws.addRow([`Section: ${sec.name}${schedText(sec)?"   ·   Schedule: "+schedText(sec):""}${c.term?"   ·   "+c.term:""}`]);
  ws.addRow([`Exported ${now.toLocaleString()}${sec.midLock?"   ·   Midterm grades locked "+new Date(sec.midLock.at).toLocaleDateString():""}`]).font={italic:true,color:{argb:GRAY}};
  ws.addRow([]);
  const FS=cols.length<=14?10:cols.length<=20?9:8;
  const hr=ws.addRow(cols.map(x=>x.h));hr.font={bold:true,size:FS};hr.height=FS>=10?42:38;
  hr.eachCell(cl=>{cl.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFF2F2F2"}};cl.border={bottom:{style:"thin"}}});
  const ix=k=>cols.findIndex(x=>x.k===k)+1;
  rows.forEach(x=>{
    const row=ws.addRow(cols.map(cl=>cl.v(x)));row.font={size:FS};
    cols.forEach((cl,i)=>{if(cl.fmt2)row.getCell(i+1).numFmt="0.00"});
    if(x.drp){row.font={italic:true,size:FS,color:{argb:GRAY}};return}
    const paint=(k,b)=>{const ci=ix(k);if(!ci||!b)return;const cl=row.getCell(ci);cl.font={bold:true,size:FS,color:{argb:b==="red"?RED:OR}};cl.fill={type:"pattern",pattern:"solid",fgColor:{argb:b==="red"?RED_BG:OR_BG}}};
    const standing=P.kind==="midterm"?(x.m&&x.m.status==="ok"?x.m.grade:null):x.standing;
    paint("name",band(standing));
    if(x.m&&x.m.status==="ok"){paint("mid",band(x.m.grade));paint("meq",band(x.m.grade))}
    if(x.r.complete){paint("fin",band(x.r.final));paint("eq",band(x.r.final));paint("st",band(x.r.final))}
    paint("hi",band(x.hi));paint("heq",band(x.hi));
  });
  cols.forEach((cl,i)=>{const col=ws.getColumn(i+1);col.width=cl.k==="no"?5:cl.k==="sr"?11:cl.k==="name"?(FS>=10?32:28):cl.k==="enr"?10:cl.k==="task"?(FS>=10?11:10):cl.k==="heq"||cl.k==="hi"?10:cl.k==="acc"?12:cl.k==="ilo"?9:10;if(cl.k!=="name")col.alignment={horizontal:"center",vertical:"middle"}});
  hr.alignment={wrapText:true,vertical:"middle",horizontal:"center"};
  [1,2,3,4].forEach(r=>ws.getRow(r).alignment={horizontal:"left"});
  ws.views=[{state:"frozen",xSplit:3,ySplit:hr.number}];
  ws.pageSetup={paperSize:14,orientation:"landscape",fitToPage:true,fitToWidth:1,fitToHeight:0,horizontalCentered:true,margins:{left:0.4,right:0.4,top:0.5,bottom:0.5,header:0.3,footer:0.3},printTitlesRow:`${hr.number}:${hr.number}`};
  ws.addRow([]);const lg=ws.addRow(["Legend:","","Red = below 70 (failing)",""]);lg.font={italic:true,size:FS,color:{argb:GRAY}};lg.getCell(5).value="Orange = 70–74 (REM)";
  if(withSig){
    const n=cols.length,L=2,R=Math.max(6,Math.min(n-2,8)),span=3;
    const put=(r,cIdx,val,font,align="center",merge=true)=>{const cell=ws.getCell(r,cIdx);cell.value=val;cell.font={size:FS+1,...(font||{})};cell.alignment={horizontal:align,vertical:"bottom"};if(merge)ws.mergeCells(r,cIdx,r,cIdx+span-1)};
    ws.addRow([]);ws.addRow([]);
    let r=ws.rowCount+1;put(r,L,"Prepared by:",{bold:true},"left");put(r,R,"Reviewed by:",{bold:true},"left");
    r+=3;ws.getRow(r).height=22;
    const nameCell=(cIdx,name)=>{put(r,cIdx,name||"",{bold:true,underline:true});for(let k=0;k<span;k++)ws.getCell(r,cIdx+k).border={bottom:{style:"thin"}}};
    nameCell(L,profile.instructor||"");nameCell(R,profile.chair||"");
    r+=1;put(r,L,"Faculty Member",{italic:true});put(r,R,"Program Chair",{italic:true});
    r+=2;put(r,L,`Date: ${dateTxt}`,null,"left");put(r,R,`Date: ${dateTxt}`,null,"left");
  }
  const buf=await wb.xlsx.writeBuffer();
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([buf],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
  a.download=`${(c.code||"course").replace(/[^\w-]+/g,"_")}_${(sec.name||"section").replace(/[^\w-]+/g,"_")}_${P.kind==="midterm"?"midterm":"final"}_grades.xlsx`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  toast("Excel file downloaded.");
}

/* ---------- academic risk report (Excel template, final grade) ----------
   Category 2: passing (75) is still reachable, but only with a perfect score on every remaining task.
   Category 3: even perfect scores on every remaining task give a final grade below 75.
   Remaining = tasks with no score yet (not given yet, or given with no score). Category 1 (absences) is left to the faculty. */
