"use strict";

// Interface and diagrams. The four algorithms are in automata.js.
const $ = (id)=>document.getElementById(id);
const icons={
  size:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 8h8M8 12h1m6 0h1m-8 4h1m6 0h1"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  paths:'<path d="M5 10V7a2 2 0 0 1 2-2h3M14 5h3a2 2 0 0 1 2 2v3M19 14v3a2 2 0 0 1-2 2h-3M10 19H7a2 2 0 0 1-2-2v-3"/><circle cx="5" cy="12" r="2.35"/><circle cx="12" cy="5" r="2.35"/><circle cx="19" cy="12" r="2.35"/><circle cx="12" cy="19" r="2.35"/>',
  graph:'<path d="m7 9 5-3m4 2 2 7M6 13l3 4m4 1 3-1"/><circle cx="5" cy="11" r="2.7"/><circle cx="15" cy="5" r="2.7"/><circle cx="18.5" cy="17" r="2.7"/><circle cx="10" cy="19.5" r="2.3"/>',
  binary:'<rect x="3" y="3" width="6.2" height="8" rx="2"/><path d="M14 4h2.5v7m-2 0h4M5 15h2v6m-2 0h4"/><rect x="14" y="15" width="6" height="6" rx="2"/>',
  timer:'<circle cx="12" cy="14" r="8"/><path d="M10 2h4m-2 4V2m0 12 3-4m3-2 2-2"/>',
  book:'<path d="M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1Zm0 0v14"/>',
  expand:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  collapse:'<path d="M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5"/>',
  tune:'<path d="M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11"/><circle cx="11" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  play:'<path d="m7 5 11 7-11 7Z" fill="currentColor" />',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  step:'<path d="m5 5 10 7-10 7ZM19 5v14"/>',
  reset:'<path d="M4 4v6h6M4 10a8 8 0 1 1 .8 6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  trace:'<circle cx="5" cy="12" r="3"/><circle cx="19" cy="12" r="3"/><path d="M8 12h8"/>',
  yes:'<circle cx="12" cy="12" r="10.5" fill="currentColor" stroke="none"/><path d="m7.5 12 3 3 6-6" stroke="white" stroke-width="2.3"/>',
  no:'<circle cx="12" cy="12" r="10.5" fill="currentColor" stroke="none"/><path d="m9 9 6 6m0-6-6 6" stroke="white" stroke-width="2.3"/>',
  wait:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  save:'<path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4M12 3v12m-5-5 5 5 5-5"/>'
};
const icon=name=>`<svg class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;

// Interface state. Drafts are separate so changing tabs preserves your inputs.
const pages=["builder","query","binary","timed","size"];
const values=Object.fromEntries(pages.map(key=>[key,{...SETTINGS[key]}]));
let mode=pages.includes(SETTINGS.firstTab)?SETTINGS.firstTab:"builder";
let run, data, step=0, route=0, timer=null, standalone="", tableTab=0;
const word=seq=>seq.join(" → ");
const number=x=>Number(x).toLocaleString("en-US");
const escapeText=x=>String(x).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const item=(arr)=>arr[pages.indexOf(mode)];
const tabNames=["Graph builder","Path queries","Binary DFA","Timed automata","Product size"];
const title=()=>item(["Graph builder","Path query explorer",
 "Binary string checker","Notification deadline","Product graph calculator"]);
const subtitle=()=>item([
 "Enter your own nodes and edges, then compare algorithms on the same graph.",
 "Find directed paths whose edge labels match your pattern.",
 "Choose a parity rule and trace the input one bit at a time.",
 "Test event order and elapsed time against a deadline.",
 "Enter the graph size and DFA state count to calculate the search bounds."
]);
const algorithmName=a=>({
 plain:"Draw only",
 shortest:"Shortest path · Dijkstra",
 bfs:"Breadth-first search · BFS",
 dfs:"Depth-first search · DFS",
 mst:"Minimum spanning tree · Kruskal"
})[a];
const buttons=()=>item(["Draw graph","Check paths","Check string","Check time","Calculate"]);
function field(id,name,placeholder="",inputmode="text"){
  return `<div class="field"><label for="${id}">${name}</label>
  <input id="${id}" name="${id}" type="text" autocomplete="off" spellcheck="false" inputmode="${inputmode}" placeholder="${placeholder}"></div>`;
}
function select(id,name,options){
  return `<div class="field"><label for="${id}">${name}</label><div class="select"><select name="${id}" id="${id}">${options.map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select>${icon("down")}</div></div>`;
}
function examples(items){
  return `<div class="chips">${items.map(([key,name])=>`<button type="button" data-example="${key}">${name}</button>`).join("")}</div>`;
}
function fields(){
  const ends=`<div class="pair" id="endpoints">${field("start","Start",mode==="builder"?"First node":"S")}${field("end","Target",mode==="builder"?"Last node":"T")}</div>`;
  const edges=`<div class="field edgefield">
   <div class="formline"><label for="edges">Edges</label><span class="minor">${mode==="builder"?"From   To   Weight":"From   Label   To"}</span></div>
   <textarea id="edges" name="edges" rows="${mode==="builder"?6:4}" spellcheck="false" placeholder="${mode==="builder"?"1 2 4":"S follow A"}"></textarea>
   <small>${mode==="builder"?"One edge per line. Omit the weight to use 1.":"One labeled edge per line, e.g. A knows B."}</small></div>`;
  if(mode==="builder")return `
   <div class="field"><div class="formline"><label for="nodes">Nodes</label>
    <button type="button" class="textbtn" data-example="clear">Clear</button></div>
    <input type="text" id="nodes" name="nodes" placeholder="Count or names, e.g. 5 or A B C" autocomplete="off">
    <small>Enter 1–20 or names like A B C. Blank uses the edges.</small>
   </div>${edges}
   <div class="switch" role="group" aria-label="Edge direction">
    <button type="button" data-dir="undirected">Undirected</button>
    <button type="button" data-dir="directed">Directed</button>
   </div>
   ${select("algorithm","Algorithm",["plain","shortest","bfs","dfs","mst"].map(a=>[a,algorithmName(a)]))}
   ${ends}`;
  if(mode==="query")return `${edges}${ends}
   ${field("query","Required pattern","follow · message")}
   <small>Use spaces or · for sequence, | for choice, + or * to repeat.</small>
   ${field("path","Specific path (optional)","S A T")}
   ${examples([["original","Example"],["visit","Change B–T"],["or","Allow both"],["cycle","Cycle"]])}`;
  if(mode==="binary")return `
   ${select("rule","Accept strings with",[["even1","Even number of 1s"],["odd1","Odd number of 1s"],["even0","Even number of 0s"],["odd0","Odd number of 0s"]])}
   ${field("bits","Binary input","ε","numeric")}
   <small>Enter up to 64 bits. An empty field means ε.</small>
   ${examples(["1010","1101","1001","ε"].map(v=>[v,v]))}
   <div class="caption-box">The start state qE represents zero matches. The double circle marks the accepting state.</div>`;
  if(mode==="timed")return `
   ${field("detect","Detect time (s)","2","decimal")}
   ${field("notify","Notify time (s)","6","decimal")}
   ${field("limit","Time limit (s)","5","decimal")}
   <small>Use up to three decimal places. Both endpoints are included.</small>
   ${examples([["on","On time"],["at","At limit"],["late","Too late"],["reverse","Reversed"]])}`;
  return `${field("n","Vertices (n)","4","numeric")}
    ${field("m","Directed edges (m)","4","numeric")}
    ${field("k","DFA states (k)","4","numeric")}
    ${examples([["original","Example"],["fromgraph","Use my graph"]])}
    <div class="minor">Include the rejecting sink in k for a complete DFA. Undirected links count once in each direction.</div>`;
}
function shell(){
  pause();
  const chartTitle=item(["Weighted graph","Labeled graph","State diagram","Event timeline","Product graph bounds"]);
  const ico=item(["graph","paths","binary","timer","size"]);
  $("app").innerHTML=`<header><div class="wrap">
    <div class="brand"><div class="brand-mark"><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path stroke="#fff" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4" d="M6 20 15 6 26 18 15 26 6 20Z M6 20 26 18"/><g fill="#fff"><circle cx="6" cy="20" r="3.7"/><circle cx="15" cy="6" r="3.7"/><circle cx="26" cy="18" r="3.7"/><circle cx="15" cy="26" r="2.7"/></g></svg></div>PathLab</div>
    <nav aria-label="Simulations">${pages.map((name,i)=>`<button data-mode="${name}" aria-pressed="${mode===name}">${icon(["graph","paths","binary","timer","size"][i])}${tabNames[i]}</button>`).join("")}</nav>
    <div class="bar-actions"><button id="showNotes" class="outline">${icon("book")}Class notes</button></div>
  </div></header>
  <main class="wrap" data-page="${mode}">
    <div class="intro"><div><h1>${title()}</h1><p>${subtitle()}</p></div>
    ${mode==="builder"?`<div class="introActions"><button class="outline" data-example="original">${icon("reset")}Example</button><button class="outline" data-example="random">${icon("graph")}New graph</button></div>`:""}</div>
    <div id="workspace">
      <section class="panel board" aria-label="${chartTitle}">
        <div class="display">
          <div class="canvas-title">
            <h2>${icon(ico)}${chartTitle}</h2>
            <div class="tools">
             <span class="legend" id="legend"></span>
             <button class="outline" id="png" ${mode==="size"?"hidden":""} aria-label="Save as PNG">${icon("save")} PNG</button>
             <button class="square outline" id="zoom" ${document.fullscreenEnabled?"":"hidden"}></button>
            </div>
          </div>
          <div id="diagram"></div>
          <div id="hint"></div>
        </div>
        <div id="samples" hidden></div>
        <div class="trace" id="traceRow"><div class="trace-head">${icon("trace")}<span id="traceLabel"></span></div><div id="trace-body"></div></div>
        <div class="toolbar" id="toolbar">
          <button class="primary" id="play"></button>
          <button class="outline" id="advance">${icon("step")}Step</button>
          <button id="reset" aria-label="Reset">${icon("reset")}<span class="word">Reset</span></button>
          <div class="readout"><span id="counter"></span><div class="meter" id="progress" aria-hidden="true"></div></div>
        </div>
      </section>
      <form class="panel settings" id="inputs" novalidate>
        <h2>${icon("tune")}${item(["Graph inputs","Query inputs","String settings","Event times","Your values"])}</h2>
        <div class="fields">${fields()}</div>
        <button class="primary" id="check" type="submit">${icon("check")}${buttons()}</button>
        <div id="verdict" role="status" aria-live="polite"></div>
      </form>
    </div>
    <section class="panel" id="details" hidden></section>
  </main>`;
  updateZoom(); if(studio.mount())return; fill();calculate(true); studio.after();
}

function updateZoom(){
  const b=$('zoom');
  if(!b)return;
  b.innerHTML=icon(document.fullscreenElement?'collapse':'expand');
  b.title=document.fullscreenElement?'Exit full screen':'Full screen';
  b.setAttribute('aria-label',b.title);
}


// Form handling, validation and example generators.
function fill(){
  for(const [key,value] of Object.entries(values[mode])){
    const el=$("inputs").elements.namedItem(key);
    if(el)el.value=value;
  }
  directions();
}
function directions(){
  if(mode!=="builder")return;
  const v=values.builder;
  document.querySelectorAll("[data-dir]").forEach(b=>b.setAttribute("aria-pressed",String(v.direction===b.dataset.dir)));
  $("endpoints").hidden=["plain","mst"].includes(v.algorithm);
  $("end").parentElement.hidden=v.algorithm!=="shortest";
  $("endpoints").classList.toggle("one",v.algorithm!=="shortest");
}
function message(type,caption,description){
  $("verdict").className="verdict "+type;
  $("verdict").innerHTML=`<div class="verdict-title">${icon(type)}${escapeText(caption)}</div><p>${escapeText(description)}</p>`;
}
function cancelOutput(){
  pause();data=null;run=null;
  $("toolbar").hidden=$("traceRow").hidden=$("samples").hidden=$("details").hidden=true;
  $("png").disabled=true;$("legend").textContent=""; $("hint").textContent="";
  $("diagram").innerHTML=`<div class="empty">${icon("tune")}Enter your values and press <b>${buttons()}</b></div>`;
}
function failure(err,focus){
  if(!(err instanceof InputError))throw err;
  cancelOutput();
  message("no","Check the input",err.message);
  const target=$(err.field);
  if(target){target.setAttribute("aria-invalid","true");if(focus)target.focus({preventScroll:true});}
}
function calculate(resetLayout=false,manual=false){
  pause();
  const v=values[mode],old=data?.graph;
  $("inputs").querySelectorAll("[aria-invalid]").forEach(e=>e.removeAttribute("aria-invalid"));
  try{
    if(mode==="builder") data=builderRun(v);
    if(mode==="query") data=graphRun(v);
    if(mode==="binary") data=parityRun(v.bits,v.rule);
    if(mode==="timed") data=clockRun(v.detect,v.notify,v.limit);
    if(mode==="size") data=sizeRun(v.n,v.m,v.k);
    if(data.graph&&(resetLayout||!old||old.vertices.join(",")!==data.graph.vertices.join(",")))layout(data.graph);
    route=0;tableTab=0;setRun();
    if(manual){
      if(window.matchMedia("(max-width:870px)").matches)document.querySelector(".board").scrollIntoView({block:"start"});
      if(!matchMedia("(prefers-reduced-motion: reduce)").matches)$("verdict").animate([{opacity:.45},{opacity:1}],{duration:260});
    }
  }catch(err){failure(err,manual);}
}
function setRun(){
  run=mode==="query"?data.paths[route]:data;
  step=total(); updateSamples();refresh();detail();
}
function total(){
  return mode==="builder"?data?.steps?.length||0:run?.symbols?.length||0;
}
function updateSamples(){
  const el=$("samples"); el.hidden=mode!=="query"||!data.paths.length;
  if(el.hidden)return;
  el.innerHTML=`<div class="minor">Shortest matches · ${data.search.shortestCount} &nbsp; Select a trace</div><div class="chips">${data.paths.map((p,i)=>{
    const sequence=p.nodes.length>6?p.nodes.slice(0,3).concat("…",p.nodes.slice(-1)):p.nodes;
    const edges=p.edges.map(e=>"#"+(e.id+1)).join(" ");
    const dup=data.paths.some((x,j)=>i!==j&&x.nodes.join(" ")===p.nodes.join(" "));
    return `<button data-route="${i}" aria-pressed="${i===route}" title="${edges}"><span class="${p.accept?'ok':'wrong'}">${p.accept?'✓':'×'}</span>${word(sequence)}${dup?" · "+edges:""}</button>`;
  }).join("")}</div>`;
}
function randomGraph(){
  const v=values.builder;
  const raw=digits(v.nodes);
  const count=raw?Number(raw):6;
  const useNames=raw&&!/^\d+$/.test(raw);
  if(!useNames&&(!Number.isInteger(count)||count<1||count>20)){
    invalid("nodes","Choose 1–20 nodes for a new graph.");
  }
  const names=useNames?splitValues(raw):Array.from({length:count},(_,i)=>String(i+1));
  if(!names.length||names.length>20||new Set(names).size!==names.length||names.some(s=>!wordToken.test(s)||s.length>16)){
    invalid("nodes","Choose up to 20 distinct node names.");
  }
  const edges=[],used=new Set(),n=names.length;
  function add(i,j){
    if(i===j||used.has(i+":"+j))return;
    used.add(i+":"+j); edges.push(`${names[i]} ${names[j]} ${1+Math.floor(Math.random()*9)}`);
  }
  // A chain guarantees at least one route from the first node to the last.
  for(let i=0;i<n-1;i++)add(i,i+1);
  const pairs=[];
  for(let i=0;i<n;i++)for(let j=i+2;j<n;j++)pairs.push([i,j]);
  const extra=Math.min(pairs.length,Math.ceil(n*.48));
  for(let i=0;i<extra;i++)add(...pairs.splice(Math.floor(Math.random()*pairs.length),1)[0]);
  Object.assign(v,{nodes:raw||"6",edges:edges.join("\n"),start:names[0],end:names[n-1]});
}
function preset(key){
  try{
    if(mode==="builder"){
      if(key==="random")randomGraph();
      if(key==="original")values.builder={...SETTINGS.builder};
      if(key==="clear"){
        Object.assign(values.builder,{nodes:"",edges:"",start:"",end:""});fill();cancelOutput();
        message("wait","Ready","Add nodes and enter an edge on each line.");
        $("nodes").focus();return;
      }
    }else if(mode==="query"){
      const v=values.query={...SETTINGS.query};
      if(["visit","or"].includes(key))v.edges=v.edges.replace("B message T","B visit T");
      if(key==="or")v.query="follow (message | visit)";
      if(key==="cycle")Object.assign(v,{edges:"S follow A\nA follow B\nB follow A\nB message T",query:"follow+ message"});
    }else if(mode==="binary"){
      values.binary.bits=key==="ε"?"":key;
    }else if(mode==="timed"){
      const [detect,notify,limit]=({on:[2,6,5],at:[2,7,5],late:[2,8,5],reverse:[5,2,5]})[key];
      values.timed={detect,notify,limit};
    }else{
      if(key==="original")values.size={n:4,m:4,k:4};
      else{
        let g;
        try{g=readWeighted(values.builder);}catch(_){
          invalid("","First complete the inputs in Graph builder.");
        }
        values.size.n=g.vertices.length;
        values.size.m=[...g.adj.values()].reduce((sum,row)=>sum+row.length,0);
      }
    }
    fill();calculate(true);
  }catch(err){failure(err,true);}
}
function summary(){
  const done=step===total();
  const yes="Accepted",no="Rejected";
  const ready="Ready",progress="In progress";
  if(mode==="builder"){
    const {graph:g,steps,success,path,terms,sum}=data;
    const a=g.algorithm, s=steps[step-1];
    if(a==="plain")return message("yes","Graph ready",
      `${g.vertices.length} nodes and ${g.edges.length} edges. Choose an algorithm to explore this graph.`);
    if(!done){
      if(!s)return message("wait",ready,a==="mst"?"Consider edges from the lowest weight up.":`Start at ${g.start}.`);
      if(a==="shortest")return message("wait",`${s.node} · ${s.distance}`,s.updates.join(", ")||"No shorter distance found.");
      if(a==="mst")return message("wait",s.keep?"Edge added":"Cycle skipped","Total weight = "+s.cost);
      return message("wait","Visiting "+s.node,(a==="bfs"?"Queue":"Stack")+" · "+(s.active.join(", ")||"∅"));
    }
    if(a==="shortest"){
      if(!success)return message("no","No path",`${g.end} cannot be reached from ${g.start}.`);
      return message("yes","Minimum cost · "+sum,
        path.length===1?"The source equals the target. No edge is needed.":terms.length===1?"One edge with weight "+sum:terms.join(" + ")+" = "+sum);
    }
    if(a==="mst")return message(success?"yes":"wait","Total weight · "+sum,
      success?`${terms.length} edges connect all ${g.vertices.length} nodes.`:
        `Disconnected graph. The minimum forest has ${data.components} components.`);
    return message("yes","Visited · "+path.length+" / "+g.vertices.length,
       data.unseen.length?"Unreachable nodes · "+data.unseen.join(", "):"Every node is reachable from "+g.start);
  }
  if(mode==="size"){
    return message("yes","Calculated","These are upper bounds. Only reachable pairs need to be explored.");
  }
  if(!run)return message("no","No path","The target cannot be reached along these directed edges.");
  const state=run.states[step];
  const heading=done?(run.accept?yes:no):(step?progress:ready);
  const type=done?(run.accept?"yes":"no"):"wait";
  let text;
  if(mode==="binary"){
    const count=run.counts[step];
    text=`Bit ${run.targetBit} appears ${count} time${count===1?"":"s"}. ${count} is ${count%2?"odd":"even"}, so the state is ${state}.`;
  }else if(mode==="timed"){
    if(!step)text="Wait for the detect event.";
    else if(run.reversed)text="Notify happened before detect. The event order fails.";
    else if(step===1)text=`Reset the clock to 0 at ${run.start} s.`;
    else text=`${run.end} − ${run.start} = ${run.delay} s ${run.accept?"≤":">"} ${run.limit} s. `+
      (run.delay===run.limit?"The boundary is included.":run.accept?"On time.":"The notification is late.");
  }else{
    const i=run.states.indexOf(trap);
    if(state===trap)text=`Reading “${run.symbols[i-1]}” at step ${i} enters q⊥. This path fails.`;
    else if(!done)text=`At ${run.nodes[step]} in state ${state}.`;
    else text=run.accept?`The path ends at ${run.nodes[step]} in accepting state ${state}.`:`The path ends in ${state} before the pattern is complete.`;
  }
  message(type,heading,text);
}


function trace(){
  if(mode==="builder"){
    const a=data.graph.algorithm, done=step===total();
    if(a==="mst")return data.steps.slice(0,step).filter(s=>s.keep).map(s=>{
      const e=data.graph.edges[s.edge];return e.from+"–"+e.to;
    }).join(" · ")||"∅";
    if(a==="shortest"&&done&&!data.success)return "∅";
    return word(done?data.path:data.steps.slice(0,step).map(s=>s.node))||data.graph.start;
  }
  if(!run)return "∅";
  if(mode==="binary"){
    if(!run.symbols.length)return "ε · qE";
    return `<div class="tape">${run.symbols.map((s,i)=>`<button data-index="${i+1}" aria-label="Step ${i+1}, ${s}" class="bit ${step>i?"read":""} ${step===i+1?"active":""}">${s}</button>`).join("")}</div>`;
  }
  const left=Math.max(0,Math.min(step-1,run.states.length-3));
  const right=Math.min(run.states.length,left+3);
  return `<div class="states">${left?"…":""}${run.states.slice(left,right).map((s,j)=>{
    const i=j+left,seen=i<=step,final=mode==="query"?run.finals[i]:i===2&&run.accept;
    const status=seen?(s===trap?"trap":"used"):"";
    const symbol=run.symbols[i-1]||"";
    return `${j?`<div class="link ${status}"><span title="${symbol}">${symbol}</span></div>`:""}<span class="state ${status} ${step===i?"current":""} ${final?"final":""}">${s}</span>`;
  }).join("")}${right<run.states.length?"…":""}</div>`;
}
function sizeResults(){
  const {n,m,k,vertices,edges,work}=data;
  const rows=[
    ["Product vertices","n × k",`${number(n)} × ${number(k)}`,vertices],
    ["Product edges","k × m",`${number(k)} × ${number(m)}`,edges],
    ["Search expression","k(n + m)",`${number(k)} × (${number(n)} + ${number(m)})`,work]
  ];
  $("diagram").innerHTML=`<div class="formulae">${rows.map(([name,formula,sub,result])=>`<div><div class="formline"><b>${name}</b><span>${formula}</span></div><p>${sub} = <strong>${number(result)}</strong></p></div>`).join("")}</div>`;
}
function refresh(){
  if(!data)return;
  const n=total(),done=step===n,a=data.graph?.algorithm;
  $("toolbar").hidden=mode==="size"||!run||a==="plain";
  $("traceRow").hidden=mode==="size"||!run||a==="plain";
  $("png").disabled=false;
  $("legend").textContent=data.graph?`${data.graph.vertices.length} nodes · ${data.graph.edges.length} edges`:"";
  $("hint").textContent=data.graph?"Drag nodes to rearrange the graph.":
    mode==="binary"?"Read 1 bit per step. Select a bit to jump to it.":
    mode==="size"?"The search expression estimates how work grows with the input size.":"";
  if(mode==="timed")$("hint").textContent="Drag detect, notify or the green deadline. The window includes both ends.";
  if(mode==="size")sizeResults();
  else{
    diagram();
    $("traceLabel").textContent=item([a==="mst"?"Tree edges":a==="shortest"&&done?"Shortest path":"Visit order","DFA trace","Input tape","State trace"]);
    $("trace-body").innerHTML=trace();
    ["play","advance","reset"].forEach(id=>$(id).disabled=!n);
    $("play").innerHTML=icon(timer?"pause":"play")+(timer?"Pause":done&&n?"Replay":"Play");
    $("counter").textContent=`Step ${step} of ${n}`;
    const segments=Math.min(10,n);
    $("progress").innerHTML=Array.from({length:segments},(_,i)=>`<i class="${i<step*segments/n?"done":""}"></i>`).join("");
  }
  summary();
  document.querySelectorAll("#details tr[data-step]").forEach(tr=>tr.classList.toggle("current",Number(tr.dataset.step)===step));
}
function table(headers,rows,offset=null){
  return `<div class="scroll"><table><thead><tr>${headers.map(s=>`<th scope="col">${escapeText(s)}</th>`).join("")}</tr></thead><tbody>
    ${rows.map((row,i)=>`<tr ${offset===null?"":`data-step="${i+offset}" class="${i+offset===step?"current":""}"`}>${row.map(s=>`<td>${escapeText(s)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function detail(){
  const g=data.graph;
  const nth="Step",node="Node",state="State",action="Action";
  let body="",caption="",tabs=["Step by step"];
  if(g){
    tabs=mode==="query"?["Path trace","Product search","Edges"]:
      ["Step by step","Adjacency matrix","Edges"];
  }
  if(g&&tableTab===2){
    body=table(["#","From","To",mode==="builder"?"Weight":"Label"],g.edges.map(e=>[e.id+1,e.from,e.to,e.label]));
  }else if(mode==="builder"){
    const a=g.algorithm;
    if(a==="plain")tabs[0]="Node degrees";
    if(a==="plain"&&tableTab===0){
      const degree=(v,key)=>g.edges.filter(e=>e[key]===v).length;
      body=table(g.directed?[node,"In-degree","Out-degree"]:[node,"Degree"],
        g.vertices.map(v=>g.directed?[v,degree(v,"to"),degree(v,"from")]:[v,degree(v,"from")+degree(v,"to")]));
      caption="Degrees count edges, independent of their weights.";
    }else if(tableTab===1){
      const matrix=adjacencyMatrix(g);
      body=table(["From / To",...g.vertices],matrix.map((row,i)=>[g.vertices[i],...row]));
      caption="Cells show edge weights. A dash means no edge. Parallel edges share a cell.";
    }else if(a==="shortest"){
      body=table([nth,node,"Final cost","Improved distances"],data.steps.map((s,i)=>[i+1,s.node,s.distance,s.updates.join(" · ")||"—"]),1);
      caption="Dijkstra fixes the lowest known cost at each step. The selected route appears when the target is reached.";
    }else if(a==="mst"){
      body=table([nth,"Edge","Weight",action,"Running total"],data.steps.map((s,i)=>{
        const e=g.edges[s.edge];return [i+1,e.from+" – "+e.to,e.label,s.keep?"Add":"Skip cycle",s.cost];
      }),1);
      caption="Kruskal considers lighter edges first and skips any edge that would close a cycle.";
    }else{
      body=table([nth,node,"Depth",a==="bfs"?"Queue after expansion":"Call stack"],
        data.steps.map((s,i)=>[i+1,s.node,s.depth,s.active.join(", ")||"∅"]),1);
      caption="Neighbors follow edge input order. Edge weights do not affect this traversal.";
    }
  }else if(mode==="query"){
    if(tableTab===1){
      body=table(["Depth","Product state","Shortest ways to pair","Final state"],
        data.search.rows.map(s=>[s.depth,`(${s.node}, ${s.state})`,s.ways,s.final?"Yes":"No"]));
      caption="Each reachable non-trap pair is shown once. The count includes every shortest matching walk to the chosen target. Up to 12 sample walks are displayed above.";
    }else if(run){
      body=table([nth,"Edge",action,node,"Product state"],run.states.map((s,i)=>[i,i?"#"+(run.edges[i-1].id+1):"—",i?run.symbols[i-1]:"Start",run.nodes[i],`(${run.nodes[i]}, ${s})`]),0);
      caption="Each arrow contributes one label. The path must finish at the target in an accepting state.";
    }else caption="No directed route to this target. See Product search for reachable pairs.";
  }else if(mode==="binary"){
    body=table([nth,"Read","Count of "+run.targetBit,state,"Accepting state"],run.states.map((s,i)=>[i,run.symbols[i-1]||"ε",run.counts[i],s,s===run.accepting?"Yes":"No"]),0);
    caption="The verdict uses the state after the final bit.";
  }else if(mode==="timed"){
    body=table([nth,"Event","Time (s)",state],run.states.map((s,i)=>[i,run.symbols[i-1]||"—",run.times[i-1]??"—",s]),0);
    caption="The rule requires detect first, then notify with 0 ≤ elapsed time ≤ limit. Equal timestamps use detect first.";
  }else{
    tabs=["How to read these bounds"];
    body=table(["Quantity","Bound","Meaning"],[
      ["Time","O(k(n + m))","Single-source walk reachability with constant-time transitions."],
      ["Visited memory","O(nk)","At most one record per node and state pair."],
      ["Stored transitions","O(km)","If all product edges are stored."]
    ]);
  }
  $("details").hidden=false;
  $("details").innerHTML=`<div class="subtabs">${tabs.length===1?`<h2>${tabs[0]}</h2>`:tabs.map((title,i)=>`<button data-table="${i}" aria-pressed="${i===tableTab}">${title}</button>`).join("")}</div>
    ${caption?`<p class="minor">${caption}</p>`:""}${body}`;
}


function openNotes(){
  pause();refresh();
  const instructions=item([
    "Use a count such as 5 for nodes 1 through 5, or enter names like A B C. Each line gives two nodes and an optional weight. For example, A B 3 connects A and B at cost 3. Use 0 to 1,000,000 with up to three decimal places. You can enter 20 nodes and 40 edges. New graph makes a random example using your nodes.",
    "Each row is from, label, to. Enter S follow A on one line and A message T on the next. Check follow · message. Try follow+ (message | visit) to allow repeated follows and a choice. The query uses walks, so nodes and edges can repeat. For parallel edges, enter a path by row numbers like #1 #2.",
    "qE means an even count and qO means an odd count. The selected bit switches the state. The other bit leaves it unchanged. The DFA accepts only if it finishes in the double circle.",
    "Subtract the detection time from the notification time. Check 0 ≤ delay ≤ limit. A negative difference signals the wrong event order. Compare 2, 6, 5 with 2, 8, 5.",
    "Pair each of n vertices with each of k automaton states. Each of m directed edges generates up to k transitions. The example has three visible states and a rejecting sink, so k is 4 for the complete DFA."
  ]);
  const speech=item([
    "I entered the nodes and edge weights to build this graph. Dijkstra finds a route with the lowest total cost. BFS visits the graph level by level, and DFS explores one branch at a time. On an undirected graph, Kruskal connects the components using the lightest available edges that avoid cycles.",
    "The graph describes which moves are possible. An automaton reads the labels on those moves. Two different walks can reach the same node in the same accepting state.",
    "The machine starts in the even state because the count is zero. Each occurrence of the selected bit switches the state. The final state tells us whether the input satisfies the rule.",
    "The clock resets when detection occurs. I can change the notification time to see exactly when the rule starts rejecting late notifications.",
    "Each product state combines one graph node with one automaton state. The product size gives an upper bound on what a search might have to explore."
  ]);
  $("notes").innerHTML=`<div class="section-head"><h2 id="noteTitle">${icon("book")}${title()}</h2><button id="closeNotes" class="square" aria-label="Close">${icon("close")}</button></div>
    <p>${instructions}</p><h3>Try in class</h3>
    <p>${item(["Change one weight and draw again. Does the shortest route change?",
      "Change B message T to B visit T. Compare the two paths.",
      "Try 1010 and 1101 with even parity for bit 1.",
      "Try detect 2, notify 7, limit 5. The boundary is included.",
      "Double k and see which quantities double."])}</p>
    <h3>Sample presentation script</h3><div class="caption-box" lang="en">${speech}</div>
    <button class="outline" id="download">${icon("save")}Download offline demo</button>`;
  $("notes").showModal();$("notes").scrollTop=0;
}

function download(blob,name){
  const anchor=document.createElement("a");
  const url=blob?URL.createObjectURL(blob):"offline/PathLab.html";
  anchor.href=url;anchor.download=name;document.body.appendChild(anchor);
  anchor.click();anchor.remove();
  if(blob)setTimeout(()=>URL.revokeObjectURL(url),10000);
}
function pause(){
  if(timer!==null)clearInterval(timer);
  timer=null;
}
function play(){
  if(timer!==null){pause();refresh();return;}
  if(!total())return;
  if(step>=total())step=0;
  timer=setInterval(()=>{
    step++;
    if(step>=total())pause();
    refresh();
  },total()>12?540:1150);
  refresh();
}
document.addEventListener("submit",e=>{
  if(e.target.id!=="inputs")return;
  e.preventDefault();calculate(false,true);
});
document.addEventListener("input",e=>{
  const el=e.target;
  if(el.form?.id!=="inputs"||!el.name)return;
  values[mode][el.name]=el.value;
  directions();calculate();
});
document.addEventListener("click",e=>{
  const button=e.target.closest("button,[data-route]");
  if(!button||button.disabled||button.type==="submit"&&button.form)return;
  const d=button.dataset;
  if(d.mode){studio.leave();mode=d.mode;shell();return;}
  if(d.dir){
    values.builder.direction=d.dir;
    if(d.dir==="directed"&&values.builder.algorithm==="mst")values.builder.algorithm="shortest";
    fill();calculate();return;
  }
  if(d.example){preset(d.example);return;}
  if(d.route!==undefined&&mode==="query"){
    pause();route=Number(d.route);setRun();return;
  }
  if(d.index){pause();step=Number(d.index);refresh();return;}
  if(d.table){tableTab=Number(d.table);detail();return;}
  switch(button.id){
    case "play":play();break;
    case "advance":pause();step=step===total()?1:step+1;refresh();break;
    case "reset":pause();step=0;refresh();break;
    case "zoom":
      if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
      else document.documentElement.requestFullscreen().catch(()=>{$("zoom").hidden=true;});
      break;
    case "png":saveGraph();break;
    case "showNotes":openNotes();break;
    case "closeNotes":$("notes").close();break;
    case "download":download(standalone?new Blob([standalone],{type:"text/html;charset=utf-8"}):null,"PathLab.html");break;
  }
});
document.addEventListener("visibilitychange",()=>{if(document.hidden)studio.stop();if(document.hidden&&timer){pause();refresh();}});
document.addEventListener("fullscreenchange",updateZoom);
window.addEventListener("resize",diagram);
document.addEventListener("DOMContentLoaded",()=>{
  if($("engine")&&$("design")){
    const doc=document.implementation.createHTMLDocument("");
    doc.documentElement.lang="en";
    doc.head.replaceChildren(...[...document.head.querySelectorAll('meta[name="viewport"],meta[charset],title,link[rel="icon"],#design')].map(n=>n.cloneNode(true)));
    doc.body.append(...["app","notes","engine"].map(id=>$(id).cloneNode(true)));
    standalone="<!doctype html>\n"+doc.documentElement.outerHTML;
  }
  shell();document.fonts.ready.then(diagram);
});

