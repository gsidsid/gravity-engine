import { splash, flare, equalizer } from './pressworkAxles'
import { type V, Y, Z, X } from '../../../vessel/geometry'
import { type Car, sides, iron, alloy, steel, seal, down } from '../../../urban/fleet/schedule'
import { flank, grit, hydraulic, pin, shell } from './form'

export function gauge({r,halfTyre,track,sill}:Car) {
  return { wall:track-halfTyre-.53*r, arch:r+.058,
    wing:track+halfTyre+.042, spring:sill+.044 }
}

// The rolled guard is an independent channel, open to the ground and
// clear of the whole swivel cone. The hose, arm and brake stay on the
// back of the channel. Roof panels are never used to close a wheel arch.
function guard(b:Car,s:number,z:number) {
  const {r,t,mid,fine,model}=b
  const {wall,arch,wing,spring}=gauge(b)
  const n=fine?32:mid?18:10
  const skin=model===2?grit:model===1?b.accent:b.ink
  const outer=model===2?steel:iron
  const row=(a:number,heel:boolean)=>{
    const u=-Math.cos(a),v=Math.sin(a)
    const point=(x:number,d:number):V=>[s*x,heel?spring:r+v*(arch+d),z+u*(arch+d)]
    const lip=wing+flare(b,z,v)
    return [point(wall,0),point(lip-.014,0),point(lip+.003,.017),
      point(lip+.003,.035),point(lip-.009,.047),point(wall,.047)]
  }
  let prior=row(0,true)
  t.face(prior,seal,down)
  const band=[seal,outer,skin,outer,skin,iron]
  for(let i=0;i<=n+1;i++){
    const next=row(Math.PI*Math.min(n,i)/n,i>n)
    const a=Math.PI*Math.max(0,Math.min(n,i-.5))/n
    const u=-Math.cos(a),v=Math.sin(a)
    const normals:V[]=[[0,-v,-u],[s,-v,-u],[s,0,0],[s,v,u],[0,v,u],[-s,0,0]]
    for(let j=0;j<6;j++){
      const k=(j+1)%6
      t.face([prior[j],prior[k],next[k],next[j]],band[j],normals[j])
    }
    prior=next
  }
  t.face(prior,seal,down)
  splash(b,s,z,wing,arch,spring)
  const c=r+arch+.047
  // Load ears sit over the wheel axis. Only the tread and spider rotate.
  t.box(iron,[s*(wall-.011),c-.031,z],[.124,.135,.26],mid?.016:0)
  if(!mid)return
  for(const q of sides) {
    const a=z+q*(arch+.016)
    t.box(steel,[s*(wing-.033),spring+.048,a],[.086,.077,.029],.006)
    if(fine)pin(b,[s*(wing+.01),spring+.048,a],flank(s),.012)
  }
  if(fine)for(const a of [.129,.365,.608,.843]){
    const theta=a*Math.PI
    pin(b,[s*(wing+flare(b,z,Math.sin(theta))+.003),r+(arch+.026)*Math.sin(theta),z-(arch+.026)*Math.cos(theta)],flank(s),.013)
  }
}

// A suspended crossmember with a live axle, dampers, pressure bellows
// and radius arms. The inboard face of the tyre governs every bracket.
function suspension(b:Car,z:number){
  const {r,t,mid,fine}=b
  const {wall,arch}=gauge(b)
  const high=r+arch+.008
  t.pipe(iron,[-wall+.027,r,z],[wall-.027,r,z],r*.193,mid?16:8)
  t.box(hydraulic,[0,high,z],[wall*2-.034,.127,.187],mid?.021:0)
  t.box(grit,[0,r+.036,z],[.415,.235,.289],mid?.029:0)
  for(const s of sides){
    const x=s*(wall-.079)
    t.pipe(iron,[x,r-.046,z],[x,high+.029,z],.092,fine?14:8)
    if(!mid)continue
    // A separate spherical-ended damper ahead of the spring, linked
    // back into the guard bearing by a stamped triangular top link.
    const v=s*(wall-.149)
    const a:V=[v,r,z-.048],c:V=[v,high-.048,z-.224]
    t.pipe(alloy,a,c,.028,fine?12:8)
    const m:V=[v,r+.265*(high-r),z-.096]
    t.pipe(steel,m,c,.045,fine?12:8)
    t.beam(hydraulic,[v,high-.023,z-.015],[v,high-.023,z-.262],.112,.108)
    t.beam(steel,[x,r-.018,z],[s*.278,r+.176,z+.343],.057,.088,fine?.008:0)
    const u=r+(high-r)*.494
    const k=fine?12:8
    t.turn(seal,[x,u,z],[
      [-.171,.078],[-.148,.127],[-.073,.131],[-.035,.106],[-.008,.133],
      [.064,.133],[.089,.106],[.12,.131],[.159,.128],[.176,.078],
    ],k,[Y,Z,X])
    if(fine){
      for(const h of [-.035,.089])t.pipe(alloy,[x,u+h-.008,z],[x,u+h+.008,z],.113,12)
      pin(b,[x,r+.013,z-.089],[[0,0,-1],[-1,0,0],Y],.035)
    }
  }
}

export function frame(b:Car){
  const {t,nose,sill,r,belt,model,axles,mid}=b
  const h=model===1?.883:model===2?.962:1.021
  for(const s of sides){
    const x=s*.279
    shell(b,iron,[
      [-nose+.194,.074,r-.063,h-.156,.021,.037,x],
      [-nose+.408,.084,r-.096,h,.033,.041,x],
      [nose-.429,.084,r-.096,h,.033,.041,x],
      [nose-.202,.072,r-.051,h-.109,.029,.024,x],
    ])
    if(mid)t.box(steel,[x,h-.019,0],[.209,.061,nose*2-1.011],.008)
  }
  // Removable armour only between the rails. Open daylight remains
  // below the fifth wheel and either side of the sweeping head.
  t.box(grit,[0,sill+.106,model===1?.209:.337],[.693,.201,model===1?1.327:1.627],mid?.033:0)
  for(const z of axles){
    suspension(b,z)
    for(const s of sides)guard(b,s,z)
  }
  for(const s of sides){
    equalizer(b,s,gauge(b).wing)
    const p=s*(nose-.247)
    t.box(hydraulic,[0,belt-.25,p],[1.276,.202,.196],mid?.034:0)
  }
}
