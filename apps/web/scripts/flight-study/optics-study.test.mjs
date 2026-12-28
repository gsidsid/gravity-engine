import assert from 'node:assert/strict'
import {test} from 'node:test'
import {runInNewContext} from 'node:vm'
import {checkOptics,installOptics,opticsPlan} from './optics-study.mjs'
import {poseDetail} from './visible-detail.mjs'

test('the exact inner 16:9 size is bracketed by independent controls',()=>{
  assert.deepEqual(opticsPlan(1920,[1280,960,800],true).map(a=>a.inner),
    [[1280,720],[800,450],[960,540],[1280,720]])
  for(const bad of [[1280],[1280,1280],[960,1280],[1440,640],[1280,500],[1280,480]])
    assert.throws(()=>opticsPlan(1280,bad))
})

test('only the final film stage uses the synchronized seed, and measurements require it',()=>{
  const arms=opticsPlan(1280,[1280,960])
  const frames=[],log={sequence:1,frames,done:false,shots:[],errors:[]},win={__routeLog:log}
  const sizes=[],values=[]
  const film={effect:{setFloat(...args){values.push(args);return this}}}
  const other={effect:{setFloat:film.effect.setFloat}}
  const budget={update(...args){sizes.push(args);return true}}
  const f={canvas:{dataset:{state:'ready'}},lumen:{budget,stages:{film,other}}}
  runInNewContext('('+installOptics+')(arms,true)',{window:win,arms})
  let n=0
  win.__afterFlightFrame=()=>{if(n++)frames.push({index:n-2,count:62+n,output:[1280,720],render:[960,540],
    active:true,whole:true,tiles:{covered:true}})}
  win.__afterFlightFrame(f)
  for(let i=0;i<3;i++){
    assert.ok(budget.update(1280,720,17,true,true))
    film.effect.setFloat('frame',64+i).setFloat('exposure',.2)
    other.effect.setFloat('frame',64+i)
    win.__afterFlightFrame(f)
    log.shots.push({index:i})
  }
  log.done=true
  assert.deepEqual(sizes,Array(3).fill([960,540,17,false,false]))
  assert.deepEqual(values.slice(-3),[['frame',3],['exposure',.2],['frame',66]])
  const check=()=>checkOptics(log,arms[1],{steps:2,output:[1280,720],photos:true})
  assert.deepEqual(check(),[])
  assert.equal(poseDetail([frames[0],{...frames[0],count:96},frames[0]],false).issues.includes('grain'),false)
  frames[1].filmFrame=3
  assert.match(check().join(),/at 1/)
  frames[1].filmFrame=2
  frames[2].render=[1280,720]
  assert.match(check().join(),/at 2/)
})
