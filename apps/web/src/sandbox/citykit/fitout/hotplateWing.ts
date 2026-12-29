import { metal } from '../../port/metalwork'
import type { V } from '../../vessel/geometry'
import { pair, seal } from '../tenants/workbench'
import { ash, brass, chalk, coal, elm, flax, jade, nickel, olive, paper,
  rust, steel, tea } from '../merchants/diningRoom'
import { type Room, gun, opal, pearl, slate, soffit } from './refectoryKit'

const copper=metal.turned(0xa4663d),mica=metal.ceramic(0xc9b38e)
const shore=metal.grit(0x75503d),snow=metal.grit(0xc7c6af),sea=metal.enamel(0x45686b)

// Layered wall prints on the public side of the counter. A bevelled
// wooden frame holds each cut landscape. Each crest returns into the
// body of the print so the strata read in silhouette at a grazing view.
function print(r:Room,s:number,z:number,y:number,length:number){
  const {w,box,t,at,dry,ice}=r
  const a=(inset:number)=>s*(w*.5-inset),height=length*.632
  const sky=dry?rust:ice?sea:olive
  box(ash,a(.149),y,z,.086,height+.116,length+.137)
  box(mica,a(.192),y,z,.036,height+.053,length+.075)
  const still=length<1.4
  box(still?slate:sky,a(.211),y,z,.028,height,length)
  box(elm,a(.247),y-height*.483,z,.081,.069,length+.04)
  box(brass,a(.264),y+height*.54,z,.331,.062,length*.679)
  box(opal,a(.383),y+height*.54-.032,z,.087,.024,length*.601)
  r.light(a(.403),y+height*.54-.061,z,length*.576,.847)
  if(still){
    // Enamelled still life. A narrow-necked carafe with a brass band
    // stands behind the cut orange and its folded leaf.
    const profile=[[-.32,.119],[-.226,.207],[-.038,.219],[.103,.081],[.204,.07],[.233,.104]]
    const p=(i:number,k:number,d=.24):V=>at(a(d),y+profile[i][0],z-.11+k*profile[i][1])
    for(let i=0;i<profile.length-1;i++){
      t.face([p(i,-1),p(i,1),p(i+1,1),p(i+1,-1)],ice?chalk:jade,[-s,0,0])
      for(const k of pair)t.face([p(i,k,.216),p(i,k),p(i+1,k),p(i+1,k,.216)],brass,[0,0,k])
    }
    box(brass,a(.25),y-.109,z-.11,.028,.043,.427)
    t.pipe(dry?paper:rust,at(a(.217),y-.181,z+.197),
      at(a(.273),y-.181,z+.197),.145,10)
    t.beam(olive,at(a(.219),y-.087,z+.192),at(a(.257),y+.067,z+.361),.067,.054)
    return
  }
  const moon=z+(ice?-.218:.243)*length
  t.pipe(dry?paper:chalk,at(a(.218),y+.21*height,moon),
    at(a(.237),y+.21*height,moon),.119*length,12)
  const ledge=height*.453
  const ridge=ice?[.227,.38,.636,.361,.416,.237,.231,.509,.481]:
    dry?[.279,.283,.617,.607,.479,.536,.611,.241,.34]:
      [.338,.591,.45,.762,.473,.614,.334,.421,.625]
  for(let k=0;k<2;k++){
    const stock=k===0?(ice?snow:dry?shore:flax):(ice?slate:dry?mica:sea)
    const normal:V=[-s,0,0]
    const u=(j:number)=>z+length*.941*(j/8-.5)
    const p=(j:number,bottom:boolean):V=>at(a(.244+k*.013),
      y-ledge+(bottom?0:ridge[(k*4+j)%9]*height*(k?.474:1)),u(j))
    for(let j=0;j<8;j++){
      const q=p(j,false),v=p(j+1,false)
      t.face([q,v,p(j+1,true),p(j,true)],stock,normal)
      t.face([q,v,at(a(.216),v[1],u(j+1)),at(a(.216),q[1],u(j))],stock,[0,1,0])
    }
  }
}

// Compressor and shelf at the cold end of the griddle. The service
// wall, refrigeration door and pan rail are on three different planes.
export function coldEnd(r:Room){
  const {t,at,box,d,ice,dry}=r
  const h=r.w*.5
  print(r,-1,1.699,1.842,1.657)
  print(r,-1,3.456,1.671,1.244)
  const a=h-.508,z=1.289
  const m=ice?jade:dry?rust:olive
  box(gun,a,.128,z,.709,.222,.751)
  box(steel,a,1.07,z,.749,1.727,.873)
  box(seal,a,1.146,z+.42,.718,1.436,.109)
  r.pan(m,a,1.152,z+.468,.671,1.382,.077,.058)
  box(coal,a-.217,1.163,z+.504,.084,.743,.041)
  box(nickel,a-.212,1.173,z+.531,.048,.683,.053)
  for(const side of pair){
    box(nickel,a+.349,1.143+side*.513,z+.439,.061,.189,.092)
    box(m,a-.38,1.166+side*.466,z,.047,.712,.667)
  }
  box(slate,a,.314,z+.431,.594,.167,.054)
  for(let j=0;j<3;j++)box(nickel,a,.256+j*.054,z+.457,.531,.014,.031)
  box(m,a,2.054,z,.772,.319,.916)
  box(coal,a-.091,2.047,z+.46,.464,.196,.032)
  for(const s of pair)t.pipe(s===1?rust:pearl,at(a-.093+s*.103,2.041,z+.436),
    at(a-.093+s*.103,2.041,z+.505),.067,8)
  box(steel,a+.207,2.052,z+.461,.098,.187,.091)
  box(opal,a+.207,2.104,z+.504,.053,.038,.018)
  for(const s of pair){
    const q=a+.127*s
    t.pipe(s===-1?gun:copper,at(q,2.151,z-.177),at(q,soffit,z-.177),.059,8)
    t.pipe(nickel,at(q,2.54,z-.177),at(q,2.644,z-.177),.083,8)
  }
  const rail=h-.249
  for(const q of [2.121,d-1.223])box(gun,h-.184,2.431,q,.231,.124,.093)
  t.pipe(nickel,at(rail,2.432,2.006),at(rail,2.432,d-1.099),.025,8)
  for(const [i,q] of [2.457,3.017,3.528].entries()){
    const rad=[.201,.214,.139][i],y=[1.784,1.918,1.677][i]
    t.pipe(ash,at(rail,2.441,q),at(rail,y+.083,q),.037,7)
    t.pipe(i===1?gun:copper,at(rail+.045,y,q),at(rail-.043,y,q),rad,14)
    t.pipe(i===2?steel:coal,at(rail-.039,y,q),at(rail-.054,y,q),rad*.824,12)
  }
  box(steel,h-.242,2.68,2.963,.341,.124,1.931)
  box(opal,h-.333,2.613,2.991,.108,.054,1.754)
  r.light(h-.384,2.589,3.016,1.118,1.297)
}

// Narrow lit wing screens cast patterned highlights onto the adjoining
// upholstery. They face across the dining room, not onto the pavement.
export function sideScreens(r:Room){
  const {w,box,t,at,ice}=r
  for(const s of pair){
    const u=s*(w*.5-.166)
    for(const q of s>0?[1.398,3.698]:[2.01]){
      box(ash,u,1.896,q,.163,1.644,.847)
      box(ice?tea:elm,u-s*.083,1.903,q,.071,1.531,.738)
      box(brass,u-s*.118,1.881,q,.044,1.389,.096)
      for(const end of pair){
        const v=q+end*.269
        t.beam(brass,at(u-.126*s,1.957,v),at(u-.133*s,1.408,q),.034,.034)
      }
      box(gun,u-s*.187,2.479,q,.216,.112,.511)
      box(opal,u-s*.208,2.412,q,.137,.061,.388)
      r.light(u-s*.256,2.351,q,.931,1.097)
    }
  }
}
