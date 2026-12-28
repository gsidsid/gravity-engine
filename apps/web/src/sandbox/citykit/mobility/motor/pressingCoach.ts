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

// The exterior skirt meets the fixed door frame at a different width
// than the upright. A rubber rebate runs unbroken under the metal lip.
export function cheekRail(b:Car,s:number,q:number,forward:number){
  const rear=q<0,post=rear?Math.min(1.523,-forward-.067):1.592
  const x=rear?.959:.997
  upright(b,s,[
    [.863,.046,.142,.021,1.018,q*post],
    [1.026,.058,.129,.023,1.038,q*(post+.059)],
    [1.123,.054,.103,.022,rear?.962:1.021,q*(post+.051)],
    [1.359,.058,.083,.021,x,q*(post+.036)],
    [2.037,.063,.065,.022,.944,q*(post-.021)],
    [2.311,.106,.083,.029,.922,q*(post-.051)],
  ])
  const end=post+.051
  const rows=[
    [.903,.892,1.093,1.04],[.961,.877,1.189,1.061],
    [1.068,.87,1.251,1.067],[end-.209,.881,1.274,1.068],
    [end-.061,.925,1.241,1.064],[end,.994,1.174,1.053],
  ].map(([u,l,h,w])=>{
    const p=(d:number,y:number):V=>[s*(w-d),y,q*u]
    const belt=l+.611*(h-l)
    const row=[p(.156,l+.021),p(.03,l),p(.006,l+.017),p(0,belt-.019),
      p(.008,belt-.011),p(.009,belt+.006),p(0,belt+.014),
      p(.006,h-.019),p(.026,h-.003),p(.132,h)]
    row.push(row[0])
    return row
  })
  press(b,b.ink,rows,-s*q,0,3)
  press(b,seal,rows,-s*q,3,5)
  press(b,steel,rows,-s*q,5,6)
  press(b,b.ink,rows,-s*q,6)
  for(const i of [0,rows.length-1]){
    const row=rows[i],y=.5*(row[1][1]+row[9][1])
    for(let j=1;j<row.length;j++)b.t.face([[s*.972,y,row[0][2]],row[j-1],row[j]],iron,[0,0,i?q:-q])
  }
}
