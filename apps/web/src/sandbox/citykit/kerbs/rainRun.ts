import type { Works } from '../../port/kit'
import { finish } from '../../frontage/stock'
import type { Plan } from '../../frontage/inlay'
import type { GroundLot } from '../access/routes'
import { course } from '../../urban/pavement/finish'
import type { Lines } from '../../urban/pavement/lines'
import { mix, palette, way, type Paint } from '../../urban/pavement/surface'
import { basket, jointBox, tread, washings } from './rainChannel'

export type Outlet={dx:number,dz:number,x:number,key:number}
const heel=way+.129

// Site the branch under a real frontage on the first rank. Keep the
// old collector beside parking access, intersecting approaches and the
// flush luminaires on the other side of the curb.
export function rainRun(g:Works,d:Lines,p:Paint,lots:readonly GroundLot[],
  banks:Outlet[],dx:number,dz:number,x:number,street:number,seed:number){
  // Only the inward-running shoulder has the stop-and-brake scouring
  // and the receiving basket. The opposite side keeps a normal outlet.
  if(p!==palette('alpine')||street<11||dx*dz>0||x<47||banks.some(b=>b.dx===dx))return false
  const period=seed&2?27.8:38.9
  const guide=22.9+.719
  if(Math.abs(x-guide-period*Math.round((x-guide)/period))<1.481)return false
  for(const lot of lots){
    const side=dx*lot.x,edge=dz*lot.z-lot.v
    if(!lot.paths||lot.u<26||lot.v<15||side<32||Math.abs(edge-street)>.22||
       Math.abs(x-side)>lot.u-11)continue
    for(const gate of lot.paths){
      if(gate.kind!=='walk'||gate.source!=='door'||gate.half<1.3||gate.steps.length!==2)continue
      const [[startX,startZ],[nextX,nextZ]]=gate.steps
      const door=dx*startX,sill=dz*startZ,span=Math.abs(x-door)
      if(startX!==nextX||dz*nextZ>sill-3.6||Math.abs(sill-edge)>.07||span<4.1||span>18)continue
      const q=Math.sign(door-x)
      if(lots.some(other=>other.paths?.some(o=>o!==gate&&o.steps.some(([a,b])=>
        b*dz>=way-.01&&b*dz<street+.4&&
        a*dx>Math.min(door,x)-10-o.half&&a*dx<Math.max(door,x)+10+o.half))))continue

      const key=Math.imul(gate.address^seed,0x45d9f3b)>>>0
      banks.push({dx,dz,x,key})
      const seam=heel+(street-heel)*.57
      const cover=x-q*(3.38+.097*(key%5))
      const shade=mix(p.seam,p.walk,.36)
      // Old retaining joints run to the longitudinal service rail.
      // The smaller replacement panel stops at the inspection box.
      const joint=(a:number,low:number,hi:number,w:number)=>{
        d.stroke([a,low],[a,hi],w,shade,finish.nonslip)
      }
      const footing=heel+.519
      joint(cover,footing,seam-.185,.037)
      joint(cover,seam+.176,street-.224,.031)
      joint(x-q*7.843,footing,seam-.043,.024)
      joint(x+q*1.846,footing,seam-.043,.032)
      joint(x-q*1.151,seam+.026,street-.211,.025)
      const slab=mix(p.walk,p.paver,.462)
      const a=cover-q*.641,b=cover+q*.641
      d.cut([[a,footing],[b,footing],[b,seam-.27],[a,seam-.27]],slab,finish.nonslip)
      for(const u of [a,b])joint(u,footing,seam-.27,.026)
      d.stroke([a,footing],[b,footing],.071,p.shade,finish.nonslip)
      // Return an old saw cut and two pale wash lines to the branch,
      // without drawing through the exposed grate or its lifting keys.
      const z=heel+.843
      const dirt=mix(p.paver,0x4b564e,.68)
      d.cut([[x-q*.586,footing],[x+q*.486,footing],[x+q*.356,z],
        [x-q*.212,z+.17]],dirt,finish.nonslip)
      d.cut([[x-q*.474,z],[x-q*.26,z+.03],[x-q*1.029,z+.832]],
        mix(slab,dirt,.44),finish.nonslip)
      d.stroke([x-q*.901,z+.081],[x-q*1.142,z+1.394],.039,shade,finish.nonslip)
      d.stroke([x-q*1.142,z+1.394],[x-q*.728,z+1.872],.032,shade,finish.nonslip)
      // Shoe wear at each jamb follows the landing. The uninterrupted
      // middle stays at the normal walking finish, not a raised step.
      for(const s of [-1,1]){
        const t=door+s*(gate.half-.033)
        joint(t,sill-2.664,sill-.12,.044)
        const foot=t-s*.223
        d.cut([[t,sill-.549],[foot,sill-.551],[foot-s*.09,sill-1.251],[t,sill-1.863]],
          mix(p.walk,p.paver,.613),finish.nonslip)
        d.stroke([foot,sill-.526],[foot-s*.04,sill-.806],.069,mix(p.walk,p.trim,.247),finish.nonslip)
        d.stroke([t+s*.347,sill-.163],[t+s*2.943,sill-.163],.122,p.shade,finish.nonslip)
      }
      tread(g,d,dx,dz,door,sill-.31,gate.half)
      jointBox(g,d,dx,dz,cover,seam)
      washings(g,dx,dz,x,key)
      return true
    }
  }
  return false
}

export function rainRoad(g:Works,d:Lines,p:Paint,{dx,dz,x,key}:Outlet){
  const s=dx*dz,h=(key&1)?1:-1
  const at=(a:number,z:number):Plan=>[x+a*h,s*z]
  const tint=mix(p.track,p.shade,.38),seal=mix(p.seam,0x131715,.61)
  // A local repair where the sump was last extracted. Worn rubber on
  // the incoming shoulder, black compound in two saw kerfs. Preserve
  // the paint stripe and the full rolling plane of both wheel tracks.
  const foot=(a:number,b:number,u:number,v:number,w:number)=>
    d.stroke(at(a,b),at(u,v),w,seal,course.traffic)
  const step=1.389+.083*((key>>>7)%6)
  d.cut([at(-step,5.457),at(-step,4.689),at(.702,4.689),at(1.176,5.163),at(1.176,5.457)],tint,course.traffic)
  foot(-step,5.456,-step,4.675,.046)
  foot(-step,4.689,.711,4.689,.052)
  foot(.694,4.681,1.181,5.168,.047)
  foot(1.176,5.153,1.176,5.456,.041)
  d.cut([at(.701,4.743),at(.417,4.736),at(.736,4.937),at(.842,4.893)],
    mix(tint,p.trim,.183),course.traffic)
  // A tapered outer tyre mark. The fan of silt stops at the shoulder
  // without obliterating the traffic stripe.
  const tyre=3.199
  d.cut([at(-5.962,tyre-.117),at(-3.212,tyre-.069),at(-1.451,tyre+.15),at(-2.596,tyre+.202)],
    mix(p.asphalt,p.seam,.616),course.polish)
  foot(-3.313,3.898,-2.41,4.275,.031)
  foot(-2.41,4.275,-2.128,4.327,.024)
  foot(-2.128,4.327,-1.731,5.001,.037)
  d.cut([at(.628,5.693),at(3.628,5.68),at(.623,5.847)],mix(tint,p.trim,.196),course.traffic)
  for(const t of [-1,1]){
    const sh=(a:number,z:number)=>at(a*t,z)
    d.stroke(sh(.726,5.77),sh(.726,6.07),.021,seal,finish.drainage)
    d.stroke(sh(.782,5.827),sh(.782,6.07),.056,p.shade,finish.extrusion)
  }
  basket(g,d,dx,dz,x,key)
}
