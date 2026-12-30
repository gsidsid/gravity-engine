import type { Elevation } from '../cladding/reveals'
import type { V, Coating } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'

const wiped = metal.satin(0x9b927f)
const hardware = metal.turned(0xb3ae97)
const steel = metal.carbon(0x383832)
const dust = metal.enamel(0x77553e)
const rubber = metal.elastic(0x242827)
const up:V = [0,1,0]
const down:V = [0,-1,0]

// A removable front, with a real folded perimeter. datum is the face on
// which the rear flange seats. All irons work in the narrow service shaft
// between the bearing chords. No glazing or room atlas is drawn here.
function iron(f:Elevation) {
  const {point,n}=f
  const along:V=[n[2],0,-n[0]],reverse:V=[-n[2],0,n[0]]
  const t=f.site.g.g
  const box=(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number) =>
    t.box(m,point(x,y,z),[w,h,d],0,[along,up,n])
  const panel=(l:number,r:number,a:number,b:number,datum:number,thickness:number,m:Coating)=>{
    const front=datum-thickness
    const rim=f.quad(l,r,a,b,datum)
    const lip=f.quad(l+.056,r-.056,a+.049,b-.049,front)
    const skins=[wiped,f.site.soffit,steel,f.site.back]
    for(let i=0;i<4;i++) {
      const j=(i+1)%4
      t.face([rim[i],rim[j],lip[j],lip[i]],skins[i],n)
    }
    t.face(lip,m,n)
  }
  // Pressed overhang with a turned nose. The cap and heel close against
  // the pressed sides. Back edge enters the panel by 9 mm.
  const deflector=(l:number,r:number,h:number,datum:number,run:number,fall:number,m:Coating)=>{
    const heel=datum+.009
    const row=(x:number)=>[point(x,h,heel),point(x,h-fall,datum-run),
      point(x,h-fall-.069,datum-run),point(x,h-.084,heel)]
    const a=row(l),b=row(r)
    t.face(a,steel,reverse)
    t.face(b,steel,along)
    t.face([a[0],a[1],b[1],b[0]],m,up)
    t.face([a[1],a[2],b[2],b[1]],wiped,n)
    t.face([a[2],a[3],b[3],b[2]],f.site.soffit,down)
  }
  return {box,panel,deflector}
}

// The dry plant uses inclined dust separators, a deeper last vane and
// a pair of accessible collection drawers below. They pull straight
// clear under the floor edge, without opening onto the occupied glass.
export function intake(f:Elevation,l:number,r:number,a:number,b:number,face:number,
    low:number,high:number,back:number) {
  const {hot,cold,p,near}=f.site
  const {box,panel,deflector}=iron(f)
  const w=r-l,m=(l+r)*.5,h=b-a
  if(hot) {
    const blades=near?4:3
    for (let k=1;k<=blades;k++) {
      const y=a+h*(k+.24)/(blades+.63)
      deflector(l+.137,r-.137,y,face,k===1?.397:.298,k===1?.183:.141,k===1?dust:steel)
    }
    for (const x of [l+.099,r-.099]) {
      box(p.frame,x,(a+b)*.5,face-.163,.119,h-.048,.358)
      if(near) box(wiped,x,b-.341,face-.364,.094,.418,.059)
    }
    const foot=a-(back-face)
    if (foot-low<2.87) return
    const top=foot-.971,bottom=top-1.28
    const cut=l+w*.596
    panel(l+.105,cut-.03,bottom,top,back,.142,dust)
    panel(cut+.03,r-.105,bottom,top,back,.142,p.flank)
    if(!near)return
    const z=back-.142
    for(const x of [(l+.105+cut-.03)*.5,(cut+.03+r-.105)*.5]) {
      box(rubber,x,top-.404,z-.026,.478,.193,.072)
      box(wiped,x,top-.356,z-.089,.402,.076,.084)
      for(const hand of [-1,1])
        box(hardware,x+hand*.189,bottom+.189,z-.029,.088,.093,.083)
    }
    return
  }
  if(cold) {
    // Through-bolted hot-water jacket, compression stops, one common
    // energised channel. Keep its service decal visible on the cabinet.
    const centre=a+h*.401
    box(p.rib,m,centre,face-.095,w-.112,.22,.217)
    box(steel,m,centre-.01,face-.206,w-.291,.094,.071)
    if(high-b>2.92) {
      panel(l+.124,r-.124,b+.817,b+2.681,back,.116,p.shell)
      box(p.frame,m,b+1.286,back-.162,w-.389,.142,.119)
    }
    if(near)for(const x of [l+.267,r-.267]) {
      box(wiped,x,centre,face-.229,.193,.597,.133)
      box(hardware,x,centre,face-.321,.092,.102,.082)
    }
    return
  }
  // Rain leaders have a narrow branch and a broad, seamed collector.
  // Return their saddles to the wall at the downstream foot.
  const root=b+(back-face)
  if(high-root<2.12)return
  panel(l+.143,r-.143,root+.076,root+1.159,back,.234,p.frame)
  const to=high-.193
  for(const hand of [-1,1]) {
    const x=m+hand*w*.21
    const d=hand<0?.152:.273,from=root+1.082
    box(hand<0?wiped:p.flank,x,(from+to)*.5,back-d*.45,d,to-from,d)
    const y=from+.281
    box(p.frame,x,y,back-d*.501,d+.085,.158,d+.109)
    if(near)box(hardware,x,y,back-d-.074,d*.54,.096,.076)
  }
  if(near)deflector(l+.262,r-.262,root+.893,back-.234,.164,.079,wiped)
}
