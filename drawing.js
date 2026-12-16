const violet='#633de9',bad='#b3334e',gray='#a5aec5',mint='#087858',ink='#20203b';
function svgFrame(w,h,title,contents) {
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}" xmlns="http://www.w3.org/2000/svg">
    <title>${title}</title>${contents}</svg>`;
}
function label(x,y,str,size=16,color=ink,weight=700) {
  return `<text fill="${color}" font-size="${size}" font-weight="${weight}" x="${x}" y="${y}" text-anchor="middle" dy=".34em">${str}</text>`;
}
function arrowtip(x,y,angle,color,size) {
  return `<path d="M0 0 L-${size} -${size*.51} L-${size} ${size*.51}Z" transform="translate(${x} ${y}) rotate(${angle})" fill="${color}"/>`;
}

// All positions are stored as fractions so the graph resizes with its container.
const layouts = [
  [],
  [[.5,.5]],
  [[.19,.5],[.81,.5]],
  [[.14,.73],[.5,.16],[.86,.73]],
  [[.13,.5],[.5,.135],[.5,.865],[.87,.5]],
  [[.11,.5],[.4,.14],[.4,.86],[.63,.5],[.89,.5]],
  [[.10,.5],[.35,.145],[.35,.855],[.65,.145],[.65,.855],[.90,.5]]
];
let positions = new Map();
function layout(g) {
  positions = new Map();
  const names = [...g.vertices];
  if (mode === "query" && g.start !== g.end) {
    names.splice(names.indexOf(g.start),1); names.unshift(g.start);
    names.splice(names.indexOf(g.end),1); names.push(g.end);
  }
  const n = names.length;
  const loop = g.edges.some(e => e.from === e.to);
  names.forEach((v,i) => {
    const angle = Math.PI + 2*Math.PI*i/n;
    const [x,y] = layouts[n]?.[i] || [.5+.41*Math.cos(angle),.5+.38*Math.sin(angle)];
    positions.set(v, { x, y: loop ? .16+.77*y : y });
  });
}
function geometry(w,h) {
  const n = positions.size;
  const r = Math.min(w < 480 ? 21 : 29, h*.089,
    n > 7 ? Math.max(11,Math.min(w,h)*.94/n) : 32);
  const clamp = (x,min,max) => Math.max(min, Math.min(max,x));
  const xy = new Map([...positions].map(([name,p]) => [name, {
    x:clamp(p.x*w,r+9,w-r-9), y:clamp(p.y*h,r+10,h-r-10)
  }]));
  return { xy, r };
}
function highlighted() {
  if (mode === "query") {
    if (!run) return {nodes:[], edges:[], badEdges:[], current:null};
    const selected = run.edges.slice(0,step);
    return { nodes:run.nodes.slice(0,step+1), current:run.nodes[step],
      edges:selected.map(e=>e.id), badEdges:selected.filter((_,i)=>run.states[i+1]===trap).map(e=>e.id) };
  }
  if(data.graph.algorithm==="plain")return { nodes:[],edges:[],badEdges:[],current:null };
  const g = data.graph, rows = data.steps.slice(0,step);
  const done = step===data.steps.length;
  const current = step ? rows[step-1].node : g.algorithm==="mst" ? null : g.start;
  const ids = rows.filter(s => s.keep!==false && s.edge!==undefined).map(s=>s.edge);
  const nodes = g.algorithm==="mst" ? ids.flatMap(i=>[g.edges[i].from,g.edges[i].to]) : [g.start,...rows.map(s=>s.node)];
  const last = rows[step-1];
  return {
    nodes: done && data.success ? data.path : nodes, current:done&&g.algorithm==="mst"?null:current,
    edges:done ? data.selected : ids, badEdges:!done && last?.keep===false ? [last.edge] : []
  };
}
function network(w,h) {
  const g=data.graph, active=highlighted(), {xy,r}=geometry(w,h);
  const small=w<480, tip=small?9:12;
  const grouped=new Map(), occupied=[];
  const lines=[], tags=[], points=[];
  for(const e of g.edges){
    const key=[e.from,e.to].sort().join(":");
    if(!grouped.has(key)) grouped.set(key,[]);
    grouped.get(key).push(e.id);
  }
  for(const {x,y} of xy.values()) occupied.push({x,y,hw:r+4,hh:r+4});
  for(const e of g.edges){
    const a=xy.get(e.from), b=xy.get(e.to);
    const status=active.badEdges.includes(e.id)?"bad":active.edges.includes(e.id)?"taken":"other";
    const color=status==="bad"?bad:status==="taken"?violet:gray;
    const group=grouped.get([e.from,e.to].sort().join(":"));
    const index=group.indexOf(e.id), directed=g.directed!==false;
    const dx=b.x-a.x, dy=b.y-a.y, length=Math.hypot(dx,dy)||1;
    const bend=(index-(group.length-1)/2)*(small?46:62)*(e.from>e.to?-1:1);
    const cx=(a.x+b.x)/2-dy/length*bend,cy=(a.y+b.y)/2+dx/length*bend;
    let d, marker="", candidates=[];
    if(e.from===e.to){
      const lift=(a.y<h*.5?1:-1);
      const size=Math.min((small?52:69)+index*23,h*.38);
      const base=a.y+lift*r*.75, far=a.y+lift*size*1.35;
      d=`M${a.x-r*.67} ${base} C${a.x-size} ${far}, ${a.x+size} ${far}, ${a.x+r*.67} ${base}`;
      if(directed)marker=arrowtip(a.x+r*.67,base,-lift*125,color,tip);
      candidates.push([a.x,a.y+lift*(size+4)]);
    } else {
      const angleA=Math.atan2(cy-a.y,cx-a.x), angleB=Math.atan2(b.y-cy,b.x-cx);
      const gap=r+2+(directed?tip*.85:0);
      d=`M${a.x+r*Math.cos(angleA)} ${a.y+r*Math.sin(angleA)} Q${cx} ${cy} ${b.x-gap*Math.cos(angleB)} ${b.y-gap*Math.sin(angleB)}`;
      if(directed)marker=arrowtip(b.x-(r+2)*Math.cos(angleB),b.y-(r+2)*Math.sin(angleB),angleB*180/Math.PI,color,tip);
      for(const offset of [0,16,-16,29,-29])for(const f of [.5,.38,.62,.28,.72]){
        const point=(start,c,end)=>(1-f)**2*start+2*(1-f)*f*c+f*f*end;
        candidates.push([point(a.x,cx,b.x)-offset*dy/length,point(a.y,cy,b.y)+offset*dx/length]);
      }
    }
    const pathIndex=mode==="query"?data.paths.findIndex(p=>p.edges.includes(e)):-1;
    const action=pathIndex<0?'':`data-route="${pathIndex}"`;
    const desc=`#${e.id+1} · ${e.from} ${directed?"→":"—"} ${e.to} · ${e.label}`;
    lines.push(`<g class="${status}" ${action}><title>${desc}</title><path class="edgeLine" d="${d}"/>${marker}</g>`);
    const f=small||g.edges.length>16?12:15;
    const text=e.label.length>(small?8:13)?e.label.slice(0,small?7:12)+"…":e.label;
    const bw=Math.max(small?23:29,text.length*f*.59+(small?10:18)),bh=small?22:28;
    const [x,y]=candidates.find(([x,y])=>x>bw/2&&x<w-bw/2&&y>bh/2&&y<h-bh/2&&
      !occupied.some(p=>Math.abs(x-p.x)<bw/2+p.hw+2&&Math.abs(y-p.y)<bh/2+p.hh+2)) || candidates[0];
    occupied.push({x,y,hw:bw/2,hh:bh/2});
    tags.push(`<g class="${status} ${action?'clickable':''}" ${action}><title>${desc}</title>
      <rect class="edgeBox" x="${x-bw/2}" y="${y-bh/2}" width="${bw}" height="${bh}" rx="8"/>
      <text x="${x}" y="${y}" dy=".34em" text-anchor="middle" class="edgeLabel" style="font-size:${f}px">${text}</text></g>`);
  }
  g.vertices.forEach((v,i)=>{
    const {x,y}=xy.get(v),on=active.nodes.includes(v),now=v===active.current;
    const fail=now&&mode==="query"&&run?.states[step]===trap;
    const text=v.length>4?v.slice(0,3)+"…":v;
    const fontSize=Math.max(11,Math.min(24,r*.91,r*2.37/text.length));
    points.push(`<g class="vertex" data-node="${i}"><title>${v}</title>
      ${now?`<circle cx="${x}" cy="${y}" r="${r+7}" fill="${fail?bad:violet}" opacity=".16"/>`:""}
      <circle class="node ${on?"on":""} ${now?"now":""} ${fail?"fail":""}" cx="${x}" cy="${y}" r="${r}"/>
      <text x="${x}" y="${y}" dy=".34em" text-anchor="middle" class="nodeLabel ${on?"on":""}" style="font-size:${fontSize}px">${text}</text>
    </g>`);
  });
  return svgFrame(w,h,g.edges.map(e=>[e.from,e.to,e.label].join(" ")).join(", ") || g.vertices.join(", "), lines.join("")+tags.join("")+points.join(""));
}

function binaryChart(w,h){
  const stay=run.targetBit==='1'?'0':'1';
  const small=w<480, mid=h*.57, a=w*.255, b=w*.745,r=Math.min(w*.088,h*.129,43);
  const current=run?.states[step],last=run?.symbols[step-1],prev=run?.states[step-1];
  const size=small?10:13, curveY=Math.max(35,h*.207);
  let pic='';
  for(const [x,dir,name,title] of [[a,-1,'qE','Even'],[b,1,'qO','Odd']]){
    const isEven=name==='qE',active=current===name,changed=prev===name&&last===stay;
    const color=changed?violet:'#8994ae',off=r*.66,top=mid-r*.79,loop=mid-2.9*r;
    pic+=`<path d="M${x-off} ${top} C${x-2*r} ${loop},${x+2*r} ${loop},${x+off+3} ${top-6}" stroke-width="${changed?3.3:2.1}" fill="none" stroke="${color}"/>${arrowtip(x+off,top,-236,color,size)}
       ${label(x,loop-3,stay,small?15:18,changed?violet:'#646b84')}
       ${active?`<circle cx="${x}" cy="${mid}" r="${r+10}" fill="#e7e2ff"/>`:''}
       <circle cx="${x}" cy="${mid}" r="${r}" fill="${active?violet:'#fff'}" stroke="${active?violet:'#8d95ad'}" stroke-width="2.4"/>
       ${name===run.accepting?`<circle cx="${x}" cy="${mid}" r="${r-5}" fill="none" stroke="${active?'#fff':'#8d95ad'}" stroke-width="1.8"/>`:''}
       ${label(x,mid,name,small?17:23,active?'#fff':ink)}
       ${label(x,mid+r+23,title,small?14:16,active?violet:'#555e7b')}`;
    const sign=isEven?1:-1,end=isEven?b:a;
    const xx=x+sign*r*.94,yy=mid-sign*r*.43,xx2=end-sign*r*.94;
    const reading=last===run.targetBit&&prev===name;
    const c=reading?violet:'#8994ae';
    const angle=Math.atan2(sign*curveY,(xx2-xx)/2)*180/Math.PI;
    pic+=`<path d="M${xx} ${yy} Q${w/2} ${yy-sign*curveY} ${xx2-sign*4} ${yy-sign*2}" stroke="${c}" stroke-width="${reading?3.4:2.1}" fill="none"/>${arrowtip(xx2,yy,angle,c,size)}
    ${label(w*.5,yy-sign*(curveY/2+18),run.targetBit,small?15:18,reading?violet:'#535d76')}`;
  }
  pic+=`<path d="M${a-r-32} ${mid}h24" stroke="#727e98" stroke-width="2"/>${arrowtip(a-r-3,mid,0,'#727e98',size)}`;
  return svgFrame(w,h,run.accepting+" · "+word(run.states),pic);
}

function timeChart(w,h) {
  const small=w<500, {start:a,end:b,deadline}=run;
  const m=small?20:46, top=studio.axis(Math.max(1,deadline,b)*1.22);
  const X=v=>m+(w-2*m)*v/top;
  const y=h*.5,thickness=small?22:32;
  const at=step>=(run.reversed?2:1), bt=step>=(run.reversed?1:2);
  const x0=X(a),x1=X(deadline);
  let pic=`<line x1="${m}" x2="${w-m}" y1="${y}" y2="${y}" stroke="#c1c8dc" stroke-width="3"/>
    <rect x="${x0-1}" width="${x1-x0+2}" y="${y-thickness/2}" height="${thickness}" fill="#daf7e9" stroke="#62bd9d" rx="5"/>
    <path d="M${x1} ${y-24}v48" stroke="#16946e" stroke-width="2" stroke-dasharray="4 3"/>`;
  for(let i=0;i<=10;i++){
    const value=i*top/10;
    pic+=`<path d="M${X(value)} ${y-4}v8" stroke="#7c87a2" stroke-width="1.5"/>`;
  }
  function event(x,side,title,col,value) {
    const cy=y+side*h*.275, half=small?72:87,cx=Math.max(half+2,Math.min(w-half-2,x));
    return `<g data-clock="${title}"><path d="M${x} ${y}V${cy-side*17}" stroke="${col}" stroke-width="2.2"/>
     <circle cx="${x}" cy="${y}" r="7" fill="${col}" stroke="white" stroke-width="2"/>
     <rect x="${cx-half}" y="${cy-17}" width="${2*half}" height="34" rx="9" fill="white" stroke="${col}"/>
     ${label(cx,cy,title+' · '+value+' s',small?12:14,col)}</g>`;
  }
  pic+=event(X(a),-1,'detect',at?violet:'#6d7690',a);
  pic+=event(X(b),1,'notify',bt?(run.accept?mint:bad):'#6d7690',b);
  pic+=`<g data-clock="limit"><rect x="${x1-14}" y="${y-21}" width="28" height="42" rx="9" fill="${mint}"/>${label(x1,y,"↔",18,"white")}</g>`;
  pic+=label(w/2,small?13:22,`Window ${a}–${deadline} s`,small?13:17,mint);
  return svgFrame(w,h,`Detect ${a}, notify ${b}, limit ${run.limit} s`,pic);
}

function diagram(){
  if(studio.active()){studio.paint();return;}
  if(!$("diagram") || !data || mode==="size")return;
  const el=$("diagram"), width=el.clientWidth-parseFloat(getComputedStyle(el).paddingLeft)*2;
  if(width<100)return;
  const probe=el.querySelector("svg")||document.createElementNS("http://www.w3.org/2000/svg","svg");
  if(!probe.parentNode) el.replaceChildren(probe);
  const w=Math.round(width), h=Math.round(probe.getBoundingClientRect().height);
  el.innerHTML=(mode==="binary"?binaryChart:mode==="timed"?timeChart:network)(w,h);
}

// Drag nodes in either graph without altering the input or the algorithm.
let moving=null;
document.addEventListener("pointerdown",e=>{
  const node=e.target.closest("[data-node]");
  if(studio.active() || !node || !data?.graph || e.button!==0)return;
  const rect=node.closest("svg").getBoundingClientRect();
  moving={id:e.pointerId, key:data.graph.vertices[Number(node.dataset.node)], rect};
  $("diagram").setPointerCapture(e.pointerId);
  e.preventDefault();
});
document.addEventListener("pointermove",e=>{
  if(!moving || e.pointerId!==moving.id)return;
  const {key,rect}=moving;
  const clamp=x=>Math.max(0,Math.min(1,x));
  positions.set(key,{x:clamp((e.clientX-rect.left)/rect.width),y:clamp((e.clientY-rect.top)/rect.height)});
  diagram();
});
for(const name of ["pointerup","pointercancel","lostpointercapture"]) {
  document.addEventListener(name,()=>{ moving=null; });
}

// Export a 2× PNG with the current positions and highlighted route.
function saveGraph() {
  const original=$("diagram").querySelector("svg");
  if(!original)return;
  const svg=original.cloneNode(true);
  const src=original.querySelectorAll("*"), dest=svg.querySelectorAll("*");
  src.forEach((el,i)=>{
    const style=getComputedStyle(el);
    for(const p of ["fill","stroke","stroke-width","stroke-linecap","stroke-dasharray","font-size","font-weight","opacity"]) {
      const v=style.getPropertyValue(p);
      if(v)dest[i].style.setProperty(p,v);
    }
    if(el.tagName==="text")dest[i].style.fontFamily="Arial, sans-serif";
  });
  const {width,height}=original.viewBox.baseVal;
  svg.setAttribute("width",String(width*2));svg.setAttribute("height",String(height*2));
  const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:"image/svg+xml;charset=utf-8"}));
  const image=new Image();
  image.onload=()=>{
    const canvas=document.createElement("canvas");
    canvas.width=width*2; canvas.height=height*2;
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0);
    URL.revokeObjectURL(url);
    canvas.toBlob(blob=>{if(blob)download(blob,"PathLab-graph.png");},"image/png");
  };
  image.onerror=()=>{URL.revokeObjectURL(url);alert("Unable to save this diagram.");};
  image.src=url;
}

