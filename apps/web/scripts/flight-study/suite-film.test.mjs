import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,mkdtempSync,readFileSync,rmSync,mkdirSync,writeFileSync,unlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {filmHealth,registeredFilm,scoreQuartet,suiteFilm} from './suite-film.mjs'

function checker(width,height,phase=0){
  const data=Buffer.alloc(3*width*height)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*3
    data[i]=data[i+1]=data[i+2]=((x+y+phase)&1)?68:188
  }
  return data
}
test('unaltered RGB and temporal differences stay zero under fast motion',()=>{
  const a=checker(63,37),b=checker(63,37,1)
  const m=scoreQuartet([a,a,a,a],63,37,[b,b,b,b])
  for(const p of [m.spatial,m.temporal]){
    assert.equal(p.status,'clear')
    assert.equal(p.full.ab,0)
    assert.equal(p.control.score,0)
    assert.equal(p.separation.score,0)
  }
  assert.equal(filmHealth(a).flat,false)
  assert.equal(filmHealth(Buffer.alloc(a.length,194)).blank,true)
})
test('small lost checker near a non-aligned corner cannot hide in whole-picture averages',()=>{
  const w=321,h=181,a=checker(w,h),b=Buffer.from(a)
  for(let y=h-9;y<h;y++)b.fill(128,3*((y+1)*w-9),3*(y+1)*w)
  const {spatial:s}=scoreQuartet([a,b,b,a],w,h)
  assert.ok(s.full.ab<.001)
  assert.ok(s.edge.edgeLoss>.4)
  assert.equal(s.status,'changed')
  assert.ok(s.change.x+s.change.w>=w-8&&s.change.y+s.change.h>=h-8)
})
test('a noisy trial, or equally noisy baseline and trial, is not a repeatable regression',()=>{
  const a=checker(32,32),b=checker(32,32,1)
  for(const frames of [[a,a,b,a],[a,b,a,b],[a,a,b,b]]){
    const s=scoreQuartet(frames,32,32).spatial
    assert.equal(s.status,'review')
    assert.equal(s.full.stable,0)
    assert.ok(s.control.score>1)
  }
})
test('signed temporal residual detects reversals and cancels a constant color shift',()=>{
  const a=Buffer.alloc(32*32*3,94),b=Buffer.alloc(a.length,128)
  const pair=[a,b,b,a]
  assert.equal(scoreQuartet(pair,32,32,pair).temporal.status,'clear')
  const t=scoreQuartet(pair,32,32,[b,a,a,b]).temporal
  assert.equal(t.status,'changed')
  assert.ok(Math.abs(t.full.stable-68/255)<1e-8)
})
const cell={id:'low-follow-0',view:'follow',speed:0,route:'low',pass:0}
const o={width:64,height:36,rate:30,site:'forest',steps:8,film:4,schedule:[cell]}
function row(i){
  return {i,requested:2,level:2,seconds:0,time:0,expected:0,fov:.82,range:56,seat:0,orbit:0,output:[64,36],render:[64,36],
    view:Array(16).fill(1),projection:Array(16).fill(2),eye:[1,2,3],position:[4,5,6],pose:[4,5,6],sun:[1,0,0],observer:[0,2,0],
    phase:i,jitter:[.2,-.3],mode:'track',deck:'flight',band:'ship',scene:'alpine',ready:true,
    image:i%4?undefined:'low-follow-0-0-'+i+'.png'}
}
test('camera and clock registration applies even to poses between captures',()=>{
  const repeat=(i,extra)=>registeredFilm(o,cell,[row(i),{...row(i),...extra}],i)
  assert.equal(repeat(4,{phase:17}).phase,false)
  assert.throws(()=>repeat(4,{image:'other.png'}),/Capture/)
  assert.throws(()=>repeat(3,{time:.02}),/Clock/)
  assert.throws(()=>repeat(3,{eye:[1,2.02,3]}),/eye/)
  assert.throws(()=>repeat(3,{view:Array(16).fill(1.01)}),/view/)
  assert.throws(()=>repeat(3,{level:1.99}),/Lens/)
  assert.throws(()=>repeat(3,{render:[48,28]}),/Framebuffer/)
})

async function fixture(t,order){
  const sharp=(await import('sharp')).default
  const root=mkdtempSync(join(tmpdir(),'suite-film-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const arms=[...order],entries=arms.map((arm,index)=>({site:o.site,round:0,index,arm,key:'forest-0-'+index+'-'+arm}))
  const save=(file,value)=>writeFileSync(file+'.json',JSON.stringify(value))
  save(join(root,'manifest'),{opts:[o],entries,arms,rounds:1,build:'one',trial:arms.length>1?'two':null})
  const files=['low-follow-0-0']
  for(const {key,arm} of entries){
    const dir=join(root,key)
    mkdirSync(dir)
    save(join(dir,'host'),{options:o,build:arm==='A'?'one':'two',browser:'test'})
    save(join(dir,'run'),{launch:{mission:o.site,world:'alpine',place:[0,0],seed:4,time:0},device:{renderer:'test'},
      done:true,completed:1,errors:[],issues:[],files})
    const frames=Array.from({length:9},(_,i)=>row(i))
    save(join(dir,files[0]),{...cell,frames,warm:{ready:true}})
    for(const {i,image} of frames)if(image){
      const rgb=checker(o.width,o.height,arm==='B'&&i===4?1:0)
      await sharp(rgb,{raw:{channels:3,width:o.width,height:o.height}}).png().toFile(join(dir,image))
    }
  }
  return {root,entries}
}

for(const order of ['ABBA','BAAB'])test(order+' retains proof, maps A first, and fails a missing trial',async t=>{
  const {root,entries}=await fixture(t,order)
  const report=await suiteFilm(root),s=report.scenarios[0]
  assert.deepEqual(s.errors,[])
  assert.equal(s.status,'changed')
  assert.equal(s.worst.spatial.i,4)
  assert.equal(s.samples.length,3)
  assert.ok(s.samples[0].files[0].includes('-A/'))
  assert.ok(s.samples[0].files[1].includes('-B/'))
  for(const f of Object.values(s.evidence))assert.ok(existsSync(join(root,'film',f.file)))
  assert.ok(readFileSync(join(root,'film','index.html'),'utf8').includes(s.evidence.temporal.file))
  unlinkSync(join(root,entries.find(e=>e.arm==='B').key,row(8).image))
  const bad=await suiteFilm(root)
  assert.equal(bad.counts.invalid,1)
  assert.equal(bad.scenarios[0].samples.length,2)
})
test('single-build gallery requires explicit opt-in and issues no equivalence verdict',async t=>{
  const {root}=await fixture(t,'A')
  await assert.rejects(suiteFilm(root),/baseline/)
  const report=await suiteFilm(root,{baseline:true})
  assert.deepEqual(report.counts,{baseline:1})
  assert.equal(report.scenarios[0].samples[1].spatial,undefined)
  assert.ok(readFileSync(join(root,'film','index.html'),'utf8').includes('low-follow-0-0-4.png'))
})
