/* ---------- seat plan templates ---------- */
const SEAT_PH=[
  {token:"COURSE CODE – COURSE NAME",label:"Course",key:"code",val:V=>[V.code,V.title].filter(Boolean).join(" – ")},
  {token:"COURSE CODE - COURSE NAME",label:"Course",key:"code",val:V=>[V.code,V.title].filter(Boolean).join(" – ")},
  {token:"COURSE CODE",label:"Course code",key:"code",val:V=>V.code},
  {token:"COURSE NAME",label:"Course title",key:"title",val:V=>V.title},
  {token:"COURSE TITLE",label:"Course title",key:"title",val:V=>V.title},
  {token:"SECTION",label:"Section",key:"section",val:V=>V.section},
  {token:"YEAR LEVEL / SECTION",label:"Section",key:"section",val:V=>V.section},
  {token:"FACILITATOR NAME",label:"Facilitator",key:"instructor",val:V=>(V.instructor||"").toUpperCase()},
  {token:"INSTRUCTOR NAME",label:"Instructor",key:"instructor",val:V=>(V.instructor||"").toUpperCase()},
  {token:"SCHEDULE",label:"Schedule",key:"schedule",val:V=>V.schedule},
  {token:"COLLEGE",label:"College",key:"college",val:V=>V.college}
];
function analyzeSeatPlan(doc){
  const body=wAll(doc,"body")[0];if(!body)return null;
  let grid=null;
  wAll(body,"tbl").forEach(tbl=>{const rows=wKids(tbl,"tr");if(rows.length<2)return;const cells=rows.flatMap(r=>wKids(r,"tc"));if(cells.length<8)return;
    if(cells.some(tc=>wText(tc).trim()))return;const n=rows.length*wKids(rows[0],"tc").length;if(!grid||n>grid.n)grid={tbl,rows,n}});
  if(!grid)return null;
  const widths=wKids(grid.rows[0],"tc").map(tc=>+(wAll(tc,"tcW")[0]?.getAttributeNS(W_NS,"w")||0));
  const med=[...widths].sort((a,b)=>a-b)[Math.floor(widths.length/2)]||0;
  const seatCols=widths.map((w,i)=>[w,i]).filter(([w])=>!med||w>med*0.4).map(([,i])=>i);
  if(seatCols.length<2)return null;
  const ph=[];const seen=new Set();
  wAll(body,"p").forEach(p=>{const t=wText(p).trim();const m=SEAT_PH.find(x=>x.token===t);if(m&&!seen.has(m.label)){seen.add(m.label);ph.push(m)}});
  const fields={};ph.forEach(m=>fields[m.key]=true);
  return{kind:"seat",tbl:grid.tbl,seatRows:grid.rows,seatCols,ph,fields,examDates:[],colIdx:{section:undefined},sigP:null,rows:grid.rows,title:"Seat plan"};
}
function fillSeatPlan(doc,A,V){
  /* placeholders: a paragraph whose whole text is a token (text boxes appear twice in Word files, so every match is filled) */
  wAll(doc,"p").forEach(p=>{const t=wText(p).trim();const m=SEAT_PH.find(x=>x.token===t);if(!m)return;const v=m.val(V);if(!v)return;
    const ts=wAll(p,"t");ts.forEach((x,i)=>{x.textContent=i===0?v:""});if(ts[0])ts[0].setAttributeNS("http://www.w3.org/XML/1998/namespace","xml:space","preserve")});
  const rows=[...A.seatRows];
  const trH=r=>{const h=wAll(r,"trHeight")[0];return h?+h.getAttributeNS(W_NS,"val"):900};
  const total=rows.reduce((a,r)=>a+trH(r),0),orig=rows.length;
  while(rows.length*A.seatCols.length<V.students.length){const last=rows[rows.length-1],cl=last.cloneNode(true);last.parentNode.insertBefore(cl,last.nextSibling);rows.push(cl)}
  if(rows.length>orig){const h=Math.max(560,Math.floor(total/rows.length));rows.forEach(r=>{let pr=wKids(r,"trPr")[0];if(!pr){pr=doc.createElementNS(W_NS,"w:trPr");r.insertBefore(pr,r.firstChild)}let th=wKids(pr,"trHeight")[0];if(!th){th=doc.createElementNS(W_NS,"w:trHeight");pr.appendChild(th)}th.setAttributeNS(W_NS,"w:val",String(h))})}
  const mkRun=(text,bold)=>{const r=doc.createElementNS(W_NS,"w:r"),rp=doc.createElementNS(W_NS,"w:rPr");if(bold)rp.appendChild(doc.createElementNS(W_NS,"w:b"));["sz","szCs"].forEach(n=>{const e=doc.createElementNS(W_NS,"w:"+n);e.setAttributeNS(W_NS,"w:val","16");rp.appendChild(e)});r.appendChild(rp);
    const t=doc.createElementNS(W_NS,"w:t");t.setAttributeNS("http://www.w3.org/XML/1998/namespace","xml:space","preserve");t.textContent=text;r.appendChild(t);return r};
  let k=0;
  const order=V.seatOrder==="top"?rows:[...rows].reverse();
  /* S-pattern: the first row runs left to right, the next right to left, and so on */
  order.forEach((r,ri)=>{const cs=wKids(r,"tc");(ri%2?[...A.seatCols].reverse():A.seatCols).forEach(ci=>{const tc=cs[ci];if(!tc)return;let p=wKids(tc,"p")[0];if(!p){p=doc.createElementNS(W_NS,"w:p");tc.appendChild(p)}
    wKids(p,"r").forEach(x=>p.removeChild(x));
    const st=V.students[k++];if(!st)return;
    const i=st.name.indexOf(","),sur=i>=0?st.name.slice(0,i).trim():st.name.trim(),giv=i>=0?st.name.slice(i+1).trim():"";
    p.appendChild(mkRun(sur,true));
    if(giv){const br=doc.createElementNS(W_NS,"w:r");br.appendChild(doc.createElementNS(W_NS,"w:br"));p.appendChild(br);p.appendChild(mkRun(giv,false))}
  })});
}
