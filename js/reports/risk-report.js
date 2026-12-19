const isRiskTpl=t=>!!t&&(t.kind==="xlsx"||/\.xlsx$/i.test(t.fileName||""));
const RISK_PASS=75,RISK_PERFECT=0.95;
function riskMissing(c,sec,st){return c.tasks.filter(t=>isGiven(sec,t)&&num(st.scores?.[t.id])===null)}
const xText=v=>{if(v===null||v===undefined)return"";if(typeof v==="object"){if(v.richText)return v.richText.map(x=>x.text).join("");if(v.text!==undefined)return String(v.text);if(v.result!==undefined)return String(v.result);return""}return String(v)};
function analyzeRiskSheet(ws){
  let hdr=null,lab={};
  ws.eachRow({includeEmpty:false},(row,rn)=>{
    const cells={};row.eachCell({includeEmpty:false},(cell,cn)=>{cells[cn]=xText(cell.value).trim()});
    for(const cn in cells){const v=cells[cn];
      if(!lab.faculty&&/^faculty(\s+member)?\s*:/i.test(v))lab.faculty={r:rn,c:+cn,label:v.match(/^[^:]*:/)[0]};
      else if(!lab.course&&/^course(\s+and\s+description)?\s*:/i.test(v))lab.course={r:rn,c:+cn,label:v.match(/^[^:]*:/)[0]};
      else if(!lab.section&&/^(program\s*\/\s*)?section\s*:/i.test(v))lab.section={r:rn,c:+cn,label:v.match(/^[^:]*:/)[0]};}
    if(!hdr){const f=re=>{const k=Object.keys(cells).find(cn=>re.test(cells[cn]));return k?+k:null};
      const no=f(/^no\.?$/i),sr=f(/^sr[\s-]*code/i),nm=f(/^(student\s+)?name$/i),cat=f(/^category/i);
      if(sr&&nm&&cat)hdr={r:rn,no,sr,nm,cat}}
  });
  if(!hdr)return null;
  let rows=0;for(let r=hdr.r+1;r<=hdr.r+500;r++){const v=hdr.no?xText(ws.getRow(r).getCell(hdr.no).value).trim():"";if(hdr.no?/^\d+(\.0+)?$/.test(v):r<=hdr.r+40)rows++;else break}
  return{hdr,lab,rows:Math.max(rows,1)};
}
function analyzeRiskBook(wb){
  let best=null;wb.eachSheet(ws=>{const A=analyzeRiskSheet(ws);if(!A)return;
    const blank=!(A.lab.section&&xText(ws.getRow(A.lab.section.r).getCell(A.lab.section.c+1).value).trim());
    const score=(/faculty\s*report|template/i.test(ws.name)?2:0)+(blank?1:0);
    if(!best||score>best.score)best={ws,A,score}});
  return best?{sheet:best.ws.name,...best.A}:null;
}
const riskSummary=R=>`Academic risk report · sheet "${R.sheet}" · ${R.rows} list rows (${["SR Code","Name","Category"].join(", ")})${R.lab.faculty?" · faculty":""}${R.lab.course?" · course":""}${R.lab.section?" · section":""}`;
async function loadRiskBook(b64){await loadExcelJS();const wb=new ExcelJS.Workbook();await wb.xlsx.load(b64ToBytes(b64).buffer);return wb}
const sheetName=(s,used)=>{let n=String(s||"Sheet").replace(/[\\\/\?\*\[\]:]/g," ").replace(/\s+/g," ").trim().slice(0,31)||"Sheet",b=n,i=2;while(used.has(n.toLowerCase()))n=(b.slice(0,28)+" "+i++);used.add(n.toLowerCase());return n};
function riskOf(c,st){
  if(isDrp(st))return null;const r=calc(c,st);if(r.complete||r.bad)return null;
  const pend=r.miss.filter(t=>num(t.weight)>0&&num(t.total)>0);if(!pend.length)return null;
  const R=pend.reduce((a,t)=>a+num(t.weight),0),best=gRound(r.acc+R);
  const tg=targetsFor(c,r,RISK_PASS),need=tg&&tg.f!==undefined?tg.f:null;
  let cat=null;
  if(best<RISK_PASS)cat=3;
  else{const loss=Math.min(...pend.map(t=>num(t.weight)*0.625/num(t.total)));if(gRound(r.acc+R-loss)<RISK_PASS||(need!==null&&need>=RISK_PERFECT-1e-9))cat=2}
  return{r,best,need,cat,narrow:!cat&&best===RISK_PASS,pend,remW:R,now:r.curAvg};
}
function riskList(c,sec){
  const out=[];activeOf(sec).forEach(st=>{let k=riskOf(c,st);const c1=attOver(c,sec,st);
    if(!k&&c1){const r=calc(c,st);if(!r.bad)k={r,best:r.complete?r.final:r.hi,need:null,cat:null,narrow:false,pend:[],remW:0,now:r.complete?r.acc:r.curAvg}}
    if(k&&(k.cat||k.narrow||c1))out.push({st,sec,...k,c1,absH:attTotals(c,sec,st).hrs,miss:riskMissing(c,sec,st)})});
  return out.sort(riskSort);
}
const riskScores=(c,st)=>c.tasks.filter(t=>num(t.total)>0&&num(st.scores?.[t.id])!==null).map(t=>`${taskLabel(c,t)} ${st.scores[t.id]}/${pc(num(t.total))}`).join(" · ");
const riskSort=(a,b)=>(b.cat||0)-(a.cat||0)||(b.c1?1:0)-(a.c1?1:0)||String(a.st.name).localeCompare(String(b.st.name));
const catStr=x=>[x.c1?1:null,x.cat].filter(Boolean).join(", ");
const catVal=x=>{const v=catStr(x);return/^\d$/.test(v)?+v:v};
const riskNeed=x=>x.cat===3||x.need===null?"–":(Math.ceil(x.need*1000-1e-6)/10).toFixed(1)+"%";
const xBorder={top:{style:"thin"},left:{style:"thin"},bottom:{style:"thin"},right:{style:"thin"}};
function xFont(src){const f=src&&src.font?JSON.parse(JSON.stringify(src.font)):{name:"Calibri",size:11};delete f.bold;return f}
function addNarrowSheet(wb,name,src,P,o){
  const ws=wb.addWorksheet(name,{pageSetup:{orientation:"landscape",fitToPage:true,fitToWidth:1,fitToHeight:0}});
  const base=xFont(src.getRow(src.rowCount>13?14:1).getCell(1).style),t1=src.getCell("A1");
  ws.columns=[6,14,38,16,12,12,14,40].map(width=>({width}));
  ws.mergeCells("A1:H1");const h=ws.getCell("A1");h.value="STUDENTS ON A NARROW PATH TO PASSING";h.style=t1&&t1.value?JSON.parse(JSON.stringify(t1.style)):{font:{...base,bold:true,size:16,color:{argb:"FFFFFFFF"}},fill:{type:"pattern",pattern:"solid",fgColor:{argb:"FF17324D"}},alignment:{horizontal:"center"}};
  ws.getRow(1).height=src.getRow(1).height||24;
  [["A3",`Faculty member: ${o.faculty}`],["A4",`Course and Description: ${o.course}`],["A5",`Section: ${P.section}`],["A6","Narrow path: can still pass, but even with perfect scores on the remaining graded requirements the final grade can only reach 75."]].forEach(([a,v])=>{const c=ws.getCell(a);c.value=v;c.font=base});
  const H=["No.","SR Code","Name","Section","Current average","Best possible","Needs on remaining","Remaining tasks"];
  const hr=ws.getRow(8);H.forEach((v,i)=>{const c=hr.getCell(i+1);c.value=v;c.font={...base,bold:true};c.border=xBorder;c.alignment={vertical:"middle",wrapText:true,horizontal:i>=4&&i<=6?"center":"left"}});
  const rows=[...P.rows].sort((a,b)=>(b.need||0)-(a.need||0)||String(a.st.name).localeCompare(String(b.st.name)));
  const n=Math.max(rows.length,10);
  for(let i=0;i<n;i++){const x=rows[i],rr=ws.getRow(9+i);
    const vals=x?[i+1,x.st.sr||"",x.st.name||"",x.sec.name||"",x.now!==null?Math.round(x.now):"",x.best,riskNeed(x),x.pend.map(t=>taskLabel(o.c,t)).join(", ")]:[i+1,"","","","","","",""];
    vals.forEach((v,j)=>{const c=rr.getCell(j+1);c.value=v;c.font=base;c.border=xBorder;c.alignment={vertical:"top",wrapText:j===7,horizontal:j>=4&&j<=6?"center":"left"}})}
  return ws;
}
function addValidationSheet(wb,name,P,o){
  const c=o.c,ws=wb.addWorksheet(name,{properties:{tabColor:{argb:"FF0F5C6E"}},pageSetup:{orientation:"landscape",fitToPage:true,fitToWidth:1,fitToHeight:0}});
  const base={name:"Calibri",size:11};
  ws.columns=[12,12,32,6,20,10,10,10,30,24,60,9].map(width=>({width}));
  ws.mergeCells("A1:L1");const h=ws.getCell("A1");h.value="RECORDS VALIDATION · for your checking only, delete this sheet before submitting";
  h.style={font:{...base,bold:true,size:14,color:{argb:"FFFFFFFF"}},fill:{type:"pattern",pattern:"solid",fgColor:{argb:"FF0F5C6E"}},alignment:{vertical:"middle"}};ws.getRow(1).height=24;
  const d=new Date();
  ws.mergeCells("A2:L2");const s2=ws.getCell("A2");s2.value=`${o.course} · prepared ${d.toLocaleString("en-PH",{dateStyle:"medium",timeStyle:"short"})} from the class record · final grade, passing at 75 · category 2 = needs 95% or more of the remaining points · narrow path = best possible final grade is exactly 75 · tasks not given yet and given tasks with no score count as still possible to earn`;
  s2.style={font:base,fill:{type:"pattern",pattern:"solid",fgColor:{argb:"FFE1EEF1"}}};
  let r=3;P.secs.forEach(sec=>{ws.mergeCells(`A${r}:L${r}`);const g=c.tasks.filter(t=>isGiven(sec,t)),w=g.reduce((a,t)=>a+(num(t.weight)>0?num(t.weight):0),0);
    const cell=ws.getCell(`A${r}`);cell.value=`${sec.name}: tasks given: ${g.length?[...new Set(g.map(t=>taskLabel(c,t)))].join(", "):"none yet"} (${fmt(w,0)}% of the grade)`;cell.font=base;cell.alignment={wrapText:true};r++});
  r++;
  const H=["Section","SR Code","Name","Cat.","Status","Current average","Best possible final","Needs on remaining","Remaining tasks (weight)","Given, no score yet","Scores so far","Checked"];
  const hr=ws.getRow(r);H.forEach((v,i)=>{const cl=hr.getCell(i+1);cl.value=v;cl.font={...base,bold:true};cl.border=xBorder;cl.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFF3F2F1"}};cl.alignment={vertical:"middle",wrapText:true}});
  ws.views=[{state:"frozen",ySplit:r}];r++;
  P.rows.forEach(x=>{const rr=ws.getRow(r++);const left=o.skip.includes(x.st.id);
    const status=left?"Left out by you":(x.cat||x.c1)?"Listed":o.narrow?"Narrow Path sheet":"Narrow path (sheet turned off)";
    const vals=[x.sec.name||"",x.st.sr||"",x.st.name||"",catStr(x),status,x.now!==null?Math.round(x.now):"",x.best,riskNeed(x),`${x.pend.map(t=>taskLabel(c,t)).join(", ")} (${fmt(x.remW,0)}%)`,x.miss.length?x.miss.map(t=>taskLabel(c,t)).join(", "):"–",riskScores(c,x.st)||"–",""];
    vals.forEach((v,j)=>{const cl=rr.getCell(j+1);cl.value=v;cl.font={...base,...(x.miss.length&&j===9?{bold:true,color:{argb:"FFA15C00"}}:{}),...(left||!(x.cat||x.c1)?{color:{argb:x.miss.length&&j===9?"FFA15C00":"FF625B5C"}}:{})};cl.border=xBorder;cl.alignment={vertical:"top",wrapText:j===8||j===10||j===9,horizontal:j>=3&&j<=7?"center":"left"}})});
  if(!P.rows.length){ws.getCell(`A${r}`).value="No student is in category 1, 2 or 3, or on a narrow path, in the selected sections.";ws.getCell(`A${r}`).font=base}
  return ws;
}
async function buildRiskBook(tpl,pages,o){
  const wb=await loadRiskBook(tpl.b64),R=analyzeRiskBook(wb);if(!R)throw new Error("This Excel template could not be read.");
  const src=wb.getWorksheet(R.sheet),model=JSON.parse(JSON.stringify(src.model)),others=[];wb.eachSheet(ws=>others.push(ws));
  others.forEach((ws,i)=>{ws.name="zzold"+i});
  const used=new Set(),made=[];
  pages.forEach(P=>{const nm=sheetName(P.sheet,used);
    if(P.kind==="narrow"){made.push([addNarrowSheet(wb,nm,src,P,o),P]);return}
    if(P.kind==="valid"){made.push([addValidationSheet(wb,nm,P,o),P]);return}
    const ws=wb.addWorksheet("zznew"+made.length);const m=JSON.parse(JSON.stringify(model));ws.model={...m,name:nm,mergeCells:m.merges};ws.name=nm;made.push([ws,P])});
  others.forEach(ws=>wb.removeWorksheet(ws.id));
  made.forEach(([ws,P])=>{
    if(P.kind!=="main")return;
    const L=R.lab,H=R.hdr;
    const inline=(k,val)=>{const x=L[k];if(!x)return;ws.getRow(x.r).getCell(x.c).value=`${x.label} ${val}`};
    inline("faculty",o.faculty);inline("course",o.course);
    if(L.section)ws.getRow(L.section.r).getCell(L.section.c+1).value=P.section;
    const list=P.rows,need=Math.max(R.rows,list.length),lastR=H.r+R.rows;
    const cols=[H.no,H.sr,H.nm,H.cat].filter(Boolean),maxC=Math.max(...cols);
    for(let i=R.rows;i<need;i++){const rr=ws.getRow(H.r+1+i),sr=ws.getRow(lastR);rr.height=sr.height;for(let cn=1;cn<=maxC;cn++)rr.getCell(cn).style=JSON.parse(JSON.stringify(sr.getCell(cn).style||{}));if(H.no)rr.getCell(H.no).value=i+1}
    let secCol=null;
    if(P.combined){secCol=maxC+1;const hc=ws.getRow(H.r).getCell(secCol);hc.value="Section";hc.style=JSON.parse(JSON.stringify(ws.getRow(H.r).getCell(H.cat).style||{}));
      ws.getColumn(secCol).width=Math.max(12,ws.getColumn(H.sr).width||12);
      for(let i=0;i<need;i++){const rr=ws.getRow(H.r+1+i);rr.getCell(secCol).style=JSON.parse(JSON.stringify(rr.getCell(H.cat).style||{}))}
      ws.pageSetup={...(ws.pageSetup||{}),fitToPage:true,fitToWidth:1,fitToHeight:0}}
    list.forEach((x,i)=>{const rr=ws.getRow(H.r+1+i);rr.getCell(H.sr).value=x.st.sr||"";rr.getCell(H.nm).value=x.st.name||"";rr.getCell(H.cat).value=catVal(x);if(secCol)rr.getCell(secCol).value=x.sec.name||""});
  });
  const buf=await wb.xlsx.writeBuffer();
  return new Blob([buf],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}
function openRiskReport(c,sec,tpl,dlg,switchTo){
  const o=view.arOpts||(view.arOpts={});
  if(!o.secs||!o.secs.some(id=>c.sections.some(s=>s.id===id)))o.secs=c.sections.map(s=>s.id);
  ["combined","narrow","valid"].forEach(k=>{if(o[k]===undefined)o[k]=true});if(!Array.isArray(o.skip))o.skip=[];if(o.fac===undefined)o.fac="";
  let prevSheet=null,q="",rtab="risk",showAll=false,how=false,mtab="set";
  const draw=()=>{
    const keep=dlg.querySelector(".arbody")?.scrollTop||0,focusQ=document.activeElement&&document.activeElement.id==="arQ";
    const fac=(o.fac||profile.instructor||"").toUpperCase(),course=[c.code,c.desc].filter(Boolean).join(" ");
    const per=c.sections.map(s=>{const L=riskList(c,s),g=c.tasks.filter(t=>isGiven(s,t));
      return{s,L,c1:L.filter(x=>x.c1).length,c2:L.filter(x=>x.cat===2).length,c3:L.filter(x=>x.cat===3).length,cn:L.filter(x=>x.narrow).length,given:g.length,gW:g.reduce((a,t)=>a+(num(t.weight)>0?num(t.weight):0),0)}});
    const sel=per.filter(p=>o.secs.includes(p.s.id)),all=sel.flatMap(p=>p.L);
    const on=x=>!o.skip.includes(x.st.id),risk=all.filter(x=>x.cat||x.c1),nar=all.filter(x=>x.narrow);
    const byCat=riskSort;
    const pages=[];
    if(o.combined&&sel.length>1)pages.push({kind:"main",sheet:"Faculty Report",section:sel.map(p=>p.s.name).join(", "),rows:risk.filter(on).sort(byCat),combined:true});
    sel.forEach(p=>pages.push({kind:"main",sheet:p.s.name,section:p.s.name,rows:p.L.filter(x=>(x.cat||x.c1)&&on(x))}));
    if(o.narrow&&sel.length)pages.push({kind:"narrow",sheet:"Narrow Path",section:sel.map(p=>p.s.name).join(", "),rows:nar.filter(on)});
    if(o.valid&&sel.length)pages.push({kind:"valid",sheet:"Validation",secs:sel.map(p=>p.s),rows:[...risk.sort(byCat),...nar.sort((a,b)=>(b.need||0)-(a.need||0))]});
    const noTot=c.tasks.filter(t=>num(t.weight)>0&&!(num(t.total)>0)),wOk=weightOk(c);
    if(!pages.some(p=>p.sheet===prevSheet))prevSheet=pages[0]?.sheet||null;
    const PV=pages.find(p=>p.sheet===prevSheet);
    const nList=risk.filter(on).length,nNar=nar.filter(on).length,nOut=all.filter(x=>!on(x)).length;
    const d=new Date(),ds=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`,fname=`Academic_Risk_${(c.code||"course").replace(/[^\w-]+/g,"")}_${ds}.xlsx`;
    const revSrc=(rtab==="risk"?risk.sort(byCat):nar.sort((a,b)=>(b.need||0)-(a.need||0))).filter(x=>!q||`${x.st.name} ${x.st.sr}`.toLowerCase().includes(q.toLowerCase()));
    const revShow=showAll||q?revSrc:revSrc.slice(0,8);
    const pill=(n,k,t)=>`<span class="arpill ${k} ${n?"":"zero"}" title="${t}">${k==="cn"?"▲":""}${n}</span>`;
    const sheetRows=[["combined","Faculty Report","All checked sections in one list, with a Section column.","sub",sel.length>1],["","Section sheets",sel.length?`${sel.map(p=>esc(p.s.name)).join(", ")}, one list each.`:"Pick at least one section.","sub",true,true],["narrow","Narrow Path",`Best possible final grade is exactly 75 (no room above passing). ${nNar} student${nNar===1?"":"s"}.`,"sub",true],["valid","Validation","Scores and numbers behind every student, for your checking.","del",true]];
    const prevBody=!PV?`<p class="hint">Pick at least one section.</p>`:PV.kind==="main"?`<table><tbody>
        <tr><td colspan="${PV.combined?5:4}" class="b c xt">FACULTY ACADEMIC RISK MONITORING REPORT</td></tr>
        <tr><td colspan="${PV.combined?5:4}" class="fill">Faculty member: ${esc(fac)}</td></tr>
        <tr><td colspan="${PV.combined?5:4}" class="fill">Course and Description: ${esc(course)}</td></tr>
        <tr><td>Section:</td><td colspan="${PV.combined?4:3}" class="fill">${esc(PV.section)}</td></tr>
        <tr class="hd"><td>No.</td><td>SR Code</td><td>Name</td><td>Category</td>${PV.combined?"<td>Section</td>":""}</tr>
        ${PV.rows.map((x,i)=>`<tr><td>${i+1}</td><td class="fill">${esc(x.st.sr||"")}</td><td class="fill">${esc(x.st.name||"")}</td><td class="fill c">${catStr(x)}</td>${PV.combined?`<td class="fill">${esc(x.sec.name)}</td>`:""}</tr>`).join("")}
        ${Array.from({length:3},(_,i)=>`<tr><td>${PV.rows.length+i+1}</td><td></td><td></td><td></td>${PV.combined?"<td></td>":""}</tr>`).join("")}</tbody></table>`
      :PV.kind==="narrow"?`<table><tbody><tr><td colspan="8" class="b c xt">STUDENTS ON A NARROW PATH TO PASSING</td></tr>
        <tr><td colspan="8" class="fill">Faculty member: ${esc(fac)}</td></tr><tr><td colspan="8" class="fill">Course and Description: ${esc(course)}</td></tr><tr><td colspan="8" class="fill">Section: ${esc(PV.section)}</td></tr>
        <tr class="hd"><td>No.</td><td>SR Code</td><td>Name</td><td>Section</td><td>Current average</td><td>Best possible</td><td>Needs</td><td>Remaining tasks</td></tr>
        ${[...PV.rows].sort((a,b)=>(b.need||0)-(a.need||0)).map((x,i)=>`<tr><td>${i+1}</td><td class="fill">${esc(x.st.sr||"")}</td><td class="fill">${esc(x.st.name||"")}</td><td class="fill">${esc(x.sec.name)}</td><td class="fill c">${x.now!==null?Math.round(x.now):""}</td><td class="fill c">${x.best}</td><td class="fill c"><b>${riskNeed(x)}</b></td><td class="fill">${esc(x.pend.map(t=>taskLabel(c,t)).join(", "))}</td></tr>`).join("")||`<tr><td colspan="8" class="sm">Nobody on a narrow path.</td></tr>`}</tbody></table>`
      :`<table><tbody><tr><td colspan="8" class="b vt">RECORDS VALIDATION · for your checking only, delete this sheet before submitting</td></tr>
        <tr class="hd"><td>Section</td><td>Name</td><td>Cat.</td><td>Status</td><td>Best</td><td>Needs</td><td>Given, no score</td><td>Scores so far</td></tr>
        ${PV.rows.map(x=>{const left=!on(x);return`<tr class="${left||!(x.cat||x.c1)?"dim":""}"><td>${esc(x.sec.name)}</td><td>${esc(x.st.name||"")}</td><td class="c">${catStr(x)}</td><td>${left?"Left out by you":(x.cat||x.c1)?"Listed":o.narrow?"Narrow Path sheet":"Narrow path (sheet off)"}</td><td class="c">${x.best}</td><td class="c">${riskNeed(x)}</td><td class="${x.miss.length?"warnc":""}">${x.miss.length?esc(x.miss.map(t=>taskLabel(c,t)).join(", ")):"–"}</td><td class="wrap">${esc(riskScores(c,x.st)||"–")}</td></tr>`}).join("")||`<tr><td colspan="8" class="sm">Nobody to check.</td></tr>`}</tbody></table>`;
    dlg.innerHTML=`<div class="card dlg iadlg ardlg" role="dialog" aria-modal="true" aria-labelledby="arT"><div class="argrid" data-m="${mtab}"><div class="arleft">
      <div class="arhead"><div class="arhtop"><div style="flex:1;min-width:0"><div class="sm">Reports → Forms</div><h2 id="arT">Academic risk report</h2>
          <div class="artags"><span>${esc([c.code,c.desc].filter(Boolean).join(" "))}</span><span>Final grade · passing 75</span></div></div><button id="arX">Close</button></div>
        <div class="artpl"><span class="badge xl">Excel</span><select id="arTpl" aria-label="Template">${templates.map(x=>`<option value="${x.id}" ${x.id===tpl.id?"selected":""}>${esc(x.name)}</option>`).join("")}</select><button id="arUp">Upload</button><button id="arDel" title="Delete this template">Delete</button></div>
        <div class="armtabs" role="tablist">${[["set","Settings"],["rev",`Review · ${risk.length+nar.length}`],["prev","Preview"]].map(([k,l])=>`<button role="tab" data-amt="${k}" aria-selected="${mtab===k}" class="${mtab===k?"on":""}">${l}</button>`).join("")}</div></div>
      <div class="arbody">
        ${!wOk?`<div class="warnbox"><b>Task weights add up to ${fmt(weightSum(c),0)}%.</b> Fix them in Course setup; the categories may be wrong until then.</div>`:""}
        ${noTot.length?`<div class="warnbox"><b>No total points yet for ${noTot.map(t=>esc(taskLabel(c,t))).join(", ")}.</b> ${noTot.length===1?"It is":"They are"} left out of "best possible".</div>`:""}
        <div data-part="set" class="arpart">
        <label class="f">Faculty member (as printed)<input id="arFac" value="${esc(fac)}" placeholder="Set your name in Settings → Profile"></label>
        <section><div class="arsh"><span class="arlbl">1 · Sections</span><span class="sm">one sheet each</span><button class="link" id="arSelAll">${o.secs.length?"Select none":"Select all"}</button></div>
          <div class="arbox">${per.map(p=>`<label class="arrow"><input type="checkbox" data-ars="${p.s.id}" ${o.secs.includes(p.s.id)?"checked":""}><div class="grow"><b>${esc(p.s.name)}</b><div class="sm">${p.given} of ${c.tasks.length} tasks given · ${fmt(p.gW,0)}% of the grade decided</div></div>${pill(p.c1,"c1","Category 1: over the absence limit")}${pill(p.c2,"c2","Category 2: perfect scores required")}${pill(p.c3,"c3","Category 3: can't pass")}${pill(p.cn,"cn","Narrow path")}</label>`).join("")}</div>
          <div class="arkey"><span><i class="k1"></i>1 absences</span><span><i class="k2"></i>2 perfect required</span><span><i class="k3"></i>3 can't pass</span><span><i class="kn"></i>▲ narrow path</span><button class="link" id="arHow" aria-expanded="${how}">How it's decided</button></div>
          ${how?`<div class="arhow"><div><span class="arn c3">3</span><span>Even 100% on every remaining task gives a final grade below 75.</span></div><div><span class="arn c2">2</span><span>Can reach 75, but only with a practically perfect score: needs 95% or more of the remaining points, or losing a single point would drop the final grade below 75.</span></div><div><span class="arn cn">▲</span><span>Narrow path: not in category 2 or 3, but the best possible final grade is exactly 75, so there is no room above passing. Goes on the Narrow Path sheet. Students who can still reach 76 or higher are not listed.</span></div><div><span class="arn c1">1</span><span>Excessive absences: unexcused absences over ${fmt(attLimit(c),1)} hours (${pc(attCfg(c).pct)}% of ${pc(attCfg(c).hpw*attCfg(c).weeks)} course hours), from Attendance.</span></div><p class="sm">"Remaining" means tasks not given yet plus given tasks with no score. Dropped students are never listed.</p></div>`:""}
        </section>
        <section><div class="arsh"><span class="arlbl">2 · Sheets in the file</span></div>
          <div class="arbox">${sheetRows.map(([k,n,desc,tag,show,fixed])=>show?`<label class="arrow"><input type="checkbox" ${fixed?"checked disabled":`data-arsh="${k}" ${o[k]?"checked":""}`}><span class="artab t-${k||"sec"}"></span><div class="grow"><b>${n}</b> <span class="artag ${tag}">${tag==="sub"?"Submit":"Delete before sending"}</span><div class="sm">${desc}</div></div></label>`:"").join("")}</div>
        </section></div>
        <section data-part="rev" class="arpart"><div class="arsh"><span class="arlbl">3 · Review</span><div class="arseg" role="tablist"><button role="tab" data-art="risk" aria-selected="${rtab==="risk"}" class="${rtab==="risk"?"on":""}">At risk · ${risk.length}</button><button role="tab" data-art="narrow" aria-selected="${rtab==="narrow"}" class="${rtab==="narrow"?"on":""}">Narrow path · ${nar.length}</button></div><input id="arQ" type="search" placeholder="Find a student" value="${esc(q)}" aria-label="Find a student"></div>
          ${revSrc.length?`<div class="arrev"><div class="arrh"><span></span><span>Student</span><span>Best</span><span>Needs</span><span>${rtab==="risk"?"Cat.":""}</span></div>
            ${revShow.map(x=>`<label class="arrr ${on(x)?"":"off"}"><input type="checkbox" data-arskip="${x.st.id}" ${on(x)?"checked":""} aria-label="Include ${esc(x.st.name)}"><div class="nm"><b>${esc(x.st.name||"(no name)")}</b><div class="sm">${esc(x.st.sr||"")}${sel.length>1?" · "+esc(x.sec.name):""}${x.miss.length?` <span class="arflag">· ${x.miss.length} given task${x.miss.length===1?"":"s"} with no score</span>`:""}${on(x)?"":" · left out"}</div></div><span class="num">${x.best}</span><span class="num sm">${riskNeed(x)}</span><span>${x.cat||x.c1?`<span class="arn c${x.cat||1}">${catStr(x)}</span>`:`<span class="arn cn">▲</span>`}</span></label>`).join("")}</div>
            ${revSrc.length>revShow.length?`<button class="link" id="arAll">Show all ${revSrc.length}</button>`:""}`
          :q?`<p class="hint">No match for "${esc(q)}".</p>`:`<div class="arempty"><span>✓</span><b>${rtab==="risk"?"No student is in category 1, 2 or 3":"Nobody is on a narrow path"}</b><span class="sm">${sel.length?`${Math.min(...sel.map(p=>p.given))} of ${c.tasks.length} tasks are given in the checked sections, so ${rtab==="risk"?"almost everyone can still pass, and nobody is over the absence limit.":"no one is capped at exactly 75."}`:"Pick at least one section."}</span></div>`}
        </section>
      </div>
      <div class="arfoot"><div class="grow sm"><b>${nList} listed</b> · <b>${o.narrow?nNar:0} narrow path</b>${nOut?` · ${nOut} left out by you`:""}<div>${pages.length} sheet${pages.length===1?"":"s"} · ${esc(fname)}</div></div><button class="primary" data-argo ${pages.length?"":"disabled"}>⬇ Download Excel</button></div>
    </div>
    <div class="arprev"><div class="arph"><b>Preview</b><span class="sm">${PV?esc(PV.sheet):""}</span><span class="grow"></span><span class="sm arhl"><i></i>filled by the class record</span><button data-argo class="arpdl" ${pages.length?"":"disabled"}>⬇ Download</button></div>
      <div class="arpscroll"><div class="xlprev">${prevBody}</div></div>
      <div class="xltabs">${pages.map(p=>`<button data-arpv="${esc(p.sheet)}" class="${p.sheet===PV?.sheet?"on":""} k-${p.kind}">${esc(p.sheet)}</button>`).join("")}</div></div>
    </div></div>`;
    const Q=s=>dlg.querySelector(s);
    const body=Q(".arbody");if(body)body.scrollTop=keep;
    if(focusQ){const i=Q("#arQ");i.focus();i.setSelectionRange(i.value.length,i.value.length)}
    Q("#arX").onclick=()=>dlg.remove();
    Q("#arTpl").onchange=e=>switchTo(e.target.value);Q("#arUp").onclick=()=>uploadTemplate(x=>switchTo(x.id));
    const del=Q("#arDel");del.onclick=()=>arm(del,async()=>{templates=templates.filter(x=>x.id!==tpl.id);try{await store.removeTemplate(tpl.id)}catch(e){}toast("Template deleted.");switchTo(null)},"Tap again to delete");
    Q("#arFac").onchange=e=>{o.fac=e.target.value.trim();saveView();draw()};
    Q("#arSelAll").onclick=()=>{o.secs=o.secs.length?[]:c.sections.map(s=>s.id);saveView();draw()};
    Q("#arHow").onclick=()=>{how=!how;draw()};
    dlg.querySelectorAll("[data-ars]").forEach(cb=>cb.onchange=()=>{o.secs=cb.checked?[...new Set([...o.secs,cb.dataset.ars])]:o.secs.filter(x=>x!==cb.dataset.ars);saveView();draw()});
    dlg.querySelectorAll("[data-arsh]").forEach(cb=>cb.onchange=()=>{o[cb.dataset.arsh]=cb.checked;saveView();draw()});
    dlg.querySelectorAll("[data-art]").forEach(b=>b.onclick=()=>{rtab=b.dataset.art;showAll=false;draw()});
    dlg.querySelectorAll("[data-amt]").forEach(b=>b.onclick=()=>{mtab=b.dataset.amt;draw()});
    Q("#arQ").oninput=e=>{q=e.target.value;draw()};
    if(Q("#arAll"))Q("#arAll").onclick=()=>{showAll=true;draw()};
    dlg.querySelectorAll("[data-arskip]").forEach(cb=>cb.onchange=()=>{const id=cb.dataset.arskip;o.skip=cb.checked?o.skip.filter(x=>x!==id):[...new Set([...o.skip,id])];saveView();draw()});
    dlg.querySelectorAll("[data-arpv]").forEach(b=>b.onclick=()=>{prevSheet=b.dataset.arpv;draw()});
    dlg.querySelectorAll("[data-argo]").forEach(b=>b.onclick=async()=>{dlg.querySelectorAll("[data-argo]").forEach(x=>x.disabled=true);try{toast("Preparing Excel file…");
      const blob=await buildRiskBook(tpl,pages,{faculty:fac,course,c,skip:o.skip,narrow:o.narrow});
      const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=fname;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000);toast(o.valid?"Downloaded. Check the Validation sheet, then delete it before sending.":"Academic risk report downloaded.")}
      catch(e){console.error(e);toast(e.message||"Could not create the Excel file.")}finally{dlg.querySelectorAll("[data-argo]").forEach(x=>{x.disabled=!pages.length})}});
  };
  draw();
}

/* ---------- item analysis templates (one page per section + combined page) ---------- */
