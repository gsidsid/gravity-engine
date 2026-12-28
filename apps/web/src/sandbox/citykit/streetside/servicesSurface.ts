import { type Coating, type V, X, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { castText } from '../letterpress/cast.ts'
import { type Shop, bronze, chrome, frame, gasket, hands, iron, paper, safety, zinc } from './servicesKit.ts'

export const typeMetal:Coating=[0x292e2c,.3538,72]
const black:Coating=[0x222624,.3538,72],ivory:Coating=[0xdbd6bd,.3538,72]
const silver=metal.satin(0xbfbdb2),licence=metal.ceramic(0xd0cbb5)
const resin=metal.elastic(0x1e2424),rind=metal.satin(0x575e60)
const east:V=[-1,0,0],rear:V=[0,0,-1]
type View='left'|'right'|'back'|'front'
const basis:Record<View,[V,V]>={front:[X,Z],back:[east,rear],left:[Z,east],right:[rear,X]}

// A mechanic looking into the chosen face. U is always the mechanic's
// right and P is the host sheet's contact plane. Rear markings read
// normally and every slot return points towards the hole it surrounds.
export function station(a:Shop,x:number,y:number,z:number,view:View='front'){
  const [u,n]=basis[view],{t,theme}=a
  const at=(i:number,j:number,k:number):V=>[x+u[0]*i+n[0]*k,y+j,z+u[2]*i+n[2]*k]
  const plate=(m:Coating,i:number,j:number,k:number,w:number,h:number,d:number)=>
    t.box(m,at(i,j,k),[w,h,d],0,[u,Y,n])
  const screw=(i:number,j:number,k:number,r=.011)=>{
    t.turn(zinc,at(i,j,k),[[-r*.51,0],[-r*.51,r],[.267*r,r],[.521*r,r*.763],[.521*r,0]],
      8,[n,u,Y])
    plate(iron,i,j,k+r*.529,1.141*r,.253*r,.131*r)
  }
  const words=(s:string,i:number,j:number,k:number,w:number,h:number,m=typeMetal)=>
    castText(t,theme,s,w,h,m,n,(l,q,p)=>at(i+l,j+q,k+p),.009,rind,true)
  return {t,at,plate,screw,words,u,n}
}
type Base=ReturnType<typeof station>

// Pressed cassette with a proud stop and a recessed removable panel.
// The stop pulls through a cut in the reveal instead of a painted seam.
export function hatch(p:Base,w:number,h:number,m:Coating,r=.033) {
  const {at,n,u,t,plate,screw}=p
  t.loft(gasket,[[-.013,h*.5,w*.5,r],[.014,h*.5,w*.5,r]],at(0,0,0),[n,Y,u])
  t.loft(m,[[.009,h*.5-.009,w*.5-.009,r],[.028,h*.5-.009,w*.5-.009,r],
    [.039,h*.5-.019,w*.5-.019,r*.82]],at(0,0,0),[n,Y,u])
  for(const s of hands){
    plate(rind,s*(w*.5-.049),0,.039,.022,h-.147,.012)
    for(const k of hands)screw(s*(w*.5-.051),k*(h*.5-.057),.039,.016)
  }
}

// A recessed punch has an obround bore, vertical return and open air
// back to the baffle. Form each sheet between adjacent bores only once.
// k is the actual host plane, all other dimensions are in metres.
export function punches(p:Base,x:number,y:number,k:number,w:number,h:number,
                        cols:number,rows:number,m:Coating){
  const {at,t,plate,n}=p
  const width=w/cols,height=h/rows
  const radius=Math.min(height*.264,width*.145)
  const run=(width*.5-radius)*.77
  const l=width*.5,d=height*.5,c=radius*.7071067812
  const rim=[[run,radius],[run+c,c],[run+radius,0],[run+c,-c],[run,-radius],
    [-run,-radius],[-run-c,-c],[-run-radius,0],[-run-c,c],[-run,radius]]
  const block=[[run,d],[l,d],[l,0],[l,-d],[run,-d],
    [-run,-d],[-l,-d],[-l,0],[-l,d],[-run,d]]
  plate(resin,x,y,k+.001,w+.019,h+.019,.015)
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const u=x+width*(i-(cols-1)*.5),v=y+height*(j-(rows-1)*.5)
    const point=([s,b]:number[],depth:number)=>at(u+s,v+b,k+depth)
    const top=block.map(v=>point(v,.024)),lip=rim.map(v=>point(v,.024)),back=rim.map(v=>point(v,.005))
    for(let a=0;a<10;a++){
      const b=(a+1)%10
      t.face([top[a],top[b],lip[b],lip[a]],m,n)
      const du=rim[a][0]+rim[b][0],dv=rim[a][1]+rim[b][1]
      t.face([lip[b],back[b],back[a],lip[a]],rind,[-du*p.u[0],-dv,-du*p.u[2]])
    }
  }
  for(const s of hands){
    plate(m,x,y+s*(h*.5+.003),k+.015,w+.012,.006,.018)
    plate(m,x+s*(w*.5+.003),y,k+.014,.006,h,.02)
  }
}

// Laminate with etched copy on a dark tab, machine-read bars and two
// full-depth slotted screws. The tab and the serial panel are separate.
export function badge(p:Base,x:number,y:number,z:number,code:string,w=.371){
  const {plate,words,screw}=p
  const h=.128,sw=w*.297,u=x+w*.5-sw*.5-.019
  plate(frame,x,y,z+.002,w+.014,h+.017,.017)
  plate(licence,x,y,z+.009,w,h,.016)
  const o=x-.5*sw-.009
  plate(iron,o,y+.016,z+.017,w-sw-.067,.064,.007)
  words(code,o,y+.016,z+.025,w-sw-.079,.049,ivory)
  for(const d of hands)screw(x+d*(w*.5-.012),y,z+.017,.008)
  for(let j=0;j<13;j++){
    const c=code.charCodeAt(j%code.length)
    plate(iron,u+sw*(j-6)*.068,y,z+.018,sw*(c%3===0?.048:.023),.093,.006)
  }
  for(let j=0;j<3;j++)
    plate(rind,o-.007,y-.029-j*.009,z+.019,(w-sw)*(.696-j*.061),.004,.007)
}
export function note(p:Base,x:number,y:number,z:number,s:string,w:number,h:number,alert=false){
  const {plate,words}=p
  plate(iron,x,y,z+.002,w+.009,h+.011,.012)
  plate(alert?safety:paper,x,y,z+.009,w,h,.011)
  words(s,x,y,z+.019,w-.024,h-.021,black)
}

// A quarter-turn seal. Pulling the orange tab breaks the round plug.
// Visible knurling is part of the washer and each slot has its own wall.
export function seal(p:Base,x:number,y:number,z:number){
  const {t,n,u,at,plate}=p
  t.turn(iron,at(x,y,z),[[-.011,0],[-.011,.038],[.019,.038],[.024,.032],[.024,0]],14,[n,u,Y])
  t.turn(chrome,at(x,y,z),[[.018,0],[.018,.031],[.031,.031],[.034,.024],[.034,0]],10,[n,u,Y])
  plate(gasket,x,y,z+.034,.032,.008,.004)
  plate(bronze,x+.03,y-.019,z+.03,.043,.014,.013)
  plate(safety,x+.046,y-.048,z+.032,.019,.055,.013)
}

// Fresnel indicator with a spun, hollow weather bezel. The backing and
// the emissive face sit behind the retaining rim. Never emit a point lamp.
export function lamp(p:Base,x:number,y:number,z:number,r:number,m:Coating){
  const {t,n,u,at}=p
  const a=at(x,y,z)
  t.turn(iron,a,[[-.41*r,0],[-.41*r,r],[.38*r,r],[.48*r,.88*r],[.48*r,0]],16,[n,u,Y])
  t.turn(chrome,a,[[.321*r,.932*r],[.64*r,.932*r],[.761*r,.774*r],[.761*r,.618*r],[.417*r,.618*r]],16,[n,u,Y])
  t.turn(m,a,[[.438*r,0],[.438*r,.674*r],[.563*r,.674*r],[.648*r,.508*r],[.697*r,0]],16,[n,u,Y])
}

// Solidified run-off and wear on a painted bearing edge. The irregular
// widths track abrasion at the lip, including exposed primer and steel.
export function scuffs(p:Base,x:number,y:number,z:number,width:number,seed:number){
  const {plate}=p
  let k=seed
  const next=()=>{k=(Math.imul(k,1664525)+1013904223)>>>0;return k/4294967296}
  const n=Math.ceil(width*5)
  for(let j=0;j<n;j++){
    const u=x+width*((j+.28+next()*.417)/n-.5),v=y+next()*.014
    const a=width/n*(.151+.233*next()),b=.006+.014*next()
    plate(j%3?rind:bronze,u,v,z-.001,a,b,.007)
    plate(j%3?silver:iron,u+.08*a,v+.19*b,z+.003,a*.604,b*.525,.004)
  }
}

