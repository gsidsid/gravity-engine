import assert from 'node:assert/strict'
import {test} from 'node:test'
import {globe,goTo,older} from '../src/sandbox/simulation/body.ts'
import {needsSurface,samePlanet,startOffset} from '../src/sandbox/simulation/chartTransfer.ts'
import {atPlace,destinations,flyIn,placeShip} from '../src/sandbox/simulation/destinations.ts'
import {ports} from '../src/sandbox/simulation/home.ts'
import {checkpointSetup,flightAddress,initialSurvey,launchContact,launchParameters} from '../src/sandbox/simulation/launch.ts'
import {preset,setupOf,validStart} from '../src/sandbox/simulation/schema.ts'
import {directionOn,reseat,seatOf} from '../src/sandbox/simulation/stations.ts'
import {chartSun,flightSun,localMinutes,noonLongitude,parseClock,timeText} from '../src/sandbox/simulation/sun.ts'
import {worldFor} from '../src/sandbox/simulation/worlds.ts'

const href='https://example.test/sandbox.html?flight=ocean&seed=8&watch=night&time=10:11&weather=20&stand=F1'
const checkNear=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' vs '+b)
const vector=(a,b)=>a.forEach((x,i)=>checkNear(x,b[i]))
test('one epoch sun survives the local clock, orbit, seasonal and longitude boundaries',()=>{
  assert.equal(timeText(parseClock('00:00')),'00:00')
  for(const day of [0,39,78,156,100000]){
    for(const d of [...destinations,{place:[0,180e6]},{place:[89e6,-180e6]}]){
      const {place}=d
      for(const minutes of [0,1,360,720,1079,1439]){
        const noon=noonLongitude(place,minutes)
        assert.equal(localMinutes(place,noon),minutes)
        assert.equal(parseClock(timeText(minutes)),minutes)
        const local=chartSun(place,noon,day),r=seatOf(place).up
        checkNear(Math.hypot(...local),1)
        for(const height of [0,125000,129999,130000,130001,500000]){
          const position=r.map(x=>x*(globe.radius_m+height))
          vector(flightSun({noon,day},position,0),local)
        }
      }
    }
  }
  assert(chartSun([0,0],noonLongitude([0,0],720))[1]>.9)
  assert(chartSun([0,0],noonLongitude([0,0],0))[1]<-.9)
  const pole=[-71158700,-144331400]
  assert(chartSun(pole,noonLongitude(pole,720),0)[1]<0)
  assert(chartSun(pole,noonLongitude(pole,0),78)[1]>0)
  const sun=time=>flightSun({noon:0},[Math.cos(time*globe.spin_rad_s),Math.sin(time*globe.spin_rad_s),0],time)
  const quarter=Math.PI/2/globe.spin_rad_s
  assert(sun(0)[1]>.9&&sun(quarter)[0]<-.9&&sun(2*quarter)[1]<-.9&&sun(3*quarter)[0]>.9)
})
test('local time, natural or forced weather and arbitrary points round trip without changing construction',()=>{
  goTo(older)
  for(const place of [...ports.map(p=>p.place),[25814714,36352590],[0,-180e6],[-800000,1880000]]){
    for(const minutes of [0,1,540,1439])for(const weather of [undefined,0,35,100]){
      const a=placeShip({place,start:'air',height:100,minutes,weather,day:42})
      const dest=atPlace(place)
      const url=flightAddress(href,a)
      assert(!url.searchParams.has('watch'))
      assert.equal(url.searchParams.get('time'),timeText(minutes))
      assert.equal(url.searchParams.get('weather'),weather===undefined?null:String(weather))
      assert.deepEqual(launchParameters(url.search).setup,a)
      assert.deepEqual(checkpointSetup(a),a)
      assert.deepEqual(setupOf(a),a)
      assert.deepEqual(worldFor(a),worldFor(placeShip({place,start:'air',height:100,day:42})))
      assert.equal(a.mission,dest.mission)
    }
  }
  const link='?start=air&at=25.814714,36.35259,100'
  for(const extra of ['weather=-1','weather=1.2','weather=NaN','weather=101','time=24:00','time=10:60','time=1:1','time=','weather=']){
    assert(launchParameters(link+'&'+extra).problem,extra)
  }
  const a=launchParameters(link).setup
  assert(!validStart({...a,noon:180e6})&&!validStart({...a,weather:100.001}))
  const offset=startOffset(a)
  assert.deepEqual(launchContact(a),offset)
  assert(offset.every((v,i)=>Math.abs(v-initialSurvey(a)[i])<=64))
  goTo(a)
  const out=reseat(a,{time_s:0,position_m:directionOn(a.place,127000,0)},1000)
  assert(!out.startPlace&&!worldFor(out).port)
  assert.deepEqual(initialSurvey(out),[0,0])
  assert(!launchParameters(flightAddress(href,out).search).problem)
})
test('orbital placements do not allocate city work before atmosphere, and fly-ins shed prior start data',()=>{
  for(const p of ports){
    for(const km of [125,129,130,131,200,500]){
      const setup=placeShip({place:p.place,start:'orbit',height:km*1000})
      assert(!needsSurface({setup,craft:{altitude_m:km*1000}}))
      assert(needsSurface({setup,craft:{altitude_m:119999},air:{}}))
      assert(!launchContact(setup))
    }
    for(const start of ['landed','air','orbit']){
      const setup=placeShip({place:p.place,start,height:{landed:0,air:120,orbit:200000}[start],weather:45})
      const reset=flyIn({...setup,mission:'entry'},'P1')
      assert.equal(reset.mission,atPlace(p.place).mission)
      assert.equal(reset.weather,45)
      assert.equal(reset.stand,'P1')
      for(const key of ['start','startPlace','heading','height'])assert(!(key in reset))
      assert(validStart(reset))
    }
  }
})
test('a new home chart has the same planet even when its local materials and city differ',()=>{
  for(const d of destinations){
    const world=worldFor(placeShip({place:d.place,start:'air',height:100}))
    assert(samePlanet(world,worldFor(preset('meadow'))))
    assert(!samePlanet(world,{...world,day:1}))
    assert(!samePlanet(world,{...world,seed:9999}))
    assert(!samePlanet(world,worldFor({mission:'ocean'})))
  }
})
