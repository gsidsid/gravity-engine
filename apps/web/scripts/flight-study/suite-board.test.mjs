import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { boardData, boardHTML, main } from './suite-board.mjs'

function sample(schema=2,order='ABBA',site='dustport'){
  const id='low-follow-100'
  const metrics=(arm)=>arm==='A'?
    {fps:25,ms:40,p95:58,worst:110,late30:.22}:{fps:31.25,ms:32,p95:43,worst:91,late30:.12}
  const launches=Array.from(order,(arm,i)=>({site,arm,key:site+'-0-'+i+'-'+arm,first:1200,ready:17645,readyView:18100,
    errors:[],identity:['darwin','25.6','arm64','Apple M4 Pro (Virtual)',6,24*2**30,'161.0',[],true,false,'Apple GPU',6],
    ...(schema===2?{output:[1280,720],buildId:arm.toLowerCase().repeat(64)}:{})}))
  const blocks=launches.map(({arm,key})=>{
    const {fps,ms,p95,late30,worst}=metrics(arm)
    return {id,arm,key,pass:0,errors:[],eligible:true,warm:430,notes:{streaming:11},examples:{streaming:0},
      costs:{n:64,ms,fps,p95,max:worst,over100:arm==='A'?1:0,at30:{fractionLate:late30,over:10}},
      ...(schema===2?{recovery:{frames:0,ms:0,unfinished:false,longest:0,first:null,stable:0}}:{})}
  })
  const comparison=order.includes('B')?{status:'faster',ratio:.8,reference:metrics('A'),trial:metrics('B'),worstDrift:.03}:null
  const rows=[{site,id,view:'follow',speed:100,route:'low',pass:0,status:comparison?'faster':'baseline',comparison,blocks,errors:[]}]
  return {schema,launches,rows}
}

test('old baselines, new comparisons, missing recovery and per-host jobs stay distinct',()=>{
  const a=sample(1,'A'),b=sample(),c=sample(2,'BAAB')
  for(const l of c.launches)l.identity[4]=3
  const [old,trial,other]=boardData([a,b,c])
  assert.equal(old.rows[0].reference.fps,25)
  assert.equal(old.rows[0].trial,null)
  assert.equal(old.rows[0].blocks[0].recovery,null)
  assert.equal(old.launches[0].size,null)
  assert.equal(trial.launches[0].size,'1280 × 720')
  assert.equal(trial.launches[0].id,'a'.repeat(10))
  assert.equal(trial.rows[0].blocks[0].recovery.ms,0)
  assert.equal(trial.rows[0].blocks[0].recovery.unfinished,false)
  assert.equal(trial.rows[0].trial.late30,.12)
  assert.equal(trial.rows[0].status,'faster')
  assert.equal(other.rows[0].status,'faster')
  assert.equal(old.hosts[0].id,trial.hosts[0].id)
  assert.notEqual(trial.hosts[0].id,other.hosts[0].id)
})

test('unbalanced, incomplete or mismatched evidence cannot produce speed comparisons',()=>{
  for(const edit of [
    s=>s.launches[0].identity[4]++,
    s=>s.launches[1].output=[1920,1080],
    s=>s.launches[2].buildId='c'.repeat(64),
    s=>s.launches[1].errors.push('failure'),
    s=>s.rows[0].blocks[0].pass++,
    s=>s.rows[0].blocks[2].eligible=false,
    s=>s.rows[0].blocks[0].key='missing',
    s=>s.rows[0].blocks.pop(),
    s=>s.rows[0].comparison.trial.p95=null,
    s=>s.rows[0].comparison.ratio=Infinity,
  ]){
    const score=sample()
    edit(score)
    const [j]=boardData([score])
    assert.equal(j.rows[0].status,'invalid')
    assert.equal(j.rows[0].trial,null)
    assert.equal(j.rows[0].change,null)
  }
  const [b]=boardData([sample(1,'AA')])
  assert.equal(b.rows[0].reference,null)
  assert.equal(b.rows[0].blocks.length,2)
  assert.throws(()=>boardData([{schema:3}]),/schema/)
})

test('only whitelisted fields reach the portable document',()=>{
  const s=sample()
  const marker='do-not-export'
  const secret='/Users/'+marker+'/sample</script><script>broken'
  s.root=secret
  for(const l of s.launches){
    l.build=secret
    l.identity[7]=['--password='+marker]
    l.identity[10]='Bearer '+marker
    l.identity[3]=secret
  }
  const r=s.rows[0]
  r.errors=[secret];r.visual=[secret];r.site=secret;r.route=secret;r.view=secret
  r.blocks[0].notes[marker]=1
  const html=boardHTML([s])
  assert.doesNotMatch(html,/do-not-export|broken|\/Users|https?:\/\//)
  assert.match(html,/default-src 'none'/)
  assert.equal((html.match(/<\/script>/g)??[]).length,2)
})

// Exercise the embedded script without installing or starting a browser.
function page(html){
  const records=html.match(/id="records">([^<]*)<\/script>/)[1]
  const source=html.match(/<script>([\s\S]+?)<\/script>/)[1]
  const nodes=Object.fromEntries([...html.matchAll(/ id="([\w-]+)"/g)].map(([,id])=>[id,{
    replaceChildren(...list){this.options=list;this.value=String(list[0].value)},
    showModal(){this.open=true},
  }]))
  nodes.records.textContent=records
  const document={getElementById:id=>nodes[id],addEventListener(type,fn){this[type]=fn}}
  runInNewContext(source,{document,Option:class { constructor(label,value){this.label=label;this.value=value} }})
  nodes.open=i=>document.click({target:{closest:key=>key==='[data-open]'?{dataset:{open:String(i)}}:null}})
  return nodes
}

test('matrix selection, worst intervals, filters and details run offline',()=>{
  const a=sample(),b=sample(1,'A','forest')
  const review=structuredClone(a.rows[0])
  review.pass=1;review.status='review'
  for(const block of review.blocks){block.pass=1;block.eligible=false}
  review.blocks.at(-1).recovery={ms:92,frames:3,longest:3,first:8,stable:null,unfinished:true}
  a.rows.push(review)
  const p=page(boardHTML([a,b]))
  assert.match(p.matrix.innerHTML,/31\.3/)
  assert.match(p.matrix.innerHTML,/-20\.0%/)
  assert.match(p.matrix.innerHTML,/Pass 2/)
  assert.match(p.overview.innerHTML,/110\.0 ms/)
  assert.match(p.hitches.innerHTML,/110\.0/)
  assert.match(p.launches.innerHTML,/17\.64|17\.65/)
  p.status.value='review';p.status.onchange()
  assert.equal(p.count.textContent,'1 of 2 cases')
  assert.match(p.hitches.innerHTML,/No eligible timings/)
  assert.doesNotMatch(p.matrix.innerHTML,/31\.3/)
  p.open(1)
  assert.equal(p.dialog.open,true)
  assert.match(p.detail.innerHTML,/Waiting/)
  assert.match(p.detail.innerHTML,/92\.0/)
  p.reset.onclick()
  assert.equal(p.count.textContent,'2 of 2 cases')
  p.jobs.value='1';p.jobs.onchange()
  assert.match(p.matrix.innerHTML,/Forest/)
  assert.doesNotMatch(p.matrix.innerHTML,/Dustport/)
  p.open(0)
  assert.match(p.detail.innerHTML,/Streaming × 11 from pose 0/)
})

test('a verified campaign opens across all worlds and remaps launch references without averaging hosts',()=>{
  const a=sample(),b=sample(2,'ABBA','forest')
  for(const l of b.launches)l.identity[4]=3
  const c=b.rows[0]
  for(const k of c.blocks){
    k.profile=[[2,56,.82,17,8,171],[2.6,960,.82,65,62,312]]
    k.costs={...k.costs,n:2,ms:41,max:65,p95:65}
  }
  const p=page(boardHTML([a,b],{together:true}))
  assert.match(p.matrix.innerHTML,/Forest/)
  assert.match(p.matrix.innerHTML,/Dustport/)
  assert.match(p.count.textContent,/2 of 2/)
  assert.match(p.targets.innerHTML,/0 at 30 Hz/)
  p.open(1)
  assert.match(p.detail.innerHTML,/A · 5/)
  assert.match(p.detail.innerHTML,/H2/)
  assert.match(p.detail.innerHTML,/level 2.600 · 960.0 m/)
  assert.match(p.detail.innerHTML,/312 calls/)
  assert.match(p.detail.innerHTML,/Pose 1 · level 2.000/)
  p.jobs.value='1';p.jobs.onchange()
  assert.doesNotMatch(p.matrix.innerHTML,/Forest/)
  p.jobs.value='2';p.jobs.onchange()
  p.open(0)
  assert.match(p.detail.innerHTML,/A · 1/)
  assert.doesNotMatch(p.detail.innerHTML,/A · 5/)
})

test('bounds per-pose series to finite recorded values and hides timings on mismatched profiles',()=>{
  const s=sample(),[a,b]=s.rows[0].blocks
  a.profile=Array.from({length:64},()=>[2,56,.82,40,12,350])
  b.profile=[[2,56,'</title><script>do-not-write',40,12,350]]
  const html=boardHTML([s])
  assert.doesNotMatch(html,/do-not-write/)
  const p=page(html)
  p.open(0)
  assert.doesNotMatch(p.detail.innerHTML,/Frame time through/)
})

test('same-build signals stay diagnostic even when an old screen labeled them faster',()=>{
  const score=sample(),row=score.rows[0]
  for(const launch of score.launches)launch.buildId='a'.repeat(64)
  assert.equal(boardData([score])[0].rows[0].status,'control')
  row.status=row.comparison.status='control'
  row.comparison.signal='faster'
  const p=page(boardHTML([score]))
  assert.match(p.matrix.innerHTML,/Control · Diagnostic/)
  assert.match(p.matrix.innerHTML,/A\/A signal · faster/)
  assert.doesNotMatch(p.matrix.innerHTML,/class="cell faster"/)
  assert.match(p.overview.innerHTML,/0 matched comparisons · 1 A\/A diagnostic/)
  p.open(0)
  assert.match(p.detail.innerHTML,/Both arms use the same build/)
  assert.match(p.detail.innerHTML,/B · Repeat/)
  for(const l of score.launches)if(l.arm==='B')l.buildId='b'.repeat(64)
  assert.equal(boardData([score])[0].rows[0].status,'invalid')
})

test('a broken reference vetoes the paired claim and preserves complete trial-only measurements',()=>{
  const s=sample(),row=s.rows[0]
  s.launches[0].errors=['Context lost']
  s.byBuild=['A','B'].map(arm=>({arm,expected:2,cases:[{id:row.id,pass:row.pass,status:'measured'}]}))
  const p=page(boardHTML([s]))
  assert.match(p.reliability.textContent,/A 1\/2 clean · B 2\/2 clean/)
  assert.match(p.matrix.innerHTML,/Withheld/)
  assert.doesNotMatch(p.matrix.innerHTML,/31\.3/)
  assert.doesNotMatch(p.each.innerHTML,/A alone/)
  assert.match(p.each.innerHTML,/B alone · 1 ready case ·/)
  assert.match(p.each.innerHTML,/31\.3 \/ 31\.3/)
  s.launches[2].errors=['Context lost']
  assert.equal(page(boardHTML([s])).solo.hidden,true)
})

test('frozen source and stationary exterior track are different speed settings',()=>{
  const s=sample()
  const r=structuredClone(s.rows[0])
  Object.assign(r,{id:'launch-native-0',route:'launch',view:'native',speed:0})
  for(const b of r.blocks){b.id=r.id;b.air=[148.797,148.797]}
  s.rows.unshift(r)
  const p=page(boardHTML([s]))
  assert.match(p.matrix.innerHTML,/Frozen source/)
  assert.match(p.matrix.innerHTML,/Exterior track/)
  p.speed.value='frozen';p.speed.onchange()
  assert.equal(p.count.textContent,'1 of 2 cases')
  p.open(0)
  assert.match(p.detail.innerHTML,/148\.8/)
})

test('custom lens levels retain all digits, and lower frame time with a higher p95 is explicit',()=>{
  const score=sample()
  const views=['at2710','at2711','seam','brake','aloft','hold']
  score.rows=views.map(view=>{
    const r=structuredClone(score.rows[0])
    r.view=view
    r.id='low-'+view+'-100'
    for(const b of r.blocks)b.id=r.id
    r.comparison.trial.p95=60
    return r
  })
  const p=page(boardHTML([score]))
  for(const camera of ['Custom zoom 2.710','Custom zoom 2.711','Seam','Brake','Aloft','Hold'])
    assert.ok(p.matrix.innerHTML.includes(camera))
  p.view.value='at2710';p.view.onchange()
  assert.equal(p.count.textContent,'1 of 6 cases')
  assert.match(p.matrix.innerHTML,/Time ↓ · p95 ↑ 3\.4%/)
  p.open(0)
  assert.match(p.detail.innerHTML,/Frame time fell while p95 rose from 58\.0 to 60\.0 ms/)
})

test('CLI accepts files or folders, can regenerate, and protects source JSON',t=>{
  const dir=mkdtempSync(join(tmpdir(),'flight-board-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const file=join(dir,'score.json'),custom=join(dir,'report.html')
  writeFileSync(file,JSON.stringify(sample()))
  assert.equal(main([dir]),join(dir,'board.html'))
  assert.equal(main([file,'--out',custom]),custom)
  main(['--out',custom,file])
  assert.equal(readFileSync(custom,'utf8'),readFileSync(join(dir,'board.html'),'utf8'))
  assert.throws(()=>main([dir,'--out',file]),/HTML/)
  assert.throws(()=>main([]),/Usage/)
})
