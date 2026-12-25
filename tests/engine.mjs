// Run after a timer build. The JS reference remains outside the Rust dependency closure.
import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {readFileSync, mkdtempSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {simulate} from '../tools/timer.mjs'
const base=JSON.parse(readFileSync('architecture/edits.json'))[0]
const trial=JSON.parse(readFileSync('scenarios/loss-during.json'))
function execute(args,input,expected=0){
  const child=spawnSync(args[0],args.slice(1),{input:JSON.stringify(input),encoding:'utf8',timeout:120000,maxBuffer:4194304})
  assert.equal(child.status,expected,child.stderr+' '+child.stdout.slice(0,512))
  return child.stdout?JSON.parse(child.stdout):null
}
const run=(...args)=>execute(['./gravity',...args])
const timers=resolve(process.env.CARGO_TARGET_DIR || process.env.CARGO_BUILD_TARGET_DIR || 'target','debug/gravity-timers')
const native=(input,code)=>execute([timers],input,code)

test('512 shuffled timer draws with cuts match the independent handoff oracle',()=>{
  let seed=17
  const choice=n=>(seed=seed*16807%2147483647)%n
  const batch=[]
  while(batch.length<512){
    const rate=1+choice(20),start=1+choice(500), duration=1+choice(800),stop=start+duration+2
    const at=[null,start-1||1,start,start+duration,start+duration-1,1+choice(stop)][choice(6)]
    const q={...base,id:'s'+seed,initial_units:(duration+choice(500))*rate,units_per_us:rate,
      start_us:String(start),end_us:String(start+duration),loss_us:at?String(at):null,
      loss_units:at?(1+choice(duration))*rate:0,stop_us:String(stop),cut_us:String(choice(stop+1))}
    try{simulate(q)}catch(e){assert.match(e.message,/loss exceeds available/);continue}
    batch.push(q)
  }
  const expected=batch.map(simulate)
  assert.deepEqual(native(batch),expected)
  assert.deepEqual(native(batch.reverse()),expected.reverse())
})
test('bad clocks, field presence, quantum, unavailable energy and overflow fail closed',()=>{
  for(const patch of [{cut_us:undefined},{epoch_us:1},{loss_us:undefined},{initial_units:-1},
    {units_per_us:0},{units_per_us:3},{start_us:'020000'},{epoch_us:'9223372036854775807'},
    {loss_units:9000},{unknown:true},{cut_us:'20802'}])native([{...base,...patch}],2)
})
test('an empty test selection cannot pass',()=>{
  const result=execute(['./gravity','check','-p','runtime','does_not_exist_49348'],undefined,1)
  assert.equal(result.count,0)
  assert.equal(result.failure,'empty filter')
})
test('one-off input, isolated variations and first different event',()=>{
  const result=execute(['./gravity','run-scenario','-'],trial)
  assert.equal(result.results[0].result.remaining_units,1000)
  assert.deepEqual(result.results[0].first_difference.left,['20500','interrupt'])
  assert.deepEqual(run('sweep').results.map(r=>r.result.remaining_units),[0,1000])
  assert.equal(run('replay-diff','--cut','20200').results[0].first_difference,null)
  assert.equal(run('run-scenario','--driver','paced').results[0].result.mode,'complete')
  const interrupted=execute(['./gravity','run-scenario','-'],{...trial,cancel_us:'20250'})
  assert.equal(interrupted.results[0].result.mode,'cancelled')
})
test('bounded runs retain uncertainty and invalid edits have a path',()=>{
  const input={...trial,stop:{...trial.stop,max_events:1}}
  const budget=execute(['./gravity','sweep','-'],[input,trial],1)
  assert.equal(budget.results[0].status,'inconclusive')
  assert.equal(budget.results[1].status,'ok')
  const bad=execute(['./gravity','run-scenario','-'],{...trial,edits:[{path:'/missing',value:0}]},2)
  assert.match(bad.error,/missing/)
})
test('serialized checkpoint resumes in a fresh process, rejects corruption',()=>{
  const dir=mkdtempSync(join(tmpdir(),'gravity-test-'))
  try{
    run('snapshot','--cut','20499','--output',dir)
    const file=join(dir,'cut.json')
    const cut=JSON.parse(readFileSync(file))
    assert.equal(cut.time.now,'9007199254761492')
    assert.equal(run('restore',file).results[0].result.remaining_units,1000)
    cut.state.actuator.mode='complete'
    const result=execute(['./gravity','restore','-'],cut,1)
    assert.match(result.results[0].error,/history/)
  }finally{rmSync(dir,{recursive:true,force:true})}
})
