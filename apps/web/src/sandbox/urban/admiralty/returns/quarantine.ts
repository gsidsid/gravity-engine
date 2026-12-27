import { intake, jamb, legend, rooms, slab, weld } from '../../../citykit/fabric/armour'
import { type V, X, Y, Z, cross, sub } from '../../../vessel/geometry'
import { sweep } from '../../terminal/profiles'
import { type Yard, ink, rib, sides, zinc } from '../works'
import { brass, ice, marine, porcelain, running, shade, strip } from './stock'

function screen(d: Yard,x: number,y: number,z: number,w: number,h: number) {
  if (d.fine) return intake(d,x,y,z,w,h,8)
  d.box(shade,x,y,z,w,h,.64)
  for (const s of sides) strip(d,weld,x,y+s*h*.22,z+.37,w*.91,h*.17)
}

// A sealed passenger bridge bows out over the cold stores. There are
// no changes of grade along the deck. Both ends disappear into the
// air locks, with a second row of inspection rooms behind the brow.
export function coldStore(d: Yard) {
  const { mid, fine, t, box } = d
  const curve = (x: number) => -3.5 - 6.2*(x/150)**2
  const n = fine ? 16 : mid ? 10 : 5
  const stops = Array.from({length:n+1}, (_,k) => (k/n-.5)*300)
  const profile = (x: number): V[] => {
    const z = curve(x)
    return [
      [x,219,-17.9],[x,219,z-4.3],[x,224,z+.5],[x,228,z+.5],
      [x,228,z-1.9],[x,243,z-.62],[x,243,z+2.48],[x,244.9,z+2.48],
      [x,248,z-.62],[x,248,-17.9],
    ]
  }
  // Fold each course individually. The overhanging brow and sill form
  // a concave section; both ends terminate inside the stair towers.
  const courses=[shade,d.lip,porcelain,ink,d.sheen,running,brass,porcelain,d.spine,rib]
  const shell=stops.map(profile)
  for (let i=1;i<shell.length;i++) {
    const a=shell[i-1], b=shell[i]
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length
      d.quad(courses[j],a[j],a[k],b[k],b[j],cross(X,sub(a[k],a[j])))
    }
  }

  for (const s of sides) {
    // Full height quarantine stairs. The high level service catwalk
    // and the low inspection floor each have a sealed return.
    const x = s*155
    slab(d,[x,240,37,88,[7,7,12,12]],-19.46,-3.36,s<0?brass:porcelain,mid?1.1:0,zinc)
    strip(d,ink,x,241,-3.32,14,69)
    strip(d,ice,x,234,-3.29,3.1,48)
    d.g.lamp([s*129,243.8,curve(129)+2.88],running[0],3.31,1.22)
    if (!mid) continue
    for (const k of sides) {
      box(d.lip,x+9.5*k,240,-3.21,1.48,65,1.24)
      slab(d,[x,241+k*26,12,9.1,1.4],-3.53,-2.1,marine,.52)
      strip(d,k<0?running:ice,x,241+k*26,-2.06,8.6,.847)
    }
    for(let i=0;i<4;i++){
      const a=16.66+i*32.61
      screen(d,s*a,207.7,-18.87,28.7,11.2)
    }
    if (fine) {
      box(d.lip,67.1*s,213.71,-17.54,132,1.45,3.17)
      for (let k=0;k<9;k++) {
        const a=13.2+k*14.2
        t.pipe(zinc,[s*a,212.8,-16.94],[s*a,218.64,-16.94],.92,10)
        t.pipe(marine,[s*a,218.27,-16.94],[s*a,219.62,-16.94],1.13,10)
      }
    }
  }

  if (!mid) {
    strip(d,d.glass,0,265,-18.87,273,25)
    strip(d,ice,12,269,-18.82,174,2.5)
    return
  }
  // Mullions are on the chord of the laminated glass, rather than
  // on the theoretical curve. This matters at the end stations.
  const rail=(y: number,height: number,z: number,width: number)=>{
    const rings=stops.map((x):V[]=>{
      const q=curve(x)+z
      return [[x,y,q],[x,y+height,q],[x,y+height,q+width],[x,y,q+width]]
    })
    sweep(d.g,rings,[rib,d.lip,d.spine,ink],rib)
  }
  rail(219.95,1.7,-2.345,1.63)
  if(fine)rail(237.02,.24,-1.14,.44)
  for (let j=0;j<n;j++) {
    const a=stops[j], b=stops[j+1]
    const m = fine ? 6 : 3
    for (let k=0;k<m;k++) {
      const x=a+(b-a)*k/m, z=curve(a)+(curve(b)-curve(a))*k/m
      t.beam(k?d.lip:porcelain,[x,227.4,z-1.85],[x,243.3,z-.45],k?.64:1.32,k?.65:1.48)
    }
    if(j%3!==0) t.beam(ice,[a+2,225.94,curve(a)+.56],[b-2,225.94,curve(b)+.56],.447,.446)
  }
  // Control rooms above the sterile passage share a single exhaust
  // deflector. The bronze end screens overlap the casing of the stairs.
  box(d.spine,0,254.75,-15,277,4.26,9.1)
  for (const x of [-89,0,89]) {
    slab(d,[x,268,86.4,23.1,5.22],-19.34,-17.32,marine,.68)
    rooms(d,x,267.48,-15.78,80,12.64,42+x)
    for(const s of sides)box(marine,x+s*40.43,267.46,-16.62,1.11,13.68,2.13)
    box(d.lip,x,263.51,-15.14,83,1.07,6.88)
    for(const s of sides) {
      t.beam(brass,[x+39*s,255.16,-15.13],[x+42*s,276.15,-9.9],2.72,2.36)
    }
  }
  box(porcelain,0,278.61,-12.76,274,4.17,13.12,.61)
}

// Sealed freight interface on the +X side. The insulating shutters sit
// behind a dock seal and a telescoping shoe. The drive between the two
// ports is exposed; its car stops below the sorting level at the left.
export function freight(d: Yard) {
  const {mid, fine, box, t}=d
  const sill = -54
  for (const s of sides) {
    const x = s*93
    // The shutter halves meet at the inner gasket. Their rails plug
    // into the crown beam; start with the broad interlock at distance.
    const p:[number,number,number,number,number]=[x,13,149,132,15]
    jamb(d,p,-32.22,26.15,9.54,s<0?porcelain:marine)
    for (const k of sides) {
      const a=x+k*32.58
      box(k*s<0?d.lip:d.spine,a,13,-29.17,63.74,113,6.03)
      strip(d,k===s?brass:marine,a,27,-26.1,62.89,9.62)
      if(!mid)continue
      const q=x+k*67.61
      box(weld,q,12,-5.52,4.38,90,3.84)
      for(let i=0;i<5;i++){
        const y=i*17.6-24
        slab(d,[a,y,57.7,14.9,3.8],-26.56,-24.9,i===3?brass:rib,.68)
        strip(d,i===3?d.feature:shade,a,y,-24.8,47.43,9.61)
        if (fine&&i!==3) {
          for(let j=-2;j<=2;j++)box(weld,a+j*8.82,y,-24.41,1.61,9.26,1.36)
        }
      }
      for(let j=-1;j<2;j++) {
        const y=12+j*33.52
        box(ink,q,y,-2.86,5.2,13.4,2.46)
        strip(d,j?running:ice,q,y,-1.54,2.73,9.98)
        if(!fine)continue
        for(const h of sides) {
          t.pipe(zinc,[q,y+h*5.58,-1.8],[q,y+h*5.58,-.94],.54,8)
        }
      }
      t.pipe(zinc,[x+k*6.19,-31,-24.4],[x+k*6.19,51,-24.4],1.33,fine?14:7)
    }
    // Ice apron under the shoe is kept well behind the flight limit.
    box(weld,x,sill,-16.68,158,11.16,32)
    strip(d,brass,x,sill,-.56,110,5.84)
    if(mid)for(let i=-3;i<=3;i++) {
      const q=x+i*15.7
      box(shade,q,sill+5.62,-13.19,11.13,1.31,24.6,.28)
      box(zinc,q,sill+6.17,-12.93,5.43,.67,23.32)
    }
    box(shade,x,94,-22,154,24.6,21)
    strip(d,ice,x-32*s,92,-11.47,49,2.85)
    d.g.lamp([x,76.4,-5.36],running[0],4.11,1.49)
    strip(d,running,x,76.4,-6,94,2.51)
    if(mid) {
      legend(d,s<0?'C 07':'C 08',x+18*s,94,-11.42,46.72,15.2,porcelain)
      for(const k of sides) screen(d,x+64*k,94,-11.47,18,12.69)
      box(d.lip,x,107.68,-15,156.15,3.45,22.18)
      for(const k of sides)t.beam(weld,[x+k*58,104,-5.77],[x+k*58,113,-27],3.7,4.97)
    }
  }
  // Twin polished slideways carry the control cage. The drum and
  // counterweight run between, clear of both incoming container locks.
  box(ink,0,21,-20.45,28.12,188,24)
  box(brass,0,19,-9,13.28,171,7.63)
  box(porcelain,0,-7,-6.73,27.91,33.42,12.46)
  strip(d,d.glass,0,-4,-.41,24.53,9.92)
  if(!mid)return
  box(shade,0,102,-9,26.63,7.48,5.47)
  for (const s of sides) {
    const x=s*10.36
    for(const [lo,hi] of [[-69,-23.1],[9,101.17]]) {
      t.pipe(zinc,[x,lo,-6.77],[x,hi,-6.77],1.63,fine?12:7)
      t.pipe(marine,[x,lo,-6.77],[x,lo+4.28,-6.77],2.74,9)
    }
    box(rib,x,-6.26,-.54,1.19,17.83,.58)
  }
  t.turn(weld,[0,100,-17],[[0,0],[0,8.5],[13.2,8.5],[13.2,0]],fine?20:12,[Z,X,Y])
  t.pipe(brass,[0,100,-4.24],[0,100,-2.61],5.62,12)
  strip(d,running,0,-15.92,-.41,17.7,1.99)
}
