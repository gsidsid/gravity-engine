import { metal } from '../../port/metalwork'
import { Z, type V } from '../../vessel/geometry'
import { pair } from '../tenants/workbench'
import { signature } from '../merchants/lettering'
import type { Room } from './refectoryKit'

const dead=metal.grit(0x322f2c),carbon=metal.carbon(0x2b3232)
const oil=metal.grit(0x593923),grain=metal.grit(0x795239),felt=metal.cord(0x414442)
const steel=metal.satin(0x515453),bronze=metal.turned(0xaa8053),rust=metal.satin(0x82593d)
const tin=metal.turned(0x999887),clad=metal.ceramic(0x2e4648),linen=metal.cord(0x928471)
const shore=metal.satin(0x586565),smoke=metal.satin(0x46484a),shale=metal.grit(0x695244)

// A low-relief railway panorama. Two traced ridgelines are cut through
// folded metal. The near trestle casts into the gap between the sheets.
// Keep every horizon below the existing light in its timber cornice.
export function crossing(r:Room,x:number,w:number) {
  const {box,t,at,dry,ice}=r
  box(oil,x,1.744,.142,w,1.775,.098)
  box(ice?carbon:dead,x,1.736,.194,w-.126,1.623,.038)
  const ridge=ice
    ? [1.99,1.91,2.02,2.239,2.173,2.36,2.28,2.04,2.003,1.893,1.953,2.074,2.033,2.188,2.14,2.016,1.918,2.09,2.12]
    : dry
    ? [2.26,2.21,2.049,2.071,1.927,1.836,1.911,1.87,1.992,2.003,2.219,2.23,2.29,2.18,2.14,1.938,1.967,2.087,2.002]
    : [1.95,2.12,2.071,2.113,2.006,2.29,2.198,1.993,1.884,1.916,2.013,2.16,2.331,2.275,2.101,2.044,2.171,2.03,2.001]
  const cut=[1.602,1.593,1.574,1.733,1.6,1.565,1.54,1.348,1.329,1.303,1.225,
    1.112,1.275,1.376,1.387,1.45,1.523,1.622,1.77]
  const scale=(w-.177)*.5
  const u=(i:number)=>x+(i/9-1)*scale
  for(const near of [false,true]){
    const h=near?cut:ridge,q=near?.257:.229
    const field=near?(ice?smoke:dry?shale:clad):ice?shore:dry?rust:steel
    for(let i=0;i<18;i++){
      const a=u(i),c=u(i+1),l=at(a,h[i],q),v=at(c,h[i+1],q)
      t.face([l,v,at(c,.942,q),at(a,.942,q)],field,Z)
      t.face([at(a,h[i],.205),at(c,h[i+1],.205),v,l],near?bronze:tin,[0,1,0])
    }
  }
  for(const s of pair)box(rust,x+s*(w*.5-.053),1.719,.209,.042,1.627,.056)
  const span=w-.116
  box(dead,x,1.653,.256,span,.146,.087)
  box(bronze,x,1.716,.294,span-.044,.039,.058)
  box(tin,x,1.593,.301,span-.134,.022,.051)
  for(const [j,f] of [-.596,-.212,.294,.648].entries()) {
    const a=x+scale*f
    const radius=j===1?.309:j===2?.348:.224
    box(steel,a,1.249,.269,.116,.681,.089)
    t.beam(j===2?bronze:rust,at(a-.026,1.095,.312),at(a-radius,1.598,.321),.055,.038)
    t.beam(j===2?bronze:rust,at(a+.026,1.095,.311),at(a+radius,1.598,.32),.055,.038)
    box(steel,a,1.553,.301,radius*1.87,.063,.067)
  }
  // Riveted cable-stay detail, with an actual opening under the crown.
  const high=x+scale*(dry?-.212:.294)
  for(const s of pair) {
    t.beam(bronze,at(high+s*.066,1.693,.309),at(high+s*.042,2.266,.269),.037,.049)
    for(const v of [.359,.817])
      t.beam(tin,at(high+s*.038,2.224-v*.054,.269),at(high+s*v,1.725,.307),.017,.019)
  }
  box(bronze,high,2.239,.272,.163,.042,.06)
  box(steel,x,.944,.247,w-.079,.107,.18)
  box(bronze,x,.948,.338,w-.236,.018,.024)
}

// The glazed enamel casting under the near hood is the tenant's actual
// emblem. The far recesses hold cloths and a pair of returning coat hooks.
export function acoustic(r:Room,u:number,q:number,s:number) {
  const {box,t,at}=r
  const x=(d:number)=>u-s*d
  box(oil,u,1.896,q,.163,1.644,.847)
  box(felt,x(.083),1.885,q,.052,1.497,.734)
  for(const k of pair) {
    box(grain,x(.103),1.891,q+k*.358,.119,1.577,.043)
    box(rust,x(.114),1.575,q+k*.249,.059,.769,.049)
  }
  box(steel,x(.133),2.472,q,.07,.125,.859)
  box(bronze,x(.157),1.596,q,.063,.047,.737)
  if(q>3){
    box(r.field,x(.124),1.993,q,.069,.706,.627)
    const n:V=[-s,0,0]
    signature(r.g,r.owner,at(x(.18),1.985,q),.471,.495,.034,1,'seal',n,bronze,bronze)
    box(rust,x(.129),1.391,q,.08,.281,.259)
    box(steel,x(.157),1.407,q,.051,.166,.19)
  }else if(s>0) {
    for(const k of pair) {
      const a=q+k*.181
      box(oil,x(.111),1.957,a,.073,.543,.094)
      t.beam(bronze,at(x(.143),1.991,a),at(x(.311),2.058,a),.035,.036)
      box(tin,x(.295),2.075,a,.026,.092,.039)
    }
  }else{
    box(carbon,x(.138),1.939,q,.085,.511,.63)
    for(let i=0;i<3;i++){
      const v=q+(i-1)*.176
      box(i===1?r.wall:linen,x(.188),1.839+i*.066,v,.027,.37,.141)
    }
    box(bronze,x(.189),1.992,q,.039,.038,.62)
    box(steel,x(.237),1.614,q,.239,.036,.749)
  }
}

export function intake(r:Room,x:number,z:number,w:number){
  const {box}=r
  box(carbon,x,.472,z+.326,w-.203,.593,.069)
  box(rust,x,.179,z+.368,w-.247,.036,.041)
  for(const s of pair) {
    const a=x+s*.528
    box(oil,a,.483,z+.361,1.026,.526,.046)
    box(grain,a,.475,z+.381,.929,.444,.035)
    box(dead,a,.568,z+.405,.295,.081,.027)
    box(bronze,a,.607,z+.424,.272,.023,.053)
  }
  r.wear(x,.195,z+.3885,w-.44,.018,14,21)
}
