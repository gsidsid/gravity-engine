import type { Yard } from '../../urban/admiralty/works'
import { type V, X, Y } from '../../vessel/geometry'
import { coat, seat } from '../summits/section'
import { axis, waist, flank, shell, bone, patch, ash, pump, raw, lining, forged, copper, stain,
  ochre, lamp, yardLight, hoop, panel } from './hullStock'

const mouth={x:axis,y:waist,u:108,h:72,k:39}
export const stations=[-398,-345,-292,-239,-186]

// Bolt-on station numbers face the stop gate. Stencil gaps are retained
// between strokes so no stroke doubles back on another painted face.
function badge(d:Yard,z:number,id:number) {
  const y=-159.63
  coat(d,ash,[axis-14.2,axis+14.2,y-4.2,y+4.2,z-7.51,z-6.91],1.4)
  const bar=(p:number,q:number,b:number,t:number,m=bone)=>
    coat(d,m,[axis-q,axis-p,y+b,y+t,z-7.64,z-7.42])
  bar(-12.8,-11,-2.6,2.6,ochre)
  bar(-8.6,-7.62,-2.69,2.69)
  bar(-7.55,-4.58,1.72,2.69)
  bar(-7.55,-5.49,-.46,.46)
  hoop(d,{x:axis+.73,y,u:2.24,h:2.76,k:1.12},
    [[z-7.66,0,bone],[z-7.41,0,ash],[z-7.41,.94,patch],[z-7.66,.94,bone]])
  if(id!==4)bar(3.58,7.68,1.73,2.69)
  if(id!==1)bar(3.58,7.68,-.46,.46)
  if(id!==1&&id!==4)bar(3.58,7.68,-2.69,-1.73)
  if(id===4||id===5)bar(3.58,4.55,.53,id===4?2.69:1.66)
  if(id!==5)bar(6.71,7.68,id===1?-2.7:.53,id===4?2.69:1.66)
  if(id===2)bar(3.58,4.55,-1.66,-.53)
  else if(id!==1)bar(6.71,7.68,id===4?-2.69:-1.66,-.53)
  for(const s of flank)bar(10.3,12.7,s*1.49-.26,s*1.49+.26,patch)
  if(d.fine)for(const s of flank)for(const t of flank){
    const x=axis+s*13.1,p=y+t*2.69
    d.t.pipe(forged,[x,p,z-7.48],[x,p,z-7.88],.36,8)
  }
}

// The five transverse web frames are open straight through to the
// pressure boundary. Wide flanges tie the stringers to each frame toe.
export function frames(d:Yard) {
  for(const [i,z] of stations.entries()){
    const m=i===0?patch:i===4?pump:raw
    hoop(d,mouth,[[z-7,1.5,forged],[z-5.5,0,m],[z-2.8,0,ash],[z-2.8,2.2,raw],
      [z+2.8,2.2,ash],[z+2.8,0,m],[z+5.5,0,patch],[z+7,1.5,m],
      [z+7,11.6,forged],[z+5.6,13,ash],[z-5.6,13,raw],[z-7,11.6,m]])
    for(const s of flank){
      const x=axis+s*82.5
      // Machined access bosses flank the interior inspection trunk.
      coat(d,i%2?patch:pump,[x-7,x+7,-270,-253,z-8.1,z+8.1],3.2)
      coat(d,lining,[x-4.9,x+4.9,-265.2,-257.1,z-9.1,z+8.8],2)
      coat(d,forged,[x-3.4,x+3.4,-263.55,-258.7,z-9.5,z-8.86],1.2)
      const a=axis+s*55
      coat(d,ash,[a-12,a+12,-167.7,-158.4,z-7.42,z-4.21],1.74)
      coat(d,i===0?yardLight:lamp,[a-8.6,a+8.6,-166.1,-163.8,z-7.93,z-7.3],.67)
      if(!d.mid)continue
      for(const y of [-239,-211]){
        const u=axis+s*101.4
        coat(d,i===0?copper:patch,[u-4.8,u+4.8,y-6,y+6,z-7.74,z-6.78],1.53)
        if(d.fine)for(const j of [-1,0,1])
          coat(d,forged,[u-2.6,u+2.6,y+j*3-1,y+j*3+1,z-8.2,z-7.6],.48)
      }
    }
    if(d.mid){
      badge(d,z,i+1)
      for(const n of [-2,-1,0,1,2]){
        const x=axis+15.7*n
        seat(d,n===0?ochre:raw,[x-2.7,x+2.7,-155.5,-152.2,z-6.93,z+6.93],1.16)
      }
    }
  }

  for(const s of flank){
    const u=axis+s*106
    coat(d,pump,[u-5.2,u+5.2,-240.8,-209.2,-412,-168.5],4.1)
    const n:V=[s,0,0]
    panel(d,s<0?stain:patch,[u+5.2*s,-225,-289],Y,n,15,236,5.6,2.4,1)
    // Two hollow bays are in the jig without their diagonal tension webs.
    const foot=axis+s*91.7
    coat(d,raw,[foot-5.7,foot+5.7,-279.7,-267.3,-410,-162],3.4)
    const top=axis+s*81.1
    coat(d,forged,[top-4.9,top+4.9,-170.3,-161.8,-407.6,-160],2.2)
    const pipe=axis+s*50
    d.t.pipe(copper,[pipe,-278,-413],[pipe,-278,-160.5],5.3,d.mid?14:10)
    for(let i=0;i<4;i++){
      const z=stations[i]+26.5
      if(i!==0||s<0){
        d.t.beam(raw,[u-3.74*s,-210,z-21],[top,-168,z+21],4.15,5.51,.76)
        d.t.beam(patch,[foot,-271,z+18],[u,-235,z-18],3.71,4.21,.52)
      }
      if(s<0&&i>=2||s>0&&i===3){
        // The unfinished starboard run still exposes its pipe collars.
        const l=Math.SQRT1_2
        panel(d,i===2?patch:shell,[axis+s*88.5,-172.5,z],[l,-s*l,0],[s*l,l,0],53,52.6,5.4,2.89,.73)
      }
      if(d.mid){
        coat(d,lining,[pipe-7.2,pipe+7.2,-296.6,-279.3,z-3.8,z+3.8],2.3)
        d.t.pipe(forged,[pipe,-278,z-3.1],[pipe,-278,z+3.1],6.65,d.fine?16:12)
      }
    }
    if(!d.mid)continue
    // Split loom and a bare return on the inside of the upper stringer.
    for(const k of flank){
      const x=axis+s*(76.22+k*1.8)
      d.t.pipe(k>0?copper:lining,[x,-171.19,-406],[x,-171.19,-172],1.43,d.fine?12:8)
    }
    for(const z of stations){
      const x=axis+s*77.52
      coat(d,raw,[x-5.21,x+5.21,-173.54,-169.48,z-2.41,z+2.41],1.23)
      panel(d,stain,[u+s*7.6,-225,z],Y,n,10.2,12.21,2.7,1.04,.33)
      if(d.fine)for(const j of flank)
        d.t.pipe(forged,[u+s*8.57,-225+j*2.6,z],[u+s*9.14,-225+j*2.6,z],1.07,8)
    }
  }
  // Inner tank floor and two working gratings are installed first.
  coat(d,ash,[axis-62,axis+62,-297.8,-282.4,-408.2,-162.7],5.3)
  for(const x of [axis-23,axis+23])
    panel(d,pump,[x,-282.4,-289],X,Y,32.1,231,6.15,3.35,1.13)
  if(d.mid)for(let i=0;i<9;i++){
    const z=-392+i*25
    seat(d,i%3?patch:stain,[axis-5,axis+5,-282.9,-280.8,z-10.3,z+10.3],2)
  }
}
