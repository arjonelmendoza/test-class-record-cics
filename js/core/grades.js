/* ---------- grade computation ---------- */
function weightSum(c){return c.tasks.reduce((a,t)=>{const w=num(t.weight);return a+(w>0?w:0)},0)}
const weightOk=c=>c.tasks.length>0&&Math.abs(weightSum(c)-100)<1e-6;
function calc(c,st){
  let acc=0,wMiss=0,bad=0,wS=0;const miss=[],ilo={};
  for(const t of c.tasks){
    const w=num(t.weight),T=num(t.total);if(!(w>0)||!(T>0))continue;
    let s=num(st.scores?.[t.id]);
    if(s===null){miss.push(t);wMiss+=w;continue}
    if(Number.isNaN(s)||s<0||s>T){bad++;wMiss+=w;continue}
    const tr=trans(s,T);acc+=tr*w/100;wS+=w;
    if(t.iloId){const a=ilo[t.iloId]||(ilo[t.iloId]={n:0,d:0});a.n+=tr*w;a.d+=w}
  }
  const complete=!miss.length&&!bad&&weightOk(c);
  const final=complete?gRound(acc):null;
  const iloS={};for(const k in ilo)iloS[k]=ilo[k].n/ilo[k].d;
  return{acc,miss,bad,complete,final,eq:final!==null?equiv(final):null,
    status:bad?["Check","st-fail"]:complete?statusOf(final):["INC","st-inc"],
    hi:gRound(acc+wMiss),iloS,wScored:wS,curAvg:wS>0?acc/wS*100:null};
}
const iloPass=(c,i)=>{const v=num(i.pass);return v===null||Number.isNaN(v)?(num(c.defPass)??75):v};
const iloTarget=(c,i)=>{const v=num(i.target);return v===null||Number.isNaN(v)?(num(c.defTarget)??70):v};
const iloCode=(c,id)=>c.ilos.find(i=>i.id===id)?.code||"—";
/* ---------- tasks that cover several ILOs ----------
   Stored as one task per ILO part, linked by t.grp = {id, w: task weight, mode: "points"|"percent", v: this ILO's points or percent}.
   Each part's weight (and, in points mode, its total) is computed, so grading works like any other task. */
const ILO_COLORS=["#c8102e","#e0798b","#7a0a1c","#8a8384","#c77700","#2f6f8f","#4f8a3a","#6b4fa0"];
const iloColor=(c,id)=>{const i=c.ilos.findIndex(x=>x.id===id);return i<0?"#b9b2b3":ILO_COLORS[i%ILO_COLORS.length]};
const wFmt=v=>{const n=num(v);return n===null||Number.isNaN(n)?String(v??""):String(+n.toFixed(2))};
function taskEntries(c){
  const out=[],seen={};
  c.tasks.forEach(t=>{if(t.grp&&t.grp.id){if(seen[t.grp.id]){seen[t.grp.id].members.push(t);return}const e={id:t.grp.id,grp:true,members:[t]};seen[t.grp.id]=e;out.push(e)}else out.push({id:t.id,grp:false,members:[t]})});
  return out;
}
const entryWeight=e=>{const v=num(e.grp?e.members[0].grp.w:e.members[0].weight);return v>0?v:0};
const groupOfTask=(c,t)=>t.grp&&t.grp.id?c.tasks.filter(x=>x.grp&&x.grp.id===t.grp.id):[t];
function regroup(c,gid){
  const M=c.tasks.filter(x=>x.grp&&x.grp.id===gid);if(!M.length)return;
  const W=num(M[0].grp.w),mode=M[0].grp.mode==="percent"?"percent":"points";
  const vals=M.map(m=>{const v=num(m.grp.v);return v>0?v:0}),S=vals.reduce((a,b)=>a+b,0);
  M.forEach((m,i)=>{m.grp.w=M[0].grp.w;m.grp.mode=mode;m.name=M[0].name;m.weight=S>0&&W>0?W*vals[i]/S:0;if(mode==="points")m.total=m.grp.v??""});
}
function groupGrade(c,st,M){
  let acc=0,W=0;for(const t of M){const w=num(t.weight),tr=trOf(t,st);if(!(w>0))continue;if(tr===null)return null;acc+=tr*w/100;W+=w}
  return W>0?{pts:acc,W,grade:acc/W*100}:null;
}
const taskLabel=(c,t)=>`${t.name||"Task"}${c.tasks.filter(x=>x.name===t.name).length>1?` (${iloCode(c,t.iloId)})`:""}`;

/* ---------- phase 1 rules ---------- */
function trOf(t,st){const T=num(t.total),s=num(st.scores?.[t.id]);if(!(T>0)||s===null||Number.isNaN(s)||s<0||s>T)return null;return trans(s,T)}
function targetsFor(c,r,goal){
  if(r.complete||r.bad)return null;
  const pend=r.miss.filter(t=>num(t.weight)>0&&num(t.total)>0);const R=pend.reduce((a,t)=>a+num(t.weight),0);if(R<=0)return null;
  if(gRound(r.acc+0.5*R)>=goal)return{secured:true,lo:gRound(r.acc+0.5*R)};
  if(gRound(r.acc+R)<goal)return{unreachable:true};
  const f=Math.max(0,Math.min(1,trInv((goal-0.5-r.acc)/R*100)));
  return{f,list:pend.map(t=>({t,T:num(t.total),need:Math.min(num(t.total),Math.ceil(f*num(t.total)-1e-9))}))};
}
function alertsOf(c,st,r,sec){
  const a=[];
  if(!r.complete&&!r.bad&&r.hi<75){const rm=targetsFor(c,r,70);a.push(["Cannot pass","st-fail",`Highest possible is ${r.hi}% (${equiv(r.hi)}) even with perfect scores on the remaining tasks.${rm&&rm.list?` Needs about ${Math.ceil(rm.f*100)}% of the points on the remaining tasks to reach REM (70%).`:rm&&rm.secured?" Already sure to reach at least REM (70%).":" Cannot reach REM (70%) either."}`])}
  else{const tg=targetsFor(c,r,75);if(tg&&tg.f>=0.8)a.push(["Narrow path","st-rem",`Needs about ${Math.ceil(tg.f*100)}% of the points on every remaining task to pass.`])}
  const seq=c.tasks.map(t=>({t,tr:trOf(t,st)})).filter(x=>x.tr!==null);let drop=null;
  for(let i=0;i<seq.length;i++){const j=seq.findIndex((x,k)=>k>i&&num(x.t.weight)===num(seq[i].t.weight));if(j>0&&seq[i].tr-seq[j].tr>=15)drop=[seq[i],seq[j]]}
  if(drop)a.push(["Dropping","st-rem",`${taskLabel(c,drop[0].t)} ${fmt(drop[0].tr)} → ${taskLabel(c,drop[1].t)} ${fmt(drop[1].tr)}.`]);
  const mo=c.tasks.filter(t=>isGiven(sec,t)&&num(st.scores?.[t.id])===null);
  if(mo.length)a.push(["No score yet","st-inc",`No score yet for ${mo.map(t=>taskLabel(c,t)).join(", ")}, already given. Enter the score, or type 0 if there was no output.`]);
  return a;
}
function taskStats(c,sec){
  return c.tasks.map(t=>{
    const T=num(t.total);const vals=[];let blanks=0,bad=0;
    activeOf(sec).forEach(st=>{const s=num(st.scores?.[t.id]);if(s===null){blanks++;return}if(Number.isNaN(s)||s<0||!(T>0)||s>T){bad++;return}vals.push(s)});
    const given=isGiven(sec,t);if(!(T>0)||!vals.length)return{t,T,n:0,blanks,bad,given};
    const trs=vals.map(v=>trans(v,T)),passN=trs.filter(x=>x>=75).length;
    return{t,T,n:vals.length,blanks,bad,given,avg:vals.reduce((a,b)=>a+b,0)/vals.length,hi:Math.max(...vals),lo:Math.min(...vals),passN,passRate:passN/vals.length*100};
  });
}
function dataChecks(c,sec){
  const out=[];const T=Object.fromEntries(c.tasks.map(t=>[t.id,t]));
  sec.students.forEach((st,i)=>{
    const who=st.name||st.sr||`Row ${i+1}`;
    if(!isDrp(st))for(const id in (st.scores||{})){const t=T[id];if(!t)continue;const s=num(st.scores[id]),tot=num(t.total);
      if(s!==null&&(Number.isNaN(s)||s<0))out.push(`${who}: ${taskLabel(c,t)} score "${st.scores[id]}" is not a valid number.`);
      else if(s!==null&&tot>0&&s>tot)out.push(`${who}: ${taskLabel(c,t)} score ${s} is higher than the total of ${tot}.`)}
    if(!st.name.trim()||!st.sr.trim())out.push(`Row ${i+1}: ${!st.name.trim()&&!st.sr.trim()?"name and SR-Code are":!st.name.trim()?"name is":"SR-Code is"} missing.`);
  });
  const seen={};sec.students.forEach(st=>{const k=st.sr.trim().toLowerCase();if(k)(seen[k]=seen[k]||[]).push(st.name||"(no name)")});
  Object.entries(seen).forEach(([k,v])=>{if(v.length>1)out.push(`SR-Code ${k.toUpperCase()} is used by ${v.length} students: ${v.join("; ")}`)});
  const given=c.tasks.filter(t=>isGiven(sec,t));
  if(given.length)activeOf(sec).forEach(st=>{if(given.every(t=>num(st.scores?.[t.id])===null))out.push(`${st.name||st.sr||"A student"} has no scores on any given task.`)});
  c.tasks.filter(t=>!isGiven(sec,t)).forEach(t=>{const n=activeOf(sec).filter(st=>num(st.scores?.[t.id])!==null).length;if(n)out.push(`${taskLabel(c,t)} is marked Not yet given in this section, but ${n} student${n===1?" has":"s have"} scores in it. These scores still count. Mark it Given to edit them.`)});
  given.forEach(t=>{const A=activeOf(sec);const b=A.filter(st=>num(st.scores?.[t.id])===null).length;if(A.length&&b/A.length>=0.3)out.push(`${taskLabel(c,t)} is marked Given but ${b} of ${A.length} scores are blank. Were the scores encoded?`)});
  return out;
}
let openStudent=null,searchQ="";
function applyFilter(c,sec){
  const q=normT(searchQ),hit=st=>!q||normT(st.name).includes(q)||normT(st.sr).includes(q);
  let shown=0;
  document.querySelectorAll("table.rec tbody tr[data-st], .stcard[data-st]").forEach(tr=>{const st=sec.students.find(s=>s.id===tr.dataset.st);if(!st)return;
    const af=view.alFilter,ok=(view.filter==="active"?!isDrp(st):view.filter==="drp"?isDrp(st):true)&&hit(st)&&(!af||(!isDrp(st)&&(k=>af==="__help"?REC_HELP.includes(k):k===af)(tr.dataset.al||alertKind(c,st,sec)?.top[0])));tr.hidden=!ok;if(ok)shown++});
  const m=$("#qmsg");if(!m)return;
  if(!q){m.hidden=true;return}
  const others=c.sections.filter(s=>s.id!==sec.id).map(s=>[s,s.students.filter(hit).length]).filter(x=>x[1]);
  m.hidden=false;
  m.innerHTML=`${shown} match${shown===1?"":"es"} in ${esc(sec.name)}.`+(others.length?` Also found in: ${others.map(([s,n])=>`<button class="link" data-jump="${s.id}">${esc(s.name)} (${n})</button>`).join(", ")}`:"");
  m.querySelectorAll("[data-jump]").forEach(b=>b.onclick=()=>{view.sectionId=b.dataset.jump;saveView();renderMain()});
}
const isDrp=st=>st.status==="DRP";
const isGiven=(sec,t)=>!!(sec&&sec.given&&sec.given[t.id]);
function migrate(c){
  let ch=false;
  const old=c.tasks.filter(t=>t.given===true).map(t=>t.id);
  const hadFlag=c.tasks.some(t=>"given" in t);
  c.sections.forEach(s=>{if(!s.given||typeof s.given!=="object"){s.given={};old.forEach(id=>s.given[id]=true);ch=true}});
  if(hadFlag){c.tasks.forEach(t=>delete t.given);ch=true}
  return ch;
}
const activeOf=sec=>sec.students.filter(s=>!isDrp(s));
