import assert from 'node:assert/strict'
import test from 'node:test'
import {guestAttribution} from './guest-attribution.mjs'

// Synthetic clocks and tables only. No subprocesses or actual host readings.
function fixture(rows,{busy=900,idle=100}={}){
  let time=0,i=0
  return guestAttribution({
    seconds:rows.length-1,self:882991,
    clock:()=>time,sleep:async ms=>{time+=ms},
    read:async()=>{
      const text=rows[i++]
      if(text==null)throw Error('private diagnostic 881155')
      return {text,sampler:882992}
    },
    ticks:()=>[{times:{user:time*busy/1000,nice:0,sys:0,irq:0,idle:time*idle/1000}}],
  })
}

test('stable task times aggregate to categories including names with spaces, without identifiers',async()=>{
  const names=['kernel_task','/System/Library/PrivateFrameworks/mds_stores','mdworker_shared',
    '/Applications/Google Chrome.app/Contents/Frameworks/Google Chrome Helper (GPU)',
    'com.apple.MTLCompilerService','WindowServer','trustd','softwareupdated','clang++',
    '/private/Runner.Worker','secret-custom-command']
  const sample=at=>names.map((n,i)=>(i?881100+i:0)+' 0:00.'+at+' '+n).join('\n')+
    '\n882991 0:00.'+at+' node\n882992 0:00.'+at+' ps'
  const r=await fixture([sample('11'),sample('16')])
  assert.equal(r.status,'observed')
  assert.deepEqual(r.cpuMs,{spotlight:100,chrome:50,metal:50,kernel:50,display:50,security:50,
    maintenance:50,'dev-tools':50,runner:50,observer:50,other:50,unknown:300,idle:100})
  assert.equal(r.cores.spotlight,.1)
  assert.equal(r.ticks.busyFraction,.9)
  assert.equal(r.counts.matched,12)
  assert.doesNotMatch(JSON.stringify(r),/88110|88299|private|secret|mdworker|WindowServer|\.app|clang|kernel_task|Runner\.Worker/)
})

test('joins, exits, executable changes, clock resets and invalid rows do not transfer CPU ownership',async()=>{
  const a='881155 0:19.50 mds\n2 0:01.47 hidden-name\n3 0:02.60 clang\n4 0:04.30 node'
  const b='881155 0:20.00 node\n2 0:00.15 hidden-name\n3 0:02.71 clang\n5 0:13.86 mdworker\nnot a row'
  const r=await fixture([a,b])
  assert.equal(r.status,'partial')
  for(const k of ['malformed','changed','resets','joins','exits','matched'])assert.equal(r.counts[k],1,k)
  assert.equal(r.cpuMs['dev-tools'],110)
  assert.equal(r.cpuMs.spotlight,0)
  assert.equal(r.cpuMs.unknown,790)
  assert.doesNotMatch(JSON.stringify(r),/881155|hidden-name|not a row|mdworker/)
})

test('missing observations stay unknown and no raw errors or snapshots escape',async()=>{
  const r=await fixture(['11 0:00.10 private-one',null,'11 0:01.45 private-one','11 0:01.50 private-one'])
  assert.equal(r.status,'partial')
  assert.equal(r.counts.failed,1)
  assert.equal(r.elapsedMs,3000)
  assert.equal(r.coveredMs,1000)
  assert.equal(r.cpuMs.other,50)
  assert.equal(r.cpuMs.unknown,2650)
  assert.doesNotMatch(JSON.stringify(r),/private|881155|0:01|diagnostic/)
})

test('rounding excess stays visible and missing tick time cannot become known idle',async()=>{
  const rows=['9 0:00.10 mds','9 0:01.04 mds']
  const r=await fixture(rows)
  assert.equal(r.cpuMs.spotlight,940)
  assert.equal(r.excessMs,40)
  assert.equal(r.cpuMs.unknown,0)
  const invalid=await fixture(rows,{busy:0,idle:0})
  assert.equal(invalid.status,'invalid-ticks')
  assert.equal(invalid.ticks.busyFraction,null)
  assert.equal(invalid.cores.idle,null)
  assert.equal(invalid.cores.unknown,null)
})

test('invalid durations fail before accessing any process list',async()=>{
  for(const seconds of [0,-1,NaN,1.2,121])
    await assert.rejects(guestAttribution({seconds,read:()=>assert.fail('unexpected snapshot')}),/whole seconds/)
})
