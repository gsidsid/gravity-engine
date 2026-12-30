import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { X,Y,Z,type Coating,type V } from '../../vessel/geometry'

const seat=metal.carbon(0x332e31), heat=metal.turned(0xb98a5f)
const wax=metal.ceramic(0xca906b), slit=metal.elastic(0x201d24)
const light=metal.optic(0xb56640), wash=metal.optic(0x97442e)
const night=metal.enamel(0x542637), nickel=metal.satin(0x88918d)
const sides=[-1,1]

// Nacre's hanging pilot is visible from below the shop sign and along
// both approaches. Keep the scalloped cap and the entire exposed glass
// in the resident drawing. Work in the sign painter's frame, before yaw.
export function porcelain(w:Works,theme:PortTheme,lod:number,lacquer:Coating,shell:Coating) {
  const t=w.g,close=lod===2,cold=theme==='ice'
  const plate=cold?nickel:shell
  const ribs=lod?8:4
  const edge=cold?metal.enamel(0x40394f):shell

  // The service lead runs inside one of the stiles, then through the
  // crosshead. Carry both cheeks from the cupboard to the canopy.
  for(const s of sides){
    const k=lod?.029:0
    t.loft(shell,[
      [2.143,.102,.134,k,s*.275],
      [3.041,.094,.115,k,s*.29],
      [4.384,.081,.093,k,s*.544],
      [5.595,.079,.107,k,s*.578],
      [7.436,.093,.119,k,s*.319],
    ],[0,0,0],[Y,X,Z])
    if(!lod)continue
    t.loft(lacquer,[
      [2.175,.171,.18,.038,s*.276],[2.287,.163,.171,.027,s*.279],
      [2.463,.115,.136,.022,s*.281],
    ],[0,0,0],[Y,X,Z])
    t.box(seat,[s*.575,5.625,0],[.218,.252,.282])
    t.box(plate,[s*.37,7.138,0],[.219,.267,.265])
    if(!close)continue
    for(const d of sides){
      t.pipe(heat,[s*.575,5.625,d*.138],[s*.575,5.625,d*.16],.078,14)
      t.pipe(lacquer,[s*.575,5.625,d*.153],[s*.575,5.625,d*.173],.052,10)
      t.pipe(plate,[s*.575,5.625,d*.17],[s*.575,5.625,d*.192],.031,6)
      t.box(lacquer,[s*.556,4.871,d*.091],[.052,.929,.037])
      t.pipe(plate,[s*.281,2.288,d*.158],[s*.281,2.288,d*.186],.037,8)
    }
    t.box(edge,[s*.553,4.469,0],[.192,.058,.235])
    t.box(edge,[s*.567,5.299,0],[.19,.062,.249])
  }
  t.box(lacquer,[0,5.628,0],[1.267,.151,.184])
  if(lod)t.box(plate,[0,5.736,0],[.278,.113,.231])

  // A pressed cap, prismatic porcelain and a glazed drip cup share
  // one profile. There is no white lamp behind the coloured panels.
  // The only light-bearing faces are the recessed side windows.
  const n=ribs*2
  const rim=(y:number,r:number,fold=0):V[]=>
    Array.from({length:n},(_,i)=>{
      const a=(i+.5)*Math.PI/ribs
      return [r*Math.cos(a),y+(i%2?fold:0),r*Math.sin(a)]
    })
  let row=rim(4.312,.066)
  t.face(row,seat,[0,-1,0])
  function band(y:number,r:number,m:Coating,fold=0,alternate=m){
    const next=rim(y,r,fold)
    for(let j=0;j<n;j++){
      const k=(j+1)%n,a=row[j],b=row[k],c=next[k],d=next[j]
      const p:V=[a[0]+b[0],0,a[2]+b[2]]
      const stock=j%2?alternate:m
      if(a[1]!==b[1]||c[1]!==d[1]){
        t.face([a,b,c],stock,p)
        t.face([a,c,d],stock,p)
      }else t.face([a,b,c,d],stock,p)
    }
    row=next
  }
  if(lod){
    band(4.39,.119,plate)
    band(4.454,.193,lacquer)
    band(4.489,.235,edge)
  }
  band(4.618,.296,lacquer)
  band(4.696,.318,plate)
  if(lod){
    band(4.721,.307,seat)
    band(4.745,.309,wax)
  }
  band(4.817,.315,wash)
  band(5.114,.334,night,0,lacquer)
  band(5.238,.316,light)
  if(lod){
    band(5.279,.31,wax)
    band(5.306,.308,seat)
  }
  band(5.347,.391,plate,.031)
  band(5.494,.172,lacquer)
  band(5.622,.076,seat)
  t.face(row,seat,Y)
  if(!lod)return

  // External retainers land on the cup and the flare of the shade.
  // No radial ribs face a sightline squarely down either street.
  for(let i=0;i<ribs;i++){
    const a=(i+.5)*2*Math.PI/ribs
    const x=Math.cos(a),z=Math.sin(a)
    const axis:V=[x,0,z],cross:V=[-z,0,x]
    t.loft(edge,[[4.616,.022,.013,0,.28],[4.843,.022,.014,0,.315],
      [5.113,.021,.014,0,.332],[5.356,.024,.014,0,.321]],
      [0,0,0],[Y,axis,cross])
    if(!close)continue
    const at=(d:number,y:number):V=>[x*d,y,z*d]
    t.pipe(heat,at(.334,5.066),at(.364,5.066),.017,8)
    t.pipe(slit,at(.36,5.066),at(.368,5.066),.008,6)
  }
  if(close){
    t.turn(plate,[0,4.328,0],[[.012,.065],[.016,.11],[.032,.112],[.041,.09]],16,[Y,Z,X])
    t.turn(edge,[0,5.524,0],[[0,.098],[.017,.168],[.043,.167],[.068,.107],[.068,.062]],16,[Y,Z,X])
    for(const s of sides) {
      t.box(plate,[0,5.632,s*.091],[.337,.162,.034],.014)
      for(const x of [-.117,.117])
        t.pipe(seat,[x,5.632,s*.101],[x,5.632,s*.133],.023,6)
    }
  }
}
