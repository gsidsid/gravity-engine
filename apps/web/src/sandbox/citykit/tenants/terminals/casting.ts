import { type V, X, Y, Z } from '../../../vessel/geometry'
import { type Station, type Point, tile, metal, plate, rail, rect, marking, guard, pocket, sides } from './sill'

const soot = metal.carbon(0x292521)
const iron = metal.grit(0x61493d)
const fired = metal.enamel(0x814836)
const steel = metal.turned(0x8b7b70)
const drain = metal.grit(0x50483f)
const hot = metal.optic(0xec9b51)
const band = metal.satin(0xb78555)
const hide = metal.elastic(0x231a16)

// Narrow-gauge casting car. Its two travelling shoes sit directly on
// the same rail crowns at ±3.187 m. The pedestal and trunnion have a
// separate finish because they outlast several refractory linings.
function car(d: Station, x: number, z: number, y: number, half: number) {
  const {top, front:f, leg, dark, seal, stripe, edge, mid, fine}=d
  const h=y+3.776
  plate(top,rect(x-half,x+half,-z-8.161,-z+8.161,3.374),h-2.018,h,iron,leg,.622,steel,seal)
  for(const s of sides){
    const a=x+s*(half-6.631)
    const b=z+s*3.187
    rail(top,[[x-half+3.728,-b],[x+half-3.728,-b]],3.479,y-.135,h-1.484,dark,seal,soot)
    plate(f,rect(a-4.612,a+4.612,y+.166,h-.651,.866),z-5.227,z+7.391,leg,iron,.47,steel,seal)
    rail(f,[[a-2.927,y+1.528],[a+2.718,y+1.528]],.738,z+7.267,z+7.741,hot,dark)
    if(!mid)continue
    for(const q of sides) {
      const p=a+q*3.109
      rail(f,[[p,y+.65],[p,h-.933]],1.103,z+7.273,z+8.447,stripe,dark)
      if(fine)rail(f,[[p,y+1.133],[p,h-1.371]],.507,z+8.311,z+8.657,edge,dark)
    }
  }
  return h
}

// Three tapered, replaceable vessels from different stages of a heat.
// The inboard pot is empty, the centre one is full, the final one is
// behind a clamped travel lid. A low-profile side bearing takes the load.
function castings(d: Station, x: number, z: number, y: number) {
  const { front:f, t, dark, leg, seal, stripe, edge, top, mid, fine }=d
  const h=car(d,x,z,y,25.774)
  const n=fine?20:mid?13:9
  for(let j=-1;j<=1;j++){
    const u=x+j*16.043,c:V=[u,h,z]
    t.turn(j===0?fired:iron,c,[[-.181,3.313],[2.953,4.731],[8.877,5.623],[9.836,6.582],
      [10.851,6.582],[10.851,4.874],[9.715,4.431],[3.561,3.232],[2.843,2.514],[2.843,0]],n,[Y,Z,X])
    t.band(dark,c,5.479,7.143,5.991,4.555,.379,n,[Y,Z,X])
    if(j===0){
      t.turn(hot,c,[[8.93,4.679],[8.93,0]],n,[Y,Z,X])
      t.pipe(soot,[u,8.84+h,z],[u,9.161+h,z],3.691,n,3.417)
      if(mid)d.g.lamp([u,h+10.033,z],hot[0],5.188,-1)
    }else if(j===1) {
      plate(top,rect(u-5.873,u+5.873,-z-5.873,-z+5.873,3.252),h+10.767,h+12.319,leg,seal,.472,steel,hide)
      rail(top,[[u,-z-4.873],[u,-z+4.878]],2.214,h+12.211,h+12.934,stripe,soot)
    }
    for(const s of sides) {
      const v=z+s*6.872
      const support:Point[]=[[u-3.469,h-.226],[u+3.469,h-.226],[u+3.469,h+4.717],
        [u+.371,h+7.815],[u-.371,h+7.815],[u-3.469,h+4.717]]
      plate(f,support,v-1.341,v+1.357,steel,leg,.343,band,seal)
      t.pipe(soot,[u,h+6.342,z+s*5.193],[u,h+6.342,z+s*8.726],1.832,mid?10:6)
      if(mid)t.pipe(steel,[u,h+6.342,z+s*8.651],[u,h+6.342,z+s*9.217],1.136,fine?12:8)
      if(!fine)continue
      for(const k of sides) {
        const a=u+2.467*k
        rail(f,[[a,h+.361],[a,h+3.561]],.923,v+1.152,v+1.635,j===0?fired:edge,seal)
      }
    }
  }
}

// Oversized billets on the return track, restrained by a pair of steel
// saddles, head stops and ratchet bands. The line of sight under the
// hanging skip remains clear from the apron.
function billet(d: Station, x: number, z: number, y: number) {
  const {front:f,top,mid,fine,t,dark,leg,stripe}=d
  const h=car(d,x,z,y,21.733)
  for(let j=0;j<5;j++){
    const v=z+(j<3?(j-1)*4.083:(j-3.5)*4.083)
    const a=x-18.052+j*.116,b=x+18.682-j*.132
    const k=h+(j<3?1.989:5.479)
    t.pipe(j%2?iron:steel,[a,k,v],[b,k,v],2.037,mid?12:8)
    if(fine)for(const s of sides) {
      const p=s===1?b:a
      t.pipe(soot,[p-.161*s,k,v],[p+.157*s,k,v],1.633,12)
    }
  }
  for(const s of sides){
    const u=x+12.173*s
    const path:Point[]=[[-z-6.229,h-.267],[-z-6.229,h+5.241],[-z-3.873,h+7.597],
      [-z+3.873,h+7.597],[-z+6.229,h+5.241],[-z+6.229,h-.267]]
    rail(d.end(1),path,1.449,u-1.338,u+1.328,leg,band,soot)
    plate(f,rect(u-2.49,u+2.49,h-.218,h+3.737,.936),z+3.882,z+7.55,dark,iron,.263,steel,soot)
    if(mid)rail(f,[[u-1.62,h+1.643],[u+1.744,h+1.643]],.727,z+7.276,z+8.021,stripe,dark)
    const a=x+s*19.61
    rail(top,[[a,-z-5.224],[a,-z+5.222]],1.381,h-.089,h+4.743,steel,leg)
  }
}

// Weigh bridge and a shielded operator's cabin on the left-hand crane
// knee. Keep the catwalk behind the forward edge of the overhead beam.
function cab(d: Station, x: number, z: number, beam: number) {
  const {front:f,top,dark,seal,leg,edge,glow,mid,fine}=d
  const foot=beam-23.622
  plate(f,rect(x-14.926,x+14.926,foot,beam+1.197,4.617),z-20.53,z,fired,iron,.914,steel,dark)
  pocket(d,f,x-12.481,x+12.481,foot+5.693,beam-3.774,z,tile.glazing,2.864,mid?5:2)
  const cap=rect(x-19.251,x+18.449,-z-7.296,-z+16.618,3.48)
  plate(top,cap,foot+.722,foot+2.973,steel,soot,.384,leg,seal)
  rail(f,[[x-14.11,foot+1.86],[x+13.396,foot+1.86]],.642,z+7.136,z+7.611,hot,soot)
  for(const s of sides) {
    const a=x+s*13.688
    rail(f,[[a,foot+3.317],[a,beam+1.814]],2.716,z-.855,z+3.842,leg,soot,dark)
    rail(f,[[a,foot+6.487],[a,beam-2.612]],.511,z+3.588,z+4.173,glow,hide)
  }
  if(mid)guard(d,f,x-15.487,x+14.792,foot+2.973,z+6.271)
  if(!fine)return
  for(let i=0;i<7;i++) {
    const a=x-11.784+i*3.931
    rail(top,[[a,-z-4.421],[a,-z+.553]],.327,beam-4.742,beam-3.642,edge,steel,dark)
  }
}
// The two transfer lines leave a free central crossing at the left
// landing. Tool cabinets and cooling channels sit outside the rail gauge.
export function worksFloor(d: Station, y: number, beam: number) {
  const {front:f,top,dark,leg,seal,edge,stripe,mid,fine,t}=d
  castings(d,35.474,98.813,y+2.498)
  billet(d,-76.481,-8.34,y+2.498)
  cab(d,-104.167,67.238,beam)
  // Replaceable heat shields around the fixed receiving grate.
  for (const [l,r] of [[-124.661,-87.234],[-7.893,85.816]]) {
    const panel=rect(l,r,-81.413,-6.681,6.286)
    plate(top,panel,y-.251,y+.486,drain,soot,.182,steel)
    const x=(l+r)*.5
    const n=r-l>60?4:2
    const span=(r-l-8.971)/n
    for(let i=0;i<n;i++) {
      const a=l+4.46+i*span
      const b=a+span-.658
      plate(top,rect(a,b,-76.223,-11.428,2.818),y+.381,y+.661,i%2?leg:iron,dark,.094)
      if(!mid)continue
      const q=a+span*.396
      rail(top,[[q,-74.237],[q,-14.931]],1.422,y+.497,y+.739,soot,seal)
      if(fine)for(let j=0;j<8;j++){
        const v=-70.413+j*7.254
        rail(top,[[q-1.16,v],[q+1.158,v]],.594,y+.653,y+.802,steel,soot)
      }
    }
    rail(top,[[l+6.717,-78.193],[r-6.824,-78.193]],1.034,y+.336,y+.873,stripe,dark)
    if(mid)for(const s of sides){
      const q=x+s*((r-l)*.5-10.414)
      rail(top,[[q,-79.812],[q,-78.125]],1.439,y+.421,y+.98,hot,soot)
    }
  }
  // Trunnion drums sit in the captured carriage, outboard of the ore
  // sign. The load line rises behind each cheek into the head bearing.
  for(const s of sides) {
    const a=-47.212+s*21.893
    const h=beam-3.211
    t.pipe(dark,[a,h,57.386],[a,h,60.813],3.921,mid?14:8)
    t.pipe(steel,[a,h,60.58],[a,h,61.737],2.824,mid?14:8)
    t.pipe(iron,[a,h,61.615],[a,h,62.518],1.779,mid?12:8)
    if(fine)for(let j=0;j<6;j++){
      const u=a+Math.cos(j*Math.PI/3)*2.28,v=h+Math.sin(j*Math.PI/3)*2.28
      t.pipe(band,[u,v,61.627],[u,v,62.17],.276,6)
    }
    const q=-47.212+29.137*s
    plate(f,rect(q-4.092,q+4.092,y+.438,y+7.318,1.335),55.911,66.613,soot,leg,.51,steel,hide)
    rail(f,[[q-2.131,y+4.947],[q+2.327,y+4.947]],1.346,66.345,67.064,hot,seal)
    for (const j of sides) {
      const u=q+1.677*j
      rail(f,[[u,y+1.617],[u,y+3.893]],.717,66.391,66.839,j===1?edge:stripe,leg)
    }
  }
}

// Centrifugal separation at the middle bank. A pair of dog-legged risers
// feeds the short flue and a taller polishing stack. The exposed bundles
// are jacketed against grit; entries are sealed under the two lower shoes.
export function separator(d: Station,x: number,y: number,h: number,z: number) {
  const {front:f,dark,steel:frame,leg,seal,mid,fine,t}=d
  const a=y+6.227,b=h-10.68
  pocket(d,f,x-16.047,x+16.047,a+5.351,b-2.392,z+2.815,tile.vent,4.012,mid?4:1)
  for(const s of sides) {
    const u=x+s*29.572
    const v=x+s*16.317
    const rise:Point[]=[[u,a-1.122],[u,a+10.551],[v,a+23.806],[v,b+2.916]]
    rail(f,rise,11.141,z+2.187,z+13.421,s===1?fired:leg,soot,seal)
    rail(f,rise,6.87,z+13.421,z+14.393,steel,iron)
    rail(f,[[u,a+.674],[u,a+9.11]],2.236,z+14.128,z+14.794,dark,seal)
    for (const [q,k] of [[u,a+4.726],[v,b-1.18]]) {
      plate(f,rect(q-7.611,q+7.611,k-2.211,k+2.211,.968),z+2.081,z+15.441,iron,
        dark,.63,band,seal)
      rail(f,[[q-5.262,k],[q+5.442,k]],.772,z+15.176,z+15.832,s===1?hot:frame,leg)
    }
    if(!mid)continue
    const p=x+s*35.973
    t.pipe(band,[p,y+4.97,z+7.731],[p,b-.476,z+7.731],1.721,fine?12:8)
    for(const k of [a+2.113,b-3.481]) {
      rail(f,[[p-2.618,k],[p+2.619,k]],2.267,z+2.742,z+10.436,leg,dark)
      if(fine)t.pipe(steel,[p,k-.345,z+7.731],[p,k+.345,z+7.731],2.021,12)
    }
  }
  const front=z+19.441
  plate(d.top,rect(x-30.718,x+30.718,-front,-z-3.945,3.612),b-9.223,b-6.461,
    leg,dark,.446,steel,seal)
  guard(d,f,x-27.357,x+27.364,b-6.461,front-1.637)
  rail(f,[[x-24.38,b-7.922],[x+24.664,b-7.922]],.79,front-.327,front+.291,hot,seal)
  const q=x-5.393
  plate(f,rect(q-13.119,q+13.119,b-15.726,b-8.563,1.268),z+10.447,front-.397,dark,iron,.481,steel,seal)
  marking(d,q,b-12.169,front-.397,24.712,5.337,'DRAFT')
}

// Folded armoured doors. The top half is heat-insulated; the lower
// sacrificial wear bar has a different return on each panel.
export function shutters(d: Station,east: boolean) {
  const {front:f,leg,dark,edge,seal,stripe,mid,fine,t}=d
  const z=east?123:61
  const step=east?125.93:76.169
  for(const [i,m] of (east?[-1.663,-.529,.529,1.663]:[-3,-2,-1,0,1,2,3]).entries()){
    const x=m*step,w=east?39.46:24.57
    const split=x+(i%2?-.126:.129)*w
    for(const s of sides) {
      const l=s===-1?x-w+3.27:split+1.229
      const r=s===-1?split-1.257:x+w-3.327
      const p:Point[]=[[l,4.441],[l+4.138,8.579],[r,8.579]]
      rail(f,p,2.942,z+.222,z+1.666,iron,seal)
      rail(f,p,.987,z+1.666,z+1.988,s===1?stripe:leg,dark)
      rail(f,[[l+.481,1.472],[r-.592,1.472]],1.274,z+.316,z+1.247,dark,leg)
      if(!mid)continue
      const a=l+.821,b=r-.821
      pocket(d,f,a,b,10.437,16.323,z+.398,(s===1&&i%3===1)?tile.ribbon:tile.rib,
        1.625,fine?5:2)
      const q=s===1?l+1.847:r-1.838
      rail(f,[[q,3.368],[q,6.324]],1.962,z+.149,z+2.179,dark,seal)
      rail(f,[[q,4.481],[q,5.907]],.605,z+1.965,z+2.547,i%3?hot:edge,leg)
    }
  }
  // The return pipes occupy only the deep gaps, never the wheelways.
  for(const x of east?[0,138.064]:[-190.416,-38.011,114.256]){
    const u=east?13.716:8.053
    const top=east?35.126:29.81
    plate(f,rect(x-u,x+u,.047,top,2.911),z-.169,z+1.489,soot,leg,.519,iron)
    for(const s of sides){
      const a=x+s*u*.481
      t.pipe(s>0?iron:steel,[a,1.133,z+3.887],[a,top-2.249,z+3.887],2.326,mid?10:6)
      for(const k of [2.666,top-3.571]) {
        rail(f,[[a-3.237,k],[a+3.237,k]],3.172,z+1.233,z+6.585,fired,dark)
        rail(f,[[a-1.739,k],[a+1.629,k]],.714,z+6.347,z+6.87,band,soot)
      }
      if(fine)t.pipe(dark,[a,top*.54,z+3.887],[a,top*.54+1.388,z+3.887],2.672,10)
    }
  }
}
