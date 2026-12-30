import { metal } from '../../port/metalwork'
import { type Coating, type V, cross, sub } from '../../vessel/geometry'
import { type Yard, ink, rib, zinc, front, back } from '../../urban/admiralty/works'
import { up, pad, cast, recess, weld, slab } from '../fabric/armour'
import { returnWall } from '../harbours/reveal'
import { arrow } from '../transfers/approachMarks'

const vinyl=metal.enamel(0xcd5124),white=metal.ceramic(0xded6c7)
const rubber=metal.elastic(0x272629),hazard=metal.amber(0xdf912c)
const amber=metal.optic(0xffa034),shale=metal.grit(0x77726b)
const ends=[-1,1] as const

function pylon(d:Yard,x:number,z:number,high:boolean){
  const {mid,fine,t}=d
  const h=high?1.031:d.ice?.929:.778,n=fine?18:mid?11:7
  pad(d,x,z,.496,.496,0,.067,.092,rubber,.014)
  const r=(y:number)=>.188-.148*y
  let y=.045
  for(const [v,m] of [[.356,vinyl],[.515,white],[.589,vinyl],[.776,white],[.986,vinyl]] as const){
    t.turn(m,[x,0,z],[[h*y,r(y)],[h*v,r(v)]],n,up)
    y=v
  }
  t.turn(vinyl,[x,0,z],[[h*y,r(y)],[h,.052],[h,.027]],n,up)
  t.turn(recess,[x,0,z],[[h,.027],[.878*h,.031],[.878*h,0]],n,up)
  if(fine){
    t.turn(rubber,[x,0,z],[[.049,.196],[.08,.186],[.092,.163]],n,up)
    for(const j of ends)for(const k of ends)
      d.box(cast,x+.173*j,.067,z+.182*k,.053,.028,.046,.005)
  }
}

// Retroreflective inlays follow one face of the water ballast, away
// from the public route. They retain the same slope on a shorter gate.
function stripes(d:Yard,x:number,z:number,h:number,count:number,m:Coating=white){
  for(let i=0;i<count;i++){
    const q=x+(i-.5*(count-1))*.316
    const tape=(p:number):V[]=>[[q-.19,h-.102,p],[q-.057,h-.102,p],[q+.147,h+.102,p],[q+.014,h+.102,p]]
    const a=tape(z-.009),b=tape(z)
    d.t.face(b,m,front)
    d.t.face(a,m,back)
    for(let j=0;j<4;j++){
      const k=(j+1)%4
      d.t.face([a[j],a[k],b[k],b[j]],m,cross(sub(a[k],a[j]),sub(b[j],a[j])))
    }
  }
}

function bulk(d:Yard,x:number,k:number) {
  const {t,box,dry,ice,mid,fine}=d,z=1.478
  if(dry){
    // Hollow sandstone-coloured barriers refill through a recessed
    // cap. Scalloped feet leave two real pallet fork openings.
    for(const j of [-1,0,1])pad(d,x+j*.836,z,.532,.552,0,.212,.073,cast,.036)
    t.loft(k===1?white:vinyl,[
      [.119,.263,1.127,.071],[.366,.263,1.127,.071],
      [.579,.137,1.066,.068],[.846,.137,1.066,.068],[.901,.091,1.018,.043],
    ],[x,0,z],up)
    if(mid)for(const j of ends){
      box(rubber,x+.736*j,.389,z+.211,.279,.204,.083,.023)
      t.pipe(zinc,[x+.914*j,.871,z],[x+.914*j,.946,z],.086,fine?12:7)
    }
  }else if(ice){
    for(const j of ends){
      pad(d,x+.964*j,z,.362,.548,0,.114,.052,ink,.017)
      box(d.spine,x+.964*j,.585,z,.151,1.122,.239,.026)
      if(mid)box(hazard,x+.964*j,1.121,z,.154,.261,.251,.014)
    }
    box(d.lip,x,.247,z,2.168,.189,.18)
    box(d.service,x,.624,z+.049,2.209,.512,.166,.063)
    if(mid)for(let i=0;i<5;i++)
      box(white,x+(i-2)*.407,.485,z+.129,.276,.121,.052,.016)
  }else{
    // Concrete barrier with an inset continuous crash strip and two
    // recessed sling points. One replacement has a different pour.
    t.loft(k===-1?d.spine:shale,[
      [0,.277,1.137,.059],[.181,.277,1.137,.059],[.545,.141,1.137,.058],
      [.871,.126,1.137,.057],[.918,.087,1.088,.034],
    ],[x,0,z],up)
    if(mid){
      box(rib,x,.448,z+.169,2.187,.138,.058)
      for(const j of ends){
        box(ink,x+.839*j,.913,z,.218,.024,.102,.006)
        if(fine)t.pipe(weld,[x+.761*j,.925,z],[x+.919*j,.925,z],.026,8)
      }
    }
  }
  const band=ice?.719:.712
  box(ink,x,band,z+.137,1.82,.269,.056,.014)
  stripes(d,x,z+.168,band,5,k===0?hazard:white)
  if(!fine)return
  for(const j of ends){
    t.pipe(zinc,[x+.851*j,band,z+.14],[x+.851*j,band,z+.182],.031,7)
    box(j<0?white:hazard,x+.962*j,.142,z+.244,.141,.066,.076)
  }
}

// Footway side. A tapping rail detects the enclosure with a cane.
// The gate is on the short return, wholly behind the traffic line.
function guard(d:Yard,x:number,index:number) {
  const {box,mid,fine}=d,z=-1.635
  for(const j of ends){
    const u=x+1.282*j
    pad(d,u,z,.192,.399,0,.131,.041,ink,.019)
    box(weld,u,.604,z,.078,1.132,.094,.016)
    if(mid)box(white,u,1.062,z,.083,.124,.106)
  }
  box(d.dry?hazard:d.ice?d.alum:vinyl,x,1.159,z,2.729,.109,.124,.021)
  box(d.lip,x,.213,z,2.647,.212,.059)
  if(mid){
    box(ink,x,.49,z,2.612,.083,.062)
    if(index!==0)for(const j of ends)d.t.beam(weld,[x+.045*j,1.134,z],
      [x+1.164*j,.497,z],.051,.061)
    else box(d.service,x,.783,z,2.503,.54,.079,.012)
  }
  if(!fine)return
  for(const j of ends){
    box(zinc,x+j*1.209,1.163,z,.079,.123,.154,.011)
    box(rubber,x+j*.921,.204,z,.39,.114,.073)
  }
}

// In this local frame traffic arrives from +X. A solid shield on the
// upstream end carries the sequential lamps, an offset arrow and a rear
// brace. The emergency lane remains unobstructed beyond +1.9 m.
function approach(d:Yard){
  const r=returnWall(d,3.88,1.464,1),{box,t,fine,mid}=r
  pad(r,0,0,.541,.637,0,.171,.043,ink,.036)
  box(cast,0,.866,0,.143,1.573,.184,.023)
  slab(r,[0,1.63,.742,1.142,.126],-.119,.116,hazard,.042)
  slab(r,[0,1.637,.64,1.004,.089],.101,.19,recess,.027)
  arrow(r,0,1.601,.187,.543,3,amber)
  box(zinc,0,2.197,0,.781,.113,.324,.021)
  for(let j=-1;j<=1;j++){
    t.pipe(ink,[.258*j,2.357,-.091],[.258*j,2.357,.119],.127,fine?14:7)
    t.pipe(j===0?hazard:amber,[.258*j,2.357,.107],[.258*j,2.357,.138],.091,fine?12:7)
  }
  if(mid)for(const j of ends){
    box(white,0,.727+j*.154,.084,.13,.115,.05)
    t.beam(weld,[0,.487,-.027],[.19*j,.127,-.16],.067,.073)
  }
}

export function fence(d:Yard){
  for(const k of [-1,0,1]){
    bulk(d,k*2.36,k)
    guard(d,k*2.783,k)
  }
  approach(d)
  for(const k of ends){
    const on=k>0
    for(let i=0;i<(on?4:3);i++)
      pylon(d,k*(4.643+i*1.036),1.593-i*.174,on&&i===0)
    pylon(d,k*4.733,-1.487,false)
  }
}
