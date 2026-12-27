import { core, web } from '../../headhouses/section'
import { tile } from '../../port/kit'
import { label } from '../../port/legends'
import { metal } from '../../port/metalwork'
import { type V, Y, add } from '../../vessel/geometry'
import { foil, surface } from '../terminal/profiles'
import { type Wing, sides, hall, entry, rail, glow, zinc, bronze, alloy, lining } from './shop'

// Counts of private landings, shared garden halls and the two projecting
// courts. Buildings with changing shifts have more sheltered arrivals.
// A quiet terrace has deep end flats and a much shorter main gallery.
const courts = [
  {floors:3, span:51, left:48, right:63, depth:31, cornice:9},
  {floors:4, span:78, left:52, right:39, depth:23, cornice:12},
  {floors:5, span:49, left:99, right:90, depth:38, cornice:14},
  {floors:2, span:64, left:39, right:38, depth:25, cornice:8},
  {floors:3, span:53, left:25, right:29, depth:17, cornice:11},
  {floors:3, span:45, left:31, right:36, depth:22, cornice:12},
]

// The colonnade lifts the first row of dwellings clear of the approach.
// Gallery floors are split from the sill, allowing a genuine dark return
// behind the freestanding balcony rail or winter glazing.
function loggia(b:Wing,x:number,w:number,back:number,front:number,top:number,count:number){
  const {g,cold,dry,frame,flank,shell,detail,oxide}=b
  const mid=(front+back)*.5,d=(front-back)*.5
  const posts=Math.max(3,Math.ceil(2*(w-9)/36))
  const step=(top-9)/count
  hall(b,x,mid-5,w-6,d-3,0,10.3,frame,tile.glazing)
  for(let i=0;i<count;i++) {
    const drop=(2.2+i)*(dry?1.8:cold?.64:1.21)
    const ledge=front-drop
    const y=9+step*i
    hall(b,x,(ledge+back-6)*.5,w-5,(ledge-back-6)*.5,y+.48,y+step+.6,flank,tile.offices)
    if(!detail){
      core(g,x,ledge-3,[
        [y,w-4,6,2.4,frame],[y+.76,w,6.6,2.51,oxide],[y+1.51,w-.3,6.61,2.38,shell],
      ])
      if(cold) {
        const a=x-w+6,c=x+w-6,z=ledge+1.87
        surface(g,b.glass,[a,y+1.25,z],[c,y+1.25,z],[c,y+step,z-1],[a,y+step,z-1],[0,0,1])
      } else {
        g.g.beam(i%2===0?b.glass:flank,[x-w+4,y+2.01,ledge+2.7],[x+w-4,y+2.01,ledge+2.7],1.17,.37)
      }
    }else{
      const n=Math.ceil((w-8)*2/9)
      for(let j=0;j<=n;j++){
        const px=x+(w-8)*(2*j/n-1)
        const high=i===count-1?y+step-1:y+step+.18
        g.g.beam(frame,[px,y+1.42,ledge+2.2],[px,high,ledge+(cold?1.4:-2.3)],.44,.62)
        if(j<n)g.g.beam(b.light,[px+.23,y+1.19,ledge+3.64],[px+3.21,y+1.19,ledge+3.64],.23,.18)
      }
      if(!cold)g.g.beam(alloy,[x-w+4,y+2.59,ledge+2.7],[x+w-4,y+2.59,ledge+2.7],.16,.46)
    }
  }
  if(!detail) {
    core(g,x,mid,[
      [top-1,w-4,d-3,4,frame],[top+1,w+1.3,d+4,5,shell],[top+2,w,d+3,4,flank],
    ])
    for(let i=0;i<=posts;i++){
      const px=x+(w-11)*(2*i/posts-1)
      const foot=front-4
      web(g,i%3===1?oxide:frame,px,3.76,[
        [0,foot-5],[0,foot+3],[3,foot+3],[11,foot+1],[11,foot-8],
      ])
      glow(b,px,4.8,foot+2.61,.64,1.79)
      if(dry&&i%2===0)web(g,shell,px,1.86,[
        [9,foot-6],[9,foot+5],[top,foot+3],[top,foot-9],
      ])
    }
  }
}

export function housing(b:Wing) {
  const {g,site,u,v,h,shell,frame,flank,oxide,cold,dry,detail}=b
  const {floors,span,left,right,depth,cornice}=courts[site]
  const back=-v+2*depth
  const top=h-cornice
  hall(b,0,-v+depth,u-2,depth,0,top+2.4,frame,tile.offices)
  // A high winter garden catches direct sky above the back court.
  const run=site===1?u-68:site===2?u*.64:site===4?u-34:span+46
  hall(b,0,-v+depth,run,depth-3,top+1.68,h,cold?oxide:flank,tile.ribbon)
  const w=(u-span)*.5-3
  for(const k of sides)loggia(b,k*(span+w),w,back-3,k<0?left:right,top,floors)
  entry(b,0,back,label.lift)
  const z=Math.min(left,right)-14
  const y=top-13
  hall(b,0,z,span+14,9.4,y,y+9,oxide,tile.glazing,3)
  if(!detail){
    for(const k of sides){
      const x=k*(span-3)
      g.g.beam(frame,[x,5,z],[x-k*19,y+2,z],4.4,6.19)
      g.g.beam(zinc,[x,8,z+3.21],[x-k*19,y+2,z+3.21],1.28,1.74)
      web(g,flank,x,10,[[0,back-2],[0,z+9],[8,z+10],[y+2,z+8],[y+2,back-2]])
      // Wall to wall covered walk with an uninterrupted clear path down
      // its centre and the sloped return visible from the opposing rim.
      const a=k*11.1
      g.g.beam(frame,[a,8,back-2],[a,8,z+11],1.34,1.2)
      for(const p of [z-3,back+5])g.g.beam(oxide,[a,0,p],[a,8,p],1.12,1.04)
    }
    core(g,0,0,[
      [0,23,v-1,6,lining],[.13,22,v,5,flank],
    ])
    core(g,0,(z+back+9)/2,[
      [8,12,(z-back+13)/2,3,frame],[8.71,12.3,(z-back+13)/2,3,dry?shell:b.glass],
    ])
    g.g.beam(oxide,[-span,y+1.34,z+9.4],[span,y+1.34,z+9.4],1.92,.68)
    glow(b,0,y+1.28,z+9.81,16,.31)
    for(const k of sides){
      const e=k*(u-3.61)
      g.g.beam(oxide,[e,0,back-8],[e,top,back-8],3.91,7.1)
    }
  }else{
    for(const k of sides) {
      const a=k*(span-6)
      rail(b,[a,y+9,z-6],[a,y+9,z+7],false)
      g.g.beam(bronze,[k*10.7,7.73,back-.5],[k*10.7,7.73,z+9],.44,.51)
    }
    rail(b,[-span+6,y+9,z+7],[span-6,y+9,z+7])
    for(let j=0;j<12;j++){
      const p=back+3+j*(z+4-back)/11
      g.g.beam(frame,[-12.3,8.51,p],[12.3,8.51,p],.71,cold?.33:dry?1.84:.64)
    }
  }
}

const bark=metal.grit(0x655039)
const leaf=[0x496842,0x677942,0x334f36,0x7f8c53,0x49604b].map(c=>metal.grit(c))

// A pruned fruit tree trained along two wires. The boughs turn out from
// one root, terminate in clusters, then break into individually folded
// sprays as the observer approaches the conservatory.
function espalier(b:Wing,x:number,y:number,z:number,index:number) {
  const t=b.g.g
  const root:V=[x,y,z]
  const trunk=add(root,[.19,2.3,.22])
  if(!b.detail)t.pipe(bark,root,trunk,.34,7,.21)
  for(let j=0;j<4;j++){
    const right=j%2?1:-1
    const lift=j>1?3.27:1.46
    const size=j>1?2.1:3.17
    const end=add(trunk,[right*size,lift,(j>1?-1.1:1.72)*right])
    if(!b.detail) t.pipe(bark,trunk,end,.19,5,.062)
    // Layered curved fans avoid a single ball or cone for the canopy.
    const n=b.detail?11:4
    for(let k=0;k<n;k++){
      const a=Math.PI*2*k/n+.73*index+1.44*j
      const d=Math.cos(a),s=Math.sin(a)
      const r=b.detail?1.86:2.32
      const stem=b.detail?add(end,[d*.47,.39,s*.59]):end
      const tip=add(stem,[r*d,.46+.75*Math.sin(3.5*a),r*s])
      const w=b.detail?.38:1.21
      const left=add(stem,[d*.94+w*s,.89,s*.94-w*d])
      const rightEdge=add(stem,[d*.94-w*s,.46,s*.94+w*d])
      const m=leaf[(k+j+index)%leaf.length]
      t.face([stem,left,tip],m,Y)
      t.face([stem,tip,rightEdge],m,Y)
      if(b.detail)t.pipe(bark,end,stem,.058,4,.022)
    }
  }
}

// Waterworks is the only residential property supplied by the clean
// return circuit. Its reuse garden sits above four stepped villa floors.
// In the ice districts the winter house closes over the training wires.
export function orchard(b:Wing){
  const {g,u,h,frame,shell,flank,oxide,cold,detail,dry}=b
  const orchardLevel=72
  hall(b,0,-21,u-14,22,0,h,frame,tile.offices)
  entry(b,0,29,label.lift)
  hall(b,0,11,u-8,18,0,15,oxide,tile.glazing)
  for(let i=0;i<4;i++) {
    const y=14+i*14.5
    const w=120-i*4
    const z=32.5-i*4
    hall(b,0,z*.5-2,w,z*.5+3,y,y+14.71,flank,tile.ribbon,6)
    if(!detail){
      core(g,0,z-2,[
        [y,w-1,5,3,frame],[y+1.46,w+4,11,5,shell],[y+2.12,w+3,11,4,oxide],
      ])
      for(const k of sides){
        g.g.beam(oxide,[k*(w-12),y+2,z+8],[k*(w-16),y+15,z+4],2.18,2.67)
        glow(b,k*(w-22),y+1.43,z+9.13,12,.36)
      }
    }else{
      rail(b,[-w+3,y+2.12,z+8],[w-3,y+2.12,z+8])
    }
  }
  for(const k of sides){
    const x=k*(u-13)
    if(!detail){
      web(g,frame,x,17,[[0,-34],[0,29],[16,38],[48,21],[79,-12],[79,-25]])
      g.g.beam(oxide,[x,8,31],[x,43,23],5.27,7.72)
    }
  }
  if(!detail){
    core(g,0,11,[
      [orchardLevel-2,104,15,6,frame],[orchardLevel,117,23,8,shell],[orchardLevel+.68,116,22,7,flank],
    ])
    for(const k of sides) {
      const x=k*55
      core(g,x,18,[[72.46,44,5.2,2,oxide],[73.91,43,5,2,b.rib],[73.98,42,4,2,bark]])
      for(const m of sides)g.g.beam(frame,[x+m*39,72,18],[x+m*39,85,9],1.54,1.91)
    }
    const front=cold?33:dry?28:20
    foil(g,[[-120,81,-9,7,4.5],[-87,84,-16,front,6.3],[87,84,-16,front,6.3],[120,81,-9,7,4.5]],
      dry?b.rib:b.glass,oxide,frame)
    if(cold)surface(g,b.glass,[-86,72,32],[86,72,32],[86,85,32],[-86,85,32],[0,0,1])
  } else {
    rail(b,[-106,72.65,32],[106,72.65,32])
    for(const k of sides){
      const x=55*k
      for(const a of sides){
        const end=x+a*38
        g.g.beam(bronze,[end,73.83,18],[end,79.36,18],.32,.39)
      }
      for(const y of [76,78])g.g.beam(zinc,[x-38,y,18],[x+38,y,18],.063,.076)
    }
  }
  for(let i=0;i<8;i++)espalier(b,[-88,-66,-44,-22,22,44,66,88][i],73.8,18,i)
}
