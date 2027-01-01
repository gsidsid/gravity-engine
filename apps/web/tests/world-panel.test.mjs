import assert from 'node:assert/strict'
import test from 'node:test'
import {bodyOf,globe,goTo} from '../src/sandbox/simulation/body.ts'
import {atPlace,coordinates,destinations,island,placeShip} from '../src/sandbox/simulation/destinations.ts'
import {homeSeed} from '../src/sandbox/simulation/home.ts'
import {launchContact,flightAddress,initialSurvey,launchParameters,checkpointSetup} from '../src/sandbox/simulation/launch.ts'
import {preset,setupOf,validStart} from '../src/sandbox/simulation/schema.ts'
import {worldFor} from '../src/sandbox/simulation/worlds.ts'
import {projection} from '../src/sandbox/view/globeChart.ts'
import {sunOver} from '../src/sandbox/simulation/sun.ts'

const href='https://example.test/sandbox.html?flight=ocean&camera=cockpit&globe=0&seed=8&stand=C4&start=landed&heading=110&at=0,0,0&day=27&hud=cobalt'
const ship={...preset('station'),vehicle:'kestrel'}
test('all bookmarks are coordinates on one planet, independent of flight, camera and starting state',()=>{
  goTo(ship)
  assert.equal(destinations.length,13)
  assert.deepEqual(atPlace([38_182_437,134_500_705]).id,'mountain-meadow')
  assert.equal(atPlace([-10_588_300,-99_859_700]).id,'meadow')
  const seen=new Set()
  for(const site of destinations){
    const {place}=site
    assert.equal(atPlace(place),site)
    assert(!seen.has(String(place)));seen.add(String(place))
    const reference=worldFor({mission:'entry',place,globe:true})
    assert(reference)
    for(const [start,height] of [['orbit',200000],['air',133],['landed',0]]){
      const s=placeShip({place,start,height},ship)
      if(start==='landed'&&site.kind==='Ocean'){assert.equal(s,undefined);continue}
      assert(validStart(s))
      assert.equal(bodyOf(s),globe)
      assert.equal(s.seed,homeSeed)
      assert.deepEqual(worldFor(s),reference)
      assert.deepEqual(sunOver(worldFor(s),221),sunOver(reference,221))
      assert.deepEqual(initialSurvey(s),[0,0])
      const url=flightAddress(href,s)
      assert.equal(url.searchParams.get('hud'),'cobalt')
      const result=launchParameters(url.search,'kestrel')
      assert.equal(result.band,'ship')
      assert(!result.problem)
      assert.deepEqual(result.setup,s,site.title+' / '+start)
    }
  }
})
test('stand, ship direction, season, orbit height and custom positions survive script, checkpoint and URL round trips',()=>{
  for(const place of [[0,-180000000],[90000000,5000000],[-2333,123456789],...destinations.map(d=>d.place)]){
    for(const start of ['air','orbit']){
      const a=placeShip({place,start,height:start==='orbit'?500000:19.25,day:78,heading:start==='orbit'?undefined:0},ship)
      const url=flightAddress(href,a)
      assert.deepEqual(launchParameters(url.search,'kestrel').setup,a)
      assert.deepEqual(setupOf(a),a)
      assert.deepEqual(checkpointSetup(a),a)
    }
    for(const s of atPlace(place).stands??[]){
      const parked=placeShip({place,start:'landed',height:0,stand:s.id},ship)
      assert.deepEqual(launchContact(parked),[s.x,s.z])
      assert.deepEqual(launchParameters(flightAddress(href,parked).search,'kestrel').setup,parked)
    }
  }
})
test('links keep very small headings and never put a circular orbit on a stand',()=>{
  const place=destinations.find(site=>site.mission==='dustport').place
  for(const heading of [1e-7,7.125e-12,Number.MIN_VALUE]){
    const start=placeShip({place,start:'air',height:30,heading},ship)
    assert.deepEqual(launchParameters(flightAddress(href,start).search,'kestrel').setup,start)
  }
  const orbit={place,start:'orbit',height:125000}
  assert.equal(placeShip({...orbit,stand:'P1'},ship),undefined)
  const setup=placeShip(orbit,ship)
  const url=flightAddress(href,{...setup,stand:'P1'})
  assert.deepEqual(launchParameters(url.search,'kestrel').setup,setup)
  url.searchParams.set('stand','P1')
  assert(launchParameters(url.search).problem)
})
test('bad placement links are rejected, never redirected into another world',()=>{
  assert.deepEqual(coordinates('-90','180'),[-90000000,180000000])
  assert.deepEqual(coordinates('0.000001','-.125'),[1,-125000])
  for(const value of ['1e2',' ','.','NaN','91','0x10','-90.1'])assert.equal(coordinates(value,'0'),undefined)
  for(const q of ['start=bad&at=0,0,0','start=air','start=air&at=0,,12','start=air&at=1,2,9','start=air&at=91,5,30',
    'start=orbit&at=0,0,100000','start=landed&at=-0.8,1.88,0','start=landed&at=1,1,1','start=orbit&at=0,0,125000&heading=0',
    ...['globe=0','flight=ocean','seed=0','day=-1','day=100001','stand=F1','heading=360','heading=-1','heading=','heading=3e2','heading=1e-500'].map(extra=>'start=air&at=0,0,10&'+extra)])
    assert(launchParameters('?'+q).problem,q)
  assert(!placeShip({place:[0,0],start:'air',height:Number.POSITIVE_INFINITY}))
})
test('normal water link visits the same globe as entry, old test recordings stay explicit',()=>{
  const direct=launchParameters('?flight=ocean','kestrel').setup
  assert.deepEqual(direct,placeShip({place:island.place,start:'air',height:133,heading:278},ship))
  assert.deepEqual(worldFor(direct),worldFor({...preset('entry'),place:direct.place}))
  const archived=launchParameters('?flight=ocean&globe=0').setup
  assert.deepEqual(archived,preset('ocean'))
  assert.deepEqual(launchParameters(flightAddress(href,archived).search).setup,archived)
  assert.equal(launchParameters('?flight=ice&seed=4').setup.globe,undefined)
})
test('chart markers and typed coordinates agree through longitude wrap and the polar caps',()=>{
  for(const center of [[0,0],[0,180e6],[90e6,-170e6],[-89e6,12e6],...destinations.map(d=>d.place)]){
    const {project,point}=projection(center)
    assert.equal(point(-1,-1),undefined)
    for(const site of destinations){
      const {x,y,front}=project(site.place)
      if(front<.005)continue
      const [a,b]=point(x,y)
      assert(Math.abs(a-site.place[0])<=1)
      assert(Math.abs(b-site.place[1])<=1)
    }
  }
})
