import type { PortTheme } from '../../../berths/reserve'
import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { beacon, cast, intake, legend, pad, slab, weld } from '../../fabric/armour'
import { interval, type Volume } from '../plan'
import { paint } from '../sill'
import { returnWall } from '../reveal'
import { gallery } from '../lofts/fabric'
import { lights } from '../rangespan/joinery'
import type { LocalPad } from './locations'
import { threshold } from './bearings'

const stations={
  alpine:{ name:'VALLEY', hinges:[2496,2664,2832], back:-1198 },
  ice:{ name:'FJORD', hinges:[3550,3900], back:-1593 },
  badlands:{ name:'DISTRICT', hinges:[], back:0 },
}

// The older departure gallery and its metro lifts stay in place. The
// boarding hall keys into the forward wall, above the next train level.
export function hallSurvey(theme:PortTheme,pads:LocalPad[]) {
  const {x,y}=pads[1], edge=threshold[theme], n=pads[2].x-x+74
  const bounds:Volume[]=[interval(x-n,x+n,edge-85,edge,y-35,y+50)]
  const {hinges,back}=stations[theme]
  for(const q of hinges)
    bounds.push(interval(q-32,q+32,back,edge-49,y-26,y+22))
  if(theme==='badlands')bounds.push(interval(1404,1824,-720,-672,55,106))
  return bounds
}

function crossing(d:Yard,q:number,base:number,start:number,end:number) {
  const {box,mid,fine}=d
  const a=(start+end)/2,l=end-start
  // Insulated steel underframe, return trunk and a completely separate
  // clerestory. The end frames enter their host shear walls on both sides.
  box(d.spine,q,base-12.31,a,53.46,19.72,l,1.83)
  box(rib,q,base-3.54,a,42,4.8,l-1.29,.74)
  box(d.service,q,base+5.72,a,43.27,15.11,l-1.38,1.12)
  box(d.hull,q,base+15.14,a,50.17,4.74,l-.43,1.28)
  box(zinc,q,base+17.68,a,29.13,1.51,l-3,.61)
  const count=Math.max(2,Math.round(l/16))
  for(const s of sides){
    const side=returnWall(d,q+s*21.635,a,s<0?-1:1)
    lights(side,0,base+6.45,.36,l-8.4,7.63,true)
    side.box(ink,0,base+1.47,1.32,l-5.79,1.79,3.73)
    side.box(d.fire,0,base+1.42,3.22,l-14,.47,.671)
    for(let i=0;i<count;i++){
      const z=start+l*(i+.5)/count
      box(d.ice?d.lip:d.spine,q+s*24.14,base+4.36,z,5.32,20.17,2.42,mid?.32:0)
      if(mid)box(d.feature,q+s*26.82,base+7.4,z,.73,7.42,1.04)
      if(fine)for(const h of sides)
        box(cast,q+s*24.62,base-12.53+h*4.49,z,5.42,3.34,4.16,.44)
    }
  }
}

// Copper turns across the billet road and lands directly on the east
// return of the old transfer building. The white band is the public way.
// Freight moves in the lower gantry, behind the pick-up and return pipes.
function crossingEast(d:Yard) {
  const {box,t,mid,fine}=d
  const x=1614,z=-696
  box(rib,x,69.21,z,418,23.74,29.94,2.21)
  box(d.spine,x,79.61,z,415,6.17,41.81,1.52)
  box(d.service,x,91.21,z,413,17.96,31.28,1.36)
  box(d.hull,x,101.87,z,414,5.2,37.11,1.48)
  box(ink,x,104.24,z,398,1.28,21.78)
  for(const s of sides) {
    t.pipe(d.lip,[1415,68.44,z+s*15.73],[1812,68.44,z+s*15.73],2.76,mid?14:7)
    if(mid)t.pipe(zinc,[1414,63.71,z+s*14.62],[1817,63.71,z+s*14.62],1.14,fine?16:8)
  }
  for(let i=0;i<8;i++){
    const a=x-171.5+i*49
    box(i===3?d.feature:cast,a,90.42,z+16.17,47.11,13.64,2.56,.78)
    lights(d,a,91,z+17.81,42.17,8.14,true)
    box(d.light,a,85.08,z+17.44,33.2,.473,.63)
    if(mid)for(const s of sides){
      box(weld,a+s*21.33,69.06,z+15.69,2.84,19.23,6.11,.67)
      if(fine)box(d.alum,a+s*21.33,71.48,z+18.98,1.23,8.69,.94)
    }
  }
}

// A passenger gallery at either side of each bridge door. View glazing
// and actual sill returns share the same metric opening in all three LODs.
function vestibule(d:Yard,p:LocalPad,index:number,face:number){
  const {x,y}=p
  const {box,mid,fine}=d
  for(const s of sides) {
    const a=x+s*42.5
    slab(d,[a,y+10.72,55.84,22.56,2.07],face-1.61,face+1.31,ink,.53)
    // The deepest insulated reveal is 1.49 m. Keep its inner sheet
    // ahead of the backing plate and leave the returns keyed into it.
    gallery(d,a,y+11.18,face+3.12,51.76,13.29,index*2+(s>0?1:0),false)
    box(d.hull,a,y+2.27,face+1.62,55.64,4.4,3.08,.31)
    box(d.service,a,y+19.87,face+1.31,55.35,3.56,2.74,.47)
    box(d.light,a,y+3.14,face+3.11,44.14,.47,.69)
    if(!mid)continue
    for(const t of sides){
      const b=a+24.27*t
      box(d.lip,b,y+11.02,face+2.51,2.54,17.25,3.72,.37)
      if(fine)box(zinc,b,y+10.14,face+4.39,.62,8.43,.43)
    }
  }
  const word=index===1 ? stations[d.theme].name : index===0 ? 'LOCAL AIR' : 'TRANSFER'
  slab(d,[x,y+26,119,8.17,1.59],face-1.25,face+2.46,rib,.67)
  legend(d,word,x,y+26,face+2.479,84,5.93,d.alum)
  if(mid)for(const s of sides)box(d.dim,x+s*52,y+26,face+2.52,6.11,2.64,.84)
}

function plant(d:Yard,p:LocalPad,edge:number,i:number) {
  const {x,y}=p, z=edge-48
  const {box,t,mid,fine}=d
  if(d.dry) {
    pad(d,x,z,112,38.1,y+31,y+37.08,5.11,cast,.97)
    for(let j=-2;j<=2;j++) {
      const a=x+j*20.8
      box(j===i?d.hull:d.spine,a,y+40.19,z,18.96,8.83,33.31,1.52)
      intake(d,a,y+40.63,z+16.51,16.3,5.67,6)
      if(mid){
        box(ink,a,y+44.61,z,14.62,.85,27.16)
        for(let k=-3;k<=3;k++)
          box(k===0?d.hull:weld,a,y+45.17,z+k*3.19,13.89,.89,1.69)
      }
    }
  } else if(d.ice) {
    // Heat exchangers draw over the passenger doors. The rear return
    // header and the blue covers stop short of the pressure access walk.
    pad(d,x,z,126.2,45,y+30.4,y+36,7.36,d.service,.84)
    for(const s of sides) {
      const a=x+s*30
      pad(d,a,z,55.38,34,y+35,y+43,4.26,d.alum,1.16)
      intake(d,a,y+39.21,z+16.74,48.11,5.46,8)
      t.pipe(d.lip,[a-23,y+43.63,z-9.4],[a+23,y+43.63,z-9.4],1.54,mid?14:7)
      if(mid)for(let j=-2;j<=2;j++)
        box(d.service,a+j*9.14,y+43.61,z+.63,7.69,2.47,23.51,.52)
    }
  } else {
    pad(d,x,z,123,42,y+30,y+35,6.49,d.hull,1.11)
    for(let j=-1;j<=1;j++) {
      const a=x+36.72*j
      pad(d,a,z,33.39,37,y+34.24,y+36.22,3.37,ink,.45)
      box(d.sheen,a,y+36.199,z,30.41,.78,31.22)
      if(mid)for(let k=-2;k<=2;k++)box(d.lip,a+k*5.92,y+36.77,z,.73,.67,31.48)
      if(fine)for(const h of sides)box(zinc,a,y+36.63,z+h*13.43,30.76,.42,.471)
    }
  }
}

export function terminal(d:Yard,pads:LocalPad[]) {
  const {x,y}=pads[1], edge=threshold[d.theme], span=2*(pads[2].x-x)+142
  const {back,hinges}=stations[d.theme]
  for(const q of hinges)crossing(d,q,y,back,edge-50)
  if(d.dry)crossingEast(d)
  pad(d,x,edge-42,span-18,80,y-34,y-16,9.61,d.spine,1.74)
  pad(d,x,edge-39,span,77,y-19,y-6,7.72,d.service,1.02)
  pad(d,x,edge-40,span-7,80,y-9,y,6,d.lip)
  pad(d,x,edge-44.25,span-12,68.5,y-.94,y+28,8.53,d.spine,1.26)
  pad(d,x,edge-43,span-1,78,y+27.2,y+32.21,9.71,d.hull,.91)
  for(const [i,p] of pads.entries()) {
    vestibule(d,p,i,edge-10)
    plant(d,p,edge,i)
    paint(d,d.dry?d.feature:d.fire,p.x,y+.023,edge-2.16,11.45,1.29)
  }
  for (const s of sides) {
    const a=x+s*(pads[2].x-x)*.5
    slab(d,[a,y+14.13,d.ice?35:21.38,31,2.13],edge-16,edge-5.71,d.service,.79)
    intake(d,a,y+17.53,edge-5.81,d.ice?27:16.3,12,8)
    beacon(d,a,y+32.12,edge-20,1.34,3.9)
  }
}
