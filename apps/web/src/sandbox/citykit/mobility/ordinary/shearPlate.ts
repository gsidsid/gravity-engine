import type { PortTheme } from '../../../berths/reserve'
import type { Works } from '../../../port/kit'
import { metal } from '../../../port/metalwork'
import { type Coating, type V, Y } from '../../../vessel/geometry'
import { stock } from '../../../urban/terminal/profiles'

const zinc=metal.satin(0x95978f)
const pin=metal.turned(0xb2af9f)
const mill=metal.carbon(0x454c4e)
const primer=metal.enamel(0x78553f)
const shell=metal.enamel(0x818d99)
const graphite=metal.elastic(0x292a2a)
const down:V=[0,-1,0]

/** A convex shear plate blank in an X/Y drawing. The outer cheek is
 * continuous, with a wear edge into the sun and a dark underside. */
function blank(g:Works, side:number, hand:number, back:number, outer:number,
  steel:Coating, section:[number,number][]) {
  const t=g.g
  const points=(v:number):V[]=>section.map(([x,h])=>[x*hand,h,v*side])
  const a=points(back),b=points(outer)
  t.face(a,mill,[0,0,-side])
  t.face(b,steel,[0,0,side])
  const mx=a.reduce((s,q)=>s+q[0],0)/a.length
  const my=a.reduce((s,q)=>s+q[1],0)/a.length
  for(let j=0;j<a.length;j++){
    const k=(j+1)%a.length
    const v:V=[.5*(a[j][0]+a[k][0])-mx,.5*(a[j][1]+a[k][1])-my,0]
    t.face([a[j],b[j],b[k],a[k]],v[1]>0?zinc:mill,v)
  }
}

// The low point lands inside the splice at station 0. The other end is
// embedded in the deck. Only Y is scaled by the real surveyed depth, so
// every connection follows the reference line even at the shallow ends.
export function diagonal(g:Works,theme:PortTheme,lod:number,side:number,hand:number) {
  const b=g.g,t=stock[theme]
  const ice=theme==='ice',dry=theme==='badlands'
  const y=(x:number)=>-16+16.027*x/17.68
  const at=(x:number,h:number,z:number):V=>[x*hand,y(x)+h,z*side]
  const out:V=[0,0,side],inside:V=[0,0,-side]
  const rear=4.824,face=ice?5.746:5.694
  const limb=ice?shell:dry?primer:t.frame
  const cover=ice?t.rib:dry?mill:t.flank
  // Deep triangular knees end in a shallow parallel centre web. The
  // exposed flange is folded back against it, without a free-standing rail.
  const stations=ice?[0,4.2,13.72,17.68]:dry?[0,2.663,14.71,17.68]:[0,3.747,13.391,17.68]
  const h=ice?.801:dry?.61:.676
  const rim=(x:number,w:number)=>[
    at(x,w,rear),at(x,w,face),at(x,w-.162,face+.126),
    at(x,-w+.123,face),at(x,-w,face-.081),at(x,-w,rear),
  ]
  const section=stations.map((x,i)=>rim(x,!i?1.144:i===3?1.026:h))
  const paint=[cover,zinc,limb,mill,t.dark,mill]
  for(let i=1;i<section.length;i++){
    const a=section[i-1],v=section[i]
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length
      b.face([a[j],v[j],v[k],a[k]],paint[j],j===0?Y:j===4?down:j===5?inside:out)
    }
  }
  // The mirrored blank closes the centre cut.
  b.face(section[3],t.frame,[hand,0,0])
  b.box(t.frame,[hand*17.223,-.36,side*5.291],[1.449,1.764,1.484])
  blank(g,side,hand,5.632,6.268,cover,
    [[14.163,-3.112],[15.021,-3.557],[17.846,-1.669],[17.846,.172],[16.029,.172]])
  if(ice) {
    // The jacket covers the sheltered end of the joint. Its overhang
    // sheds condensate outside the bare face of the tension member.
    blank(g,side,hand,5.609,6.162,shell,
      [[.183,-15.78],[2.588,-15.78],[4.347,-13.728],[4.347,-12.225],[.183,-12.225]])
  } else if(dry) {
    blank(g,side,hand,5.578,6.128,primer,
      [[.338,-15.624],[2.66,-14.636],[3.294,-13.107],[.338,-12.927]])
  } else {
    blank(g,side,hand,5.565,6.149,t.frame,
      [[.342,-15.861],[1.703,-15.861],[5.132,-11.599],[4.293,-11.244],[.342,-13.031]])
  }
  if(lod<2)return
  // Aluminium cladding is the rain cut-off. The arid viaduct exposes
  // the diagonal's second flange. Polar boxes keep a cover over the seal.
  const end=ice?13.35:dry?14.12:13.04
  const start=ice?4.63:dry?3.673:5.251
  const f=(x:number,h:number,d:number)=>at(x,h,face+d)
  const strip=(m:Coating,q:number,z:number,v:number,d:number,hint:V)=>
    b.face([f(start,q,z),f(end,q,z),f(end,v,d),f(start,v,d)],m,hint)
  const heel=ice?.245:dry?-.191:-.264
  const depth=ice?.151:dry?.223:.114
  strip(cover,heel,-.093,heel-.057,depth,Y)
  strip(ice?t.trim:dry?t.rib:zinc,heel-.057,depth,heel-.208,depth,out)
  strip(t.dark,heel-.208,depth,heel-.228,-.086,down)
  for(const x of [start,end])b.face([f(x,heel,-.093),f(x,heel-.057,depth),
    f(x,heel-.208,depth),f(x,heel-.228,-.086)],mill,[x===start?-hand:hand,0,0])
  const stud=(x:number,h:number,z:number,r:number)=>{
    b.pipe(pin,[hand*x,h,side*(z-.035)],[hand*x,h,side*(z+.086)],r,8)
  }
  stud(16.751,-.713,6.268,.192)
  stud(15.857,-1.816,6.268,.137)
  const outer=ice?6.162:dry?6.128:6.149
  if(ice) {
    b.box(t.frame,[hand*2.328,-13.007,6.211*side],[3.779,.346,.129])
    b.box(t.trim,[hand*3.711,-13.026,6.279*side],[.634,.196,.055])
  } else if(dry) {
    // A second exposed fishplate reinforces the web above the dusty heel.
    blank(g,side,hand,6.106,6.287,mill,
      [[.697,-14.847],[2.279,-14.184],[2.534,-13.609],[.697,-13.722]])
    stud(1.279,-14.087,6.287,.181)
  } else {
    b.box(zinc,[hand*1.238,-14.163,6.193*side],[.486,1.739,.146])
    stud(1.238,-13.624,6.266,.111)
  }
  stud(ice?2.843:dry?1.054:2.537,ice?-14.401:dry?-15.036:-13.333,outer,.145)
}

// The stressed lower member is cut perpendicularly to the street at both
// ends. Preserve that survey even where the installation shears in height.
// The anti-chafe strip *is* the steel skin, sharing its four edge positions.
export function runningFlange(g:Works,theme:PortTheme,lod:number,side:number) {
  const t=stock[theme],b=g.g,ice=theme==='ice',dry=theme==='badlands'
  const at=(x:number,y:number,d=0):V=>[x,y,side*(5.994+(.85-y)*.256/1.54+d)]
  const skin=(stock:Coating,lo:number,hi:number)=>
    b.face([at(-18,lo),at(-18,hi),at(18,hi),at(18,lo)],stock,[0,0,side])
  skin(dry?t.rib:t.flank,-.413,.85)
  skin(t.dark,-.472,-.413)
  skin(t.trim,-.651,-.472)
  skin(t.frame,-.69,-.651)
  for(const hand of [-1,1]){
    const l=Math.min(hand*2.613,hand*15.596),r=Math.max(hand*2.613,hand*15.596)
    const top=ice?.71:.662,foot=ice?-.31:dry?.046:-.194
    const returnD=ice?.244:dry?.176:.207
    const seat=[at(l,top,-.037),at(r,top,-.037),at(r,foot,-.037),at(l,foot,-.037)]
    const lip=[at(l+.241,top-.081,returnD),at(r-.241,top-.081,returnD),
      at(r-.241,foot+.059,returnD),at(l+.241,foot+.059,returnD)]
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      b.face([seat[i],seat[j],lip[j],lip[i]],i===0?zinc:t.frame,[0,0,side])
    }
    b.face(lip,ice?shell:dry?t.frame:mill,[0,0,side])
    if(lod<2)continue
    for(const x of (ice?[5.5,8.91,12.39]:dry?[4,14.128]:[5.807,12.504])) {
      const centre=hand*x
      b.box(ice?t.frame:dry?primer:t.rib,at(centre,.187,returnD-.044),[.316,1.115,.274])
      b.box(zinc,at(centre,.187,returnD+.106),[.178,.481,.064])
    }
  }
  if(lod===2) {
    // Two cheeks spread the load out past the replaceable marker cover.
    for(const hand of [-1,1]){
      blank(g,side,hand,5.892,6.321,ice?shell:dry?primer:t.frame,
        [[1.093,-1.006],[1.989,-.874],[3.627,.124],[3.627,.519],[1.093,.627]])
      b.pipe(pin,[hand*1.697,-.293,side*6.284],[hand*1.697,-.293,side*6.452],.172,8)
    }
  }
}

export function needle(g:Works,theme:PortTheme,side:number) {
  const t=stock[theme],b=g.g
  const feet=theme==='ice'?[-3.22,-6.341,-9.465]:[-3.391,-9.827]
  for(const h of feet){
    b.box(t.flank,[0,h,side*5.214],[.647,.741,.798])
    b.box(graphite,[0,h,side*5.606],[.384,.527,.087])
  }
}
