import { type Car, down, sides, seal, iron, steel } from '../../../urban/fleet/schedule'
import { type V, Y } from '../../../vessel/geometry'
import { rib, type Frame, type Rib } from '../motor/monocoque'
import { press } from '../motor/pressingDie'
import { tractionFloor } from '../motor/pressworkFloor'
import { sheet, black } from '../motor/die'
import { cast, silver } from './marqueShell'
import { coal } from './shop'

// One body die, from the leading edge of the front wing to the tail.
// The upper and lower tools part at a narrow line just below the crown.
// Keep the glass datum independent from the outward draw over the tyres.
function crown(b:Car,s:number,r:Rib,sink=0){
  const [z,,,w,y,rail,h]=r
  const dz=Math.min(1,Math.abs(z-b.axles[z<0?0:1])/.684)
  const swage=(1-dz*dz)**2
  const x=w+swage*(z<0?.023:.026)
  const p=(a:number,v:number,k=1):V=>[s*(a-k*sink),v,z]
  // The long pontoon crease carries a single folded, anodised fillet.
  // Its vertical section stays fixed over the shoulders of both wheels.
  const land=p(x-.002,y-.042)
  if(!b.mid)return [p(x-.002,y-.039),p(x+.004,y-.009),p(x-.014,y+.043),p(rail,h,0)]
  const tip=(u:number,v:number)=>p(x+u,y+v)
  return [land,tip(.002,-.04),tip(.005,-.038),tip(.006,-.009),
    tip(.001,-.006),tip(.002,.021),tip(-.003,.038),tip(-.016,.047),
    p(rail+(x-rail)*.387,h-.006,.61),p(rail+.014,h-.003,.32),p(rail,h,0)]
}

function lap(b:Car,s:number,rows:V[][]){
  if(!b.mid){
    press(b,b.accent,rows,-s,0,1)
    press(b,b.ink,rows,-s,1,3)
    return
  }
  press(b,b.ink,rows,-s,0,1)
  press(b,black,rows,-s,1,2)
  press(b,b.accent,rows,-s,2,3)
  press(b,b.ink,rows,-s,3,9)
  press(b,coal,rows,-s,9,10)
}

// The skirt continues under the wheel return. At the tangent the jamb
// and the back of the rolled hem share exactly the same vertical line.
// Preserve the deep section behind the handles when the door is crowned.
function bridge(b:Car,f:Frame,s:number,lo:number,hi:number,doors:boolean){
  const wall=b.track-b.halfTyre-.53*b.r
  const flanges=[-1.313,.144,1.277]
  const stations=[lo,...f.ribs.map(q=>q[0]).filter(z=>z>lo+.0001&&z<hi-.0001),hi]
  if(doors&&b.mid){
    for(const a of flanges){
      const index=stations.indexOf(a)
      if(index!==-1)stations.splice(index,1)
      for(const u of [-.012,-.006,-.004,.004,.006,.012])stations.push(a+u)
    }
    if(b.fine)stations.push(-1.217,-.721,-.137,.357,.593,.991)
    stations.sort((a,c)=>a-c)
  }
  const pressAt=(z:number)=>{
    const r=rib(f,z),[,low,x,,,,,dish]=r
    const slot=doors&&b.mid?Math.min(...flanges.map(v=>Math.abs(z-v))):1
    const sink=slot<.0041?.013:slot<.0061?.0025:0
    const y=b.r
    const rail=crown(b,s,r,sink)
    const width=Math.abs(rail[0][0])+sink
    const a=Math.min(1,(z-lo)*5,(hi-z)*5)
    const taper=doors?a:0
    const plan=(d:number,h:number):V=>[s*(d-sink),h,z]
    const arch=(z===lo&&lo!==f.ribs[0][0])||(z===hi&&hi!==f.ribs.at(-1)![0])
    const edge=(k:number,offset:number):V=>plan(x+(width-x)*k+offset*taper,y+(rail[0][1]-y)*k)
    const blade=plan(x,y)
    const side=[plan(wall+sink,low),plan(x-(arch?0:.04),low),plan(x,low+.053),blade]
    const middle=b.mid?[edge(.112,.006),edge(.193,-.005),edge(.371,-.011-dish*.43),
      edge(.524,-.008-dish*.29),edge(.734,.001),edge(.842,.006),edge(.916,.005)]:
      [edge(.42,-.019),edge(.843,.005)]
    return {side:[...side,...middle,rail[0]],rail}
  }
  const shape=stations.map(pressAt)
  const skin=shape.map(q=>q.side),bead=shape.map(q=>q.rail)
  const draw=(i:number,j:number,sealJoint=false)=>{
    const r=skin.slice(i,j+1),c=bead.slice(i,j+1)
    press(b,iron,r,-s,0,1)
    press(b,cast,r,-s,1,2)
    press(b,sealJoint?seal:b.ink,r,-s,2,r[0].length-1)
    if(sealJoint)press(b,seal,c,-s)
    else lap(b,s,c)
  }
  let from=0
  if(b.mid&&doors)for(const z of flanges){
    const l=stations.indexOf(z-.006),r=stations.indexOf(z+.006)
    draw(from,l)
    draw(l,r,true)
    from=r
  }
  draw(from,shape.length-1)
  if(doors)return
  const end=hi>0?shape.length-1:0
  const section=[...skin[end],...bead[end].slice(1)]
  const spine=(p:V):V=>[0,p[1],p[2]]
  for(let i=2;i<section.length;i++){
    const a=section[i-1],c=section[i]
    sheet(b,iron,a,c,spine(c),spine(a),[0,0,hi>0?1:-1])
  }
}

// The rolled wheel opening is a single return. A dark pressure seal
// under the bright fillet separates the painted wing from the liner.
// Sections are shared across the shoulder, including the flat foot.
function wheelhouse(b:Car,f:Frame,s:number,axle:number,panelsOnly:boolean){
  const {t,r,mid,fine}=b
  const wall=b.track-b.halfTyre-.53*r,outer=f.arch+f.welt
  const steps=fine?36:mid?18:10
  const stamp=(i:number)=>{
    const a=Math.PI*Math.min(steps,Math.max(0,i))/steps
    const u=-Math.cos(a),v=Math.sin(a)
    const z=axle+outer*u
    const row=rib(f,z),[,heel,width]=row
    const rail=crown(b,s,row),land=rail[0]
    const foot=i<0||i>steps
    const x=width+((Math.abs(land[0])-width)*outer/(land[1]-r)+.002)*v
    const p=(radius:number,w:number):V=>[s*w,foot?heel:r+radius*v,axle+radius*u]
    const lip=[p(f.arch,wall),p(f.arch,x-(mid?.033:.012))]
    if(fine)lip.push(p(.449,x-.009),p(.45,x+.006))
    if(mid)lip.push(p(.453,x+.011),p(.46,x+.013),p(.464,x+.013),p(.47,x+.009))
    else lip.push(p(.464,x+.009))
    lip.push(p(outer,x))
    return {rail,lip}
  }
  const rows=Array.from({length:steps+3},(_,i)=>stamp(i-1))
  const lip=rows.map(q=>q.lip),run=rows.slice(1,-1)
  const m=fine?[seal,black,cast,iron,silver,black,b.ink,b.ink]:
    mid?[seal,iron,silver,black,b.ink,b.ink]:[seal,silver,b.ink]
  for(let k=0;k<m.length;k++)press(b,m[k],lip,-s,k,k+1)
  const skirt=run.map(({rail,lip})=>[lip.at(-1)!,rail[0]])
  press(b,b.ink,skirt,-s)
  lap(b,s,run.map(q=>q.rail))
  for(const i of [0,lip.length-1]){
    const a=lip[i],back:V=[s*wall,a[0][1],a.at(-1)![2]]
    for(let j=1;j<a.length;j++)t.face([back,a[j-1],a[j]],iron,down)
  }
  if(panelsOnly)return
  const n:V=[s,0,0],hub:V=[s*wall,r,axle]
  for(let j=2;j<=steps+1;j++)t.face([hub,lip[j-1][0],lip[j][0]],black,n)
  sheet(b,black,lip[0][0],lip[1][0],lip[steps+1][0],lip[steps+2][0],n)
}

function platform(b:Car,f:Frame,k:number){
  const {t,axles}=b
  const wall=b.track-b.halfTyre-.53*b.r,start=f.ribs[0][0],end=f.ribs.at(-1)![0]
  const bottom=b.sill+.033
  tractionFloor(b,Math.min(-axles[0],axles[1])-k)
  t.box(iron,[0,(.48+bottom)*.5,(end+start)*.5],[2*wall-.016,.48-bottom,end-start-.055],b.mid?.021:0)
  t.box(black,[0,.397,0],[1.848,.114,axles[1]-axles[0]-2*k+.068])
  for(const s of sides){
    t.box(black,[s*wall*.692,bottom+.067,0],[.157,.117,end-start+.114],b.mid?.027:0)
    if(b.fine)for(const z of axles){
      t.box(cast,[s*(wall-.044),b.r-.046,z],[.191,.159,.246],.031)
      t.box(steel,[s*(wall-.053),bottom+.026,z-.076],[.17,.066,.092],.011)
    }
  }
  for(let i=1;i<f.ribs.length;i++){
    const [z,,,,,x,y]=f.ribs[i-1],[w,,,,,u,h]=f.ribs[i]
    if(z>=f.rear-.0001&&w<=f.front+.0001)continue
    sheet(b,b.ink,[-x,y,z],[x,y,z],[u,h,w],[-u,h,w],Y)
  }
}

export function consulPress(b:Car,f:Frame,panelsOnly:boolean){
  const k=f.arch+f.welt,[rear,front]=b.axles
  if(!panelsOnly)platform(b,f,k)
  for(const s of sides){
    bridge(b,f,s,f.ribs[0][0],rear-k,false)
    wheelhouse(b,f,s,rear,panelsOnly)
    bridge(b,f,s,rear+k,front-k,true)
    wheelhouse(b,f,s,front,panelsOnly)
    bridge(b,f,s,front+k,f.ribs.at(-1)![0],false)
  }
}
