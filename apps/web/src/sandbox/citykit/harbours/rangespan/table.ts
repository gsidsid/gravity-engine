import { type Yard, sides, ink, rib } from '../../../urban/admiralty/works'
import { beacon, cast, intake, lamp, legend, pad, slab, weld } from '../../fabric/armour'
import { brass, fir, gallery, nickel, ochre, porcelain, rail, sight, strip } from '../lofts/fabric'
import { inland, returnWall } from '../reveal'
import { paint } from '../sill'
import { access, bays, ice, line, roof, schist, seams, soot, strake, wash } from './joinery'

// Cargo enters beneath the west slip through a short, pressure-sealed
// neck at the same level as the original bed. The upper back-span holds
// the transfer works and leaves two large flights of the weather deck.
function receiving(d:Yard) {
  const {box,mid}=d
  pad(d,-1205,-1431,282,292,42,78,28,rib,2)
  pad(d,-1205,-1431,257,287,77,132,17,d.hull,2.43)
  for(const s of [-1,1] as const){
    const side=returnWall(d,-1205+s*128.5,-1431,s)
    bays(side,0,103,0,152,35,2,6+s)
  }
  pad(d,-1325,-2225,500,643,301.91,334,46,soot,4.2)
  pad(d,-1325,-2225,478,627,331,471,39,wash,2.16)
  pad(d,-1325,-2225,497,638,469,495,41,strake,2)
  bays(d,-1325,429,-1911.5,374,57,4,1)
  seams(d,-1325,367,-1911.5,381,46,6)
  const side=returnWall(d,-1086,-2225)
  bays(side,0,378,0,504,46,4,3)
  seams(side,0,435,0,504,51,8)
  pad(d,-1355,-2275,398,411,493,528,42,d.spine,1.38)
  roof(d,-1355,528,-2275,326,332,8,true)
  for(const s of sides)beacon(d,-1355+s*148,527.91,-2458,2.54,1.16)
  if(!mid)return
  for(let i=0;i<3;i++){
    const x=-1451+i*95
    intake(d,x,512,-2069.62,84,21.1,9)
    box(ink,x,494,-1984,71,3,123)
    for(let k=-2;k<=2;k++)box(weld,x+k*12,495.45,-1984,8,1.04,112)
  }
}

// A painted transfer way runs from the inland loading shutters to the
// lee side of the uprights. Cut the transverse slabs at both wheel runs.
function ballast(d:Yard){
  const left=-3406,right=-1603,z=-2409,w=right-left,c=(left+right)*.5
  const h=302.13
  for(const s of sides){
    const p=z+93*s
    paint(d,soot,c,h,p,w,52)
    paint(d,ochre,c,h+.075,p+20*s,w-5,4.9)
    paint(d,line,c,h+.14,p-15*s,w-6,1.94)
    for(let i=0;i<22;i++){
      const x=left+w*(i+.5)/22
      paint(d,i%5===0?ochre:ice,x,h+.18,p,37,2.14)
    }
  }
  for(let i=0;i<8;i++){
    const x=left+w*(i+.5)/8
    paint(d,schist,x,h,z,w/8-9,114)
    paint(d,i===7?strake:wash,x,h+.11,z,w/8-22,106)
    if(d.mid)for(let j=-2;j<=2;j++){
      paint(d,rib,x+j*38,h+.18,z,1.7,91)
      if(d.fine)for(const s of sides)paint(d,nickel,x+j*38,h+.251,z+s*37,4.61,5.18)
    }
  }
}

export function table(d:Yard){
  const {box,mid}=d
  pad(d,-2245,-2135,2362,1060,-35,103,97,schist,3.6)
  pad(d,-2240,-2130,2502,1182,100,212,102,d.spine,5.7)
  pad(d,-2240,-2130,2450,1130,209,244,82,ink,2.28)
  pad(d,-2240,-2130,2520,1200,242,276,105,ice,3.9)
  pad(d,-2240,-2130,2512,1192,273,302,105,d.hull,2.69)
  // Expansion shoes across the joint at the ends of the two fingers.
  // These sit inside the original deck shell at both ends of the joint.
  pad(d,-3220,-1545,411,42,126,298,8,soot,1.41)
  pad(d,-2140,-1545,552,42,111,213,8,soot,1.41)
  // Galleries in the two square notches above the valley.
  for(const [x,w] of [[-2740,438],[-1390,495]]){
    bays(d,x,167,-1539,w,61,4,4)
    seams(d,x,117,-1539,w,26,8)
  }
  const rear=inland(d,-2240,-2721)
  bays(rear,0,169,0,2260,66,14,8)
  seams(rear,0,113,0,2260,29,19)
  const below=inland(d,-2245,-2665)
  bays(below,0,33,0,2140,43,12,3)
  for(const s of [-1,1] as const){
    const face=returnWall(d,-2240+s*1251,-2130,s)
    bays(face,0,139,0,927,73,7,8)
    const keel=returnWall(d,-2245+s*1181,-2135,s)
    seams(keel,0,17,0,803,65,8)
  }
  // Two bus ducts under the rear edge overhang. Their bolted pier caps
  // align with the gaps between the three cross-girders.
  for(const z of [-2691,-2709]){
    box(rib,-2250,93.79,z,1908,15,13)
    if(mid)for(let i=-5;i<=5;i++)box(brass,-2250+i*178,95.31,z,13,18,16)
  }
  receiving(d)
  ballast(d)
}

// Below the lee side, a sheltered service street joins the three
// bearing shafts. The stores occupy a second level over its loading bays.
export function stores(d:Yard) {
  const {box,mid,fine}=d
  pad(d,-2310,-1765,2129,156,-456,-435,24,soot,1.31)
  pad(d,-2310,-1766,2090,134,-438,-384,24,schist,2.81)
  pad(d,-2310,-1765,2120,151,-386,-366,26,ice,2.3)
  bays(d,-2310,-411,-1699,1984,38,15,4)
  seams(inland(d,-2330,-1833),0,-411,0,1997,38,13)
  for(const [x,h] of [[-2635,-315],[-1920,-317]]){
    pad(d,x,-1755,396,104,-369,h,17,d.spine,1.21)
    roof(d,x,h,-1755,353,77,7,true)
    slab(d,[x,h-21,182,32,6],-1704,-1700.91,soot,.78)
    legend(d,x<-2400?'BAGGAGE':'STORES',x,h-21,-1700.88,139,17,sight)
    for(const s of sides){
      gallery(d,x+s*132,h-22,-1701.72,72,25,63+s)
      strip(d,x+132*s,h-37,-1702.52,63,lamp)
    }
  }
  if(!mid)return
  for(const x of [-3230,-2410,-1365]){
    box(cast,x,-432,-1692,95,3.11,12)
    box(fir,x,-421,-1693,33,22,13)
    box(porcelain,x,-409,-1693,34,3.41,15)
    access(d,x+7,-430.445,-1686.51,'BX')
    rail(d,x-46,x-22,-430.445,-1686.22)
    rail(d,x+24,x+46,-430.445,-1686.22)
    if(fine)for(let j=-2;j<=2;j++)box(nickel,x-8,-424+j*1.47,-1686.44,11,.63,.47)
  }
}
