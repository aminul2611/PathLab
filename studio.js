"use strict";
// A shared document for direct drawing, the transition table and tracing.
// Names are unique. Edges are [source, target, label]. Coordinates are fractions.
const studio=(()=>{
 const esc=escapeText;
 let view='',kind='',tool='',src='',drag=null,clock=null,interval=null,path=null,cursor=0;
 const docs={}, undo={}, redo={}, savedLayout={}, times=[], drafts={};
 const blank=()=>({v:[],e:[],start:'',end:'',final:[],abc:['a','b'],str:'abab',directed:true});
 const sample=()=>({...blank(),v:[['q0',.17,.71],['q1',.5,.28],['q2',.83,.71]],start:'q0',final:['q2'],
 e:[['q0','q1','a'],['q0','q0','b'],['q1','q1','a'],['q1','q2','b'],['q2','q1','a'],['q2','q0','b']]});
 const isT=()=>kind==='timed',isD=()=>kind==='dfa'||isT(), isQ=()=>kind==='query', active=()=>!!view;
 const doc=()=>docs[kind], names=()=>doc().v.map(v=>v[0]);
 const clone=x=>JSON.parse(JSON.stringify(x));
 const button=(id,name,cls='',extra='')=>`<button type="button" class="${cls}" data-act="${id}" ${extra}>${name}</button>`;
 const input=(id,name,value,help='')=>`<div class="field"><label for="${id}">${name}</label><input autocomplete="off" id="${id}" value="${esc(value)}" spellcheck="false">${help?'<small>'+help+'</small>':''}</div>`;
 const options=(arr,val)=>arr.map(n=>`<option value="${esc(n)}" ${val===n?'selected':''}>${esc(n||'—')}</option>`).join('');
 const drop=(id,name,arr,val)=>`<div class="field"><label for="${id}">${name}</label><select id="${id}">${options(arr,val)}</select></div>`;
 function stop(){clearInterval(interval);interval=null}
 function leave(){stop();view='';drag=null;src='';path=null;clock=null}
 function restore(){
   const layout=savedLayout[mode];
   if(layout&&data?.graph&&data.graph.vertices.every(n=>layout.has(n))){
     positions=new Map(data.graph.vertices.map(n=>[n,{...layout.get(n)}]));diagram();
   }
 }
 function fromGraph(k){
   try{
     const g=k==='query'?readGraph(values.query):readWeighted(values.builder);
     const v=g.vertices.map((n,i)=>{
       const p=(mode===k?positions:savedLayout[k])?.get(n);
       const a=2*Math.PI*i/g.vertices.length;
       return [n,p?.x??layouts[g.vertices.length]?.[i]?.[0]??(.5-.37*Math.cos(a)),p?.y??layouts[g.vertices.length]?.[i]?.[1]??(.5-.37*Math.sin(a))];
     });
     return {...blank(),v,e:g.edges.map(o=>[o.from,o.to,o.label]),start:g.adj.has(g.start)?g.start:v[0][0],end:g.adj.has(g.end)?g.end:v.at(-1)[0],directed:g.directed!==false};
   }catch{return {...blank(),directed:k==='query'||values.builder.direction==='directed'}}
 }
 function open(next,k){
   if(!next){leave();shell();return}
   if(!docs[k]||k!=='dfa'&&k!=='timed'&&drafts[k]!==JSON.stringify(values[k])){
     docs[k]=k==='timed'?timedExample():k==='dfa'?(next==='custom'?sample():blank()):fromGraph(k);
     undo[k]=[];redo[k]=[];drafts[k]=JSON.stringify(values[k]);
   }
   if(k!=='dfa'&&mode===k&&data?.graph&&!view){
     for(const p of docs[k].v){const old=positions.get(p[0]);if(old){p[1]=old.x;p[2]=old.y}}
   }
   stop();kind=k;view=next;tool=doc().v.length?'move':'add';src='';path=null;drag=null;shell();
 }
 function tabs(){
   const list=mode==='timed'?[['basic','Timeline'],['timedDraw','Draw timed automaton']]:mode==='binary'?[['basic','Basic DFA'],['custom','Custom DFA'],['draw','Draw DFA']]:
    mode==='size'?[['basic','Calculate'],['network','Draw graph'],['draw','Draw DFA']]:
    [['basic','Inputs'],['network',isQueryMode()?'Draw paths':'Draw graph']];
   return '<div class="stTabs">'+list.map(([id,name])=>button(id,name,'',`aria-pressed="${(view||'basic')===id}"`)).join('')+'</div>';
 }
 function isQueryMode(){return mode==='query'}
 function mount(){
   const intro=document.querySelector('.intro');
   if(mode==='timed'&&!active()){
     intro.insertAdjacentHTML('beforeend','<div class="stLine">'+tabs()+button('timeUndo',icon('reset')+'Undo drag','outline',times.length?'':'disabled')+'</div>');return false
   }
   if(!active()){
     (intro.querySelector('.introActions')||intro).insertAdjacentHTML('afterbegin',tabs());return false
   }
   data=run=null;
   const main=document.querySelector('main');main.classList.add('studio');
   intro.innerHTML=`<div><h1>${isT()?'Timed automaton':isD()?(view==='draw'?'Draw DFA':'Custom DFA'):isQ()?'Draw paths':'Draw graph'}</h1><p>${isT()?'Draw transitions with time limits, then test a sequence of events.':isD()?'Draw states or fill in the table. Both views share your work.':'Place nodes, connect them and run your own example.'}</p></div>${tabs()}`;
   document.querySelector('.canvas-title h2').innerHTML=icon('graph')+(isD()?'State diagram':'Drawing board');
   document.querySelector('.canvas-title').insertAdjacentHTML('afterend','<div class="stTools"></div>');
   $('inputs').outerHTML='<aside class="panel settings" id="stSide"></aside>';
   $('png').hidden=false;$('details').hidden=false;
   $('traceRow').hidden=$('toolbar').hidden=!isD();
   $('traceLabel').textContent='Input tape';
   for(const id of ['play','advance','reset'])$(id).id='st'+id;
   const el=$('diagram');
   el.onpointerdown=down;el.onpointermove=move;el.onpointerup=up;el.onpointercancel=cancel;
   main.insertAdjacentHTML('beforeend','<dialog id="stDialog"></dialog>');
   render();return true
 }
 function after(){
   if(mode==='builder'||mode==='query')restore();
   if(mode==='size')$('inputs').querySelector('.fields').insertAdjacentHTML('beforeend',button('combine','Use my graph × DFA','outline stCombine'));
 }
 const commands=()=>({
   move:['Move','Drag a node to move it. Select an arrow to edit its label.'],
   add:[isD()?'Add state':'Add node','Click any empty space to place a new circle.'],
   edge:[isD()?'Transition':'Add edge',src?'From '+src+' → choose a destination. Select it again for a loop.':'Click the source, then the destination. You can also drag between them.'],
   loop:['Self-loop','Choose a circle for a self-loop.'],
   start:['Start','Select the start circle.'],
   end:[isD()?'Final':'Target',isD()?'Click to add or remove a double ring. Multiple final states are allowed.':'Choose a destination.'],
   edit:['Edit','Choose a node or an edge label to rename it.'],
   delete:['Delete','Choose a node or arrow to delete it. Undo restores it.']
 });
 const pics={move:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',add:'M4 12h16M12 4v16',edge:'M3 19 20 5M10 5h10v10',loop:'M17 18a9 9 0 1 1 3-8M15 8l5 3 2-6',start:'M3 12h15m-6-6 6 6-6 6M21 5v14',end:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',edit:'M4 16 17 3l4 4-13 13-5 1zM14 6l4 4',delete:'M3 6h18M9 3h6M6 6l1 15h10l1-15M10 10v7M14 10v7'};
 function tools(){
   const lines=commands();
   document.querySelector('.stTools').innerHTML=Object.entries(lines).map(([id,[title]])=>button(id,`<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${pics[id]}"/></svg>`+title,'',`aria-pressed="${id===tool}"`)).join('')+
     button('undo',icon('reset')+'Undo','',undo[kind].length?'':'disabled')+button('redo','Redo','',redo[kind].length?'':'disabled')+button('clear','Clear');
   $('hint').textContent=lines[tool][1]
 }
 function side(){
   const d=doc(),ns=names();
   const selectEnds='<div class="pair">'+drop('stStart','Start',ns,d.start)+(isD()?'<div><small>Final states</small><div class="stGroup">'+ns.map((n,i)=>button('final',n,'',`data-i="${i}" aria-pressed="${d.final.includes(n)}"`)).join('')+'</div></div>':drop('stEnd','Target',ns,d.end))+'</div>';
   const apply=button('apply',mode==='size'?'Use in product size':isQ()?'Check paths':'Use graph & run','primary');
   $('stSide').innerHTML=isT()?timedSide(selectEnds):isD()?
    `<h2>Machine settings${button('sample','Example · ends in ab','outline')}</h2>
     ${input('abc','Alphabet',d.abc.join(' '),'Separate symbols with spaces, e.g. 0 1 2.')}
     ${input('states','States',ns.join(' '),'Enter names or a count from 1 to 16.')}
     <div class="stLine">${button('generate','Generate DFA','outline')}${button('grid','Transition table ↓','outline')}</div>
     ${ns.length?selectEnds:''}
     ${input('stWord','Input string',d.str,'Empty = ε · Up to 64 symbols')}
     <div id="stMsg" role="alert"></div>
     ${button('test',icon('check')+'Check string','primary')}
     <div id="verdict" role="status"></div>${mode==='size'?apply:''}`:
    `<h2>${icon('tune')}Drawing settings</h2>
     ${isQ()?input('stPattern','Required pattern',d.pattern??values.query.query,'Example: follow message'):drop('stDir','Direction',['Directed','Undirected'],d.directed?'Directed':'Undirected')}
     ${ns.length?selectEnds:''}
     ${isQ()?input('stPath','Specific path (optional)',d.walk??values.query.path):mode==='builder'?drop('stAlgo','Algorithm',[],null):''}
     <div class="caption-box">The first node is the start. Pick Target to change the destination. Select an edge label to edit it.</div>
     <div id="stMsg" role="alert"></div>${apply}
     <div class="stLine">${button('layout','Auto layout','outline')}${button('grid','Edge list ↓','outline')}</div>`;
   if($('stAlgo'))$('stAlgo').innerHTML=['plain','shortest','bfs','dfs','mst'].map(a=>`<option value="${a}" ${a===(d.algo??values.builder.algorithm)?'selected':''}>${algorithmName(a)}</option>`).join('');
 }
 function grid(){
   const d=doc(),ns=names();
   $('details').innerHTML=isT()?timedGrid():(isD()?`<div class="stLine"><h2>Transition table <span>δ</span></h2>${button('layout','Auto layout','outline')}</div>
   <small>Each cell gives one destination. Orange cells are missing. → start · ◎ final</small>
   <div class="scroll stGrid"><table><thead><tr><th>State</th>${d.abc.map(c=>'<th>'+c+'</th>').join('')}</tr></thead><tbody>${ns.map((n,i)=>'<tr><td>'+(d.start===n?'→ ':'')+(d.final.includes(n)?'◎ ':'')+n+'</td>'+d.abc.map((c,j)=>{
    const val=dest(n,c)||'';
    return `<td><select data-row="${i}" data-col="${j}" aria-label="δ(${n}, ${c})" class="${val?'':'missing'}">${options(['',...ns],val)}</select></td>`
   }).join('')+'</tr>').join('')}</tbody></table></div><div id="walk"></div>`:
    '<h2>Edge list</h2>'+table(['#','From','To',isQ()?'Label':'Weight'],d.e.map((e,i)=>[i+1,...e])));
 }
 function render(){side();tools();grid();update()}
 function save(prev=doc()){
   const stack=undo[kind];stack.push(clone(prev));if(stack.length>70)stack.shift();redo[kind]=[];
 }
 function modify(f){
   save();stop();path=null;src='';f(doc());render()
 }
 function msg(s){$('stMsg').textContent=s;$('hint').textContent=s}
 function dest(n,c){return doc().e.find(e=>e[0]===n&&e[2]===c)?.[1]}
  // One clock, reset after every event. Bounds are inclusive and integer ms.
 function timedExample(){
   return {...blank(),v:[['q0',.16,.5],['q1',.5,.5],['q2',.84,.5]],start:'q0',final:['q2'],str:'detect@2 notify@7',e:[['q0','q1','detect 0 *'],['q1','q2','notify 0 5']]}
 }
 function timedSide(selectEnds){
   return `<h2>Timed machine${button('sample','Example','outline')}</h2>
   <div class="caption-box">Label each arrow with an event, minimum delay and maximum delay. Use * for no upper bound. The clock starts at 0 and resets after each event.</div>
   ${names().length?selectEnds:''}
   ${input('stWord','Events at times (s)',doc().str,'Use absolute times, e.g. detect@2 notify@7.')}
   <div class="stLine">${button('layout','Auto layout','outline')}${button('grid','Transitions ↓','outline')}</div>
   <div id="stMsg" role="alert"></div>${button('test',icon('check')+'Check events','primary')}<div id="verdict" role="status"></div>`
 }
 function timedGrid(){
   return '<div class="stLine"><h2>Timed transitions</h2><small>Both bounds included · x = time since last event</small></div>'+table(['From','Event','Guard (s)','To'],doc().e.map(([a,b,c])=>{
     const [name,lo,hi]=c.split(' ');return [a,name,lo+' ≤ x'+(hi==='*'?'':' ≤ '+hi),b]
   }))+'<div id="walk"></div>'
 }
 function ms(s){return /^\d+(\.\d{1,3})?$/.test(s)&&+s<=1e6?Math.round(+s*1000):NaN}
 function timedLabel(a,b,idx){
   const d=doc(),help='Event min max · e.g. notify 0 5 or detect 0 *';
   ask(a+' → '+b,idx.length?d.e[idx[0]][2]:d.e.length?'notify 0 5':'detect 0 *',help,raw=>{
     const arr=digits(raw).split(/\s+/),[key,l,h]=arr,lo=ms(l),hi=h==='*'?Infinity:ms(h);
     if(arr.length!==3||!wordToken.test(key)||key.length>16||key==='ε'||!(lo<=hi))return help;
     if(!idx.length&&d.e.length>=40)return 'Maximum 40 transitions.';
     if(d.e.some(([u,v,s],i)=>{
       const [n,min,max]=s.split(' ');
       return i!==idx[0]&&u===a&&n===key&&lo<=(max==='*'?Infinity:ms(max))&&ms(min)<=hi
     }))return 'Time intervals for the same event may not overlap at this state.';
     modify(m=>m.e.splice(idx[0]??m.e.length,idx.length,[a,b,arr.join(' ')]))
   })
 }
 let blocked='',taken=[];
 const tape=()=>isT()?doc().str.trim().split(/\s+/).filter(Boolean):Array.from(doc().str.trim().normalize('NFC'));
 function timedTest(){
   const d=doc(),tokens=tape();stop();path=null;blocked='';taken=[];update();
   if(!names().length)return msg('Add a state.');
   if(tokens.length>64)return msg('Limit: 64 events.');
   const tr=[d.start],rows=[[0,d.start,'ε',0,0,d.start]];
   let last=0;
   for(const token of tokens){
     const pair=digits(token).split('@'),[event,time]=pair,at=ms(time),delta=at-last,q=tr.at(-1);
     if(pair.length!==2||!wordToken.test(event)||!Number.isFinite(at)||delta<0)return msg('Use event@time in nondecreasing order: '+token);
     const edge=d.e.find(([a,b,c])=>{const [name,min,max]=c.split(' ');return q===a&&event===name&&ms(min)<=delta&&(max==='*'||delta<=ms(max))});
     if(!edge)blocked='No matching transition from '+q+' · '+event+' · x = '+delta/1000+' s';
     taken.push(edge?.[2]);rows.push([tr.length,q,event,at/1000,delta/1000,edge?.[1]||'—']);
     tr.push(edge?.[1]||'');if(blocked)break;last=at
   }
   path=tr;cursor=tr.length-1;tools();$('stMsg').textContent='';
   $('walk').innerHTML='<h2>Step by step</h2>'+table(['#','From','Event','t (s)','x (s)','To'],rows,0);update()
 }

 function missing(){
   if(!names().length)return 'Add a state to begin.';
   if(isT())return '';
   for(const n of names())for(const c of doc().abc)if(!dest(n,c))return 'Choose a destination for '+`δ(${n}, ${c}).`;
   return ''
 }
 function test(){
   if(isT())return timedTest();
   const d=doc();stop();path=null;update();
   if(missing()){msg(missing());return}
   const chars=Array.from(d.str.trim().normalize('NFC'));
   if(chars.length>64)return msg('Use at most 64 symbols.');
   const trace=[d.start];
   for(const c of chars){
     if(!d.abc.includes(c))return msg('Outside the alphabet: '+c);
     trace.push(dest(trace.at(-1),c))
   }
   $('stMsg').textContent='';tools();path=trace;cursor=chars.length;
   $('walk').innerHTML='<h2>Step by step</h2>'+table(['Step','From','Symbol','To'],trace.map((n,i)=>[i,trace[i-1]||'—',chars[i-1]||'ε',n]),0);
   update()
 }
 function update(){
   paint();if(!isD())return;
   const d=doc(),n=path?path.length-1:0,done=cursor===n;
   $('stplay').innerHTML=icon(interval?'pause':'play')+(interval?'Pause':done?'Replay':'Play');
   for(const id of ['stplay','stadvance','streset'])$(id).disabled=!n;
   $('counter').textContent=path?cursor+' / '+n:'—';
   $('trace-body').innerHTML=path?tape().slice(0,n).map((c,i)=>button('jump',esc(c),cursor===i+1?'hit':'',`data-i="${i+1}"`)).join('')||'ε':'—';
   const hit=$('trace-body').querySelector('.hit');if(hit)$('trace-body').scrollLeft=hit.offsetLeft-$('trace-body').firstChild.offsetLeft-90;
   document.querySelectorAll('#walk [data-step]').forEach(tr=>tr.classList.toggle('current',+tr.dataset.step===cursor));
   if(!path){
    if($('walk'))$('walk').innerHTML='';
    const m=missing();message('wait',m?'Building DFA':'Ready to check',m||(!d.final.length?'No final states. All strings will be rejected.':isT()?'Enter events and select Check events.':'Enter a string and select Check string.'))
   }else{
    const q=path[cursor],ok=d.final.includes(q);
    if(isT()&&done&&blocked){message('no','Rejected',blocked);return}
    message(!done?'wait':ok?'yes':'no',!done?'Reading':ok?'Accepted':'Rejected',q+(done?(ok?' is a final state.':' is not a final state.'):' is the current state.'))
   }
 }
 function playStep(){
   if(!path||path.length<2)return;
   if(interval){stop();update();return}
   if(cursor===path.length-1)cursor=0;
   interval=setInterval(()=>{cursor++;if(cursor===path.length-1)stop();update()},path.length>14?460:910);
   update()
 }
 // Rendering uses a single curved arrow for each ordered pair of DFA states.
 function bounds(){
   const box=$('diagram').getBoundingClientRect(),w=Math.max(230,box.width),h=Math.max(210,box.height);
   const r=Math.min(w<500?20:28,Math.max(13,Math.sqrt(w*h/(doc().v.length+1))*.17));
   const mx=r+32,my=r+11;
   const xy=([n,x,y])=>[Math.min(w-mx,Math.max(mx,x*w)),Math.min(h-my,Math.max(my,y*h))];
   return {box,w,h,r,xy,mx,my}
 }
 function paint(){
   if(!active()||!$('diagram'))return;
   const d=doc(),{w,h,r,xy}=bounds(),small=w<500,pts=new Map(d.v.map(v=>[v[0],xy(v)]));
   const lines=[],labels=[],nodes=[],groups=[],occupied=[];
   const current=path?.[cursor],prev=path?.[cursor-1],symbol=isT()?taken[cursor-1]:tape()[cursor-1];
   $('legend').textContent=d.v.length+' '+(isD()?'states':'nodes')+' · '+d.e.length+' edges';
   $('png').disabled=!d.v.length;
   d.e.forEach(([a,b,c],i)=>{
     const item=isD()&&!isT()&&groups.find(g=>g.a===a&&g.b===b);
     if(item){item.idx.push(i);item.labels.push(c)}else groups.push({a,b,idx:[i],labels:[c]})
   });
   for(const [n,[x,y]] of pts){
     const now=n===current,selected=src===n,final=isD()?d.final.includes(n):d.end===n;
     const col=now||selected?violet:final?mint:'#777e9b';
     occupied.push([x,y,r+6,r+6]);
     const ring=(radius,color,fill,cl='')=>`<circle class="${cl}" cx="${x}" cy="${y}" r="${radius}" fill="${fill}" stroke="${color}" stroke-width="2.3"/>`;
     const start=n===d.start?`<path d="M${x-r-29} ${y}h20" stroke="${ink}" stroke-width="2.3"/>${arrowtip(x-r-2,y,0,ink,10)}`:'';
     const text=n.length>6?n.slice(0,5)+'…':n;
     nodes.push(`<g data-v="${names().indexOf(n)}"><title>${n}</title>${start}${now||selected?ring(r+6,'none','#e2daff'):''}${ring(r,col,now?violet:selected?'#efeaff':'white','stCircle')}${final?ring(r-5,now?'white':mint,'none'):''}${label(x,y,text,Math.min(r*.79,(r-5)*2.64/text.length),now?'white':ink)}</g>`)
   }
   for(const g of groups){
     const {a,b,idx}=g,[x,y]=pts.get(a),[u,v]=pts.get(b),text=isT()?g.labels[0].replace(/^(\S+) (\S+) (\S+)$/, '$1 [$2,$3]').replace('*','∞'):g.labels.join(', ');
     const lit=a===prev&&b===current&&g.labels.includes(symbol),col=lit?violet:'#848ca7';
     const pair=groups.filter(p=>p.a===a&&p.b===b||p.a===b&&p.b===a);
     const lane=pair.indexOf(g)-(pair.length-1)/2;
     let line,tip='',choices=[];
     if(a===b){
       const k=r*.71,H=r*2.5+pair.indexOf(g)*28,side=x<w/2?1:-1;
       const flip=y>H+20?-1:1;
       const z=y+flip*k,top=y+flip*(H*1.33-k/3);
       line=`M${x-k} ${z}C${x-r*2.05} ${top} ${x+r*2.05} ${top} ${x+k} ${z}`;
       if(d.directed)tip=arrowtip(x+k,y+flip*(k+1),-flip*115,col,10);
       choices=[[x,y+flip*H],[x+side*34,y+flip*(H-8)]]
     }else{
       const dx=u-x,dy=v-y,L=Math.hypot(dx,dy)||1,bend=lane*(small?78:110)*(a>b?1:-1);
       const cx=(x+u)/2-bend*dy/L,cy=(y+v)/2+bend*dx/L;
       const alpha=Math.atan2(cy-y,cx-x),beta=Math.atan2(v-cy,u-cx);
       const sx=x+(r+1)*Math.cos(alpha),sy=y+(r+1)*Math.sin(alpha),ex=u-(r+2)*Math.cos(beta),ey=v-(r+2)*Math.sin(beta);
       line=`M${sx} ${sy}Q${cx} ${cy} ${ex} ${ey}`;
       if(d.directed)tip=arrowtip(ex,ey,beta*180/Math.PI,col,small?9:11);
       for(const pad of [0,16,-16,30,-30])for(const f of [.5,.35,.65,.24,.76]){
         const q=(l,m,n)=>(1-f)**2*l+2*f*(1-f)*m+f*f*n;
         choices.push([q(sx,cx,ex)-pad*dy/L,q(sy,cy,ey)+pad*dx/L])
       }
     }
     const id=idx.join(','),title='<title>'+a+' → '+b+' · '+text+'</title>';
     lines.push(`<g data-e="${id}">${title}<path d="${line}" fill="none" stroke="transparent" stroke-width="17"/><path class="stEdge" d="${line}" fill="none" stroke="${col}" stroke-width="${lit?3.6:2.1}"/>${tip}</g>`);
     const fs=small?(isT()?10:12):15,bw=Math.max(25,text.length*fs*.58+12),bh=fs+11;
     let [tx,ty]=choices.find(([a,b])=>a>bw/2&&a<w-bw/2&&b>bh/2&&b<h-bh/2&&!occupied.some(([i,j,p,q])=>Math.abs(i-a)<p+bw/2&&Math.abs(j-b)<q+bh/2))||choices[0];
     tx=Math.max(bw/2+2,Math.min(w-bw/2-2,tx));ty=Math.max(bh/2+2,Math.min(h-bh/2-2,ty));
     occupied.push([tx,ty,bw/2+3,bh/2+3]);
     labels.push(`<g data-e="${id}">${title}<rect class="stEdge" x="${tx-bw/2}" y="${ty-bh/2}" width="${bw}" height="${bh}" rx="7" fill="${lit?violet:'#fff'}" stroke="${lit?violet:'#d7daea'}"/>${label(tx,ty,text,fs,lit?'white':ink)}</g>`)
   }
   const ghost=drag?.ghost?`<line x1="${drag.x}" y1="${drag.y}" x2="${drag.ghost[0]}" y2="${drag.ghost[1]}" stroke="${violet}" stroke-width="2" stroke-dasharray="5 4"/>`:'';
   $('diagram').innerHTML=svgFrame(w,h,'Drawing board',[...lines,...labels,...nodes,ghost].join(''))+(!d.v.length?`<div class="stBlank"><strong>${isD()?'Place your first state':'Place your first node'}</strong>Click anywhere on the grid to begin.</div>`:'')
 }
 function ask(title,value,help,accept){
   const box=$('stDialog');
   box.innerHTML=`<form><h2>${esc(title)}</h2>${input('stEdit','Value',value,esc(help))}<div class="stErr" role="alert"></div><div class="stLine">${button('cancelEdit','Cancel','outline')}<button class="primary" type="submit">Save</button></div></form>`;
   box.querySelector('form').onsubmit=e=>{
     e.preventDefault();const err=accept($('stEdit').value.trim().normalize('NFC'));
     if(err)box.querySelector('.stErr').textContent=err;else box.close()
   };
   box.showModal();$('stEdit').select()
 }
 function labelEdge(a,b,idx=[]){
   if(isT())return timedLabel(a,b,idx);
   const d=doc(),old=idx.map(i=>d.e[i][2]),free=d.abc.filter(c=>!dest(a,c));
   const help=isD()?'Choose one or more symbols: '+d.abc.join(', '):isQ()?'One word, e.g. follow':'0 to 1,000,000 · up to 3 decimal places';
   ask(a+(d.directed?' → ':' — ')+b,old.length?old.join(', '):isD()?free[0]||'':isQ()?'follow':'1',help,v=>{
     const list=isD()?Array.from(v.replace(/[\s,]/gu,'')):[isQ()?v:digits(v)];
     if(isD()){
       if(!list.length||list.some(c=>!d.abc.includes(c))||new Set(list).size!==list.length)return help;
       const conflict=list.find(c=>dest(a,c)&&!old.includes(c));
       if(conflict)return 'δ('+a+', '+conflict+') → '+dest(a,conflict)+'. Change that table cell first.'
     }else{
       if(!idx.length&&d.e.length>=40)return 'Maximum 40 edges.';
       if(isQ()?(!wordToken.test(v)||v.length>16||v==='ε'):(!/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/.test(list[0])||+list[0]>1e6))return help
     }
     modify(m=>{m.e=m.e.filter((e,i)=>!idx.includes(i));m.e.splice(idx[0]??m.e.length,0,...list.map(c=>[a,b,c]))})
   })
 }
 function rename(a){
   ask('Rename '+a,a,'Use a unique name of up to 16 letters or digits.',n=>{
     if(!wordToken.test(n)||n==='ε'||n.length>16||n!==a&&names().includes(n))return 'Choose a unique, valid name.';
     modify(d=>{
       const swap=x=>x===a?n:x;
       d.v.find(p=>p[0]===a)[0]=n;d.start=swap(d.start);d.end=swap(d.end);d.final=d.final.map(swap);d.e=d.e.map(([x,y,c])=>[swap(x),swap(y),c])
     })
   })
 }
 function toggle(n){modify(d=>d.final=d.final.includes(n)?d.final.filter(x=>x!==n):[...d.final,n])}
 function node(n){
   if(tool==='delete')modify(d=>{
     d.v=d.v.filter(v=>v[0]!==n);d.e=d.e.filter(e=>e[0]!==n&&e[1]!==n);d.final=d.final.filter(f=>f!==n);
     if(d.start===n)d.start=d.v[0]?.[0]||'';if(d.end===n)d.end=d.v.at(-1)?.[0]||''
   });
   else if(tool==='start')modify(d=>d.start=n);
   else if(tool==='end'){if(isD())toggle(n);else modify(d=>d.end=n)}
   else if(tool==='edit')rename(n);
   else if(tool==='loop')labelEdge(n,n);
   else if(tool==='edge'){
     if(!src){src=n;tools();paint()}else{const a=src;src='';tools();paint();labelEdge(a,n)}
   }
 }
 function pos(e){
   const {box}=bounds();return [e.clientX-box.left,e.clientY-box.top]
 }
 function down(e){
   if(e.button!==0||drag)return; if(pending())return msg("Select Generate DFA first.");
   e.preventDefault();const v=e.target.closest('[data-v]'),edge=e.target.closest('[data-e]');
   const [x,y]=pos(e);
   drag={id:e.pointerId,x,y,i:v?+v.dataset.v:-1,edge:edge?.dataset.e,before:clone(doc())};
   $('diagram').setPointerCapture(e.pointerId)
 }
 function move(e){
   if(!drag||e.pointerId!==drag.id||drag.i<0)return;
   const [x,y]=pos(e),{w,h,mx,my}=bounds();
   if(Math.hypot(x-drag.x,y-drag.y)<4&&!drag.moved)return;
   drag.moved=true;
   if(tool==='move'||tool==='add'){
     const p=doc().v[drag.i];p[1]=Math.max(mx,Math.min(w-mx,x))/w;p[2]=Math.max(my,Math.min(h-my,y))/h;
   }else if(tool==='edge')drag.ghost=[x,y];
   paint()
 }
 function cancel(){if(drag){docs[kind]=drag.before;drag=null;paint()}}
 function up(e){
   if(!drag||drag.id!==e.pointerId)return;
   const {i,edge,moved,before,ghost}=drag;drag=null;
   const [x,y]=pos(e),{xy,w,h,r}=bounds(),d=doc();
   const near=(p,min)=>{const [a,b]=xy(p);return Math.hypot(a-x,b-y)<min};
   if(moved&&(tool==='move'||tool==='add')){
     if(d.v.some((p,j)=>i!==j&&near(p,2*r+5)))docs[kind]=before;
     else save(before);tools();paint();return
   }
   if(ghost){
     const p=d.v.find(v=>near(v,r+9));src='';paint();tools();if(p)labelEdge(d.v[i][0],p[0]);return
   }
   if(i>=0){node(d.v[i][0]);return}
   if(edge!==undefined&&tool!=='add'){
     const idx=edge.split(',').map(Number),[a,b]=d.e[idx[0]];
     if(tool==='delete')modify(m=>m.e=m.e.filter((e,i)=>!idx.includes(i)));
     else labelEdge(a,b,idx);return
   }
   if(tool==='add'||!d.v.length){
     if(d.v.length>=(isD()?16:20))return msg('Node limit reached.');
     if(d.v.some(p=>near(p,2*r+5)))return msg('Leave more space between circles.');
     let j=0,n;do{n=isD()?'q'+j:String.fromCharCode(65+j);j++}while(names().includes(n));
     modify(m=>{m.v.push([n,x/w,y/h]);if(!m.start)m.start=n;if(!m.end||m.v.length===2)m.end=n})
   }else{src='';tools();paint()}
 }
 function arrange(ns){
   return ns.map((n,i)=>{
     const count=ns.length,cols=count<4?count:Math.ceil(Math.sqrt(count*1.35)),rows=Math.ceil(count/cols);
     const width=Math.min(cols,count-Math.floor(i/cols)*cols);
     return [n,(i%cols+.5)/width,(Math.floor(i/cols)+.5)/rows]
   })
 }
 function generate(){
   const raw=$('states').value.trim().normalize('NFC'),abc=Array.from($('abc').value.normalize('NFC').replace(/[\s,]/gu,''));
   const ns=/^\d+$/.test(raw)&&+raw<=16?Array.from({length:+raw},(_,i)=>'q'+i):splitValues(raw);
   if(!ns.length&&!names().length&&abc.length&&abc.length<=8&&new Set(abc).size===abc.length&&abc.every(c=>wordToken.test(c)&&c!=='ε')){modify(d=>{d.abc=abc;tool='add'});return}
   if(!ns.length||ns.length>16||/^\d+$/.test(raw)&&+raw>16||ns.some(n=>!wordToken.test(n)||n.length>16||n==='ε')||new Set(ns).size!==ns.length)return msg('Use 1–16 unique names or a count from 1 to 16.');
   if(!abc.length||abc.length>8||new Set(abc).size!==abc.length||abc.some(c=>!wordToken.test(c)||c==='ε'))return msg('Use 1–8 different letters or digits. ε is reserved.');
   modify(d=>{
     if(ns.join(' ')!==names().join(' '))d.v=arrange(ns);
     d.abc=abc;d.e=d.e.filter(([a,b,c])=>ns.includes(a)&&ns.includes(b)&&abc.includes(c));
     d.final=d.final.filter(n=>ns.includes(n));if(!ns.includes(d.start))d.start=ns[0];tool='move'
   })
 }
 function buildForm(){
   const d=doc(),ns=names();
   if(!ns.length)throw Error('Add a node first.');
   if(isQ()&&ns.some(n=>!d.e.some(e=>e[0]===n||e[1]===n)))throw Error('Connect every query node or remove unused nodes.');
   const raw=d.e.map(([a,b,c])=>(isQ()?[a,c,b]:[a,b,c]).join(' ')).join('\n');
   const common={edges:raw,start:d.start,end:d.end};
   if(isQ()){
     const v={...common,query:d.pattern??values.query.query,path:d.walk??values.query.path};graphRun(v);return v
   }
   const v={...common,nodes:ns.join(' ')+(ns.length===1&&/^\d+$/.test(ns[0])?',':''),direction:d.directed?'directed':'undirected',algorithm:d.algo??values.builder.algorithm};
   if(v.direction==='directed'&&v.algorithm==='mst')v.algorithm='plain';
   readWeighted(v);return v
 }
 function sizes(g,k){
   values.size={n:g.vertices.length,m:[...g.adj.values()].reduce((sum,a)=>sum+a.length,0),k};
 }
 function apply(){
   try{
     if(isD()){
       if(!names().length)return msg('Add states first.');
       values.size.k=names().length
     }else{
       const next=buildForm();
       if(mode==='size')sizes(readWeighted(next),values.size.k);
       values[kind]=next;drafts[kind]=JSON.stringify(next);
       savedLayout[kind]=new Map(doc().v.map(([n,x,y])=>[digitsIf(n),{x,y}]))
     }
     leave();shell()
   }catch(error){msg(error.message)}
 }
 function digitsIf(n){return isQ()?n:digits(n)}
 function combine(){
   try{
     const g=readWeighted(values.builder);
     if(!docs.dfa?.v.length)return message('wait','Draw DFA','Create states in Draw DFA first.');
     sizes(g,docs.dfa.v.length);fill();calculate(true)
   }catch{message('wait','Draw graph','Apply a graph in Graph builder first.')}
 }
 function pending(){
   return active()&&isD()&&!isT()&&($('abc').value!==doc().abc.join(' ')||$('states').value!==names().join(' '))
 }
 function handle(id,i){
   if(id==='cancelEdit')return $('stDialog').close();
   if(id==='timeUndo'){if(times.length){values.timed=times.pop();shell()}return}
   if(id==='combine')return combine();
   if(pending()&&!['generate','clear','sample'].includes(id))return msg('Select Generate DFA to apply the new names or symbols.');
   if(id==='timedDraw')return open(id,'timed');
   if(['basic','custom','draw','network'].includes(id))return open(id==='basic'?'':id,id==='network'?(isQueryMode()?'query':'builder'):'dfa');
   if(commands()[id]){src='';tool=id;tools();paint();return}
   switch(id){
    case 'generate':generate();break;
    case 'sample':modify(()=>{docs[kind]=isT()?timedExample():sample();tool='move'});test();break;
    case 'final':toggle(names()[i]);break;
    case 'apply':apply();break;
    case 'grid':$('details').scrollIntoView({block:'start'});break;
    case 'clear':modify(d=>{docs[kind]={...blank(),abc:d.abc,str:'',directed:d.directed,walk:'',pattern:d.pattern};tool='add'});break;
    case 'undo':case 'redo':{
      const [a,b]=id==='undo'?[undo,redo]:[redo,undo];if(!a[kind].length)return;
      stop();path=null;src='';b[kind].push(clone(doc()));docs[kind]=a[kind].pop();render();break
    }
    case 'layout':modify(d=>d.v=arrange(names()));break;
    case 'test':test();break;
    case 'jump':case 'reset':case 'advance':
     stop();cursor=id==='jump'?i:id==='reset'?0:cursor===path.length-1?1:cursor+1;update();break;
    case 'play':playStep();break;
   }
 }
 document.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b||b.disabled)return;
   if(b.dataset.act){handle(b.dataset.act,+b.dataset.i);return}
   if(!active())return;
   if(['stplay','stadvance','streset'].includes(b.id))handle(b.id.slice(2));
   if(b.id==='showNotes'){
     e.stopImmediatePropagation();
     $('notes').innerHTML='<div class="section-head"><h2 id="noteTitle">Drawing guide</h2><button id="closeNotes" class="square">'+icon('close')+'</button></div><p>Add circles on the grid. Select the arrow tool and click two circles. Use Edit to change a name or label. Undo reverses the last edit.</p><p>'+(isT()?'Use event min max on each arrow, then test event@time. The clock resets after each accepted transition.':isD()?'Every state needs exactly one destination per symbol. Empty input tests whether the start state is final.':'Choose a start and target, then apply your drawing.')+'</p><div class="caption-box">'+(isT()?'At each event I check the elapsed time against the interval on its arrow. The clock then resets.':isD()?'I read one symbol at a time and follow the matching arrow. I accept the string if the last state has a double circle.':'I draw the graph first, then use its edges to compute the result.')+'</div>';
     $('notes').showModal()
   }
 },true);
 document.addEventListener('input',e=>{
   if(!active())return;
   const el=e.target,d=doc();
   if(el.id==='stWord'){d.str=el.value;stop();path=null;$('stMsg').textContent='';update()}
   if(el.id==='stPattern')d.pattern=el.value;
   if(el.id==='stPath')d.walk=el.value;
   if(['abc','states'].includes(el.id)){stop();path=null;update();$('stMsg').textContent=pending()?'Select Generate DFA to apply.':''}
 });
 document.addEventListener('change',e=>{
   if(!active())return;
   const el=e.target,v=el.value;
   if(el.dataset.row!==undefined){
     const n=names()[+el.dataset.row],c=doc().abc[+el.dataset.col];
     const cont=el.closest('.scroll'),left=cont.scrollLeft,top=cont.scrollTop;
     modify(d=>{d.e=d.e.filter(([x,y,z])=>x!==n||z!==c);if(v)d.e.push([n,v,c])});
     const target=document.querySelector('.stGrid');target.scrollTop=top;target.scrollLeft=left
   }else if(el.id==='stStart')modify(d=>d.start=v);
   else if(el.id==='stEnd')modify(d=>d.end=v);
   else if(el.id==='stDir')modify(d=>{d.directed=v==='Directed';if(d.directed&&(d.algo??values.builder.algorithm)==='mst')d.algo='plain'});
   else if(el.id==='stAlgo')modify(d=>{d.algo=v;if(v==='mst')d.directed=false})
 });
 document.addEventListener('keydown',e=>{
   if(!active()||$('stDialog').open)return;
   if(e.key==='Enter'&&['states','abc','stWord'].includes(e.target.id)){e.preventDefault();handle(e.target.id==='stWord'?'test':'generate')}
   if(e.key==='Escape'){src='';tool='move';paint();tools()}
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!e.target.matches('input,select,textarea')){e.preventDefault();handle(e.shiftKey?'redo':'undo')}
 });
 // Freeze the time scale while dragging to avoid moving the ruler under the cursor.
 document.addEventListener('pointerdown',e=>{
   const h=e.target.closest('[data-clock]');if(!h||!run||e.button!==0||clock)return;
   const w=h.closest('svg').getBoundingClientRect().width;
   clock={id:e.pointerId,key:h.dataset.clock,old:{...values.timed},x:e.clientX,width:w-(w<500?40:92),max:Math.max(1,run.deadline,run.end)*1.22};
   $('diagram').setPointerCapture(e.pointerId);e.preventDefault()
 });
 document.addEventListener('pointermove',e=>{
   if(!clock||clock.id!==e.pointerId)return;
   const {old,key,x,width,max}=clock;
   const value=Math.min(1000000,Math.max(0,Number(digits(old[key]))+(e.clientX-x)*max/width));
   values.timed[key]=String(Math.round(value*10)/10);fill();calculate()
 });
 for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>{
   if(!clock||clock.id!==e.pointerId)return;
   if(type==='pointercancel')values.timed=clock.old;
   else if(values.timed[clock.key]!==clock.old[clock.key]){times.push(clock.old);if(times.length>60)times.shift()}
   clock=null;fill();calculate();document.querySelector('[data-act=timeUndo]').disabled=!times.length
 });
 return {active,paint,stop,mount,after,leave,axis:v=>clock?.max??v}
})();
