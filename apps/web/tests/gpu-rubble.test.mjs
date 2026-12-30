// node tests/gpu-rubble.test.mjs --gpu [--save FILE | --compare FILE]
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import test from 'node:test'
import {gzipSync,gunzipSync} from 'node:zlib'
import {withGPU} from './gpu-fixture.mjs'

const option = key => process.argv.includes(key) && process.argv[process.argv.indexOf(key)+1]
const bytes = row => row.map(s=>Buffer.from(s,'base64'))

if(process.argv.includes('--gpu')) test('rock coverage, relief, cast shadow and fallback pigment follow the same chart',async t=>{
  const frames=await withGPU(async()=> (await import('/tests/gpu-rubble-browser.mjs')).exercise(window.fixture))
  const control=option('--compare') && JSON.parse(gunzipSync(readFileSync(option('--compare'))))
  if(control)assert.deepEqual(Object.keys(frames),Object.keys(control))
  const counts={}, differences={}
  for(const [name,row] of Object.entries(frames)){
    const maps=bytes(row), meta=maps.at(-1)
    let covered=0
    for(let i=3;i<meta.length;i+=4)if(meta[i])covered++
    counts[name]=covered
    if(!control)continue
    const old=bytes(control[name]),before=old.at(-1)
    let edges=0,peak=0,turn=0
    for(let i=0;i<meta.length;i+=4){
      if(!!meta[i+3]!==!!before[i+3])edges++
      for(let p=maps.length===1?0:1;p<maps.length;p++)for(let c=i;c<i+4;c++){
        peak=Math.max(peak,Math.abs(old[p][c]-maps[p][c]))
      }
      if(maps.length===1||!meta[i+3]||!before[i+3])continue
      for(let c=i;c<i+2;c++){
        const axis=a=>a[0][c]*256+a[0][c+2]
        turn=Math.max(turn,Math.abs(axis(maps)-axis(old)))
      }
    }
    if(edges||peak||turn)differences[name]={edges,peak,turn}
  }
  t.diagnostic(JSON.stringify({counts,differences}))
  for(const [name,n] of Object.entries(counts))assert.equal(n===0,name.endsWith('.gone'),name)
  const key='GLOBE WOODLAND.'
  for(const kind of ['wet','snow','lava','ice','atlas','curved','offset'])assert.notDeepEqual(frames[key+'side'],frames[key+kind],kind)
  assert.deepEqual(frames[key+'side'],frames[key+'missing'])
  for(const p of [key,'shade.']){
    for(const mode of ['arrival','handoff'])assert.ok(counts[p+mode]<counts[p+'side'],p+mode)
  }
  for(const [name,{edges,peak,turn}] of Object.entries(differences)){
    assert.equal(edges,0,name+' coverage')
    assert.ok(peak<=1,name+' colour or lighting')
    assert.ok(turn<=8,name+' normal')
  }
  if(option('--save'))writeFileSync(option('--save'),gzipSync(JSON.stringify(frames)))
})
