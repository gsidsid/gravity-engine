import { type Yard, sides, ink, rib, zinc } from '../../../urban/admiralty/works'
import { pad, slab, jamb, beacon, legend, intake, weld } from '../../fabric/armour'
import { basalt, chalk, cold, marine, pier, rescue, sodium, trench, web } from '../../summits/section'
import { type Book, interval } from '../plan'
import { returnWall, inland } from '../reveal'
import { clamp, deck, paint, prow, track } from '../sill'
import { lining, pilaster } from '../tracery'
import { coil, gallery, shutter, walk } from './works'

const axis=2140, floor=-94
export function lock(book: Book) {
  // The freight cradle enters along -Z. Keep x=1910..2370 open from
  // the arrestor rails to the rear shutter at all three distances.
  book('Frost freight bed',[
    interval(1634,2770,-2620,-1360,-276,-93.57),
    interval(1689,2723,-2596,-1484,-423,-248),
    interval(1808,2472,-1360,-486,-288,-93.57),
    interval(1864,2416,-1428,-552,-388,-252),
    interval(1837,2443,-487,-476,-279,-97),
    ...sides.map(s=>interval(axis+s*260-29,axis+s*260+29,-2458,-548,-98,-47)),
  ],bed)
  book('Frost inner lock',[
    interval(1705,2594,-2700,-2464,-121,285),
    interval(1637,1868,-2618,-1397,-115,329),
    interval(2407,2756,-2624,-1397,-110,358),
    interval(1660,2699,-2609,-1452,211,314),
    interval(1744,2620,-2529,-1569,308,416),
    ...sides.map(s=>interval(axis+s*255-24,axis+s*255+24,-2446,-1473,162,235)),
  ],pressure)
  book('Frost summit',[
    interval(1693,2616,-3329,-2469,299,525),
    interval(1735,2025,-3241,-2490,510,914),
    interval(2134,2456,-3176,-2528,512,822),
    interval(1953,2214,-2886,-2586,712,779),
  ],summit)
}

function bed(d:Yard) {
  const {box,mid,fine}=d
  pad(d,2206,-2040,1028,1104,-421,-255,76,basalt,3.5)
  pad(d,axis,-990,544,869,-383,-257,67,trench,2.31)
  pad(d,2202,-1990,1134,1258,-272,-127,64,d.spine,3.9)
  pad(d,axis,-930,646,861,-282,-126,51,d.service,3.1)
  d.g.heatedFloor(()=>{
    pad(d,2202,-1990,1136,1260,-139,floor-1.37,64,deck)
    pad(d,axis,-923,664,874,-138,floor-1.37,59,deck)
    // One continuous insulated running plate spans the expansion
    // joint between the heavy undercroft and the exposed approach.
    pad(d,axis,-1493,480,1944,-102,floor,13,deck,.47)
    track(d,axis,floor,-2455,-531,227,4)
  })
  prow(d,axis,floor,-486,261,159,4)
  for (const s of sides) {
    const x=axis+s*260
    pad(d,x,-1500,43,1890,-96,-86,8,marine,1.64)
    box(weld,x,-85.6,-1500,21,1.75,1870)
    box(trench,x,-84.69,-1500,13,.51,1854)
    for(const z of [-2230,-1864,-1498,-1132,-766]){
      clamp(d,x,-84.64,z,s,z===-766)
      if(mid){
        box(zinc,x-4*s,-84.32,z+43,13,.57,18.4)
        box(sodium,x,-84.06,z+42,2.7,.36,8.76)
      }
    }
    for(const u of [-9,9])box(zinc,x+u,-84.81,-1507,1.52,.91,1828)
    slab(d,[x,-74,38,25,4],-600,-559,d.hull,2.1)
    beacon(d,x,-61.71,-577,3.41)
    if(mid){
      // De-icing sockets along the edge away from the running gear.
      for(let j=0;j<19;j++){
        const z=-584-96*j
        paint(d,ink,x-s*35,-93.768,z,8.46,44)
        paint(d,j%4?cold:sodium,x-s*35,-93.701,z,1.77,14)
      }
      const side=returnWall(d,axis+s*321,-930,s===1?1:-1)
      for(let i=-2;i<=2;i++)shutter(side,i*136,-193,0,107,65)
      if(fine)walk(side,-308,308,-237,.8)
    }
  }
}

function pressure(d:Yard) {
  const {box,mid,fine}=d
  // A real cavity under the two roof beams. On the back wall each
  // pressure leaf is independently reinforced down to its own locking shoe.
  pad(d,2147,-2589,878,219,-112,278,22,basalt,3.9)
  jamb(d,[axis,60,548,317,[20,20,58,58]],-2480,13,19,d.hull)
  for(const s of sides) {
    const x=axis+s*125
    slab(d,[x,57,247,291,[14,14,33,33]],-2481,-2470,marine,2.74)
    for(let i=-2;i<=2;i++){
      const u=x+42*i
      box(i===0?weld:d.spine,u,51,-2470,29,236,9.7,2.41)
      box(ink,u,53,-2465.67,14.16,191,2.19)
      if(mid)for(const y of [-13,82]){
        box(zinc,u,y,-2465,19,11,1.4)
        box(d.dim,u,y,-2464.42,11,2,.62)
      }
    }
  }
  for(const s of sides){
    const west=s<0, inner=axis+s*294
    const x=west?1747:2587
    const width=west?213:331
    const h=west?302:334
    pad(d,x,-2024,width,1180,-108,h,44,d.spine,4.11)
    const wall=returnWall(d,west?1853.5:2421.5,-1972,west?1:-1)
    for(let i=-2;i<=2;i++){
      const u=i*183
      shutter(wall,u,-19,0,144,118)
      gallery(wall,u,89,-.24,156,34.4,55+i)
      if(mid){
        walk(wall,u-76,u+76,66,.64)
        wall.box(marine,u,164,3.5,149,58,11,4.76)
        if(fine)lining(wall,u,166,8.77,141,47,4,wall.service,i+5)
      }
    }
    for(const u of [-459,-274,-91,91,274,459])
      pilaster(wall,u,-.4,-76,195,23,9.39,d.lip,1,u===91)

    // The only incline over the clear width is the 45 degree return
    // between the vertical wall and the lintel. Occupied decks stay level.
    const heel=s<0?1862:2418
    for(const z of [-2382,-2130,-1870,-1610]){
      const a:[number,number][]= [[heel,166],[heel-s*46,212],[heel+s*24,212],[heel+s*24,166]]
      web(d,marine,s<0?a:a.reverse(),z-63,z+63,weld)
    }
    const front=-1434
    const post=west?1768:2581
    for(const k of sides){
      pilaster(d,post+k*(west?49:101),front-.33,-85,h-15,39,18.63,marine,1,k===s)
    }
    if(west){
      coil(d,post,front-.39,-68,201,49,9)
      gallery(d,post,248,front-.61,125,31,19)
    } else {
      shutter(d,post,-11,front-.16,159,126)
      gallery(d,post,101,front-.19,176,42,33)
      for (const u of [-52,52])coil(d,post+u,front-.3,146,287,74,4)
      if(fine)walk(d,post-91,post+91,72,front+.71)
    }
    box(ink,inner,195,-2029,16.67,12.6,892)
  }

  pad(d,2177,-2032,1021,1150,222,309,36,marine,3.9)
  pad(d,2182,-2054,858,939,306,392,36,d.hull,3.67)
  const face=-1457
  box(rib,axis,263,face,488,56,8.3,3.14)
  legend(d,'FROST  04',axis,263,face+4.02,365,36,chalk)
  for(let i=0;i<6;i++){
    const z=-1530-167*i
    box(rib,axis,222,z,601,17.34,39.32,2.68)
    box(i%2?d.lip:weld,axis,214,z,467,4.36,25.67)
    for(const s of sides) {
      const x=axis+s*173
      box(i%3===0?sodium:cold,x,212,z,73,1.83,13.6)
      if(mid)d.g.lamp([x,211.8,z],cold[0],27,16)
    }
    if(!mid)continue
    // Roof hatches remain staggered across the long head chamber.
    const x=axis+(i%2?146:-103)
    if(i===0)continue
    pad(d,x,z-23,356,91,390,403,9.3,marine,1.26)
    for(let k=0;k<7;k++)
      box(k===4?d.spine:d.lip,x,404.31,z-53+k*10,326,4.84,6.87,1.44)
  }
  gallery(d,axis,352,-1585.13,557,36,57)
  for(const x of [1819,2488]){
    intake(d,x,353,-1584.59,66,51,13)
    beacon(d,x,391.96,-1641,5.12)
  }
  if(mid)walk(d,1860,2422,328,-1584.55)
}

function summit(d:Yard) {
  const {box,t,mid,fine}=d
  // A broad civil defence gallery takes the weight of the two weather
  // towers. Their inland halves disappear into separate cuts in the ridge.
  pad(d,2154,-2900,911,841,302,520,64,basalt,5.21)
  for(const s of sides) {
    const left=s<0,x=left?1882:2294, y=left?877:785
    const w=left?276:312, z=left?-2853:-2842, f=left?-2517:-2555
    pier(d,left?marine:d.spine,[x-w/2,x+w/2,514,y-73,z*2-f,f],25,4.55,{
      rear:[[675,691,'office',26]],
      east:[[578,674,'return',41]],west:[[579,669,'return',44]],
    })
    const rise=y-100
    for(const k of sides) {
      const u=x+k*(w/2-51)
      pilaster(d,u,f-.56,536,rise,47,19.5,d.hull,1,k===s)
    }
    coil(d,x,f-.48,535,rise-46,91,left?5:2)
    gallery(d,x,rise-18,f-.47,w-42,31,left?74:68)
    pad(d,x,z,w-26,(f-z)*2-39,y-77,y-25,16,marine,2.11)
    pad(d,x,z,w-42,(f-z)*2-61,y-29,y,15,d.hull,2.4)
    const nose=f-19.5
    box(ink,x,y-49,nose,w-72,31,8.17,1.66)
    box(cold,x,y-46,nose+3.82,w-91,4.69,1.86)
    const rear=inland(d,x,z*2-f)
    if(mid)gallery(rear,0,544,-.6,w-82,24,38)
    // The paired aerials share a protected, inspectable base. The
    // lower crown has a short lattice and a longer snow-shedding comb.
    for(const a of [-42,42]){
      const u=x+a
      pad(d,u,z,44,113,y-1.22,y+13,7,d.lip,1.76)
      t.pipe(weld,[u,y+12,z],[u,y+29,z],3.29,fine?20:10)
      beacon(d,u,y+28.84,z,1.89)
      if(fine)for(const k of [-12,-6,6,12])
        box(zinc,u+k,y+16,z,1.22,8.3,78,.26)
    }
  }
  // Thin air between the two halves is visible above AND below this link.
  pad(d,2083,-2741,252,278,713,774,13.8,marine,2.68)
  gallery(d,2084,747,-2602.33,126,27,81)
  for(const u of [2003,2157]){
    box(rescue,u,735,-2602.1,13,41,6.41)
    if(mid)box(cold,u,732,-2599,5.22,24,.77)
  }
}
