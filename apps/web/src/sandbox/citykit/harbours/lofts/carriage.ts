import { type Yard, sides, ink, rib, zinc } from '../../../urban/admiralty/works'
import { type V } from '../../../vessel/geometry'
import { metal, milled } from '../../../port/metalwork'
import { beacon, pad, slab, lamp, cast, intake, legend } from '../../fabric/armour'
import { interval } from '../plan'
import { platform } from './platform'
import { inland, returnWall } from '../reveal'
import { brass, chord, fir, gallery, gum, hatch, nickel, ochre, path, porcelain,
         rail, shell, sight, storm, tread, work } from './fabric'

// Inland rail terminal. The long training arm is entirely behind the
// approach array. Its outermost girder stops short of the weather desk.
// Split the enclosure at platform height so the open transfer cut reads
// as air in both the terrain shadow and the obstacle survey.
export const eastern=[
  interval(322,1249,-844,-663,566,594),
  interval(363,1219,-839,-670,589,626),
  interval(326,1257,-844,-656,621,652),
  interval(398,718,-833,-685,644,668),
  interval(735,1153,-836,-693,643,663),
  interval(685,989,-716,-595,580,645),
  interval(1151,1821,-844,-782,580,599.42),
  interval(1172,1791,-844,-818,596,625),
  interval(1159,1811,-843,-781,619,641),
  interval(1185,1231,-834,-785,593,626),
  interval(1729,1788,-834,-784,596,626),
  interval(1414,1552,-819,-795,596,608),
  ...[1298,1392,1587,1684].map(x=>interval(x-7,x+7,-795,-782,596,625)),
]

const stripe = metal.stripe(0xded7b6)
const celadon = metal.enamel(0x639491)
const lampglass = metal.glass(0x163138)

// Service train stabled in the open turnback. The inspection walkway
// faces the doors. Real bays and tapered ends leave a clear gap behind
// each cab, and the body stands on its two suspension cradles.
function car(d:Yard,x:number,cab:number,key:number) {
  const {box,mid,fine,t}=d
  const z=-807,y=600.68
  const nose=x+cab*14
  for(const s of sides) {
    const u=x+s*8.93
    box(ink,u,mid?598.83:598.79,z,4.47,1.28,4.74,.261)
    if(mid)for(const j of sides) {
      const a=u+j*1.132
      t.pipe(nickel,[a,598.64,z-2.27],[a,598.64,z+2.27],.511,9)
      if(fine)for(const q of sides){
        t.pipe(brass,[a,598.64,z+q*2.13],[a,598.64,z+q*2.48],.389,12)
      }
    }
  }
  t.loft(d.alum,[
    [x-15,1.61,1.71,.743,y+.69,z],
    [x-12.21,2.262,2.87,.686,y+.61,z],
    [x+12.21,2.262,2.87,.686,y+.61,z],
    [x+15,1.61,1.71,.743,y+.69,z],
  ])
  box(fir,x,y+2.773,z,22.64,.444,4.377,.156)
  box(tread,x-3,y+3.319,z,10.2,.741,3.13,.177)
  if(cab){
    box(lampglass,nose,y+1.192,z,2.37,1.62,4.22,.48)
    for(const q of sides)box(cab>0?sight:work,nose+cab*1.031,y+.38,z+q*1.29,.14,.291,.678)
  }
  for(const s of sides) {
    const a=x+s*6.429
    slab(d,[a,y+.427,2.4,3.11,.287],z+2.79,z+2.981,fir,.041)
    box(lamp,a,y+2.136,z+2.886,2.54,.122,.156)
    if(mid)for(const q of sides){
      box(lampglass,a+q*.579,y+1.13,z+2.992,.941,1.322,.078,.032)
      if(fine)box(nickel,a+q*.683,y-.78,z+2.994,1.076,.106,.083)
    }
  }
  for(const s of [-1,0,1]){
    const u=x+9.971*s,w=s===0?10.22:4.13
    slab(d,[u,y+1.108,w,1.619,.243],z+2.81,z+2.966,lampglass,.044)
    if(mid){
      box(celadon,u,y-.429,z+2.864,w,.47,.162)
      box(key%2?d.dim:lamp,u,y+1.862,z+2.969,w-.39,.053,.044)
      for(let j=1;j<(s?2:5);j++)box(d.lip,u+w*(j/(s?2:5)-.5),y+1.107,z+2.978,.118,1.528,.141)
    }
  }
  if(fine)for(let i=-4;i<=4;i++)box(rib,x-3+i*.939,y+3.724,z,.431,.194,2.733)
}

function line(d:Yard) {
  const {box,t,mid,fine}=d
  // At y=597 the train passes through a 28 m air gap. Keep a single
  // lower beam across the support to avoid a coplanar deck joint.
  chord(d,[[1152,-840,-790,583,597],[1337,-843,-785,580,597],
    [1667,-843,-785,580,597],[1792,-843,-785,587,597],
    [1819,-836,-799,590,597]],d.service,1.96)
  chord(d,[[1162,-834,-792,622,632],[1217,-841,-783,622,639],
    [1606,-841,-783,622,639],[1775,-841,-783,622,633],
    [1808,-835,-795,622,627]],porcelain,1.867)
  pad(d,1481,-831.7,611,18.26,595.92,623.91,4.18,cast)
  gallery(inland(d,1492,-841),0,609.21,1.228,453,17.74,14)
  for(const x of [1207,1758]){
    pad(d,x,-808,41,41,596.32,623.21,8,shell,1.23)
    slab(d,[x,609.53,28.92,21.82,3],-790,-786.94,fir,.818)
    intake(d,x,611,-786.99,22.85,8.84,5)
  }
  for(const x of [1298,1392,1587,1684]){
    box(nickel,x,610,-789.34,8.77,27.66,11,.736)
    box(cast,x,610,-785.11,5.27,20.37,3)
    box(sight,x,614.046,-783.39,1.93,6.588,.83)
  }
  box(tread,1481,597.43,-793,519,.96,13.21)
  for(const z of [-809,-805]){
    box(ink,1481,597.29,z,539,.716,1.41)
    box(zinc,1481,597.878,z,537.442,.598,.942)
  }
  for(const [l,r]of [[1229,1411.13],[1552.88,1739]])box(ochre,(l+r)*.5,597.958,-798.24,r-l,.127,.541)
  path(d,1249,1724,623.39,-783.397,7,sight)
  const first=1434.39,pitch=31.71
  platform(d,first,pitch)
  for(let i=0;i<4;i++)car(d,first+i*pitch,i===0?-1:i===3?1:0,i)
  for(let i=0;i<3;i++)box(gum,first+(i+.5)*pitch,601.08,-807,3.612,2.853,3.05,.238)
  beacon(d,1772,632.98,-815,1.21,1.343)
  if(!mid)return
  for(let i=0;i<8;i++){
    const x=1254+i*65
    box(stripe,x,597.945,-791.76,7.83,.139,.651)
    if(!fine)continue
    for(const s of sides)t.pipe(nickel,[x+s*3.821,619.6,-798],[x+s*3.821,622.22,-798],.079,6)
    box(cast,x,619.52,-798,8.028,.357,.322)
    box(lamp,x,619.37,-798,7.53,.119,.282)
  }
  if(fine)for(const [a,b] of [[1242,1293],[1303,1387],[1397,1582],[1592,1679],[1689,1729]])
    rail(d,a,b,597.907,-786.88)
}

function foyer(d:Yard) {
  const {t,mid,box,fine}=d
  // Lower ticket level slides outward on the front web. The full
  // headroom of the city-facing passage remains dark behind its lip.
  chord(d,[[689,-711,-651,592,599],[747,-711,-609,581.063,599],
    [933,-711,-609,581.063,599],[985,-711,-654,592,599]],fir,2.21)
  pad(d,838,-670,273,81.382,596,635,15,d.spine,1.63)
  gallery(d,838,616,-627.43,226,27,36,false)
  chord(d,[[688,-710.22,-650,632,640],[744,-710.22,-602,629,644],
    [931,-710.22,-602,629,644],[988,-710.22,-653,632,640]],d.alum,1.761)
  box(gum,838,635,-601.63,168,11.43,1.477,.51)
  legend(d,'CITY LINE',838,635,-600.859,121,9.71,sight)
  for(const x of [745,931]){
    box(d.feature,x,614,-611.85,9.71,32.73,19.37,1.32)
    box(brass,x,615.11,-602.43,3.22,27.23,1.75)
    if(mid)for(let i=0;i<4;i++)box(d.lip,x,605+i*6.49,-603.16,5.51,.952,1.629)
  }
  path(d,754,921,629.06,-604.47,4,lamp)
  if(!mid)return
  for(const s of sides){
    const x=838+s*75
    box(d.service,x,606,-625,13,12.71,9.323,.641)
    hatch(d,x,599,-620.34,'E2')
    rail(d,x-10,x+10,599,-611.69)
    if(!fine)continue
    const p:V=[x,603.6,-621.13],q:V=[x,603.6,-615.63]
    t.beam(cast,p,q,.18,.341)
    milled(t,ink,[x,603.01,-615.63],1.831,1.292,.161,.21,.036,2)
    legend(d,'02',x,603.07,-615.541,1.361,.799,lamp)
  }
  if(fine)for(let i=-3;i<=3;i++){
    const x=838+i*18.3
    box(tread,x,599.021,-620,17.94,.063,2.68)
    box(ochre,x,599.037,-616.48,4.22,.079,.092)
  }
}

export function carriage(d:Yard) {
  const {box,mid}=d
  chord(d,[[327,-804,-702,580,594],[427,-843,-681,566,594],
    [644,-843,-681,566,594],[867,-843,-667,580,594],
    [1076,-843,-667,580,594],[1247,-837,-694,584,594]],cast,3.7)
  pad(d,792,-756,847,154,591,625,32,d.hull,.923)
  pad(d,816,-754,804,143,620.44,638,32,rib,1.731)
  const back=inland(d,782,-833)
  gallery(back,0,608,1.591,673,24.13,58,true)
  for(const [x,w,i]of [[560,239,14],[1061,123,23]]){
    gallery(d,x,608.11,-677.44,w,21.88,i,false)
    path(d,x-.49*w,x+.49*w,621.87,-678.53,4,sight)
  }
  gallery(returnWall(d,368.5,-757,-1),0,609,1.574,77,22,23)
  // These two facets are on different tracks, leaving a chase for
  // drainage, signal return and the two platform escape stairs.
  chord(d,[[331,-798,-697,623,636],[387,-841,-665,621,644.84],
    [669,-841,-665,621,644.84],[730,-823,-668,624,636]],fir,2.827)
  chord(d,[[712,-820,-693,626,637],[779,-841,-674,623,645.54],
    [1109,-841,-674,623,645.54],[1251,-840,-691,623,636]],nickel,2.73)
  pad(d,554,-760,286,126,642,655.23,24,d.spine,.811)
  storm(d,512,-758,142,98,655.21,10,fir)
  gallery(d,550,650,-695.49,166,8.48,95)
  for(const s of sides){
    const x=983+s*80
    pad(d,x,-770,127.58,123,642,655,18,porcelain,1.228)
    storm(d,x,-770,106.8,74,655,8,shell)
    if(mid)intake(d,x,649.74,-708.47,83,6.59,6)
  }
  beacon(d,425,644.77,-686,1.17,1.26)
  beacon(d,1110,645.04,-693,1.429,1.1)
  box(d.lip,542,638.26,-665.16,211,8.87,1.212,.386)
  if(mid){
    box(fir,542,638.26,-664.51,206,8,.736)
    legend(d,'RANGE  EAST',542,638.21,-664.11,129,6.829,lamp)
  }
  line(d)
  foyer(d)
}
