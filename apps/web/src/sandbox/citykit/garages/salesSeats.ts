import { metal } from '../../port/metalwork'
import { type V, type Axes, X, Y, Z } from '../../vessel/geometry'
import type { Gallery } from './salesKit'
import { iron, nickel, seal, steel, sides } from './yard'

const up:Axes=[Y,Z,X]
const saddle=metal.cord(0x6b4737),book=metal.ceramic(0xc2baa8)

// Folded covers, a pale paper block and a sample strip. Use the same set
// on the customer table and on the left end of the writing surface.
function brochure(a:Gallery,x:number,y:number,z:number,turn:number){
  const {t,field,ink,fine}=a
  const c=Math.cos(turn),s=Math.sin(turn)
  const axis:Axes=[[c,0,-s],Y,[s,0,c]]
  const point=(u:number,h:number,v:number):V=>[x+c*u+s*v,y+h,z-s*u+c*v]
  t.box(book,point(0,.009,0),[.336,.029,.317],0,axis)
  for(const k of sides){
    t.box(k===1?ink:field,point(.084*k,.023,0),[.166,.009,.321],0,axis)
    if(!fine)continue
    for(let j=0;j<5;j++)t.box(k===1?field:book,point(.083*k,.027,.036+.018*j),
      [.111-(j%2)*.022,.007,.006],0,axis)
  }
  t.box(a.trim,point(-.09,.027,-.072),[.117,.008,.108],0,axis)
  t.box(a.wall,point(.078,.028,-.047),[.089,.007,.057],0,axis)
}

// Formed backs with a pronounced lumbar roll and a deep return below
// the elbows. The bronze swivel carries on a tapered, turned foot.
function club(a:Gallery,x:number,z:number,r:number){
  const {t,fine,trim}=a,c=Math.cos(r),s=Math.sin(r)
  const axis:Axes=[[c,0,-s],Y,[s,0,c]]
  const p=(u:number,h:number,v:number):V=>[x+c*u+s*v,h,z-s*u+c*v]
  const at=p(0,0,0)
  t.turn(iron,at,[[.021,0],[.021,.362],[.069,.362],[.1,.303],[.132,.162],[.311,.133]],fine?24:12,up)
  t.pipe(trim,p(0,.103,0),p(0,.293,0),.147,12)
  t.loft(a.field,[[-.479,.036,.283,.033,.346],[-.416,.068,.386,.057,.331],
    [.416,.068,.386,.057,.331],[.479,.036,.283,.033,.346]],at,axis)
  t.loft(saddle,[[-.394,.037,.302,.031,.443,.029],[-.352,.089,.374,.061,.444,.038],
    [-.241,.102,.378,.074,.442,.042],[.241,.102,.378,.074,.442,.042],
    [.352,.089,.374,.061,.444,.038],[.394,.037,.302,.031,.443,.029]],at,axis)
  const back:Axes=[Y,axis[2],axis[0]]
  t.loft(a.fieldLight,[[.323,.077,.419,.051,-.299],[.543,.096,.471,.08,-.328],
    [.81,.112,.462,.092,-.352],[1.045,.071,.39,.059,-.411],
    [1.084,.036,.343,.021,-.421]],at,back)
  t.loft(saddle,[[.487,.047,.31,.034,-.246],[.613,.089,.374,.061,-.229],
    [.897,.072,.345,.062,-.298],[1.053,.053,.306,.037,-.341]],at,back)
  for(const hand of sides){
    t.loft(saddle,[[.345,.304,.043,.032,-.021],[.52,.353,.077,.051,-.026],
      [.692,.267,.064,.053,-.087],[.723,.221,.042,.033,-.117]],p(hand*.423,0,0),back)
    if(!fine)continue
    t.beam(trim,p(.468*hand,.359,.264),p(.487*hand,.627,.173),.019,.029)
    t.beam(trim,p(.487*hand,.619,.181),p(.481*hand,.717,-.279),.017,.023)
    for(let i=0;i<4;i++){
      const u=hand*(.062+.066*i)
      t.beam(a.fieldLight,p(u,.584,-.151),p(u,.898,-.231),.009,.015)
    }
  }
}

function swatches(a:Gallery){
  const {v,t,box,fine,trim}=a,z=v-13.767
  const hides=[0x322d2c,0x7c5742,0xa28969,0x9b9a90,0x45514c,0x393e42,0x612f33]
  const enamels=[0x4a292d,0x686460,0xb9b7a6,0x62635f,0x383c41,0x222529,0x202c33]
  box(iron,8.248,2.453,z-.132,5.211,1.396,.17)
  t.pipe(trim,[5.602,2.961,z],[10.922,2.961,z],.039,10)
  for(const hand of sides)box(trim,8.272+hand*2.594,2.953,z-.052,.062,.163,.189)
  for(let j=0;j<hides.length;j++){
    const x=6.121+.708*j,low=2.023+.094*Math.sin(j*.817)
    t.loft(metal.cord(hides[j]),[[low,.022,.302,.011,.039],
      [low+.107,.031,.301,.017,.025],[2.829,.034,.302,.009,-.023],
      [2.986,.042,.299,.018,-.006]],[x,0,z],up)
    if(fine)for(const s of sides)t.pipe(nickel,[x+.207*s,2.941,z+.009],[x+.207*s,2.941,z+.055],.018,7)
    box(metal.enamel(enamels[j]),x,1.826,z-.011,.554,.188,.132,.047)
    if(fine)box(trim,x,low+.047,z+.055,.557,.011,.019)
  }
  club(a,12.927,v-11.948,.423)
  club(a,15.696,v-11.934,-.378)
  const k=14.354,b=v-11.471
  t.turn(a.field,[k,0,b],[[.029,0],[.029,.343],[.091,.311],[.138,.179],[.456,.116]],16,up)
  t.pipe(trim,[k,.419,b],[k,.484,b],.487,24)
  t.pipe(a.lining,[k,.475,b],[k,.497,b],.463,24)
  brochure(a,k,.497,b,-.16)
}

function transit(a:Gallery){
  const {box,t,v,field,lining,trim}=a,z=v-13.814
  // A station-style movement on a translucent counterface. No lettering
  // on the wall, just the physical hands, index rails and recessed crown.
  const x=8.377,h=2.334
  t.pipe(field,[x,h,z-.203],[x,h,z+.027],.731,32)
  t.pipe(nickel,[x,h,z],[x,h,z+.049],.684,32)
  t.pipe(lining,[x,h,z+.034],[x,h,z+.066],.65,32)
  for(let j=0;j<12;j++){
    const c=Math.cos(Math.PI*j/6),s=Math.sin(Math.PI*j/6),r=j%3?.538:.491
    t.beam(field,[x+r*c,h+r*s,z+.062],[x+.613*c,h+.613*s,z+.064],.031,.033)
  }
  t.beam(iron,[x+.205,h+.246,z+.071],[x-.046,h-.057,z+.074],.047,.034)
  t.beam(trim,[x-.388,h+.232,z+.077],[x+.052,h-.029,z+.079],.031,.052)
  t.pipe(field,[x,h,z+.043],[x,h,z+.129],.059,12)
  for(const s of sides){
    box(iron,x+1.859*s,2.345,z-.133,1.675,1.31,.117)
    for(let j=-3;j<=3;j++){
      const k=x+1.859*s+.213*j
      box((j+s)%3?field:trim,k,2.317,z-.081,.166,1.207,.131)
    }
  }
  // A continuous waiting bench on cast double supports, with separated
  // upholstery and one free arm at the wheelchair space.
  const X=15.329,B=v-12.82
  t.pipe(steel,[X-2.424,.312,B],[X+2.424,.312,B],.079,10)
  const fabric=metal.cord(0x4a6464)
  for(const i of [-1,0,1]){
    const k=X+1.921*i
    box(steel,k,.173,B,.147,.317,.248,.029)
    box(field,k,.058,B,.247,.072,.617,.019)
  }
  for(let i=-2;i<=2;i++){
    const k=X+.938*i
    box(lining,k,.392,B,.906,.093,.618,.029)
    box(fabric,k,.458,B+.042,.87,.116,.516,.052)
    box(trim,k,.654,B-.237,.901,.557,.126,.051)
    box(fabric,k,.679,B-.174,.864,.423,.116,.043)
  }
}

function tools(a:Gallery){
  const {box,v,t,trim,fine}=a,z=v-13.841
  box(iron,8.252,2.327,z-.127,5.196,1.531,.203)
  box(steel,8.277,2.747,z-.012,5.067,.142,.117)
  for(let j=0;j<8;j++){
    const k=6.21+j*.574,h=1.721+j%4*.107
    t.pipe(trim,[k,2.744,z-.07],[k,2.744,z+.095],.069,9)
    t.beam(j%2?steel:nickel,[k,h,z+.025],[k,2.746,z+.036],.093,.079)
    t.pipe(iron,[k,h,z-.024],[k,h,z+.112],.112,10)
    if(!fine)continue
    t.pipe(nickel,[k,h,z+.084],[k,h,z+.127],.074,8)
    t.pipe(seal,[k,h,z+.121],[k,h,z+.139],.037,6)
    box(j%3?a.wall:trim,k,h+.261,z+.024,.137,.244,.11,.023)
  }
}

// The long side return seen from the underpass is a thin finish on the
// original bearing. It stops short of the reveal and the public path.
export function appointment(a:Gallery){
  const {box,u,v,salon,atelier,fine}=a
  if(salon)swatches(a)
  else if(atelier)transit(a)
  else tools(a)
  const x=u-1.039,z=v-7.321
  box(a.wall,x,1.839,z,.134,3.638,12.741)
  if(salon){
    const n=fine?33:14
    for(let j=0;j<n;j++){
      const h=z+(j+.5-n*.5)*12.15/n
      box(j%5===2?a.trim:a.fieldLight,x-.068,1.856,h,.074,3.371,5.629/n)
    }
  }else if(atelier){
    for(let j=0;j<5;j++){
      const h=z+(j-2)*2.457
      box(a.lining,x-.042,1.862,h,.124,3.31,2.403)
      box(a.field,x-.106,2.741,h,.054,.466,2.381)
      box(a.task,x-.115,2.473,h,.024,.059,1.974)
    }
  }else for(const y of [.297,.891,2.531]){
    box(steel,x-.091,y,z,.122,.193,12.319)
    box(iron,x-.149,y+.006,z,.036,.064,12.288)
  }
  if(fine)brochure(a,7.143,.934,v-12.965,.234)
}
