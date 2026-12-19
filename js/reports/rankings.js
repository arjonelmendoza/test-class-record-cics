/* ---------- exam parts helpers ---------- */
function parseParts(v){
  const segs=String(v).split("+").map(x=>x.trim()).filter(Boolean);if(!segs.length)return null;
  const out=[];for(const sg of segs){const m=sg.match(/^(\d+)\s*(?:x|×|\*|items?\s*(?:x|×)?)\s*(\d+(?:\.\d+)?)\s*(?:pts?|points?)?$/i);if(!m)return null;const n=+m[1],pp=+m[2];if(!(n>0)||!(pp>0))return null;out.push({n,p:pp})}
  return out;
}
const partsText=ps=>Array.isArray(ps)&&ps.length?ps.map(x=>`${x.n}x${x.p}`).join(" + "):"";
const scoreOf=(t,st)=>{const T=num(t.total),v=num(st.scores?.[t.id]);return v===null||Number.isNaN(v)||v<0||!(T>0)||v>T?null:v};
function rankList(arr,desc,N,one){
  const d=desc?1:-1,tb=x=>x.tb===undefined||x.tb===null?-Infinity*d:x.tb;
  const a=arr.map(x=>({...x})).sort((x,y)=>d*(y.v-x.v)||(one?d*(tb(y)-tb(x)):0)||String(x.st.name).localeCompare(String(y.st.name)));
  if(one){const out=[];a.forEach(x=>{const w=out[out.length-1];if(w&&Math.abs(w.v-x.v)<=1e-9){w.hid.push(x)}else out.push({...x,hid:[]})});
    out.forEach((x,i)=>{x.rank=i+1;x.tiedV=x.hid.length>0});return out.filter(x=>x.rank<=N)}
  let rank=0,prev=null;a.forEach((x,i)=>{const same=prev!==null&&Math.abs(x.v-prev)<=1e-9;if(!same){rank=i+1;prev=x.v}
    x.tiedV=same||(a[i+1]&&Math.abs(a[i+1].v-x.v)<=1e-9);x.rank=rank});
  return a.filter(x=>x.rank<=N);
}

/* ---------- rankings ---------- */
function renderRankings(c){
  const tc=$("#tabc");
  if(!c.sections.length){tc.innerHTML=`<div class="empty"><p>Add a section first.</p></div>`;return}
  if(!c.sections.find(s=>"sec:"+s.id===view.rkScope)&&view.rkScope!=="all")view.rkScope="sec:"+(curSection(c)?.id||c.sections[0].id);
  if(view.rkBasis!=="overall"&&!c.tasks.find(t=>t.id===view.rkBasis))view.rkBasis="overall";
  const N=+view.rkN||10,all=view.rkScope==="all";
  const secs=all?c.sections:c.sections.filter(s=>"sec:"+s.id===view.rkScope);
  const t=c.tasks.find(x=>x.id===view.rkBasis);
  const E=[],notGiven=[];
  secs.forEach(sec=>{
    const A=activeOf(sec);
    const exact=st=>{const r=calc(c,st);return r.bad?null:r.complete?r.acc:r.curAvg};
    if(t){const T=num(t.total);let any=0;A.forEach(st=>{const v=scoreOf(t,st);if(v===null)return;any++;E.push({st,sec,v,T,pct:v/T*100,tr:trans(v,T),tb:exact(st)})});if(!any&&!isGiven(sec,t))notGiven.push(sec.name)}
    else A.forEach(st=>{const r=calc(c,st);if(r.bad)return;if(r.complete)E.push({st,sec,v:r.final,lbl:"Final",eq:r.eq,tb:r.acc});else if(r.curAvg!==null)E.push({st,sec,v:r.curAvg,lbl:"Current avg",eq:equiv(gRound(r.curAvg)),tb:r.curAvg})});
  });
  const one=view.rkTie==="one",tbWhy=t?"overall grade":"unrounded grade";
  const top=rankList(E,true,N,one),bot=rankList(E,false,N,one);
  const MID=(()=>{const a=rankList(E,true,Infinity,one),n=a.length;if(!n)return{list:[],n:0};
    const vs=E.map(x=>x.v).sort((x,y)=>y-x),m=vs.length,med=m%2?vs[(m-1)/2]:(vs[m/2-1]+vs[m/2])/2;
    const k=Math.min(N,n),s0=Math.max(0,Math.floor((n-k)/2));
    const list=a.slice(s0,s0+k).map(x=>({...x,isMed:m%2===1&&Math.abs(x.v-med)<=1e-9}));return{list,n,m,med,from:s0+1,to:s0+k}})();
  const mid=MID.list;
  const head=`<tr><th>Rank</th><th class="l">SR-Code</th><th class="l">Name</th>${all?"<th>Section</th>":""}${t?"<th>Score</th><th>% of points</th><th>Transmuted</th>":"<th>Grade</th><th>Equiv.</th><th>Based on</th>"}</tr>`;
  const row=x=>`<tr><td class="num"><b>${x.rank}</b></td><td class="l num" style="white-space:nowrap">${esc(x.st.sr)}</td><td class="l">${esc(x.st.name)}</td>${all?`<td>${esc(x.sec.name)}</td>`:""}${t?`<td class="num">${pc(x.v)} / ${x.T}</td><td class="num">${fmt(x.pct,0)}%</td><td class="num">${fmt(x.tr)}</td>`:`<td class="num">${x.lbl==="Final"?x.v+"%":fmt(x.v)}</td><td class="num">${x.eq}</td><td class="sm">${x.lbl}</td>`}</tr>`;
  const tied=list=>{const m={};list.forEach(x=>m[x.rank]=(m[x.rank]||0)+1);return m};
  const medTxt=v=>t?`${pc(Math.round(v*100)/100)}/${t.total}`:fmt(v);
  const tbl=(title,list,kind,sub)=>{const top=kind==="top",tc2=tied(list);return`<div class="card rkcard ${kind}"><h2>${title}</h2>${sub?`<p class="sm rksub">${sub}</p>`:""}${list.length?`<div class="rklist">${list.map(x=>{const pct=t?x.pct:Math.max(0,Math.min(100,trInv(x.v)*100));
    return`<div class="rkrow${x.isMed?" med":""}"><span class="rkb ${top&&x.rank===1?"r1":top&&x.rank<=3?"r3":kind==="mid"?"rm":""}">${x.rank}</span><div class="rkn"><b>${esc(x.st.name)}</b><div class="sm num">${esc(x.st.sr)}${all?" · "+esc(x.sec.name):""}${one?(x.tiedV?` · <span class="rktb" title="Also ${t?"scored":"got"} ${esc(t?`${pc(x.v)}/${x.T}`:String(x.lbl==="Final"?x.v:fmt(x.v)))}, not shown: ${esc(x.hid.map(h=>h.st.name+(all?` (${h.sec.name})`:"")).join("; "))}. Picked by ${tbWhy}, then name.">+${x.hid.length} tied, not shown</span>`:""):tc2[x.rank]>1?" · tied":""}${!t&&x.lbl!=="Final"?" · current average":""}${x.isMed?" · <b>median</b>":""}</div></div>
      <b class="num rkv">${t?`${pc(x.v)}/${x.T}`:`${x.lbl==="Final"?x.v:fmt(x.v)} · ${x.eq}`}</b><div class="ibar"><span style="width:${pct}%;background:${top?"var(--pass)":kind==="mid"?"#2f6f8f":"var(--fail)"}"></span></div></div>`}).join("")}</div>`:`<p class="hint">No scores yet.</p>`}</div>`};
  tc.innerHTML=`<div class="card"><div class="rkctl">
      <label class="f">Scope<select id="rkScope">${c.sections.map(s=>`<option value="sec:${s.id}" ${view.rkScope==="sec:"+s.id?"selected":""}>${esc(s.name)}</option>`).join("")}<option value="all" ${all?"selected":""}>All sections</option></select></label>
      <label class="f">Basis<select id="rkBasis"><option value="overall" ${!t?"selected":""}>Overall grade</option>${c.tasks.map(x=>`<option value="${x.id}" ${t&&t.id===x.id?"selected":""}>${esc(taskLabel(c,x))}</option>`).join("")}</select></label>
      <div class="f">Show<div class="seg" role="group" aria-label="How many">${[5,10,15,20].map(n=>`<button data-rkn="${n}" class="${n===N?"on":""}" aria-pressed="${n===N}">${n}</button>`).join("")}</div></div>
      <div class="f">Ties<div class="seg" role="group" aria-label="Ties">${[["all","Show all"],["one","Pick one"]].map(([k,l])=>`<button data-rktie="${k}" class="${(one?"one":"all")===k?"on":""}" aria-pressed="${(one?"one":"all")===k}">${l}</button>`).join("")}</div></div>
      <span class="grow"></span><button id="rkCsv">Export CSV</button></div>
    <p class="hint">${E.length} student${E.length===1?"":"s"} ranked. Blank scores and dropped students are left out; a typed 0 counts. ${one?`Ties: one student per ${t?"score":"grade"}${all?", across all sections":""}. When students share a ${t?"score":"grade"}, only one is listed, picked by ${t?"overall grade (exact average)":"grade before rounding"}, then by name; hover "+ tied, not shown" to see the others. Each list shows ${N} different ${t?"scores":"grades"}.`:`Tied students share a rank, so a list can be longer than ${N}.`}${t?"":" Overall uses the final grade when all scores are complete, and the current average of scored tasks until then."}${E.length&&(one?MID.n:E.length)<3*N?` <b>There are fewer than ${3*N} ${one?`different ${t?"scores":"grades"}`:"students"}, so the Top, Middle and Bottom lists overlap.</b>`:""} Middle ranks count from the top, like Top.${notGiven.length?` Not yet given in: ${esc(notGiven.join(", "))}.`:""}</p></div>
    <div class="rk3">${tbl(`Top ${N}`,top,"top","Rank 1 = highest")}${tbl(`Middle ${N}`,mid,"mid",MID.n?`Ranks ${mid[0].rank}–${mid[mid.length-1].rank} of ${MID.n}${one?` ${t?"scores":"grades"}`:""} · median ${medTxt(MID.med)}`:"")}${tbl(`Bottom ${N}`,bot,"bot","Rank 1 = lowest")}</div>`;
  $("#rkScope").onchange=e=>{view.rkScope=e.target.value;saveView();renderRankings(c)};
  $("#rkBasis").onchange=e=>{view.rkBasis=e.target.value;saveView();renderRankings(c)};
  tc.querySelectorAll("[data-rkn]").forEach(b=>b.onclick=()=>{view.rkN=+b.dataset.rkn;saveView();renderRankings(c)});
  tc.querySelectorAll("[data-rktie]").forEach(b=>b.onclick=()=>{view.rkTie=b.dataset.rktie;saveView();renderRankings(c)});
  $("#rkCsv").onclick=()=>{
    const h=["List","Rank","SR-Code","Name",...(all?["Section"]:[]),...(t?["Score","Total","% of points","Transmuted"]:["Grade","Equivalent","Based on"]),...(one?["Same score, not shown"]:[])];
    const rr=(L,x)=>[L,x.rank,x.st.sr,x.st.name,...(all?[x.sec.name]:[]),...(t?[pc(x.v),x.T,fmt(x.pct,2),fmt(x.tr)]:[x.lbl==="Final"?x.v:fmt(x.v),x.eq,x.lbl]),...(one?[(x.hid||[]).map(h=>h.st.name+(all?` (${h.sec.name})`:"")).join("; ")]:[])];
    downloadCSV([h,...top.map(x=>rr(`Top ${N}`,x)),...mid.map(x=>rr(`Middle ${N}`,x)),...bot.map(x=>rr(`Bottom ${N}`,x))],`${c.code||"course"}_${all?"all-sections":secs[0].name}_${t?taskLabel(c,t):"overall"}_rankings`);
  };
}
function downloadCSV(rows,name){
  const csv="﻿"+rows.map(r=>r.map(csvCell).join(",")).join("\r\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  a.download=String(name).replace(/[^\w-]+/g,"_")+".csv";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
