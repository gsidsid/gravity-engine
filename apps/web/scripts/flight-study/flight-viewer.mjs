// Offline drill-down. All tables and plots read from the validated records.
function start(data){
  const $=id=>document.getElementById(id), q=(x,n=2)=>Number.isFinite(x)?x.toFixed(n):'—'
  const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const pct=(a,b)=>Math.round(100*(b/a-1))
  const change=(a,b,lower=false)=>{
    const v=pct(a,b), ok=lower?v<0:v>0
    return '<span class="'+(v===0?'':ok?'good':'bad')+'">'+(v>0?'+':'')+v+'%</span>'
  }
  const title=p=>p.street?'City streets':({city:'City approach',forest:'Forest',dune:'Dune'})[p.site]
  const host=p=>p.a.host??p.b.host
  const device=p=>host(p)?.browser==='webkit'?'WebKit':p.job.includes('opengl')?'Chrome GL':'Chrome'
  const context=p=>[p.run,device(p),p.control==='staged'?'staged main':'clean main',p.settle?'settled terrain':'45 warm frames',
    p.label==='clean'?'clean pair':p.diag?'diagnostic':'pair '+p.label].join('  ·  ')
  const metric=(a,b,d=2,lower=false,unit='')=>'<span class="before">'+q(a,d)+'</span><i> → </i><strong>'+q(b,d)+unit+'</strong> '+change(a,b,lower)
  const delta=(p,m)=>metric(p.a[m].fps,p.b[m].fps)
  const qual=(a,b)=>a.issueFrames||b.issueFrames?'<span class="warn">'+a.issueFrames+' → '+b.issueFrames+'</span>':'0'
  const links=(p,r)=>r.files.map(m=>
    '<a href="../'+p.run+'/'+p.job+'/'+r.side+'/'+m+'.json">'+(m==='timed'?'Flight':'Zoom')+'</a>').join(' · ')
  const sides=(p,fn)=>[p.a,p.b].map(fn).join('')
  let selected=null,mode='timed'
  const colors=['#94b1d7','#70edd3']
  function inspect(p){
    selected=p
    document.querySelectorAll('[data-id]').forEach(row=>row.classList.toggle('selected',data.pairs[row.dataset.id]===p))
    $('name').textContent=title(p)
    const machine=host(p)
    $('meta').textContent=[context(p),machine.version,machine.cpu,machine.cores+' logical CPUs',
      q(machine.ram/1073741824,1)+' GiB RAM',p.a.gpu,'1280 × 720 output and internal'].join(' · ')
    $('panel').hidden=false
    const a=p.a[mode],b=p.b[mode]
    $('flight').setAttribute('aria-pressed',mode==='timed')
    $('zoom').setAttribute('aria-pressed',mode==='zoom')
    $('stats').innerHTML=[['FPS',metric(a.fps,b.fps)],['Mean frame',metric(a.ms,b.ms,1,true,' ms')],
      ['95th percentile',metric(a.p95,b.p95,0,true,' ms')],['Longest frame',metric(a.max,b.max,0,true,' ms')]]
      .map(([k,v])=>'<div>'+k+'<p>'+v+'</p></div>').join('')
    const max=Math.max(40,a.max,b.max),step=max>1000?500:max>400?100:max>200?50:25
    const limit=step*Math.ceil(max/step),x=i=>54+(i-1)*899/119,y=t=>206-188*t/limit
    const traces=[a,b].map((obj,j)=>{
      const frames=obj.frames.slice(1)
      const path=frames.map(([t],i)=>(i?'L':'M')+q(x(i+1))+','+q(y(t))).join('')
      const flags=frames.map((f,i)=>f[7].length?'<rect x="'+q(x(i+1)-3.8)+'" y="'+(217+j*6)+'" width="7.7" height="4" fill="#ffb858"/>':'').join('')
      return flags+'<path stroke="'+colors[j]+'" fill="none" stroke-width="1.8" d="'+path+'"/>'
    })
    let grid=''
    for(let t=0;t<=limit;t+=step){
      grid+='<path stroke="#263547" d="M54 '+y(t)+'h900"/><text text-anchor="end" x="45" y="'+(y(t)+4)+'">'+t+'</text>'
    }
    for(const i of [1,30,60,90,120])grid+='<text text-anchor="middle" x="'+x(i)+'" y="247">'+i+'</text>'
    $('plot').innerHTML=grid+'<path stroke-dasharray="4 4" stroke="#eab378" d="M54 '+y(1000/30)+'h900"/>'+
      traces.join('')+'<path id="needle" stroke="#f3fbff" stroke-width="1" d="M0 12V230"/>'
    const report=(obj,i)=>{
      const f=obj.frames[i]
      return q(f[0],1)+' ms  ·  '+q(f[1],0)+' m grid  ·  '+f[3]+' tiles  ·  '+f[4]+' draws'+(f[7].length?'  ·  '+f[7].join(', '):'')
    }
    function move(i){
      const f=a.frames[i]
      $('scrub').value=i
      $('needle').setAttribute('transform','translate('+x(i)+',0)')
      $('sample').textContent='Frame '+i+' / 120   ·   '+q(f[5],1)+' m camera distance   ·   '+q(f[6],1)+' m above ground'
      $('was').textContent='Before   '+report(a,i)
      $('now').textContent='Trial       '+report(b,i)
    }
    $('scrub').oninput=e=>move(Number(e.target.value))
    $('plot').onpointermove=e=>{
      const r=$('plot').getBoundingClientRect()
      const at=(e.clientX-r.left)*980/r.width
      move(Math.max(1,Math.min(120,1+Math.round(119*(at-54)/899))))
    }
    move(1+Math.max(0,b.frames.slice(1).findIndex(f=>f[0]===b.max)))
    const notes=r=>{
      const m=r[mode],issues=Object.entries(m.issues).map(([k,v])=>escape(k)+' ('+v+')')
      const g=m.gpu
      return '<div><h3>'+r.side+'</h3><p>'+m.over50+' / 120 over 50 ms · '+m.over100+' over 100 ms</p>'+
      '<p>Met the 30 FPS interval '+m.within30+' / 120 · 60 FPS '+m.within60+' / 120</p>'+
      (m.branches?'<p>'+q(m.branches,0)+' mean detailed trees submitted</p>':'')+
      '<p>'+m.held+' warm frames · '+m.initial+' tiles at the end of warm-up</p>'+
      '<p>'+q(m.calls,1)+' mean main draws · '+q(m.drawn,1)+' shown tiles · '+q(m.fine,1)+' at 2 m</p>'+
      '<p>'+q(m.wanted,1)+' mean requested tiles'+(m.city===null?'':' · '+q(m.city,0)+' city instances at checkpoints')+'</p>'+
      '<p class="'+(issues.length?'warn':'')+'">'+(issues.length?issues.join(' · '):'No route warnings')+'</p>'+
      (g&&Object.keys(g).length?'<p>GPU medians in ms<br>'+Object.entries(g).map(([key,v])=>key+' '+q(v.median,1)+' ('+v.samples+')').join(' · ')+'</p>':'')+
      '<p>Raw data  '+links(p,r)+'</p></div>'
    }
    $('notes').innerHTML=sides(p,notes)
  }
  function list(){
    const run=$('run').value,site=$('site').value
    const match=data.pairs.filter(p=>(!run||p.run===run)&&(!site||p.site===site))
    const ok=match.filter(p=>p.valid&&!p.diag), diag=match.filter(p=>p.valid&&p.diag)
    const failed=match.filter(p=>!p.valid)
    $('count').textContent=ok.length+' of '+match.filter(p=>!p.diag).length+' timing pairs matched  ·  '+diag.length+' diagnostic '+(diag.length===1?'pair':'pairs')+' matched'
    const rows=ps=>ps.map(p=>'<tr data-id="'+data.pairs.indexOf(p)+'"><td><button class="row">'+title(p)+'</button><small>'+escape(context(p))+'</small></td>'+
      '<td>'+delta(p,'timed')+'</td><td>'+delta(p,'zoom')+'</td><td>'+metric(p.a.ready,p.b.ready,1,true)+'</td>'+
      '<td>'+qual(p.a.timed,p.b.timed)+' / '+qual(p.a.zoom,p.b.zoom)+'</td></tr>').join('')
    const columns='<thead><tr><th>Course and control</th><th>Flight FPS</th><th>Zoom FPS</th><th>Ready in seconds</th><th>Flags · flight / zoom</th></tr></thead>'
    $('table').innerHTML=columns+'<tbody>'+rows(ok)+'</tbody>'
    $('diagnostics').innerHTML=columns+'<tbody>'+rows(diag)+'</tbody>'
    $('empty').hidden=!!ok.length
    $('miss').textContent='Rejected pairs ('+failed.length+')'
    $('failures').innerHTML=failed.map(p=>'<article><b>'+title(p)+' · '+escape(context(p))+'</b>'+
      '<small>'+escape(p.errors.join(' · '))+'</small>'+sides(p,r=>'<p>'+escape(r.side)+'  ·  '+escape(r.errors.slice(0,2).join(' · ')||'Completed without a matched counterpart')+'  '+links(p,r)+'</p>')+'</article>').join('')
    for(const tr of document.querySelectorAll('[data-id]'))tr.onclick=()=>inspect(data.pairs[tr.dataset.id])
    if(!ok.length&&!diag.length)$('panel').hidden=true
    else inspect(ok[0]||diag[0])
  }
  const runs=[...new Set(data.pairs.map(p=>p.run))].sort((a,b)=>Number(b.slice(3))-Number(a.slice(3)))
  for(const run of runs)$('run').add(new Option('Run '+run.slice(3),run))
  const selectedRun=runs.find(run=>data.pairs.some(p=>p.valid&&!p.diag&&p.run===run))
  $('run').value=selectedRun??''
  $('run').onchange=$('site').onchange=list
  $('flight').onclick=()=>{mode='timed';inspect(selected)}
  $('zoom').onclick=()=>{mode='zoom';inspect(selected)}
  list()
}
export function viewer(data){
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Gravity Engine · Flight timings</title><style>
*{box-sizing:border-box}body{margin:0;background:#0a111a;color:#dce8f6;font:15px/1.53 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1270px;margin:auto;padding:44px 4vw 80px}h1,h2,h3,p{margin:0}h1{font-size:clamp(31px,4vw,51px);letter-spacing:-.044em;line-height:1.14;margin:10px 0 14px;color:white}h2{font-size:24px;letter-spacing:-.025em}
header p,section>p,.copy{max-width:86ch;color:#a6bcd5}header{padding-bottom:25px;border-bottom:1px solid #344153}.eyebrow{font:bold 12px ui-monospace,monospace;color:#70edd3;letter-spacing:1.7px}
a{color:#80dedd}select,button{background:#162333;color:#eef7ff;font:inherit;border:1px solid #36475e;border-radius:7px;padding:7px 13px;cursor:pointer}button:hover,select:hover{border-color:#8acbd9}
select:focus-visible,button:focus-visible{outline:2px solid #70edd3}button[aria-pressed=true]{background:#70edd3;color:#122833;font-weight:600}
nav,.heading,.legend{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}nav{margin:21px 0 13px}.legend{justify-content:flex-start;font-size:13px;gap:18px;margin-top:11px}nav p{font-size:14px;color:#b3c6db}
small{display:block;color:#9ab2c9;font-size:12px}.wide{overflow:auto;margin-bottom:12px}
table{border-collapse:collapse;width:100%;font-size:14px}th,td{padding:13px 10px;text-align:left;border-bottom:1px solid #25364a;white-space:nowrap}
th{font-size:12px;font-weight:500;color:#b1c8dd}td:first-child{white-space:normal;min-width:220px}tr[data-id]{cursor:pointer}
tr[data-id]:hover,.selected{background:#14283a}.selected td:first-child{box-shadow:inset 3px 0 #70edd3}
.row{font-weight:600;color:white;padding:0;border:0;background:none}.before,#was{color:#94b1d7}i{color:#6b87a8;font-style:normal}
strong,.good,#now{color:#70edd3}.bad{color:#ff9486}.warn{color:#ffc575}
td span.good,td span.bad{font-size:12px;padding-left:4px}section{margin-top:26px;background:#101b28;padding:23px;border:1px solid #2c4056;border-radius:14px}
#stats,#notes{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin:18px 0}
#stats>div{border-top:1px solid #334257;color:#9fb4ce;padding-top:10px;font-size:13px}#stats p{font-size:16px;color:white;line-height:1.8}
svg{width:100%;display:block;cursor:crosshair;overflow:visible}text{font:12px monospace;fill:#9fb5cc}
input{display:block;accent-color:#70edd3;width:92%;margin:2px 3% 16px 5%}
#focus{border-left:2px solid #46617e;padding-left:12px;font:14px/1.75 ui-monospace,monospace}
#notes{grid-template-columns:1fr 1fr;color:#a8bed6;font-size:14px;margin:17px 0 0}h3{font:600 15px ui-monospace,monospace;color:#dce8f6;margin-bottom:6px}
details{border-top:1px solid #27384c;margin-top:20px;padding-top:15px}summary{cursor:pointer;font-weight:600}article{margin:12px 0;padding:12px 16px;background:#122030;overflow-wrap:anywhere}details p{margin-top:8px;color:#a6bcd5}
@media(max-width:800px){main{padding:24px 14px}section{padding:15px}#stats{grid-template-columns:1fr 1fr}#notes{grid-template-columns:1fr}#focus{font-size:12px}.legend{gap:8px}}
</style></head>
<body><main>
<header><div class="eyebrow">GRAVITY ENGINE &nbsp; / &nbsp; RENDERER STUDY</div>
<h1>What changed during flight?</h1>
<p>Before and after on the same virtual Mac. Each row compares one pair of fresh browsers over a 640 m course and four zoom legs at the midpoint. Select a row to inspect the slowest frames and the terrain underneath the camera.</p></header>
<nav><div><select aria-label="Run" id="run"><option value="">All runs</option></select>
<select aria-label="Scene" id="site"><option value="">All scenes</option><option value="city">City</option><option value="dune">Dune</option><option value="forest">Forest</option></select></div><p id="count"></p></nav>
<div class="wide"><table id="table"></table></div><p id="empty" class="warn" hidden>No complete matched flight and zoom pair for this selection.</p>
<p class="copy">Amber counts show poses with terrain or scene readiness warnings out of 121. Staged main includes only the launch workaround. A time comparison alone cannot establish visual equivalence.</p>
<section id="panel" hidden>
<div class="heading"><h2 id="name"></h2><div><button id="flight">Flight</button> <button id="zoom">Zoom</button></div></div>
<small id="meta"></small><div id="stats"></div>
<div class="legend"><b class="before">Before</b><b class="good">Trial</b><span>Frame time in ms</span><span class="warn">Dashed line at 30 FPS · bars show warnings</span></div>
<svg id="plot" viewBox="0 0 980 256" aria-label="Frame times across all 120 intervals"></svg>
<input id="scrub" aria-label="Frame" type="range" min="1" max="120" value="1">
<div id="focus"><p id="sample"></p><p id="was"></p><p id="now"></p></div><div id="notes"></div>
</section>
<details><summary>How to interpret this test</summary>
<p>Captured at 1280 × 720 internal and output resolution on the release renderer. The flight advances by 160 m/s of simulation at 30 positions per simulated second. The stationary zoom follows levels 2 → 2.55 → 1.8 → 2.55 → 2. The simulation worker stays paused. Timings include real rendering, streaming and uploads. The camera course and clock are injected, so these tests do not measure network play, live input latency or the number of frames a monitor actually presented.</p>
<p>Ready measures navigation to the first callback with controls available, including loading. The measurement uses local server assets. Each segment has 120 intervals between 121 consecutive frames. FPS is the number of intervals divided by elapsed seconds. The 95th percentile is the 114th sorted interval. Every hitch counts. The default warm-up uses 45 frames. A settled test holds the first pose longer if work is pending, then measures without waiting for streaming. The chart keeps both versions on one linear scale.</p>
<p>The interval counts compare each individual frame time to 1,000 divided by 30 or 60. A short interval after a stall gets credit only for itself. Fewer submitted trees can indicate a quality change. Check the independent picture study for local differences and delayed scenery.</p>
<p>Clean main is the source revision pinned for that run. Staged main adds the virtual Metal launch changes from the comparison build. Pairs with mismatched cameras, output, internal scale, clock, incomplete rendering or graphics errors are excluded from both segments. Timings with observers or GPU queries appear separately. A frame can pass its geometric checks while still looking visibly different. Inspect the separate synchronized pictures as well.</p>
</details>
<details><summary>Diagnostic pairs with additional measurement overhead</summary><div class="wide"><table id="diagnostics"></table></div></details>
<details><summary id="miss"></summary><div id="failures"></div></details>
<p class="copy"><br><a href="results.json">Download the comparison data</a></p>
</main><script>(${start.toString()})(${JSON.stringify(data).replaceAll('<','\\u003c')})</script></body></html>`
}
