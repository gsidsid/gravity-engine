import { type Yard, sides, ink, rib, zinc } from '../../../urban/admiralty/works'
import { beacon, pad, legend, slab, weld } from '../../fabric/armour'
import { basalt, chalk, cold, marine, pier, rescue, sodium, trench } from '../../summits/section'
import { type Book, interval } from '../plan'
import { inland, returnWall } from '../reveal'
import { lining, pilaster } from '../tracery'
import { coil, gallery, shutter, walk } from './works'

export function intakeWorks(book:Book) {
  // Two spans across the back of the launch reservation. Air passes
  // through both trusses and the long slot between the two galleries.
  book('Frost return yard',[
    interval(-204,131,-2644,-2098,-359,252),
    interval(466,651,-2821,-2190,-344,142),
    interval(-124,1146,-2870,-2559,-214,-134),
    interval(-124,1146,-2404,-2125,-228,-134),
    interval(-103,1123,-2854,-2586,-13,49),
    interval(-103,1123,-2380,-2156,-19,73),
    interval(971,1140,-2813,-2197,-315,210),
    ...[39,173,307,441,575,709,843,977].flatMap(x=>
      [-2663,-2770,-2219,-2322].map(z=>interval(x-12,x+146,z-12,z+12,-151,6))),
  ],returnYard)
  book('Frost fresh air works',[
    interval(1048,1642,-2019,-672,-315,-75),
    interval(1082,1616,-1850,-719,-426,-276),
    interval(1035,1625,-2174,-1191,-91,341),
    interval(1103,1559,-2114,-1411,326,444),
    interval(1160,1502,-2095,-1572,412,583),
    interval(1070,1399,-1104,-692,-85,107),
    interval(1428,1617,-1100,-728,-92,63),
  ],intakes)
  book('Frost feeder passage',[
    interval(820,950,-603,-105,-79,-1),
    interval(828,1191,-767,-493,-92,28),
    interval(829,948,-679,-553,17,74),
  ],feeder)
}

// At the old rock contact the protected route bifurcates. The lower
// insulated pipes pass over the unoccupied valley on 134 m Warren bays.
function returnYard(d:Yard) {
  const {t,box,mid,fine}=d
  pad(d,-37,-2378,324,526,-354,179,49,basalt,3.17)
  pad(d,-37,-2378,259,463,175,225,28,d.hull,2.71)
  gallery(d,-37,116,-2115.43,192,36,117)
  for(const x of [-93,19])beacon(d,x,224.63,-2249,5.87)
  pad(d,558,-2507,178,619,-343,94,35,d.spine,3.26)
  pad(d,558,-2507,146,553,89,127,22,marine,1.91)
  pad(d,1057,-2505,158,607,-307,189,30,basalt,2.96)
  for(const s of sides){
    const rear=s<0,z=rear?-2716:-2270, w=rear?247:201
    pad(d,511,z,1267,w+37,-211,-136.72,17,d.service,3.24)
    pad(d,511,z,1221,w,-11.78,rear?41:63,17,marine,2.56)
    const f=z+w/2
    if(rear){
      const wall=inland(d,511,z-w/2)
      for(const x of [-275,260])gallery(wall,x,16,-.43,422,25,81)
    }else{
      for(const x of [234,811]){
        gallery(d,x,32,f-.61,384,29,49)
        if(mid)walk(d,x-177,x+177,11.4,f+.17)
      }
    }
    for(const v of rear?[-2663,-2770]:[-2219,-2322]){
      for(let i=0;i<8;i++){
        const x=39+i*134
        t.beam(i%2?d.lip:d.spine,[x,i%2?-6:-140,v],[x+134,i%2?-140:-6,v],14.1,i%2?17.92:15.84,2.19)
        if(mid&&i%2)t.pipe(weld,[x,-7,v-10],[x,-7,v+10],9.36,fine?14:8)
      }
    }
    for(const h of [-168,-192]){
      t.pipe(h===-168?zinc:rib,[-25,h,f+20],[1096,h,f+20],9.71,fine?20:12)
      for(let k=0;k<9;k++){
        const u=71+121*k
        box(d.spine,u,h,f+17,14.7,22.73,22.47,2.1)
        if(fine)box(cold,u,h,f+27.96,7.31,2.63,1.17)
      }
    }
  }
}

function intakes(d:Yard) {
  const {box,mid,fine,t}=d
  pad(d,1349,-1283,528,1126,-421,-294,53,basalt,3.56)
  pad(d,1345,-1352,588,1327,-314,-79,58,d.service,5.22)
  gallery(d,1345,-124,-688.9,418,34,106)
  for(const x of [1172,1345,1518])shutter(d,x,-230,-689.16,129,104)
  // A broad cut in the compacted ridge. The two thermal intakes have
  // separate parting walls and their own clear, full-height exhaust slots.
  pad(d,1342,-1682,559,909,-87,332,58,basalt,4.24)
  for(const s of sides){
    const x=1342+s*121
    slab(d,[x,113,205,349,[23,23,36,36]],-1241,-1221,trench,3.72)
    for(const a of sides){
      const u=x+43*a
      coil(d,u,-1221.31,-29,248,76,s+a+5)
      for(const y of [33,173]){
        box(marine,u,y,-1206,79.7,14.34,19.67,2.13)
        if(mid)box(sodium,u,y,-1196.41,53.58,2.48,.77)
      }
    }
    gallery(d,x,280,-1221.36,169,32,63+s)
    if(fine)walk(d,x-88,x+88,256,-1221.48)
  }
  for(const x of [1105,1342,1579])pilaster(d,x,-1228,-66,314,33,19,d.hull,1,x===1342)
  // The side facing the launch apron is the unglazed pressure wall.
  const west=returnWall(d,1062.5,-1670,-1)
  for(const a of [-276,-138,0,138,276]){
    coil(west,a,-.53,23,234,92,6)
    if(mid)lining(west,a,277,-.28,112,48,3,d.spine,5)
  }
  pad(d,1330,-1770,452,682,329,433,36,marine,3.27)
  for(const u of [1212,1448])gallery(d,u,387,-1429.27,181,43,15)
  pier(d,d.spine,[1164,1498,425,556,-2092,-1593],35,3.9,{
    front:[[457,493,'return',22],[513,537,'office',19]],
    east:[[457,493,'return',23]], west:[[457,493,'return',23]],
  })
  // Sheltered purge valves. The trays return over the snow baffles;
  // clear gaps separate the amber run from the actual exhaust throats.
  for(const z of [-1980,-1864,-1748]){
    pad(d,1331,z,247,86,554,565,11,trench,1.74)
    for(let i=0;i<8;i++){
      const x=1231+28*i
      box(i===1?rescue:d.lip,x,570,z,16.3,15.24,72,3.13)
      if(mid)box(zinc,x,577.3,z,7.18,1.87,64)
    }
  }
  pad(d,1234,-904,321,385,-83,94,32,d.hull,2.91)
  gallery(d,1234,56,-711.94,217,31,82)
  shutter(d,1234,-25,-711.88,128,79)
  for(const x of [1127,1341])pilaster(d,x,-711.82,-63,71,27,13,marine,1,true)
  pad(d,1523,-925,181,338,-88,38,26,d.spine,3.24)
  for(const s of sides){
    const u=1523+s*38
    coil(d,u,-756.25,-66,22,48,1)
    t.pipe(weld,[u,36,-995],[u,52,-995],9.7,fine?20:10)
    box(trench,u,52,-995,21.47,2.44,21.84,.48)
  }
}

function feeder(d:Yard) {
  const {box,mid}=d
  // The old east wing bears at z=-112. Key the floor into its ledge;
  // keep the insertion complex to the west completely independent.
  pad(d,885,-353,120,496,-76,-41.6,15,d.spine,1.49)
  pad(d,885,-354,99,470,-44,-7,13,marine,1.38)
  for(const s of sides) {
    const side=returnWall(d,885+s*49.5,-345,s<0?-1:1)
    gallery(side,0,-25,-.31,334,21,29)
  }
  pad(d,1008,-636,355,252,-89,13,24,d.lip,2.6)
  gallery(d,986,-13,-510.54,207,27,69)
  box(ink,996,-51,-510,153,17,5.19,.63)
  legend(d,'TRANSIT',996,-51,-507.52,121,11.6,chalk)
  pad(d,888,-616,114,120,11,63,17,marine,2.63)
  if(mid)lining(d,888,42,-556.63,69,26,3,d.hull,23)
}
