import { lamp, legend, rooms, slab, weld } from '../../../citykit/fabric/armour'
import type { V } from '../../../vessel/geometry'
import { sweep } from '../../terminal/profiles'
import { type Yard, ink, mix, rib, sides, zinc } from '../works'
import { brass, ice, marine, porcelain, running, shade, strip } from './stock'

// Windward parcel railway. The first columns sit on the stations of
// the diagonal transfer truss above. Behind these, the bays and sidings
// tighten towards the secure belts feeding the customs settlement.
export function sortation(d: Yard) {
  const { mid, fine, box, t } = d
  box(d.spine,0,120,-7.57,1421,7.12,13.87)
  box(porcelain,0,151,-7.36,1420,7.53,13.92)
  strip(d,brass,-342,150.71,-.31,708,3.82)
  const piers=[-704,-591,-428,-265,-102,61,267.5,402,536.5,704]
  if (mid) {
    // A straight continuous rail behind the projecting knees.
    for(const z of [-5.22,-10.73]) {
      box(ink,0,123.89,z,1398,1.17,1.58)
      box(zinc,0,124.41,z,1396,.45,1.93)
    }
  }
  for (let i=1;i<piers.length;i++) {
    const a=piers[i-1], b=piers[i], x=(a+b)/2, w=b-a-28
    const live=i===3||i===4||i===8
    const mode=i<5?ice:running
    strip(d,live?mode:d.dim,x,144.51,-14.21,w*.815,2.88)
    if (live) d.g.lamp([x,145.71,-1.98],mode[0],3.24,1.12)
    if (mid) {
      box(rib,x,144.2,-11.18,w,3.18,7.96)
      box(mode,x,144.77,-6.76,w*.798,1.76,1.03)
      box(weld,x,146.67,-9.71,w*.912,1.55,12.32)
      for (const s of sides) {
        t.beam(d.lip,[x+s*.424*w,145.86,-4.68],[x+s*.424*w,147.87,-12.68],1.46,1.56)
      }
    }
    if (live) {
      // Carriage below its own dispatch number. Each shutter is
      // independently sealed and bars lock it to the bogie cradle.
      const body=w*.732, y=134.17
      if(mid)slab(d,[x,y,body,12.61,2.71],-13.65,-4.92,i===8?porcelain:marine,.49)
      else box(i===8?porcelain:marine,x,132.81,-9.29,body,15.33,8.74)
      box(rib,x,mid?126.29:124.82,-8.16,body-9.21,3.48,7.427)
      strip(d,lamp,x-11,138.27,-4.85,body*.614,1.404)
      if (!mid) continue
      for (let j=-1;j<=1;j++) {
        const u=x+j*body*.315
        slab(d,[u,y-.66,body*.274,7.62,1.12],-5.29,-4.49,j?d.spine:brass,.23)
        strip(d,ink,u,y-.67,-4.43,body*.21,2.84)
        if(fine) {
          for (let k=-3;k<=3;k++) box(zinc,u+k*body*.031,y-.67,-4.36,.41,3.63,.51)
        }
      }
    } else if (mid) {
      // Stacked sorting belts at the feeder end. The backs of the
      // stops remain clear so cars have a continuous swept volume.
      for (const s of sides) {
        const u=x+w*.231*s
        if (i<3) {
          if(fine)rooms(d,u,134.51,-13.43,w*.372,8.21,i,false)
          else {
            box(marine,u,134.51,-14.49,w*.372,8.21,1.81)
            strip(d,d.sheen,u,134.51,-13.49,w*.35,5.16)
          }
        } else {
          slab(d,[u,133.88,w*.419,13.18,2.68],-15.51,-14.21,d.spine)
          for(let j=-1;j<=1;j++)strip(d,j===0?d.dim:ink,u,133.51+3.77*j,-14.09,w*.37,1.88)
        }
      }
    }
  }
  for(const [i,x] of piers.entries()){
    box(i===5?brass:porcelain,x,135,-2.1,10.11,41.16,3.76)
    if(!mid)continue
    // Knees cant out in front of the line, clear of the railcars.
    for(const s of sides) {
      if(Math.abs(x)>690&&x*s>0)continue
      const a: V=[x+2.61*s,132,-2.17], b: V=[x+16.7*s,149,-2.17]
      t.beam(weld,a,b,4.7,3.41)
      if(fine){
        const lower=mix(a,b,.044), upper=mix(a,b,.956)
        lower[2]=upper[2]=-.59
        t.beam(zinc,lower,upper,1.77,.664)
      }
    }
    box(shade,x,131,-.99,6.77,19.67,1.727)
    strip(d,i%2?ice:running,x,132,-.078,3.16,10.35)
  }
  if(mid)legend(d,'PARCEL',142,151,-.28,58,5.14,marine)
}

// The roof light belongs to the inclined sorting chutes, with the
// air intakes on the colder side of the ridge. The installed peak is
// below y351. It sheds water into the sunk alley beside the filters.
export function relief(d: Yard) {
  const { mid, fine, box, t }=d
  // Measured rafter stations: x, ridge z, two runs, crown y.
  const rows=[
    [881,-811,15,21,342.4], [932,-809,38,47,346.1],
    [1002,-804,58,66,349.4], [1063,-800,60,62,349.4],
    [1140,-794,31,39,345.2], [1186,-790,14,17,342.4],
  ]
  const frame=rows.map(([x,z,a,b,h]): V[] => [
    [x,332.21,z-a],[x,337.22,z-a],[x,340.16,z-a+4.2],[x,h,z-4],
    [x,h,z+4],[x,340.16,z+b-4.2],[x,337.22,z+b],[x,332.21,z+b],
  ])
  sweep(d.g,frame,[shade,porcelain,marine,brass,d.sheen,porcelain,shade,ink],rib)
  for (const [x,z] of [[876,-811],[1191,-790]]) {
    box(ink,x,335.48,z,19.77,6.84,74.31)
    box(d.lip,x,339.88,z,16.84,3.77,61.86)
    if(mid) {
      for(let i=-2;i<=2;i++) box(rib,x,341.84,z+i*10.7,13.41,.88,6.31)
      for(const s of sides)box(ice,x,341.92,z+28.64*s,9.66,.75,2.83)
    }
  }
  for (let i=1;i<frame.length;i++) {
    const p=frame[i-1], q=frame[i]
    const count=fine?12:mid?4:1
    for (const j of [2,4]) {
      const a=p[j],b=p[j+1],c=q[j],e=q[j+1]
      for(let k=0;k<count;k++){
        const u=k/count, v=(k+1)/count
        // Work on the two real triangles of the pitched glass, so the
        // steps of each slat stay in contact even on a twisted panel.
        const start=mix(a,c,u), middle=mix(a,e,u), end=mix(b,e,u)
        const r=k===0?1.295:j===2?.68:.29, h=k===0?.725:.405
        const rails=k?[start,middle,end]:[middle,end]
        const rings=rails.map(([x,y,z]):V[]=>[
          [x-r,y-h,z],[x+r,y-h,z],[x+r,y+h,z],[x-r,y+h,z],
        ])
        sweep(d.g,rings,[ink,weld,k===0?porcelain:j===2?d.lip:zinc,d.lip],rib)
        if (j===4 && mid) {
          const next=mix(b,e,v)
          if(k%2===0)t.beam(ice,mix(end,next,.18),mix(end,next,.8),.79,.99)
        }
      }
    }
    t.beam(brass,mix(p[3],p[4],.5),mix(q[3],q[4],.5),1.75,6.33)
  }
  if (!mid) return
  // Check hatches in the gutter along the north edge, braced against
  // the retaining return, outside the translucent envelope.
  for(let i=0;i<5;i++){
    const x=924+55*i
    box(rib,x,334.7,-867.47,48,4.57,9.48,.58)
    box(marine,x,337.26,-867.47,43.64,1.12,8.56)
    if(fine)for(let j=-3;j<=3;j++)box(weld,x+5.77*j,337.86,-867.47,.84,.63,8.61)
  }
}
