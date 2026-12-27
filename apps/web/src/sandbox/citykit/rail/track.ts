// Portable 600 mm works railway. Every section ends on an unchamfered
// cut plane. The club foot, web and radiused head are one continuous skin.
import { type Axes, type Coating, type V, Y, cross, sub, mul } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import type { CitySocket } from '../asset.ts'
import { pair, type Yard } from '../mobility/coachwork.ts'
import { at, cast, gun, nickel, shade, steel, top } from '../mobility/machining.ts'
import { ash, scale, tar } from '../mobility/fleet.ts'
import { chip, fretting, rand } from '../mobility/yardwear.ts'

export const railX=.321, railY=.192, drawY=railY+.38
export const freight=3.12, hand=2.36, balance=3.72, stop=2.68, turnout=8.8, siding=1.76
export const blacking=metal.grit(0x292725), redLead=metal.grit(0x783f31)
export const darkRust=metal.grit(0x4e3931), rust=metal.grit(0x754936)
export const zinc=metal.satin(0x798584), bright=metal.turned(0xb4afa0)
export const fire=metal.enamel(0xc65b32), brass=metal.satin(0xb5935d)
export const sand=metal.ceramic(0xbdb599), safety=metal.amber(0xd48e34)
export const rime=metal.grit(0xabb7bc), ballast=metal.grit(0x656262)

export function railEnds(length:number,x=0,ends:readonly number[]=pair,stem=''):CitySocket[] {
  return ends.flatMap(dir=>pair.map((s):CitySocket=>({
    name:stem+(dir<0?'entry-':'exit-')+(s<0?'left':'right'),
    at:[x+railX*s,railY,dir*length/2],normal:[0,0,dir],
  })))
}
export function carriage(length:number):CitySocket[] {
  return [...railEnds(length),...pair.map((s):CitySocket=>({
    name:s<0?'draw-rear':'draw-front',at:[0,drawY,s*length/2],normal:[0,0,s],
  }))]
}

// Profile stations give world x,z, heading from +Z, and horizontal scale.
// The scaling lets the same die close down into a tapered point blade.
export type Station=[x:number,z:number,yaw?:number,width?:number]
export function running(a:Yard,path:Station[],base=.096,head=railY) {
  const {g,fine,ice,dust}=a
  const stock=ice?cast:dust?darkRust:scale
  const layers:[number,number,Coating][] = fine ? [
    [0,.046,stock],[.086,.046,darkRust],[.166,.013,stock],[.206,.0075,stock],
    [.668,.0075,stock],[.728,.019,steel],[.771,.021,steel],
    [.935,.021,nickel],[.985,.019,bright],[1,.014,bright],
  ] : [[0,.038,stock],[.142,.038,stock],[.237,.009,stock],
    [.693,.009,stock],[.754,.021,steel],[1,.021,nickel]]
  const row=([x,z,yaw=0,width=1]:Station)=>{
    const n:V=[Math.sin(yaw),0,Math.cos(yaw)]
    const section=layers.map(([k,w])=>pair.map((s):V=>
      [x+s*width*w*n[2],base+k*(head-base),z-s*width*w*n[0]]))
    return {n,section}
  }
  function endcap({n,section}:ReturnType<typeof row>,s:number) {
    for(let i=1;i<section.length;i++){
      const [u,v]=section[i-1],[l,r]=section[i]
      g.face([u,v,r,l],i+1===section.length?nickel:stock,mul(n,s))
    }
  }
  let prev=row(path[0])
  endcap(prev,-1)
  for(let i=1;i<path.length;i++) {
    const next=row(path[i]), src=prev.section, dst=next.section
    const last=src.length-1
    g.face([src[0][0],src[0][1],dst[0][1],dst[0][0]],shade,[0,-1,0])
    g.face([src[last][0],src[last][1],dst[last][1],dst[last][0]],bright,Y)
    for(let j=0;j<last;j++)for(let k=0;k<2;k++){
      const p=src[j][k],q=src[j+1][k],v=dst[j][k]
      g.face([p,q,dst[j+1][k],v],layers[j][2],mul(cross(sub(q,p),sub(v,p)),2*k-1))
    }
    prev=next
  }
  endcap(prev,1)
}

// A six-flat nut with its flared washer and exposed stud end. Used by the
// dozen on chairs, solebars and lever frames, so keep small hardware light.
export function dog(a:Yard,p:V,b:Axes,r:number,m:Coating=steel) {
  if(!a.fine)return
  const {g}=a
  g.turn(m,p,[[-.22*r,1.2*r],[.18*r,1.25*r],[.23*r,.982*r],[.832*r,.915*r],
    [.91*r,.809*r],[.91*r,0]],6,b,0,Math.PI*2,true)
  g.band(nickel,p,.84*r,1.046*r,.527*r,0,0,7,b)
}

export function seatRail(a:Yard,x:number,z:number,yaw=0,level=.096) {
  const {g,fine,ice,dust}=a
  const n:V=[Math.sin(yaw),0,Math.cos(yaw)]
  const b:Axes=[Y,[n[2],0,-n[0]],mul(n,-1)]
  const p:V=[x,level,z]
  g.box(ice?shade:dust?darkRust:gun,at(p,b,0,0,-.008),[.016,.233,.148],fine?.002:0,b)
  if(!fine)return
  for(const s of pair) {
    const q=(u:number,v:number,h:number)=>at(p,b,s*u,v,h)
    g.box(dust?scale:steel,q(.068,0,.006),[.016,.074,.064],.003,b)
    g.box(ice?zinc:cast,q(.044,0,.013),[.012,.032,.051],.002,b)
    dog(a,q(.078,0,.014),b,.0125,dust?rust:nickel)
  }
}

// Long sleepers also carry the throw frame, crossing and check rails. The
// gap under the ice cradle is a duct for return glycol. On dry runs a
// separate web is clamped onto each lightweight portable sleeper.
export function sleeper(a:Yard,x:number,z:number,width:number,seed:number) {
  const {g,fine,ice,dust}=a
  const roll=rand(seed)
  if(ice) {
    for(const s of pair)
      g.box(tar,[x,.018,z+.062*s],[width-.052,.036,.058],fine?.006:0)
    g.loft(ballast,[[-width*.5,.016,.071,.008,0],[-width*.5+.059,.025,.09,.012],
      [width*.5-.059,.025,.09,.012],[width*.5,.016,.071,.008]],[x,.055,z])
    if(fine)for(const s of pair) {
      g.box(rime,[x+s*(width*.5-.05),.075,z],[.062,.015,.144],.004)
      chip(a,[x+s*(width*.5-.05),.0825,z],top,.05,.087,seed+s)
    }
  } else if(dust) {
    g.box(scale,[x,.066,z],[width,.028,.166],fine?.004:0)
    for(const s of pair){
      g.box(s===1?darkRust:scale,[x,.027,z+.059*s],[width-.014,.054,.028],fine?.003:0)
      if(fine)g.box(nickel,[x+s*(width*.5-.048),.038,z],[.028,.071,.172],.003)
    }
  } else {
    const m=roll()<.43?metal.grit(0x51433a):metal.grit(0x493d35)
    g.box(m,[x,.04,z],[width,.08,.184],fine?.009:.002)
    if(fine) {
      for(let k=0;k<5;k++) {
        const w=.056+roll()*.113
        chip(a,[x+(roll()-.5)*(width-.23),.08,z+(roll()-.5)*.13],top,w,.01+.008*roll(),seed+k)
      }
      for(const s of pair){
        const u=x+s*(width*.5-.041)
        g.box(roll()<.5?darkRust:ash,[u,.043,z],[.021,.085,.19],.002)
        fretting(a,[u,.0855,z],top,.016,.009,2,seed+s)
      }
    }
  }
}

export function panel(a:Yard,length:number,count:number) {
  for(let i=0;i<count;i++){
    const z=length*((i+.5)/count-.5)
    sleeper(a,0,z,a.ice?1.158:a.dust?1.076:1.117,300+i)
    for(const s of pair)seatRail(a,s*railX,z)
  }
  for(const s of pair)running(a,[[s*railX,-length*.5],[s*railX,length*.5]])
}

