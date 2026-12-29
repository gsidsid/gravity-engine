import assert from 'node:assert/strict'
import test from 'node:test'
import {strategy,exposure,nextAttempt,aggregate,summary} from './suite-repeat.mjs'
import {intervals} from './suite-score.mjs'

const args=['old','dune','out','--trial','new','--headed','--suite','full','--select','low-follow-0,low-zoom-535']
test('plan locks hardware, capacity, complete orders and an explicit retry budget',()=>{
  const {config,extra}=strategy(args)
  assert.equal(config.capacity,true)
  assert.equal(config.arms.join(''),'ABBA')
  assert.equal(config.rounds,2)
  assert.equal(extra,1)
  assert.equal(strategy([...args,'--reverse','--extra','0']).config.arms.join(''),'BAAB')
  for(const opt of [['--software'],['--work'],['--film','3'],['--extra','4'],['--extra','-1'],['bad']])
    assert.throws(()=>strategy([...args,...opt]))
  assert.throws(()=>strategy(args.filter(x=>x!=='--headed')))
  assert.throws(()=>strategy(['old','dune,forest',...args.slice(2)]))
})
function caseRows(){
  return [...'ABBA'].map(arm=>({arm,load:{before:{rate:45,busy:.05,scheduling:1},after:{rate:47,busy:.09,scheduling:.96},
    during:{otherCores:.45,partial:false},cores:6},ms:20}))
}
test('only measured interference requests another whole block',()=>{
  const cells=[{id:'first',status:'review',rows:caseRows()},{id:'second',status:'slower',rows:caseRows()}]
  assert.equal(exposure(cells).state,'matched')
  cells[0].rows[2].load.before.busy=.67
  assert.equal(exposure(cells).state,'busy')
  cells[1].rows[3].load.during.partial=true
  assert.equal(exposure(cells).state,'incomplete')
  cells[1].rows=caseRows();cells[0].status='invalid'
  assert.equal(exposure(cells).state,'incomplete')
  assert.equal(exposure([]).state,'incomplete')
  for(const [input,expected] of [['',true],['matched',true],['incomplete matched',false],['busy matched',true],
    ['matched matched',false],['busy busy',true],['busy busy matched',false],['matched busy matched',false]]){
    assert.equal(nextAttempt(2,1,input?input.split(' ').map(state=>({state})):[]),expected)
  }
})
const make=(state,t=20,status='inconclusive',order='ABBA')=>({state,order,reasons:[],rows:[
  {site:'dune',id:'low-follow-0',pass:0,status,blocks:[...order].map(arm=>({arm,eligible:true,costs:intervals([arm==='B'?t:20])}))}
]})
test('ambiguous pressure keeps the raw quartet and does not spend a retry',()=>{
  const cells=[{status:'inconclusive',rows:caseRows()}]
  cells[0].rows[1].load.during.otherMaximum=2.4
  const uncertain=exposure(cells)
  assert.equal(uncertain.state,'unknown')
  assert.equal(nextAttempt(1,1,[uncertain]),false)
  const [s]=aggregate([make(uncertain.state,12)],1)
  assert.equal(s.raw.pairs.length,2)
  assert.equal(s.matched,null)
  assert.equal(s.status,'insufficient matched blocks')
  cells[0].rows[3].load.before.busy=.6
  const busy=exposure(cells)
  assert.equal(busy.state,'busy')
  assert.equal(nextAttempt(1,1,[busy]),true)
})
test('raw results remain even if the pressure-matched estimate would look faster',()=>{
  const cases=[make('busy',44),make('matched',12,'faster','BAAB')]
  const [s]=aggregate(cases,1)
  assert.equal(s.raw.pairs.length,4)
  assert.equal(s.matched.pairs.length,2)
  assert.equal(s.matched.status,'faster')
  assert.ok(s.raw.index>100)
  assert.equal(s.status,'sensitive to load')
  assert.equal(aggregate(cases,2)[0].status,'insufficient matched blocks')
  assert.equal(aggregate([make('busy',5,'faster')],1)[0].matched,null)
  assert.match(summary({history:cases,cells:[s],rounds:1,extra:1,matched:1}),/sensitive to load/)
})
test('camera changes, lost launches or readiness veto even a matched measured win',()=>{
  const fast=make('matched',12,'faster')
  for(const a of [make('busy',25,'review'),make('matched',25,'invalid'),make('incomplete',25,'control')]){
    assert.equal(aggregate([a,fast],1)[0].status,'withheld')
  }
  const a=make('matched',12,'faster')
  a.rows[0].objections=['pose']
  assert.equal(aggregate([a,fast],1)[0].status,'withheld')
  a.rows[0].id='bad'
  assert.throws(()=>aggregate([a,fast],1))
})
test('same builds never win and close repeats give descriptive bounds only',()=>{
  const [ctrl]=aggregate([make('matched',12,'control')],1)
  assert.equal(ctrl.status,'control');assert.equal(ctrl.matched.signal,'faster')
  assert.equal(aggregate([make('matched',19.9)],1)[0].status,'inconclusive')
  const [tiny]=aggregate([make('matched',19.5),make('matched',20.5)],2)
  assert.equal(tiny.status,'within 5% in every pair')
  assert.ok(tiny.raw.worstGap<.05)
  assert.equal(aggregate([make('matched',25),make('matched',25)],2)[0].status,'slower')
})
