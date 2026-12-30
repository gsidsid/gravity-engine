import { type Rig, signs } from '../../../motorpool/shop'
import { type V, X, Y, Z } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { castText } from '../../letterpress/cast'
import type { ApronCell } from '../motor/apronGlass'

const plate=metal.carbon(0x2b3235),seal=metal.elastic(0x161c20)
const lip=metal.turned(0x96a1a1),rib=metal.satin(0x5c6668)
const white=metal.ceramic(0xdddccf),mesh=metal.grate(0x3d4646)

function filter(r:Rig,c:ApronCell,s:number){
  const t=r.g.g,{x,w,z0,roof,depth}=c
  const u=x+s*w*.699,z=z0+depth*.279,width=w*.367,d=depth*.277
  t.box(plate,[u,roof+.004,z],[width,.066,d])
  if(r.copper){
    // Sand intake. Air turns behind a sacrificial baffle and drops
    // coarse grit into the removable drawer at the aft edge.
    t.box(mesh,[u,roof+.041,z],[width-.051,.046,d-.066])
    t.box(rib,[u,roof+.059,z-.413*d],[width-.009,.049,.133])
    if(r.near)for(let j=-2;j<3;j++){
      const f=z+.065*d+j*.139*d
      t.box(rib,[u,roof+.065,f],[width-.039,.033,.049],0,[X,[0,.70710678,.70710678],[0,-.70710678,.70710678]])
    }
  }else if(r.frost){
    // Insulated shell with a sealed resistance trace under the seam.
    t.box(seal,[u,roof+.035,z],[width-.021,.039,d-.023])
    t.box(white,[u,roof+.058,z+.008],[width-.024,.041,d-.058],r.near?.012:0)
    if(r.near)for(const v of signs){
      t.box(rib,[u,roof+.072,z+v*d*.316],[width+.009,.033,.047])
      t.pipe(lip,[u,roof+.073,z+v*d*.316],[u,roof+.094,z+v*d*.316],.018,6)
    }
  }else{
    // Hooded split vanes and a raised water trap along the intake.
    t.box(mesh,[u,roof+.034,z],[width-.034,.039,d-.041])
    t.box(rib,[u+s*width*.397,roof+.047,z],[.037,.071,d-.027])
    if(r.near)for(let j=0;j<6;j++)
      t.box(rib,[u,roof+.058,z+d*(j-2.5)*.142],[width-.068,.038,.034])
  }
}

export function crown(r:Rig,c:ApronCell){
  const t=r.g.g,{x,z0,w,roof,visor,depth}=c
  const skin=metal.ceramic(r.id%3===1?r.ivory:r.paint),line=metal.enamel(r.accent)
  // The leading weather lip unwinds into two channels alongside the
  // beacon. The low tug's extra roof length is a jack access cover.
  t.loft(skin,[
    [z0+.028,w-.178,.052,.023],[z0+.173,w-.033,.052,.023],
    [visor-.033,w-.033,.052,.023],[visor+.044,w-.11,.052,.023],
  ],[x,roof-.052,0],[Z,X,Y])
  t.box(plate,[x,roof-.077,visor+.041],[2*w-.142,.073,.128])
  // Retain all three original beacon hardpoints and their contact level.
  t.box(rib,[x,roof+.036,z0+depth*.304],[w*.871,.097,depth*.274],r.near?.021:0)
  for(const s of signs)filter(r,c,s)
  const a=z0+depth*.481,b=visor-.082
  const d=Math.min(.571,b-a),z=a+d*.5
  t.box(plate,[x,roof+.011,z],[w*1.518,.052,d])
  t.box(line,[x,roof+.035,z-d*.413],[w*1.321,.029,.042])
  if(r.near){
    const stencil=['F','T','H'][c.id]+String((c.id*31+r.id+17)%100).padStart(2,'0')
    castText(t,r.frost?'ice':r.copper?'badlands':'alpine',stencil,w*1.289,d*.616,
      white,Y,(u,v,h)=>[x+u,roof+.044+h,z+.043-v],.013,rib,true)
    for(const s of signs)for(const q of signs) {
      const p:V=[x+s*w*.702,roof+.024,z+q*d*.321]
      t.pipe(lip,p,[p[0],roof+.048,p[2]],.019,6)
    }
  }
  if(b-a>.769){
    const length=b-a-d-.05,u=b-length*.5
    t.box(seal,[x,roof+.009,u],[w*1.537,.049,length])
    t.box(skin,[x,roof+.026,u],[w*1.462,.044,length-.047])
    if(r.near)for(const s of signs)
      t.box(rib,[x+s*w*.568,roof+.041,u],[.059,.049,length-.081])
  }
  if(!r.near)return
  for(const s of signs) {
    const x0=x+s*(w-.047),z1=z0+.193,z2=visor-.057
    t.box(rib,[x0,roof-.008,(z1+z2)*.5],[.067,.057,z2-z1])
    t.box(plate,[x0-s*.017,roof+.022,(z1+z2)*.5],[.026,.022,z2-z1-.028])
    const x1=x+s*w*.349
    for(const q of signs){
      const dz=z0+depth*(.304+.092*q)
      t.pipe(lip,[x1,roof+.064,dz],[x1,roof+.093,dz],.018,6)
    }
  }
}
