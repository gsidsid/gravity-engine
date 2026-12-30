import { type Station, type Point, tile, metal, plate, rail, rect,
  marking, pocket, guard, beacon, sides } from './sill'
import { container } from '../../freightwing/tracks'

const ice = metal.optic(0xb9e3e6)
const enamel = metal.enamel(0x30586a)
const nickel = metal.turned(0x8a989d)
const graphite = metal.grit(0x343f45)
const cord = metal.elastic(0x131d21)
const ochre = metal.enamel(0xb17836)

// The drivable width is deliberately less than the swept width of the
// door. Only the cast heating pads, their rails and the operating plant
// reject snow. Leave the roof shoulders and unused deck under drifts.
function table(d: Station, x: number, w: number, y: number, back: number, z: number) {
  const { top, leg, steel, seal, dark, glow, mid, fine } = d
  const run = z - back
  plate(top, rect(x-w, x+w, -z, -back, 5.244), y-.107, y+.551, graphite, seal, .17, steel)
  // Bevel the full approach down to the surrounding deck. The toe
  // lies just inside the lip of the slab, behind its outer railing.
  const ramp: Point[] = [[-z-(y===34?4.42:5.951),y-.015],[-z+.288,y-.015],
    [-z+.288,y+.542],[-z+.014,y+.542]]
  plate(d.end(1), ramp, x-w+6.284, x+w-6.284, dark, graphite, 0, dark, dark)
  const n = run > 110 ? 5 : run > 60 ? 3 : 2
  const span = (run-3.692)/n
  for (let i=0; i<n; i++) {
    const b = -z+1.846+i*span
    const h = b+span-.521
    const v = w-9.321
    plate(top, rect(x-v, x+v, b, h, 2.659), y+.482, y+.682, i%2 ? leg : steel, dark, .074)
    if (!mid) continue
    for (const s of sides) {
      const a = x+s*(v-3.04)
      rail(top, [[a,b+2.19],[a,h-1.482]], .642, y+.621, y+.758, ochre, dark)
      for (const k of fine ? [1.312,4.327,7.342] : [1.312]) {
        const q = x+s*(w-4.338)
        if (k+4.37<h-b)
          rail(top, [[q-1.309,b+k+2.743],[q+1.384,b+k+2.743]], 1.084, y+.369, y+.812,
            k===1.312 ? glow : nickel, seal)
      }
    }
  }
  for (const s of sides) {
    const q=x+w*.562*s
    rail(top, [[q,-z+1.386],[q,-back-1.671]], 3.048, y+.423, y+.739, seal, dark)
    rail(top, [[q,-z+1.57],[q,-back-1.944]], 1.29, y+.627, y+.855, nickel, leg)
    const p = x+(w-7.239)*s
    rail(top, [[p,-z+5.931],[p,-back-5.124]], .816, y+.482, y+.711, ice, dark)
    if (!fine) continue
    rail(top, [[q,-z+1.97],[q,-back-2.44]], .612, y+.777, y+.913, dark, cord)
  }
}

// A grate and its closed soffit stand on projecting stringers, with
// edge protection and individual feet instead of a floating rail.
function walk(d: Station, a: number, b: number, y: number, back: number, z: number) {
  const { top, front:f, dark, steel, edge, seal, leg, mid, fine } = d
  plate(top,rect(a,b,-z,-back,1.882),y-1.671,y,steel,dark,.253,edge,seal)
  rail(f,[[a+2.366,y-.842],[b-2.6,y-.842]],.485,z-.169,z+.376,ice,seal)
  if (!mid) return
  guard(d,f,a+2.652,b-2.549,y,z-.637)
  const n=Math.ceil((b-a)/19)
  const pitch=(b-a-7.266)/n
  for(let i=0;i<n;i++){
    const l=a+3.622+i*pitch
    top.applique(tile.grating,0x526168,l+.667,l+pitch-.783,-z+1.67,-back-.549,y+.113)
    if (!fine) continue
    const q=l+.104
    rail(f,[[q,y-1.989],[q,y+.371]],.464,z-.979,z+.474,i%4?leg:ochre,dark,seal)
  }
}

// A guillotine door captured halfway up its travel. The two independent
// ram chests straddle a 141 m opening. The head gear is reached from the
// bridge, high enough to leave the load and the header lamps in view.
export function hydraulic(d: Station, x: number, y: number, back: number) {
  const {front:f,top,t,steel,leg,edge,dark,seal,hull,glow,mid,fine}=d
  table(d,x,66.803,y,back+1.167,115.885)
  const cut = y+33.843, head = 103.784, z=44.956
  const blade: Point[] = [[x-68.4,cut],[x+68.4,cut],[x+77.21,cut+8.81],
    [x+77.21,head],[x-77.21,head],[x-77.21,cut+8.81]]
  plate(f,blade,z-9.836,z,enamel,graphite,1.017,steel,dark)
  const sill: Point[] = [[x-73.711,cut+8.773],[x-67.02,cut+2.082],
    [x+67.02,cut+2.082],[x+73.711,cut+8.773]]
  rail(f,sill,3.213,z-1.183,z+2.771,dark,seal)
  rail(f,[[x-62.317,cut+1.847],[x+62.317,cut+1.847]],.981,z+2.558,z+3.057,glow,leg)
  for (let i=-2;i<=2;i++) {
    const q=x+i*26.246
    plate(f,rect(q-12.774,q+12.774,cut+5.121,head-1.876,2.744),z-.212,z+1.248,
      i===0?leg:hull,dark,.53,edge)
    if (mid)
      rail(f,[[q-11.33,head-5.321],[q+11.613,head-5.321]],1.438,z+1.122,z+1.476,dark,steel)
    if (i===-2 || i===2)
      pocket(d,f,q-10.391,q+10.391,cut+9.277,cut+19.347,z+1.248,tile.vent,1.645,fine?4:1)
  }
  marking(d,x,cut+15.337,z+1.248,68.11,10.826,'TRANSFER')
  walk(d,x-77.372,x+77.372,cut+7.472,z+.511,z+10.642)
  // The guide faces extend beyond the blade and return to a secondary
  // rail in the throat. Polished rods remain visible between the stops.
  for(const s of sides){
    const q=x+s*84.73
    const a=q-s*5.478
    const b=q+s*4.917
    plate(f,rect(q-13.552,q+13.552,y-.194,97.65,5.735),20.137,51.617,leg,dark,1.532,steel,seal)
    plate(f,rect(b-6.343,b+6.343,y-.282,89.272,3.932),50.836,60.771,hull,leg,.723,edge)
    rail(f,[[b,y+6.11],[b,84.52]],4.192,60.652,61.218,seal,dark)
    rail(f,[[b,y+8.664],[b,82.834]],1.126,61.055,61.693,ice,dark)
    const spine:Point[]=[[a,y+1.782],[a,88.892],[a-s*9.204,98.096]]
    rail(f,spine,8.136,50.722,54.554,cord,steel,dark)
    const r=mid?12:8
    t.pipe(nickel,[a,y+4.027,55.244],[a,90.278,55.244],1.952,r)
    t.pipe(enamel,[a,y+3.669,55.244],[a,y+23.516,55.244],3.524,r)
    for (const h of [y+5.916,y+22.34,cut+11.992]){
      t.pipe(steel,[a,h-1.475,55.244],[a,h+1.475,55.244],4.039,r)
      if(mid)t.pipe(h>cut?ochre:dark,[a,h-.694,55.244],[a,h+.743,55.244],4.202,r)
    }
    // Bearing clevis and triangular web. A rack on the inner edge of
    // the chest carries the brake shoes if hydraulic pressure is lost.
    const link:Point[]=[[a,cut+12.277],[a-s*10.116,cut+12.277],[a-s*16.092,cut+6.301]]
    rail(f,link,4.169,48.642,60.555,steel,leg,seal)
    t.pipe(dark,[a,cut+12.277,59.69],[a,cut+12.277,61.117],3.042,r)
    t.pipe(nickel,[a,cut+12.277,60.941],[a,cut+12.277,61.639],1.582,r)
    if(mid)for(let j=0;j<(fine?11:5);j++){
      const h=y+5.206+j*(fine?2.637:5.274)
      const p=a-s*5.817
      rail(f,[[p-1.117,h],[p+1.117,h]],.686,50.399,52.549,steel,seal)
    }
    // Deep window wall and an intermodal pallet stand several metres
    // behind the moving shutter. Centreline intentionally stays vacant.
    pocket(d,f,x+(s===1?3.251:-74.582),x+(s===1?74.582:-3.251),y+4.073,cut-4.194,
      back,tile.offices,3.269,mid?7:2)
    const offset=s>0?10.622:-8.377
    const p=x+s*52.2
    plate(top,rect(p-12.651,p+12.651,-offset-5.252,-offset+5.232,2.221),y+.339,y+2.614,steel,dark,.488)
    container(d,p,offset,y+2.422,s>0?0:2)
    if(s>0)container(d,p+.123,offset-.089,y+9.514,1)
  }
}
// A double airlock with a sealed boarding bridge on one side and an
// open tug lane on the other. Tubes, apron seams and dock shoes have
// independent, walkable sills. No steel on the door's split line.
export function docking(d: Station, x: number, y: number, back: number, nose: number) {
  const { front:f, top, leg, dark, steel, seal, hull, edge, glow, mid, fine, t }=d
  table(d,x,56.422,y,back+2.377,116.214)
  const q=x-69.579, z=nose+10.624, h=y+22.947
  plate(top,rect(q-11.666,q+11.666,-z-2.931,-back-.318,3.344),y-.371,y+8.216,leg,dark,.818,steel)
  plate(f,rect(q-10.747,q+10.747,y+7.532,h,3.447),back-.215,z-16.697,hull,steel,1.119,edge,leg)
  plate(f,rect(q-8.366,q+8.366,y+8.038,h-1.191,2.439),z-17.064,z,dark,enamel,.751,steel)
  pocket(d,f,q-6.612,q+6.612,y+9.66,h-2.613,z,tile.glazing,2.733,3)
  for(let i=0;i<(fine?8:4);i++){
    const v=z-1.848-i*(fine?1.833:3.666)
    const bellows:Point[]=[[q-8.376,y+8],[q-8.376,h-3.674],[q-5.693,h-.991],
      [q+5.693,h-.991],[q+8.376,h-3.674],[q+8.376,y+8]]
    rail(f,bellows,1.182,v-.569,v+.542,i%3?seal:steel,dark,seal)
  }
  pocket(d,d.end(1),-z+19.024,-back-4.143,y+10.714,h-2.889,q+10.747,tile.ribbon,1.247,mid?7:2)
  marking(d,q,y+4.129,z+2.931,16.008,4.623,'DOCK')
  const a=x+69.511
  plate(top,rect(a-10.276,a+10.276,-nose-18.315,-back+1.118,4.312),y-.259,y+4.174,steel,dark,.528,edge)
  const column: Point[]=[[a-8.753,y+1.021],[a+8.753,y+1.021],[a+8.753,y+22.577],
    [a+.331,y+31],[a-8.753,y+31]]
  plate(f,column,back-.364,nose-7.161,leg,steel,1.117,hull)
  pocket(d,f,a-6.921,a+6.921,y+12.733,y+22.712,nose-7.161,tile.ribbon,2.181,4)
  for (const s of sides) {
    const u=a+s*5.137
    rail(f,[[u,y+3.916],[u,y+10.744]],3.746,nose-7.322,nose+5.558,dark,seal,seal)
    rail(f,[[u,y+5.37],[u,y+9.07]],1.095,nose+5.356,nose+5.883,glow,dark)
    if(mid){
      t.pipe(nickel,[u,y+4.01,nose+9.511],[u,y+9.662,nose+9.511],1.361,fine?12:8)
      t.pipe(enamel,[u,y+8.011,nose+9.511],[u,y+9.441,nose+9.511],1.572,fine?12:8)
    }
  }
  // An independent steel support spans the outer pressure seal.
  const soffit = y+33.662
  const frame:Point[]=[[x-61.228,y-.159],[x-61.228,soffit-8.356],[x-52.872,soffit],
    [x+52.872,soffit],[x+61.228,soffit-8.356],[x+61.228,y-.159]]
  rail(f,frame,6.271,nose-17.834,nose-5.223,steel,dark,leg)
  rail(f,frame,2.177,nose-5.223,nose-4.556,enamel,seal)
  rail(f,[[x-41.736,soffit-1.868],[x+43.181,soffit-1.868]],.687,nose-5.365,nose-4.721,ice,seal)
  walk(d,x-53.124,x+53.124,soffit+3.617,nose-9.13,nose+.818)
  marking(d,x-11.661,soffit+8.492,nose-2.196,55.673,8.609,'AIRLOCK')
  rail(f,[[x-37.71,soffit+3.414],[x-37.71,soffit+9.315]],1.944,nose-5.243,nose-1.977,leg,dark,seal)
  rail(f,[[x+13.226,soffit+3.413],[x+13.226,soffit+9.312]],1.944,nose-5.243,nose-1.977,leg,dark,seal)
  if (mid) {
    for(const s of sides){
      const u=x+61.229*s
      plate(f,rect(u-4.866,u+4.866,y+.526,y+7.337,1.659),nose-10.276,nose+3.392,
        dark,leg,.648,edge,seal)
      for(let j=0;j<3;j++) {
        const p=u-3.526+j*2.787
        rail(f,[[p,y+2.841],[p+1.549,y+4.39]],1.033,nose+3.278,nose+3.631,ochre,dark)
      }
    }
  }
}

// Insulated goods are raised directly to their respective air curtains.
// Medical has a closed transfer interlock; grain uses a fill chute;
// the bonded vault retains a pair of offset sliding cheeks.
export function coldDock(d: Station, x: number, w: number, y: number, label: string) {
  const {front:f,top,leg,steel,dark,seal,edge,hull,mid,fine}=d
  const grain = label==='GRAIN', cold = label==='MEDICAL'
  const roof=y+(grain?27.145:cold?29.34:23.468)
  const z=grain?42.136:cold?45.513:38.007
  table(d,x,w-2.61,y,22.817,56.317)
  for (const s of sides) {
    const a=x+s*(w-6.129)
    const post:Point[]=[[a,y+.22],[a,roof-8.379],[a-s*8.379,roof],[a-s*15.981,roof]]
    rail(f,post,8.516,21.048,z,steel,dark,leg)
    rail(f,post,4.117,z,z+1.077,cold?enamel:graphite,seal)
    rail(f,[[a,y+3.887],[a,roof-9.76]],1.269,z+1.038,z+1.586,ice,leg)
    const h=cold?8.462:4.428
    const gap=cold?16.231:grain?27.946:22.431
    const u=x+s*gap
    const shelf=rect(u-12.132,u+12.132,-55.476,-25.958,3.292)
    plate(top,shelf,y+.432,y+h,steel,leg,.768,edge)
    if (cold) {
      plate(f,rect(u-10.237,u+10.237,y+h-.366,y+h+10.721,2.366),24.917,51.908,hull,enamel,1.46,edge,leg)
      pocket(d,f,u-8.276,u+8.276,y+h+1.168,y+h+8.62,51.908,tile.glazing,1.694,mid?4:2)
    } else if (grain && s===-1) {
      const silo:Point[]=[[u+4.019,y+h-.31],[u+4.019,roof-11.536],
        [u+10.007,roof-5.548],[u+10.007,roof]]
      const chute:Point[]=[[u-10.007,roof],[u-10.007,roof-5.548],[u-4.019,roof-11.536]]
      rail(f,[...silo,...chute,[u-4.019,y+h-.371]],1.367,26.43,43.774,steel,dark,leg)
      plate(f,rect(u-4.178,u+4.178,y+h-.467,roof-10.729),28.118,41.933,nickel,steel,0,steel,seal)
      plate(f,[[u-4.19,roof-11.559],[u+4.19,roof-11.559],[u+10.213,roof-5.536],
        [u+10.213,roof],[u-10.213,roof],[u-10.213,roof-5.536]],27.754,42.282,ochre,leg,.811,nickel,dark)
    } else {
      container(d,u,43.719,y+h-.127,grain?3:s===1?2:0)
      if(mid)container(d,u+.146,32.672,y+h-.11,s===1?1:3)
    }
    for (const v of [-1,1]) {
      const p=u+v*8.142
      rail(f,[[p,y+1.328],[p,y+h-1.417]],1.326,55.276,55.853,ochre,dark)
    }
  }
  walk(d,x-w+5.009,x+w-5.009,roof+3.136,z-9.023,z+4.445)
  const a=x-w+11.973, b=x+w-11.949
  plate(f,rect(a,b,roof-2.193,roof+1.813,1.367),z-6.968,z+1.329,
    graphite,steel,.616,edge,seal)
  rail(f,[[a+6.951,roof-.711],[b-6.783,roof-.711]],.786,z+1.136,z+1.633,ice,dark)
  const height=grain?6.878:cold?7.744:9.911
  const q=x+(grain?9.332:cold?0:-6.528)
  const base=roof+3.136
  plate(f,rect(q-23.747,q+23.747,base-.329,base+height+1.046,1.277),z-5.116,z+2.119,enamel,leg,.452,edge,dark)
  marking(d,q,base+height*.5+.557,z+2.119,45.317,height,label)
  if (mid) {
    for(const s of sides){
      const u=q+20.18*s
      if(fine)beacon(d,u,z-1.964,base+height+1.046,base+height+2.384,s===-1)
    }
  }
}
// The drying plant is open at the crown. Four separately folded cheeks
// stand above the dark service grate, seated along the cooler's plenum.
export function extractor(d: Station, x: number, z: number, y: number, tall: boolean) {
  const { top, front:f, steel, leg, dark, seal, edge, hull, stripe, t, mid, fine }=d
  const q=z+14.372, h=y+(tall?41.642:29.349)
  plate(top,rect(x-20.336,x+20.336,-z-24.243,-z+18.377,5.134),y-.192,y+6.624,leg,dark,.979,steel)
  const cap=rect(x-16.437,x+16.437,-q,-z+14.227,5.273)
  plate(top,cap,y+6.453,h-6.532,dark,hull,1.377,steel)
  const crest:Point[]=[[x-16.919,-q+5.273],[x-16.919,-z+9.321],[x-11.718,-z+14.522],
    [x+11.718,-z+14.522],[x+16.919,-z+9.321],[x+16.919,-q+5.273]]
  rail(top,crest,3.147,h-12.733,h,steel,leg)
  plate(top,rect(x-15.283,x+15.283,-q-.227,-q+5.694,1.781),h-9.881,h-1.692,edge,steel,.762)
  pocket(d,top,x-12.732,x+12.732,-q+6.142,-z+10.331,h-6.532,tile.grating,1.642,mid?3:1)
  for(const s of sides){
    const u=x+s*16.439
    const b=-s*z
    pocket(d,d.end(s),b-8.41,b+8.417,y+8.621,h-10.672,s*u,tile.vent,1.731,fine?3:1)
    beacon(d,x+s*16.913,z-4.711,h,h+3.142,s>0)
  }
  // The exposed return header and three feeds emerge through thermal
  // collars and take a right-angle bend through the front weather plate.
  for(let i=-1;i<=1;i++){
    const u=x+i*6.021
    const v=q+4.816
    const a=h-12.639-(i===0?1.816:0)
    const n=mid?12:7
    t.pipe(i===0?nickel:steel,[u,y+6.453,v],[u,a,v],2.183,n)
    t.pipe(leg,[u,a-1.439,v+.025],[u,a+.842,v+.025],2.548,n)
    t.pipe(i===0?stripe:dark,[u,a,q-1.571],[u,a,v+.08],2.212,n)
    if(mid)for(const b of [y+8.474,a-3.861])
      t.pipe(i===0?dark:ochre,[u,b-.632,v],[u,b+.687,v],2.456,n)
  }
  if(mid){
    rail(f,[[x-11.438,h-5.079],[x+11.438,h-5.079]],.81,q+.023,q+.509,seal,dark)
    rail(f,[[x-7.971,h-5.078],[x+9.281,h-5.078]],.334,q+.407,q+.668,ice,dark)
  }
}

// A de-icing gallery bridges the broken plane behind the roof fascia.
// One copper header steps into the open trench at each break in the run.
export function gutter(d: Station, l: number, r: number, y: number, nose: number, rear: number) {
  const { top, front:f, dark, steel, seal, edge, mid, fine }=d
  const x0=l+9.581,x1=r-9.431,b=-nose+9.681,h=-rear-4.966
  plate(top,rect(x0,x1,b,h,3.27),y-.135,y+.612,graphite,dark,.126,steel)
  const n=r-l>160?5:3
  const stride=(x1-x0-9.423)/n
  for(let i=0;i<n;i++){
    const a=x0+4.731+i*stride
    const v=a+stride-2.123
    const k=mid?3:1
    if(i===0 || i===n-1)
      pocket(d,top,a,v,b+3.82,h-3.512,y+.612,tile.vent,1.528,k)
    else {
      plate(top,rect(a,v,b+4.761,h-4.112,3.561),y+.438,y+1.46,i%2?enamel:steel,dark,.232)
      for (const s of sides) {
        const q=s>0?v-4.596:a+4.592
        rail(top,[[q,b+7.14],[q,h-7.866]],1.11,y+1.271,y+1.78,nickel,dark)
      }
    }
    const q=a+stride-1.067
    rail(top,[[q,b+2.001],[q,h-1.743]],1.217,y+.54,y+2.618,steel,seal)
    if(fine)for(let j=0;j<5;j++){
      const v=b+4.227+(h-b-8.172)*j/4
      rail(top,[[q-1.229,v],[q+1.242,v]],.482,y+2.383,y+2.852,edge,dark)
    }
    const u=(a+v)*.5
    // Suspension cleats bolted over the outside of the snow cowl.
    const hh=y-6.684
    plate(f,rect(u-2.431,u+2.431,hh-4.592,hh+4.971,1.274),nose-.418,nose+1.826,dark,steel,.349,edge)
    rail(f,[[u,hh-3.316],[u,hh+3.698]],.761,nose+1.767,nose+2.047,i%2?ochre:ice,seal)
  }
}
