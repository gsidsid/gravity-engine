import type { V } from '../../../vessel/geometry'
import { type Car, seal, iron, steel } from '../../../urban/fleet/schedule'
import { black, edge } from './die'
import { press } from './pressingDie'

// Height, half-width, half-depth, corner radius and upright centre.
type Post=[number,number,number,number,number,number]
function upright(b:Car,s:number,stations:Post[],drain=false){
  const rows=stations.map(([y,w,h,r,x,z])=>{
    const p=(u:number,v:number):V=>[s*(u+x),y,v+z]
    const row=[p(-w,-h+r),p(-w+r,-h),p(w-r,-h),p(w-r*.236,-h+r*.244),
      p(w,-h+r),p(w,h-r),p(w-.228*r,h-r*.246),p(w-r,h),p(-w+r,h),p(-w,h-r)]
    if(drain)row.splice(5,0,p(w+.002,-.32*h),p(w-.004,-.32*h+.012),
      p(w-.003,-.32*h+.021),p(w+.002,-.32*h+.026))
    row.push(row[0])
    return row
  })
  if(drain){
    press(b,b.ink,rows,s,0,5)
    press(b,seal,rows,s,5,7)
    press(b,edge,rows,s,7,8)
    press(b,b.ink,rows,s,8)
  }else press(b,b.ink,rows,s)
  // Close the ends about the centre. This keeps the returns of the
  // captive drain in the cap even near the upper pillar joint.
  for(const i of [0,rows.length-1]){
    const [y,,,,x,z]=stations[i]
    for(let j=1;j<rows[i].length;j++)b.t.face([[s*x,y,z],rows[i][j-1],rows[i][j]],iron,[0,i?1:-1,0])
  }
}

export function windPost(b:Car,s:number){
  upright(b,s,[
    [.487,.056,.061,.024,.966,2.648],[.867,.067,.074,.027,.917,2.519],
    [.967,.062,.072,.029,.906,2.48],[1.32,.057,.063,.022,.876,2.367],
    [1.832,.055,.064,.024,.837,2.199],[2.11,.062,.069,.028,.815,2.108],
    [2.178,.061,.072,.025,.809,2.073],
  ],true)
  const at=(x:number,y:number,z:number):V=>[s*x,y,z]
  b.t.beam(b.ink,at(.809,2.165,2.087),at(.898,2.248,1.731),.106,.129,.019)
  // Two captive clips secure the drain to the weather strip. Both are
  // below the camera bracket or above it, clear of the driver's glass.
  if(b.fine)for(const [x,y,z] of [[.973,1.006,2.45],[.884,1.989,2.133]]){
    b.t.pipe(black,at(x-.027,y,z),at(x+.004,y,z),.022,8)
    b.t.pipe(steel,at(x,y,z),at(x+.008,y,z),.012,6)
  }
}

export function stackPost(b:Car,s:number){
  // The inboard web carries the roof. All metal under the exchange
  // cassette stays behind its dark backplate at |X| = 1.025.
  upright(b,s,[
    [.928,.079,.311,.027,1.003,-2.108],
    [1.07,.088,.358,.041,.929,-2.09],
    [1.183,.091,.366,.043,.925,-2.081],
    [1.871,.089,.302,.044,.922,-1.967],
    [2.222,.095,.254,.039,.911,-1.898],
    [2.365,.099,.155,.047,.866,-1.819],
  ])
}

// The sliding door and the two fixed body ends close against straight
// lands. A common waist channel runs above both wheel arches. Only
// its width changes around the back corner, never its mounting height.
function waistGuard(b:Car,s:number,q:number,stations:number[][],extension=false){
  const {mid,fine}=b
  const rows=stations.map(([u,x])=>{
    const p=(d:number,h:number):V=>[s*(x-d),h,q*u]
    const lower=extension?.949:.879
    const row=!mid?[p(.129,lower+.01),p(0,lower),p(0,1.043),
      p(.002,1.093),p(.13,1.111)]:
      [p(.145,lower+.019),p(.021,lower),p(.007,lower+.009),p(.005,1.019),
        p(.01,1.031),p(.008,1.039),p(0,1.045),p(0,1.078),
        p(.006,1.088),p(.015,1.095),p(.015,1.109),p(.136,1.112)]
    // Recess a stainless wear strip in the EPDM, leaving a rib of
    // rubber proud of the metal for glancing contacts at platforms.
    if(fine)row.splice(7,0,p(0,1.051),p(.003,1.055),p(.003,1.064),p(0,1.068))
    row.push(row[0])
    return row
  })
  const hand=-s*q
  if(!mid){
    press(b,b.ink,rows,hand,0,2)
    press(b,black,rows,hand,2,3)
    press(b,b.ink,rows,hand,3)
  }else{
    press(b,b.ink,rows,hand,0,3)
    press(b,seal,rows,hand,3,5)
    if(fine){
      press(b,black,rows,hand,5,8)
      press(b,steel,rows,hand,8,9)
      press(b,black,rows,hand,9,12)
    }else press(b,black,rows,hand,5,8)
    press(b,iron,rows,hand,fine?12:8,fine?13:9)
    press(b,b.ink,rows,hand,fine?13:9)
  }
  for(const i of [0,rows.length-1]){
    const row=rows[i],p:V=[s*(stations[i][1]-.084),1.058,row[0][2]]
    for(let j=1;j<row.length;j++)b.t.face([p,row[j-1],row[j]],iron,[0,0,i?q:-q])
  }
}

export function cheekRail(b:Car,s:number,q:number,forward:number){
  const rear=q<0,post=rear?Math.min(1.523,-forward-.067):1.592
  const x=rear?.959:.997
  if(b.mid)upright(b,s,[
    [.863,.046,.142,.021,1.006,q*post],
    [1.026,.058,.129,.023,1.004,q*(post+.031)],
    [1.134,.054,.103,.022,rear?.962:1.009,q*(post+.031)],
    [1.359,.058,.083,.021,x,q*(post+.031)],
    [2.037,.063,.065,.022,.944,q*(post-.021)],
    [2.311,.106,.083,.029,.922,q*(post-.051)],
  ])
  const end=rear?-forward:1.711
  const spans=[[.864,1.073],[.885,1.082],[.934,1.083],[end-.049,1.083],[end,1.077]]
  waistGuard(b,s,q,b.fine?spans:b.mid?[spans[0],spans[1],spans[3],spans[4]]:
    [[.864,1.079],[end,1.079]])
  if(rear){
    const sweep=[[-forward+.009,1.078],[1.811,1.083],[2.161,1.083],[2.327,1.056],[2.454,.998]]
    waistGuard(b,s,q,b.mid?sweep:[sweep[0],sweep[2],sweep[4]],true)
  }
}
