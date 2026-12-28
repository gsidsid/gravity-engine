// node scripts/flight-study/suite-board.mjs SCORE_OR_DIR [SCORE_OR_DIR ...] [--out board.html]
// Only reads supplied score files. A board is portable and contains no links back to the workspace.
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const signals = ['faster','slower','mixed','inconclusive']
const statuses = ['baseline',...signals,'control','review','invalid','diagnostic']
const worlds = 'forest dune spaceport dustport snowport alpine ice badlands meadow marsh ocean raise city'.split(' ')
const views = 'native cockpit close follow chase chasezoom middle wide far overhead reverse zoom drag switch orbit return seam aloft brake hold'.split(' ')
const notes = {unmapped:'Globe missing',streaming:'Streaming',missingDetail:'Missing detail',pending:'Waiting for scene',
  belowGround:'Below ground',unfinishedScene:'Scene incomplete',differentResolution:'Render size changed',incompleteView:'View incomplete'}
const num = n => Number.isFinite(n) && n >= 0 ? n : null
const integer = n => Number.isSafeInteger(n) ? num(n) : null
const bool = b => typeof b === 'boolean' ? b : null
const member = (x,values,other='Other') => values.includes(x) ? x : other
const values = (object,keys) => Object.fromEntries(keys.split(' ').map(k => [k,num(object?.[k])]))
const issueCount = x => Array.isArray(x) ? x.length : 0

// File names, host arguments, exception strings, build locations and arbitrary
// labels are private. Assign local numbers even to distinct, redacted hosts.
function deviceName(s){
  return typeof s === 'string' && /^[a-zA-Z0-9 ()\[\].,:_+®™-]{1,180}$/.test(s) &&
    !/secret|credential|private|password|token|bearer|auth|api.?key|(?:gh[pousr]|sk|pk)[_-]|[A-Za-z0-9]{22}/i.test(s) ? s : null
}
function hardware(identity,id){
  const [os,release,arch,cpu,threads,ram,browser,,headed,software,gpu] = identity
  return {id,os:deviceName(os),release:deviceName(release),arch:deviceName(arch),cpu:deviceName(cpu),
    threads:integer(threads),ram:num(ram),browser:deviceName(browser),headed:bool(headed),software:bool(software),gpu:deviceName(gpu)}
}
function timing(c){
  if(!c)return null
  return {...values(c,'fps ms p95'),late30:num(c.late30 ?? c.at30?.fractionLate),worst:num(c.worst ?? c.max)}
}
const valid = t => t?.fps>0 && t.ms>0 && t.p95>0 && t.worst>=t.p95 && t.late30!==null && t.late30<=1
function block(b,launch){
  const c=b.costs, r=b.recovery
  const profile=Array.isArray(b.profile)&&b.profile.length>0&&b.profile.length===c?.n&&b.profile.length<=160&&
    b.profile.every(v=>Array.isArray(v)&&v.length===6&&v.every(x=>num(x)!==null&&x<1e10)&&
      v[0]>=.99&&v[0]<=4.65&&v[1]>0&&v[2]>0&&v[2]<Math.PI&&v[3]>0&&v[4]<=v[3]+.1&&integer(v[5])>0)&&
    Math.abs(Math.max(...b.profile.map(v=>v[3]))-c.max)<.001&&
    Math.abs(b.profile.reduce((a,v)=>a+v[3],0)/c.n-c.ms)<.001?
    b.profile.map(v=>v.map(x=>+x.toFixed(4))):null
  return {arm:member(b.arm,['A','B'],'?'),run:launch?.run??null,eligible:b.eligible===true,errors:issueCount(b.errors),
    profile,air:b.air?.length===2&&num(b.air[0])!==null&&num(b.air[1])!==null?[...b.air]:null,
    ...values(b,'warm meanCalls meanCpuMs'),cost:timing(c),n:integer(c?.n),over:integer(c?.over100),late:integer(c?.at30?.over),
    recovery:r?{...values(r,'frames ms longest first'),stable:typeof r.stable==='boolean'?r.stable:num(r.stable),
      unfinished:bool(r.unfinished)}:null,
    notes:Object.entries(notes).filter(([k])=>num(b.notes?.[k])>0).map(([k,label])=>[label,num(b.notes[k]),integer(b.examples?.[k])])}
}
export function boardData(scores){
  if(!Array.isArray(scores)||!scores.length)throw Error('Expected at least one score')
  const hosts=new Map()
  return scores.map((score,j)=>{
    if(![1,2].includes(score?.schema)||!Array.isArray(score.rows)||!Array.isArray(score.launches))
      throw Error('Expected score.json schema 1 or 2 in job '+(j+1))
    const machines=new Map(), byKey=new Map(), labels=new Map()
    const world=s=>{
      if(worlds.includes(s))return s
      if(!labels.has(s))labels.set(s,'Site '+(labels.size+1))
      return labels.get(s)
    }
    const launches=score.launches.map((l,i)=>{
      let host=null
      if(Array.isArray(l.identity)&&l.identity.length>=11){
        const key=JSON.stringify(l.identity)
        if(!hosts.has(key))hosts.set(key,hosts.size+1)
        host=hosts.get(key)
        machines.set(host,hardware(l.identity,host))
      }
      const size=Array.isArray(l.output)&&l.output.length===2&&l.output.every(n=>integer(n)>0)?l.output.join(' × '):null
      const id=typeof l.buildId==='string'&&/^[0-9a-f]{64}$/i.test(l.buildId)?l.buildId.slice(0,10):null
      const item={run:i+1,site:world(l.site),arm:member(l.arm,['A','B'],'?'),host,size,id,
        ...values(l,'first port scenery ready readyView plan cases'),errors:issueCount(l.errors)}
      if(typeof l.key!=='string'||byKey.has(l.key))throw Error('Missing or duplicate launch key')
      byKey.set(l.key,item)
      return item
    })
    const rows=score.rows.map((r,i)=>{
      const site=world(r.site),route=member(r.route,['launch','low','street','high','space'])
      const view=typeof r.view==='string'&&/^at\d{4}$/.test(r.view)?r.view:member(r.view,views)
      const input=Array.isArray(r.blocks)?r.blocks:[], refs=input.map(b=>byKey.get(b.key))
      const blocks=input.map((b,k)=>block(b,refs[k]))
      // The grid reader separately matches all the same-build paths.
      // Expose their absolute cost without weakening the original result.
      const available=[]
      for(const arm of ['A','B']){
        const single=score.byBuild?.find?.(x=>x.arm===arm)
        const child=single?.cases?.[i],repeats=blocks.filter(b=>b.arm===arm)
        const members=launches.filter(l=>l.arm===arm&&l.site===site)
        if(child?.status!=='measured'||child.id!==r.id||child.pass!==r.pass||!members.length||
          members.length!==single.expected||members.length!==repeats.length||
          !members.every(l=>!l.errors&&l.id&&l.host&&l.host===members[0].host&&l.id===members[0].id)||
          !members.every(l=>repeats.some(b=>b.run===l.run&&b.eligible&&!b.errors&&valid(b.cost))))continue
        available.push(arm)
      }
      const issues=[],candidate=r.comparison
      let status=member(r.status,statuses,'invalid'),reference=null,trial=null,change=null,signal=null
      if(issueCount(r.errors))issues.push(issueCount(r.errors)+' recorded errors')
      if(!blocks.length||refs.some((l,k)=>!l||l.site!==site||l.arm!==blocks[k].arm||l.errors||
          blocks[k].errors||input[k].pass!==r.pass||input[k].id!==r.id)||new Set(refs).size!==blocks.length)
        issues.push('Missing, failed or mismatched runs')
      if(refs.length>1&&(!refs[0]?.host||refs.some(l=>l?.host!==refs[0].host||l?.size!==refs[0].size)))
        issues.push('Unmatched hardware or output')
      for(const arm of ['A','B']){
        const ids=input.filter(b=>b.arm===arm).map(b=>score.launches[byKey.get(b.key)?.run-1]?.buildId)
        if(new Set(ids).size>1)issues.push('Different builds within arm '+arm)
      }
      if(![r.speed,r.pass].every(n=>integer(n)!==null))issues.push('Invalid scenario')
      if(issues.length)status='invalid'
      if(signals.includes(status)||status==='control'){
        const order=blocks.map(b=>b.arm).join('')
        const a=timing(candidate?.reference),b=timing(candidate?.trial)
        const ids=refs.map(l=>score.launches[l.run-1].buildId)
        const identified=ids.every(id=>typeof id==='string'&&/^[0-9a-f]{64}$/i.test(id))
        const identical=identified&&new Set(ids).size===1
        if(!/^(ABBA|BAAB)+$/.test(order)||!blocks.every(t=>t.eligible&&valid(t.cost))||
           !valid(a)||!valid(b)||!(num(candidate?.ratio)>0)||candidate.status!==status||
           (status==='control'&&identified&&!identical)){
          status='invalid'
          issues.push('Unverified comparison')
        }else{
          reference=a;trial=b;change=candidate.ratio-1
          if(status==='control'||identical){
            signal=status==='control'?member(candidate.signal,signals,'unknown'):status
            status='control'
          }
        }
      }else if(status==='baseline'){
        if(!blocks.every(t=>t.arm==='A'&&t.eligible&&valid(t.cost))){
          status='invalid';issues.push('Incomplete baseline')
        }else if(blocks.length===1)reference=blocks[0].cost
      }
      return {i,site,route,view,pass:integer(r.pass),speed:['space','launch'].includes(route)?'frozen':integer(r.speed),status,reference,trial,change,signal,blocks,issues,available,
        split:!!trial&&change<0&&trial.p95>reference.p95,
        noise:trial?num(candidate.worstDrift):null,tail:!!trial&&candidate.tailRegression===true,
        visual:Array.isArray(r.visual)?r.visual.map(v=>member(v,['clear','changed','invalid','review','uncertain'],'unverified')):[]}
    })
    return {job:j+1,schema:score.schema,launches,rows,hosts:[...machines.values()]}
  })
}

// A grid verifies content IDs and an identical plan across its lanes.
// Only combine the display. Each timing, paired result, hardware reference
// and launch remains local to its original recording.
export function allCourses(jobs){
  const hosts=new Map(),launches=[],rows=[]
  for(const j of jobs){
    for(const h of j.hosts)hosts.set(h.id,h)
    const base=launches.length
    for(const l of j.launches)launches.push({...l,run:base+l.run})
    for(const r of j.rows)rows.push({...r,i:rows.length,
      blocks:r.blocks.map(b=>({...b,run:b.run==null?null:base+b.run}))})
  }
  return {job:0,launches,rows,hosts:[...hosts.values()]}
}

function show(jobs,together,combine){
  const $=id=>document.getElementById(id)
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const number=(n,d=1)=>Number.isFinite(n)?n.toFixed(d):'—'
  const pct=(n,signed=false)=>Number.isFinite(n)?(signed&&n>0?'+':'')+(100*n).toFixed(1)+'%':'—'
  const seconds=n=>n===null?'—':number(n/1000,2)
  const name=s=>/^at\d{4}$/.test(s)?'Custom zoom '+(Number(s.slice(2))/1000).toFixed(3):
    s==='chasezoom'?'Chase zoom':s==='follow'?'Exterior track':s==='control'?'Control · Diagnostic':s[0].toUpperCase()+s.slice(1)
  const split=r=>r.split?'Time ↓ · p95 ↑ '+pct(r.trial.p95/r.reference.p95-1):''
  const labelSpeed=s=>s==='frozen'?'Frozen source':s+' m/s'
  const sortSpeed=(a,b)=>(a==='frozen'?Infinity:a)-(b==='frozen'?Infinity:b)
  const title=r=>[name(r.site),name(r.route),name(r.view),labelSpeed(r.speed),'Pass '+(r.pass+1)].join(' · ')
  const runName=l=>l.arm+' · '+(l.run??'?')
  const badge=status=>`<span class="tag ${status}">${name(status)}</span>`
  const filters=['site','route','view','speed','status']
  let job
  const select=(key,values,label)=>{
    const sel=$(key)
    sel.replaceChildren(new Option(label,''),...values.map(v=>new Option(key==='speed'?labelSpeed(v):name(v),v)))
  }
  const table=(head,rows)=>`<div class="scroll" tabindex="0"><table><thead><tr>${head.map(h=>'<th scope="col">'+h+'</th>').join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
  const tr=a=>'<tr>'+a.map((x,i)=>i?'<td>'+x+'</td>':'<th scope="row">'+x+'</th>').join('')+'</tr>'
  const stamp=(r)=>'data-open="'+r.i+'"'
  function pacing(r){
    const runs=r.blocks.filter(b=>b.profile&&b.eligible)
    if(!runs.length||['review','invalid','diagnostic'].includes(r.status))return ''
    const w=760,h=115,top=92
    const peak=Math.max(50,...runs.map(b=>b.cost.worst))
    const high=1000/30
    const point=(v,i,n)=>((i+.5)/n*w).toFixed(1)+','+(top*(1-v)).toFixed(1)
    const series=(a,fn)=>a.map((v,i)=>point(fn(v),i,a.length)).join(' ')
    const lines=[30,60].map(fps=>{
      const y=top*(1-1000/fps/peak)
      return '<path stroke="#647789" stroke-dasharray="3 4" d="M0 '+y+' H'+w+'"/>'
    }).join('')
    const first=runs[0].profile,levels=first.map(v=>v[0])
    const lo=Math.min(...levels),hi=Math.max(...levels)
    const lens=hi-lo<.001?'Level '+number(lo,3):'Levels '+number(lo,3)+' – '+number(hi,3)
    let html='<h3>Frame time through the camera move</h3><p>'+lens+'. Each row uses the same 0 to '+number(peak)+' ms scale. The dashed lines mark 30 and 60 Hz. The gold line tracks zoom across poses.</p>'
    for(const b of runs){
      const a=b.profile
      const j=a.findIndex(v=>v[3]===Math.max(...a.map(q=>q[3])))
      const [level,range,fov,dt,cpu,calls]=a[j]
      const tone=b.arm==='B'?'#69e7c0':'#99c7ff'
      const dots=a.map(([l,d,f,ms,c,n],i)=>{
        const x=(i*w/a.length).toFixed(2)
        const label='Pose '+(i+1)+' · level '+number(l,3)+' · '+number(d)+' m · '+number(f,3)+' rad · '+number(ms)+' ms · CPU '+number(c)+' ms · '+n+' calls'
        return '<rect x="'+x+'" y="0" width="'+(w/a.length+.1)+'" height="'+top+'" fill="transparent"><title>'+label+'</title></rect>'
      }).join('')
      const marker=point(dt/peak,j,a.length).split(',')
      html+='<div class="trace"><b>'+runName(b)+'</b><span>Peak '+number(dt)+' ms at pose '+(j+1)+' · level '+number(level,3)+' · '+number(range)+' m · '+number(fov,3)+' rad · CPU '+number(cpu)+' ms · '+calls+' calls</span></div>'
      html+='<svg class="profile" viewBox="-3 -5 '+(w+6)+' '+h+'" role="img" aria-label="Frame intervals for '+runName(b)+'">'+lines+
        '<polyline fill="none" stroke="#ffc77b" stroke-opacity=".65" points="'+series(a,v=>.12+.72*(v[0]-lo)/Math.max(.001,hi-lo))+'"/>'+
        '<polyline fill="none" stroke="'+tone+'" stroke-width="2.2" points="'+series(a,v=>v[3]/peak)+'"/>'+
        '<circle cx="'+marker[0]+'" cy="'+marker[1]+'" r="3.2" fill="'+(dt>high?'#ff999e':tone)+'"/>'+dots+'</svg>'
    }
    return html
  }
  const values=t=>[number(t?.fps),number(t?.ms),number(t?.p95),pct(t?.late30),number(t?.worst)]
  function expand(r){
    $('detail-title').textContent=title(r)
    let html=badge(r.status)+' '+r.issues.join(' · ')
    if(r.signal)html+='<p><b>A/A diagnostic.</b> Both arms use the same build. The original screen returned “'+r.signal+'”. This measures repeat variation.</p>'
    if(r.visual.length)html+=' · Image checks '+r.visual.join(', ')
    if(r.trial){
      if(r.split)html+='<p class="split">Frame time fell while p95 rose from '+number(r.reference.p95)+' to '+number(r.trial.p95)+' ms.</p>'
      html+=`<p>Frame time changed by <b>${pct(r.change,true)}</b>. Worst same-build drift was ${pct(r.noise)}. ${r.tail?'The scorer flagged a longer tail.':''}</p>`
      html+=table(['Arm','FPS','Mean ms','p95 ms','30 Hz late','Worst ms'],[tr(['A · Reference',...values(r.reference)]),tr([r.signal?'B · Repeat':'B · Trial',...values(r.trial)])])
    }
    if(r.speed==='frozen')html+='<p>Time and position are frozen at the source state. The saved ship may have nonzero airspeed.</p>'
    html+='<h3>Recorded runs</h3>'
    if(!r.blocks.length)html+='<p>No run data.</p>'
    else{
      if(!r.reference)html+='<p>Shown individually. No comparison is available for this case.</p>'
      html+=table(['Run','Host','Intervals','FPS','Mean ms','p95 ms','30 Hz late','Worst ms','Late count','Over 100 ms','Warm s','Calls','Airspeed m/s'],r.blocks.map(b=>{
        const host=job.launches[b.run-1]?.host
        return tr([runName(b),host?'H'+host:'—',b.n??'—',...values(b.cost),b.late??'—',b.over??'—',seconds(b.warm),number(b.meanCalls,0),b.air?[...new Set(b.air.map(x=>number(x)))].join(' – '):'—'])
      }))
      html+=pacing(r)
      html+='<h3>Readiness</h3>'
      html+=table(['Run','Wait ms','Waiting frames','Longest','First','Stable','Last pose','Checks'],r.blocks.map(b=>{
        const t=b.recovery
        const checks=b.notes.map(([s,n,i])=>s+' × '+n+(i==null?'':' from pose '+i))
        if(b.errors)checks.unshift(b.errors+' errors')
        return tr([runName(b),number(t?.ms),t?.frames??'—',t?.longest??'—',t?.first??'—',t?.stable??'—',
          t?.unfinished==null?'—':t.unfinished?'Waiting':'Ready',checks.join('<br>')||'—'])
      }))
      html+='<p>Wait is the longest observed time awaiting readiness. Streaming can continue after the current view is ready. A dash means the score lacks the measurement.</p>'
    }
    $('detail').innerHTML=html
    $('dialog').showModal()
    $('dialog').scrollTop=0
  }
  function choose(){
    job=jobs[+$('jobs').value]
    $('host').innerHTML=job.hosts.map(h=>`<div><b>H${h.id}</b> ${[h.cpu,h.threads?h.threads+' logical CPUs':null,h.ram?number(h.ram/2**30,1)+' GiB':null,h.os,h.release,h.arch,h.browser?'Chromium '+h.browser:null,h.headed?'Foreground window':null,h.software?'Software rendering':null].filter(Boolean).map(esc).join(' · ')}<small>${esc(h.gpu??'GPU unavailable')}</small></div>`).join('')||'Hardware not recorded'
    $('launches').innerHTML=table(['Run','World','Host','Build','Output','First s','Port s','Scenery s','Ready s','Replay s','Plan ms','Cases'],job.launches.map(l=>
      tr([runName(l),name(l.site),l.host?'H'+l.host:'—',l.id??'—',l.size??'—',...[l.first,l.port,l.scenery,l.ready,l.readyView].map(seconds),number(l.plan),l.errors?'Failed':l.cases??'—'])))
    $('start').textContent='Initial loading · '+job.launches.length+' launches'
    const clean=['A','B'].map(a=>job.launches.filter(l=>l.arm===a)).filter(arr=>arr.length)
    $('reliability').textContent=clean.map(arr=>arr[0].arm+' '+arr.filter(l=>!l.errors).length+'/'+arr.length+' clean').join(' · ')
    for(const key of filters){
      const list=[...new Set(job.rows.map(r=>r[key]).filter(v=>v!==null))]
      select(key,key==='speed'?list.sort(sortSpeed):list.sort(),{site:'All worlds',route:'All routes',view:'All cameras',speed:'All speeds',status:'All statuses'}[key])
    }
    render()
  }
  function cell(r){
    const a=r.reference,b=r.trial,t=b??a
    const message=r.status==='diagnostic'?'Diagnostic only':r.status==='baseline'?'Separate runs':'Withheld'
    const body=t?`<strong>${b?'<small>'+number(a.fps)+' → </small>':''}${number(t.fps)} <em>FPS</em></strong>
      <small>p95 ${number(t.p95)} ms · ${pct(t.late30)} late</small>`:`<strong>${message}</strong><small>${r.blocks.length} recorded runs</small>`
    const label=t?(b?'Reference '+number(a.fps)+' FPS, '+(r.signal?'same-build repeat ':'trial '):'')+number(t.fps)+' FPS, p95 '+number(t.p95)+' ms, '+pct(t.late30)+' late':message
    return `<button class="cell ${r.status}" ${stamp(r)} aria-label="${title(r)}, ${name(r.status)}, ${label}, ${split(r)} open details">
      <span>${badge(r.status)} <b>${b?pct(r.change,true):''}</b></span>${body}
      ${r.signal?'<small>A/A signal · '+r.signal+'</small>':''}${r.split?'<small class="split">'+split(r)+'</small>':''}</button>`
  }
  function reliability(rows){
    const lines=[]
    for(const arm of ['A','B']){
      const subset=rows.filter(r=>r.available.includes(arm))
      if(!subset.length)continue
      const runs=r=>r.blocks.filter(b=>b.arm===arm)
      const passes=hz=>subset.filter(r=>runs(r).every(b=>b.cost.p95<=1000/hz&&b.cost.worst<=100)).length
      const fields=bs=>['fps','p95','worst'].map(k=>bs.map(b=>number(b.cost[k])).join(' / '))
      lines.push('<h3>'+arm+' alone · '+subset.length+' ready case'+(subset.length===1?'':'s')+' · '+passes(30)+' at 30 Hz · '+passes(60)+' at 60 Hz</h3>')
      lines.push(table(['Case','Host','FPS','p95 ms','Worst ms'],subset.map(r=>{
        const t=runs(r)
        return tr(['<button '+stamp(r)+'>'+title(r)+'</button>','H'+job.launches[t[0].run-1].host,...fields(t)])
      })))
    }
    $('solo').hidden=!lines.length
    $('each').innerHTML=lines.join('')
  }
  function render(){
    const rows=job.rows.filter(r=>filters.every(k=>!$(k).value||String(r[k])===$(k).value))
    reliability(rows)
    const measured=rows.flatMap(r=>r.blocks.filter(b=>b.cost&&b.eligible&&r.status!=='invalid').map(b=>({r,b})))
    const extreme=(label,k,fmt)=>{
      const top=measured.filter(x=>x.b.cost[k]!=null).sort((x,y)=>y.b.cost[k]-x.b.cost[k])[0]
      return top?`<button class="metric" ${stamp(top.r)}>${label}<strong>${fmt(top.b.cost[k])}</strong><small>${name(top.r.site)} · ${name(top.r.view)} · ${labelSpeed(top.r.speed)} · ${runName(top.b)}</small></button>`:'<div class="metric">'+label+'<strong>—</strong></div>'
    }
    const ready=job.launches.filter(l=>!l.errors&&l.ready!=null&&(!$('site').value||$('site').value===l.site)).sort((a,b)=>b.ready-a.ready)[0]
    const controls=rows.filter(r=>r.status==='control').length
    const screened=rows.filter(r=>r.reference||r.status==='baseline'&&r.blocks.length)
    const hits=fps=>screened.filter(r=>{
      const active=r.blocks.filter(b=>r.status==='baseline'||r.status==='control'||b.arm==='B')
      return active.length&&active.every(b=>b.eligible&&b.cost?.p95<=1000/fps&&b.cost.worst<=100)
    }).length
    $('targets').innerHTML='<b>'+hits(30)+' at 30 Hz</b><b>'+hits(60)+' at 60 Hz</b><span>Across '+screened.length+' usable cases · '+(rows.length-screened.length)+' withheld or diagnostic</span>'
    $('overview').innerHTML=`<div class="metric">Showing<strong>${rows.length} <small>/ ${job.rows.length} cases</small></strong><small>${rows.filter(r=>r.trial&&!r.signal).length} matched comparisons${controls?' · '+controls+' A/A diagnostics':''}</small></div>`+
      extreme('Worst interval','worst',v=>number(v)+' ms')+extreme('Most time late · 30 Hz','late30',pct)+
      `<a class="metric" href="#startup">Longest launch<strong>${ready?seconds(ready.ready)+' s':'—'}</strong><small>${ready?name(ready.site)+' · '+runName(ready):'No ready time'}</small></a>`
    const worst=measured.filter(x=>x.b.cost.worst!=null).sort((x,y)=>y.b.cost.worst-x.b.cost.worst).slice(0,5)
    $('hitches').innerHTML=worst.length?table(['Case','Run','Host','Worst ms','p95 ms','30 Hz late','Late count','Over 100 ms'],worst.map(({r,b})=>{
      const host=job.launches[b.run-1]?.host
      return tr(['<button '+stamp(r)+'>'+title(r)+'</button>',runName(b),host?'H'+host:'—',number(b.cost.worst),number(b.cost.p95),
        pct(b.cost.late30),b.late??'—',b.over??'—'])
    })):'<p>No eligible timings in this selection.</p>'
    const groups=new Map(), speeds=[...new Set(rows.map(r=>r.speed))].sort(sortSpeed)
    for(const r of rows){
      const k=[r.site,r.route,r.view,r.pass].join('|')
      if(!groups.has(k))groups.set(k,new Map())
      const g=groups.get(k)
      if(!g.has(r.speed))g.set(r.speed,[])
      g.get(r.speed).push(r)
    }
    const body=[...groups.values()].map(g=>{
      const r=g.values().next().value[0]
      return tr([`<b>${name(r.site)}</b><small>${name(r.route)} · Pass ${r.pass+1}</small>`,name(r.view),...speeds.map(s=>g.get(s)?.map(cell).join('')??'—')])
    })
    $('matrix').innerHTML=body.length?table(['World / route','Camera',...speeds.map(labelSpeed)],body):'<p>No cases match these filters.</p>'
    $('count').textContent=rows.length+' of '+job.rows.length+' cases'
  }
  if(together&&jobs.length>1)jobs.unshift(combine(jobs))
  $('jobs').replaceChildren(...jobs.map((j,i)=>new Option(j.job===0?'All courses · '+(jobs.length-1)+' recordings':'Job '+j.job+' · '+(j.hosts.map(h=>'H'+h.id).join(', ')||'No host')+' · '+[...new Set(j.rows.map(r=>name(r.site)))].join(', '),i)))
  $('jobs').onchange=choose
  for(const key of filters)$(key).onchange=render
  $('reset').onclick=()=>{for(const k of filters)$(k).value='';render()}
  document.addEventListener('click',e=>{
    const open=e.target.closest('[data-open]')
    if(open)expand(job.rows[+open.dataset.open])
    if(e.target.closest('a[href="#startup"]'))$('startup').open=true
  })
  choose()
}

const style=`
:root{color-scheme:dark;--bg:#0b121c;--line:#2a394d;--muted:#a6b9cd;--ink:#edf5ff;--panel:#121e2c;--mint:#69e7c0;--gold:#ffc77b}
*{box-sizing:border-box}
body{margin:0;background:linear-gradient(150deg,#152b38,transparent 470px),var(--bg);color:var(--ink);font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1460px;margin:0 auto;padding:30px clamp(16px,4vw,64px) 70px}
h1,h2,h3,p{margin:0}h1{font-size:clamp(28px,3vw,40px);letter-spacing:-.04em;line-height:1.25;margin:.2em 0}h2{font-size:21px}h3{margin:22px 0 8px}
p,small,#host,#count{color:var(--muted)}small{font-size:13px;display:block}
p{margin:6px 0 13px;max-width:96ch}strong,b{color:var(--ink)}
header,.bar{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
header{margin-bottom:16px}.eyebrow{font-size:12px;letter-spacing:.15em;text-transform:uppercase;color:var(--mint);font-weight:700}
#host{font-size:14px;border-left:2px solid #407676;padding-left:14px;margin:8px 0 23px}
#host div+div{margin-top:8px}#host b{color:var(--mint);margin-right:8px}
#targets,.trace{display:flex;gap:6px 22px;flex-wrap:wrap;color:var(--muted);font-size:14px}
#targets b{color:var(--ink)}.trace{font-size:13px;margin-top:6px}
.profile{display:block;width:100%;max-height:140px;margin:4px auto 8px;background:#0b1521;border-radius:5px}
.profile rect:hover{fill:#99c7ff22}
select,button,a{font:inherit;color:inherit;cursor:pointer;text-decoration:none}button,select{background:#162637;border:1px solid #384c64;border-radius:8px;padding:8px 13px}
select{display:block;margin-top:4px;width:100%}label{font-size:13px;color:var(--muted)}label select{color:var(--ink);font-size:15px}
button:hover,select:hover,a:hover{background:#20364a;border-color:#5c90af}
:focus-visible{outline:3px solid var(--gold);outline-offset:2px}
header label{width:min(100%,440px)}.filters{display:grid;grid-template-columns:repeat(5,minmax(0,1fr)) auto;align-items:end;gap:12px}
#overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:17px 0}
.metric{border:1px solid var(--line);border-radius:12px;background:var(--panel);display:block;text-align:left;padding:14px 18px;color:var(--muted);font-size:14px}
.metric strong{display:block;font-size:clamp(22px,2vw,29px);letter-spacing:-.03em;margin:3px 0}
.metric strong small,.cell strong small{display:inline;font-weight:400;letter-spacing:0}
.metric small{overflow-wrap:anywhere}
details{border:1px solid var(--line);border-radius:10px;padding:12px 16px;margin:12px 0 22px}
.panels{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 16px}
.panels details{margin:0;padding:8px 12px;max-width:100%;font-size:14px}
.panels details[open]{width:100%;order:1}
.panels .scroll{max-height:56vh}#reliability{font-weight:400;margin-left:6px;color:var(--muted)}
#each .scroll{margin-top:8px}#each h3{font-size:15px}
@media(min-width:891px){
main{padding-top:18px}h1{font-size:31px}header{margin-bottom:8px}
#host{margin:8px 0 12px}#host small{display:inline;margin-left:8px}
#overview{margin:12px 0}.metric{padding:10px 13px}.metric strong{font-size:23px}
}
summary{cursor:pointer;font-weight:600;color:#c8daea}details p{font-size:14px}
.scroll{overflow:auto;border-radius:10px;border:1px solid var(--line);background:#101b29}
table{border-collapse:separate;border-spacing:0;width:100%;white-space:nowrap;font-size:14px}
th,td{text-align:right;border-bottom:1px solid var(--line);padding:11px 14px}
th:first-child{text-align:left}tbody th{font-weight:500}tbody tr:last-child>*{border:0}
thead th{position:sticky;top:0;z-index:1;background:#1b2c40;font-weight:600;color:#cbdced}
#matrix .scroll{max-height:72vh}#matrix th,#matrix td{text-align:left}
#matrix td{padding:6px;color:#c6d7e9}#matrix td:nth-child(n+3){min-width:215px}
#matrix td:nth-child(2){padding:0 14px}#matrix th:first-child{position:sticky;left:0;background:#101b29}
#matrix thead th:first-child{z-index:2;background:#1b2c40}
.cell{display:block;width:100%;text-align:left;background:#172536;padding:9px 13px;border-color:transparent;border-left:3px solid var(--tone)}
.cell+.cell{margin-top:5px}.cell:hover{background:#21364b;border-left-color:var(--tone)}
.cell span:first-child{display:flex;justify-content:space-between;gap:10px}.cell strong{font-size:20px}
.cell strong small{font-size:17px}.cell em{font-size:12px;color:var(--muted);font-style:normal}
.cell b,.tag{color:var(--tone,#b6c9db)}.tag{font-size:13px;font-weight:650}
.faster{--tone:var(--mint)}.slower,.invalid{--tone:#ff999e}.review,.mixed{--tone:var(--gold)}
.baseline{--tone:#99c7ff}.diagnostic{--tone:#cab6ff}.inconclusive{--tone:#c4d2e1}
.control{--tone:#72dafa}.split{color:var(--gold);font-weight:600}
dialog{background:var(--panel);color:var(--ink);width:min(1080px,95vw);max-height:90vh;border:1px solid #526980;border-radius:15px;padding:24px}
dialog::backdrop{background:#040b16cc}dialog form{position:sticky;top:0;float:right;z-index:4}dialog h2{padding-right:70px;margin-bottom:8px}
dialog p{font-size:14px}dialog .scroll{margin-top:8px}
@media(max-width:890px){#overview,.filters{grid-template-columns:1fr 1fr}.metric{padding:12px}.filters button{align-self:end}}
@media(max-width:580px){body{font-size:14px}.metric{font-size:12px}#overview{gap:7px}#matrix th:first-child{position:static}dialog{padding:14px}h2{font-size:18px}}
`

export function boardHTML(scores,{together=false}={}){
  const data=JSON.stringify(boardData(scores)).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>Flight performance · Replay review</title><style>${style}</style></head>
<body><main>
<header><div><div class="eyebrow">Flight lab &nbsp; / &nbsp; Screening only</div><h1>Flight performance</h1>
<small>Renderer submissions in a scripted replay. Gameplay and visual quality need separate checks.</small></div>
<label>Recording<select id="jobs"></select></label></header>
<div id="host"></div>
<section class="filters" aria-label="Filter cases">
<label>World<select id="site"></select></label><label>Route<select id="route"></select></label>
<label>Camera<select id="view"></select></label><label>Speed<select id="speed"></select></label>
<label>Result<select id="status"></select></label><button id="reset">Clear filters</button>
</section>
<div id="overview"></div>
<div id="targets"></div>
<section class="panels">
<details id="startup"><summary><span id="start">Initial loading</span><span id="reliability"></span></summary><p>Seconds since navigation for every launch in the recording. Route planning is measured separately in milliseconds.</p><div id="launches"></div></details>
<details id="solo"><summary>Each build separately</summary><p>Only cases with every repeat of the same build ready and matched appear here. A failed reference blocks a comparison. You can still see whether the trial itself met a frame budget. Repeats are in launch order.</p><div id="each"></div></details>
<details><summary>Slowest intervals</summary><p>Up to five eligible runs with the longest single frame interval in the selection. Late count uses the 30 Hz budget.</p><div id="hitches"></div></details>
</section>
<div class="bar"><h2>Camera and speed</h2><small id="count" aria-live="polite"></small></div>
<p>Open a cell for the camera trace. FPS reads A → B. Negative frame-time changes are faster.</p>
<div id="matrix"></div>
<details open><summary>How to read the results</summary>
<p>Each trial repeat must meet the p95 target without a gap over 100 ms. For baselines and same-build controls all repeats count.</p>
<p><b>A</b> is the reference. <b>B</b> is the trial. Changes use the scorer’s matched frame-time ratio. Runs stay in recorded order. The same machine label means matching recorded hardware and browser settings, which cannot establish physical host identity.</p>
<p><b>p95</b> is the 95th percentile of frame intervals, in milliseconds. For a comparison the scorer reports the median of each arm’s p95 values. <b>30 Hz late</b> is the share of time beyond the 33.33 ms budget per interval. The two worst-case cards use individual eligible runs in the filter. Longest launch follows the world filter.</p>
<p><b>Faster</b> and <b>slower</b> are screening signals. <b>Mixed</b> flags a tail regression. <b>Inconclusive</b> includes noise and disagreement. <b>Review</b> and <b>invalid</b> withhold comparisons. <b>Diagnostic</b> runs can include image readbacks or draw queries. Independent baselines stay separate. A dash marks missing data.</p>
<p><b>Control</b> is a same-build A/A diagnostic. Its original signal shows how easily repeat variation can resemble an improvement. <b>Time ↓ · p95 ↑</b> highlights lower frame time paired with a worse 95th percentile.</p>
<p>Speed is horizontal travel per simulated second. Frozen source holds an initial state, which can carry nonzero airspeed. Exterior track uses the route bearing. Chase turns with the ship. Brake stops halfway. Hold pauses at a zoom level. Seam crosses the cockpit transition and Aloft enters orbit. A custom zoom number is the navigation level. It moves the camera and can change its field of view. Timing alone cannot establish identical detail or input responsiveness.</p>
</details></main>
<dialog id="dialog" aria-labelledby="detail-title"><form method="dialog"><button autofocus>Close</button></form><h2 id="detail-title"></h2><div id="detail"></div></dialog>
<script type="application/json" id="records">${data}</script>
<script>(${show})(JSON.parse(document.getElementById('records').textContent),${together===true},${allCourses})</script></body></html>`
}

export function main(args=process.argv.slice(2)){
  const {positionals,values:{out}}=parseArgs({args,allowPositionals:true,options:{out:{type:'string'}}})
  if(!positionals.length)throw Error('Usage: node scripts/flight-study/suite-board.mjs SCORE_OR_DIR [...] [--out board.html]')
  const inputs=positionals.map(p=>statSync(p).isDirectory()?join(p,'score.json'):p)
  const target=resolve(out??join(dirname(inputs[0]),'board.html'))
  if(!/\.html?$/i.test(target)||inputs.some(p=>resolve(p)===target))throw Error('Expected a separate HTML output')
  const html=boardHTML(inputs.map(f=>JSON.parse(readFileSync(f,'utf8'))))
  writeFileSync(target,html)
  return target
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(main())
