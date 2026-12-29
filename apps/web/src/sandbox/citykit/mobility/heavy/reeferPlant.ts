import { type V, type Coating, tau } from '../../../vessel/geometry'
import { type Car, iron, seal, steel, alloy, sides } from '../../../urban/fleet/schedule'
import { metal } from '../../../port/metalwork'
import { flank, hydraulic, insert, oil, pin, top, vent } from './form'
import { sheet } from '../motor/die'

const blade=metal.satin(0x666f6e),die=metal.carbon(0x30363a)
const zinc=metal.satin(0x919890),filter=metal.cord(0x725443)
const frost=metal.ceramic(0xa7b9b6),brass=metal.turned(0xac865a)

// A pair of handed pullers above the evaporator. The free tips of
// the inclined blades clear the guard and the annular intake bead.
function drawFan(b:Car,s:number) {
  const {t,mid,fine}=b
  const x=s*.294,z=.822,n=fine?32:mid?20:12
  const centre:V=[x,0,z]
  t.turn(die,centre,[[2.808,0],[2.808,.203],[2.849,.203],[2.858,.19],
    [2.858,.164],[2.831,.164],[2.831,0]],n,top)
  t.pipe(hydraulic,[x,2.816,z],[x,2.871,z],.048,n)
  if(!mid)return
  for(let j=0;j<7;j++){
    const tip=(da:number,y:number,r:number):V=>{
      const a=s*(j*tau/7+da)
      return [x+r*Math.cos(a),y,z-r*Math.sin(a)]
    }
    const a=tip(0,2.838,.032),c=tip(.56,2.85,.032)
    const d=tip(.63,2.853,.101),e=tip(-.038,2.839,.095)
    const f=tip(.72,2.851,.153),g=tip(.142,2.842,.157)
    if(fine){
      sheet(b,blade,a,c,d,e,[0,1,0])
      sheet(b,blade,e,d,f,g,[0,1,0])
      sheet(b,steel,g,e,tip(-.012,2.841,.095),tip(.169,2.844,.157),[0,1,0])
    }else sheet(b,blade,a,c,f,g,[0,1,0])
  }
  // Three radial webs hold a stationary motor above the blade sweep.
  for(let j=0;j<3;j++){
    const a=s*(.4+j*tau/3)
    t.beam(steel,[x,2.867,z],[x+.185*Math.cos(a),2.853,z-.185*Math.sin(a)],.011,.014)
  }
  if(!fine)return
  t.turn(zinc,centre,[[2.854,.177],[2.86,.177],[2.86,.17],[2.854,.17]],n,top)
  pin(b,[x,2.871,z],top,.021,alloy)
}

// Overlapping shutter leaves are folded twice. The high edge excludes
// direct snowfall. A dark return can be seen underneath at road height.
function returnDamper(b:Car,s:number){
  const {t,fine,mid}=b
  const x=.303*s
  insert(b,die,[x,2.842,.831],top,.575,.428,.049,.048,mid?.009:0)
  if(!mid)return
  const count=fine?4:3
  for(let j=0;j<count;j++){
    const pitch=.354/count
    const z=.653+pitch*j
    const a:V=[x-.249,2.836,z],c:V=[x+.249,2.836,z]
    const d:V=[x+.249,2.874,z+pitch*.783],e:V=[x-.249,2.874,z+pitch*.783]
    const f:V=[d[0],2.859,d[2]+.011],g:V=[e[0],2.859,e[2]+.011]
    sheet(b,frost,a,c,d,e,[0,1,0])
    sheet(b,zinc,e,d,f,g,[0,0,1])
    t.face([a,e,g],hydraulic,[-1,0,0])
    t.face([c,f,d],hydraulic,[1,0,0])
  }
  t.pipe(steel,[x,2.822,1.025],[x,2.827,1.177],.016,8)
  t.box(brass,[x,2.827,1.128],[.038,.038,.049],.005)
  if(!fine)return
  for(const q of sides){
    const u=x+.259*q
    t.pipe(iron,[u,2.843,.678],[u,2.843,.982],.013,8)
    for(const v of [.701,.956])
      t.box(zinc,[u,2.856,v],[.028,.031,.037],.003)
  }
}

// Hot country. A bank of coarse wedge separators catches abrasive
// sand ahead of two coarse filters. The filter pulls out sideways.
function gritTrap(b:Car,s:number){
  const {t,mid,fine}=b
  const x=.329*s
  vent(b,[s*.899,2.594,.849],flank(s),.389,.211,5)
  insert(b,die,[x,2.847,.829],top,.611,.444,.047,.052,mid?.01:0)
  if(!mid)return
  const count=fine?8:5
  for(let j=0;j<count;j++){
    const pitch=.544/count,at=x-.272+j*pitch
    const a:V=[at,2.839,.653],c:V=[at+.477*pitch,2.871,.673]
    const d:V=[at+.477*pitch,2.871,.991],e:V=[at,2.839,1.01]
    sheet(b,filter,a,c,d,e,[0,1,0])
    sheet(b,blade,c,[at+pitch*.878,2.843,a[2]],[at+pitch*.878,2.843,e[2]],d,[0,1,0])
  }
  t.box(iron,[x,2.868,.803],[.585,.026,.032])
  if(fine)for(const q of sides){
    const u=x+.282*q
    t.box(zinc,[u,2.85,.804],[.034,.052,.069],.006)
    pin(b,[u,2.876,.804],top,.011)
  }
}

export function condenser(b:Car){
  for(const s of sides){
    if(b.theme==='alpine')drawFan(b,s)
    else if(b.theme==='ice')returnDamper(b,s)
    else gritTrap(b,s)
  }
}

// A folded flange connects each outboard rub-rail saddle to the top
// carrier. Its load path follows the 45° cut of the actual body sheet.
export function railSaddles(b:Car,s:number){
  const {t,mid,fine}=b
  const points=[[.786,2.841],[.86,2.841],[.883,2.833],[1.091,2.625],[1.102,2.604],[1.102,2.54]]
  const clamp=(z:number,w:number,m:Coating)=>{
    const p=(j:number,d:number):V=>[s*points[j][0],points[j][1],z+d]
    const back=(j:number,d:number):V=>[s*(points[j][0]-.022),points[j][1]-.022,z+d]
    for(let j=1;j<points.length;j++){
      const a=p(j-1,-w),c=p(j-1,w),d=p(j,w),e=p(j,-w)
      sheet(b,m,a,c,d,e,[s,1,0])
      for(const k of sides)
        sheet(b,hydraulic,p(j-1,w*k),p(j,w*k),back(j,w*k),back(j-1,w*k),[0,0,k])
    }
  }
  for(let j=0;j<5;j++){
    const z=-2.663+j*.65
    if(!mid){
      if(j===0||j===4)t.beam(hydraulic,[s*.84,2.836,z],[s*1.094,2.582,z],.05,.074)
      continue
    }
    clamp(z,j===0||j===4?.052:.034,j===0||j===4?steel:hydraulic)
    if(fine){
      const x=.976*s
      t.beam(zinc,[x+.069*s,2.67,z],[x-.069*s,2.808,z],.017,.033)
    }
  }
  // The upper gutter has its own black reveal beneath the carrier.
  if(mid)t.box(seal,[s*1.079,2.571,-1.294],[.037,.027,3.094])
  if(!fine)return
  for(const z of [-2.338,-1.688,-1.038,-.388]){
    t.beam(oil,[s*.903,2.792,z-.257],[s*.903,2.792,z+.257],.012,.017)
    t.beam(steel,[s*.902,2.796,z-.231],[s*.902,2.796,z+.231],.008,.011)
  }
}
