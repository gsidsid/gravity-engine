import { type Car, iron, seal, lamps } from '../../../urban/fleet/schedule'
import { type V, type Coating, unit } from '../../../vessel/geometry'
import { projectorFace } from './lowOptic'
import { diode } from '../../../motorpool/shop'
import { metal } from '../../../port/metalwork'
import { black, obsidian, sheet } from './die'
import { press } from './pressingDie'

const pewter=metal.satin(0x887d69),silver=metal.turned(0xc8c0ad)
const glass=metal.glass(0x1e343b),smoke=metal.glass(0x121e25)
const flute=metal.glass(0x37444a),vacuum=metal.turned(0x747c7c)

// A single optical cassette sits behind the edge of each wing.
// The stop line and light guides run level. The dark glazing and
// weatherstrip return around the side with the amber repeater.
export function headUnit(b:Car,q:number){
  const {t,mid,fine,nose}=b
  const p=(x:number,y:number,d:number):V=>[q*x,y,nose-d]
  const corners=[
    [.129,.053,.562,.676],[.146,.032,.544,.691],[.166,.022,.533,.696],
    [.211,.018,.528,.697],[.432,.018,.528,.697],[.646,.017,.528,.697],
    [.741,.016,.528,.697],[.787,.016,.533,.697],[.819,.019,.539,.696],
    [.855,.033,.548,.696],[.89,.058,.558,.696],[.919,.099,.568,.695],
    [.937,.149,.578,.695],[.939,.189,.584,.693],[.928,.237,.591,.689],
    [.917,.257,.599,.682],[.893,.279,.607,.674],[.872,.286,.617,.668],
  ]
  const profile=corners.filter((_,i)=>fine||!(mid?[1,4,10,15]:[1,2,4,5,7,9,11,13,15,16]).includes(i))
  const rows=profile.map(([x,d,l,h])=>{
    const turn=Math.min(1,Math.max(0,(d-.015)/.166))*Math.min(1,Math.max(0,(x-.685)/.12))
    const a=turn*Math.PI*.5
    const along=(v:number,r:number)=>p(x-Math.sin(a)*r,v,d+Math.cos(a)*r)
    const k=Math.min(1,(h-l)/.133)
    // Two pressed lips protect the lower projector wells and wick
    // water off the top edge of the glass.
    const seat=x>.69?.103:.092
    return [
      along(l+.008*k,seat),along(l,.017),along(l+.004*k,.003),
      along(l+.011*k,-.003),along(l+.017*k,-.003),along(l+.022*k,.002),
      along(l+.032*k,.009),along(h-.042*k,.009),along(h-.031*k,.001),
      along(h-.016*k,-.003),along(h-.009*k,-.003),along(h,.011),
      along(h-.005*k,seat+.004),
    ]
  })
  if(mid){
    press(b,black,rows,q,0,3)
    press(b,pewter,rows,q,3,4)
    press(b,seal,rows,q,4,6)
    press(b,glass,rows,q,6,7)
    press(b,obsidian,rows,q,7,9)
    press(b,silver,rows,q,9,10)
    press(b,black,rows,q,10,12)
  }else{
    press(b,smoke,rows.map(r=>[r[0],r[3],r[9],r[12]]),q)
  }
  // The inner return folds under the crest. Close the end of the
  // mask under the bronze gutter at the steering side too.
  for(const j of [0,rows.length-1]){
    const r=rows[j]
    const out:V=j?[0,0,-1]:[-q,0,0]
    if(!mid){t.face([r[0],r[3],r[9],r[12]],seal,out);continue}
    // Two lips return around a recessed pane. Keep the cap in four
    // regions, with separate fans on either side of the undercut.
    t.face([r[0],r[1],r[11],r[12]],seal,out)
    t.face([r[1],r[6],r[7],r[11]],seal,out)
    for(let i=2;i<6;i++)t.face([r[1],r[i],r[i+1]],seal,out)
    for(let i=7;i<10;i++)t.face([r[11],r[i],r[i+1]],seal,out)
  }

  const bar=(l:number,r:number,h:number,k:number,focus=false)=>{
    const row=(d:number)=>[p(l,h,d),p(r,h,d),p(r,h+k,d),p(l,h+k,d)]
    const lens=row(.005),root=row(.033)
    if(focus)projectorFace(b,lens)
    else b.rig.skin(0xe4f4ff,lens,[0,0,1],diode)
    const n:V[]=[[0,-1,0],[q,0,0],[0,1,0],[-q,0,0]]
    for(let j=0;j<4;j++){
      const i=(j+1)%4
      sheet(b,j===2?pewter:j===0?iron:seal,root[j],lens[j],lens[i],root[i],n[j])
    }
  }
  bar(.212,.766,.659,.019)
  // One recessed smoked plate. Its outer end tips into the wing,
  // leaving the straight edge of the guide and both beams on datum.
  const ring=(l:number,r:number,y:number,h:number,d:number,a:number,c:number,tip=0)=>[
    p(l+a,y,d),p(r-c+tip,y,d),p(r+tip,y+c,d),p(r,h-c,d),
    p(r-c,h,d),p(l+a,h,d),p(l,h-a,d),p(l,y+a,d),
  ]
  const jacket=(a:V[],c:V[],base:Coating,sole=base,head=base,cheek=base)=>{
    for(let j=0;j<8;j++){
      const k=(j+1)%8
      sheet(b,j===0?sole:j===4?head:j===2?cheek:base,a[j],a[k],c[k],c[j],[0,0,1])
    }
  }
  if(mid){
    const root=ring(.207,.758,.549,.644,.039,.013,.023,-.026)
    const bead=ring(.214,.751,.554,.64,.014,.01,.019,-.026)
    const back=ring(.22,.745,.557,.637,.018,.009,.018,-.026)
    jacket(root,bead,black)
    jacket(bead,back,iron,pewter,smoke)
    t.face(back,obsidian,[0,0,1])
  }
  // The smaller inboard spot throws against a short reflector. The
  // dipped beam is centred on the actual lamp survey. One long cheek
  // opens its bowl towards the side repeater. Facet the silvered
  // floor separately from the black brow and unlit sidewall.
  const [pilot,axis]=lamps[b.model]
  for(const dipped of [false,true]){
    const x=dipped?pilot:.364
    const aperture=dipped?.071:.038,half=dipped?.015:.011
    bar(x-aperture,x+aperture,axis-half,2*half,true)
    if(!mid)continue
    const l=x-aperture,r=x+aperture
    const rise=dipped?.036:.03
    const wing=dipped?.077:.03,heel=dipped?.028:.057,slope=dipped?-.022:.005
    const skirt=ring(l-heel-.005,r+wing+.005,axis-rise-.004,axis+rise+.004,.024,.012,.015,slope)
    const flange=ring(l-heel,r+wing,axis-rise,axis+rise,.009,.009,.012,slope)
    const cup=ring(l-.006,r+.006,axis-half-.0045,axis+half+.0045,.015,.005,.005)
    jacket(skirt,flange,smoke,iron,black)
    if(fine){
      const bead=ring(l-heel+.004,r+wing-.004,axis-rise+.0025,axis+rise-.003,.008,.008,.011,slope)
      const step=ring(l-.018,r+.021,axis-half-.011,axis+half+.012,.013,.008,.009,-.005)
      jacket(flange,bead,iron,silver,pewter,vacuum)
      jacket(bead,step,flute,vacuum,smoke,dipped?glass:iron)
      jacket(step,cup,iron,flute,black,pewter)
    }else jacket(flange,cup,flute,vacuum,smoke)
    t.face(cup,smoke,[0,0,1])
  }
  // Cast a single amber guide around the outer bend. The broad
  // forward indicator and the side emitter sit on the same optical
  // axis, with a rolled lip and a real return behind both end faces.
  // X, setback, aperture taper, direction (from +Z to the flank).
  const shoulder=[
    [.778,.005,0,0],[.817,.005,0,.035],[.832,.0068,.035,.124],
    [.849,.012,.175,.255],[.876,.027,.49,.427],
    [.899,.048,.724,.604],[.922,.081,.943,.744],
    [.939,.117,1,.869],[.945,.138,1,.948],[.947,.155,1,1],
    [.947,.186,1,1],[.938,.218,1,1.096],
  ]
  const path=shoulder.filter((_,i)=>fine||(mid?[0,1,3,4,5,6,7,9,10,11]:[0,1,4,6,7,9,10,11]).includes(i))
  const side=path.map(([x,d,u,turn])=>{
    const way=turn*Math.PI*.5
    const l=.601+.008*u,h=.637-.008*u
    const at=(r:number,y:number)=>p(x-Math.sin(way)*r,y,d+Math.cos(way)*r)
    return [at(.044,l-.012),at(.011,l-.01),at(.004,l-.006),at(.0012,l-.003),
      at(0,l),at(0,h),at(.0012,h+.003),at(.004,h+.006),at(.012,h+.01),at(.043,h+.012)]
  })
  if(fine){
    press(b,seal,side,q,0,2)
    press(b,pewter,side,q,2,3)
    press(b,smoke,side,q,3,4)
    press(b,smoke,side,q,5,6)
    press(b,iron,side,q,6,7)
    press(b,obsidian,side,q,7,9)
  }else{
    press(b,seal,side.map(a=>[a[0],a[2],a[4]]),q)
    press(b,black,side.map(a=>[a[5],a[7],a[9]]),q)
  }
  for(let i=0;i<side.length-1;i++){
    const a=side[i],c=side[i+1]
    const n=unit([q*(a[4][2]-c[4][2]),0,q*(c[4][0]-a[4][0])] as V)
    b.rig.skin(i?0xffa43e:0xffad3a,[a[4],c[4],c[5],a[5]],n,9)
  }
  for(const i of [0,side.length-1]){
    const k=side[i]
    t.face(fine?k:[k[0],k[2],k[4],k[5],k[7],k[9]],seal,i?[0,0,-1]:[-q,0,0])
  }
  if(!mid)return
  t.beam(seal,p(.208,.669,.031),p(.77,.669,.031),.026,.037)
  t.beam(iron,p(.211,.651,.02),p(.749,.651,.02),.004,.014)
}
