import type { PortTheme } from '../../berths/reserve'
import { type Axes, type V, X, Y, Z, tau } from '../../vessel/geometry'
import { type Plate, enamel, face, insert, line, pearl, resin, steel, vertical } from './plate'
import { objective } from './product-lens'

const sight:Axes=[X,Y,Z]
const centre:V=[0,0,0]

// The return shell of the AX7 ends behind the front shoulder. Its cheek
// is missing over the relay, exposing the stepped barrel from the side.
// The two long rails carry the outer collar across the cut.
function wedge(p:Plate,theme:PortTheme){
  const {t,path,arc,cover,rim}=p
  t.loft(resin,[[-38,7.3,9.6,3.5,.5,-3],[-31,11,14.8,5.2,0,-2],
    [-20,14.4,18.4,6.2,.3],[-14,14.4,18.4,6.2,.3],[-9,12.5,15.8,5.1]])
  t.loft(steel,[[-39.3,6.1,8.8,2.9],[-37.6,7.6,10.2,3.8]], [0,.5,-3])
  t.loft(resin,[[-42.8,4.3,5.7,1.8],[-38.7,5.97,7.8,2.4]], [0,.5,-3])
  t.band(insert,[-41.8,.5,-3],-1.38,-.55,4.9,0,.27,12)
  arc(-43.21,.5,-3,3.6,0,tau,.43,1.29,.79)
  t.loft(resin,[[-32,2.6,10.6,1.9,-9.3,-1],[-21,4.8,15.3,3.6,-13.4],
    [10,4.8,14.1,3.8,-13.4],[18,2.6,8.7,1.8,-12.4]])
  t.loft(enamel,[[-30.9,1.1,8.1,.7,-12],[-19.2,1.68,11.8,1,-17.7],
    [6.2,1.68,11.8,1,-17.7],[16,1.1,8.3,.8,-13.2]])
  t.loft(steel,[[-29,2.1,8.2,1.2,10.2,-1],[-19.1,4.4,13.7,2.8,14.4],
    [5,4.4,13.7,2.8,14.4],[15,2.49,9.8,1.91,12.3]])
  t.loft(resin,[[-24,1.13,6.6,.86,16],[-17,1.95,8.6,1.21,18.5],
    [1,1.95,8.6,1.21,18.5],[4,1.03,6.5,.69,15.5]])
  for(const s of [-1,1]){
    path([[-36,-5,9*s-2],[-20,-14.4,12.5*s],[7,-14.4,12.4*s],[15,-12.3,10*s]],.69,1.14,.95)
    path([[-27,11.6,10*s],[-18,17.4,12.4*s],[5,17.4,12.4*s],[13,13.8,10.8*s]],.42,1.2,.21)
    path([[-38,1.8,-3+10*s],[-31,2,15*s-2],[-20,2,18.47*s],[-14,2,18.47*s]],.46,1.05,.74)
  }
  // Operator-side scalloped wheel and a flush, slotted optical reader.
  const disk:V=[-21,1,17]
  t.band(resin,disk,-1.1,3.57,8.1,0,.62,16,face)
  t.band(line,disk,3.42,4.19,6.75,4.71,0,16,face)
  t.band(enamel,disk,3.41,4.9,3.91,0,0,12,face)
  for(let j=0;j<12;j++){
    const a=j*tau/12,c=Math.cos(a),s=Math.sin(a)
    path([[-21+c*5.5,1+s*5.5,21.3],[-21+c*7.9,1+s*7.9,20.5]],.34,j?1:1.68,j?0:1)
  }
  cover(steel,-15,-.77,-17.6,13,14,3,2.65)
  cover(resin,-16,-.64,-19,8.77,9.81,1.97,1.88)
  rim(-16,-.64,-20.01,4.37,4.84,1.78,.39,1.13,.86)
  // Translucent tube and individually seated filter carriers.
  t.band(insert,centre,-11.3,10.65,8.45,7.07,0,18)
  for(const x of [-8.16,-1.37,5.35]){
    t.band(x<0?steel:enamel,centre,x,x+1.91,11.97,8.15,0,20)
    t.turn(x<0?insert:steel,centre,[[x+.5,7.56],[x+1.64,4.5],[x+1.9,0]],16)
    arc(x+.65,0,0,12.02,.39,2.71,.48,1.26,x<0?.18:.94)
  }
  objective(p,[10.83,0,0],sight,17.8)
  visor(p,theme)
}

// Short orders of reflected light are strokes in the field. A clear
// interval separates the optical glass from the leading edge of each ray.
function visor(p:Plate,theme:PortTheme){
  const {t,path,arc}=p
  const frost=theme==='ice',dry=theme==='badlands'
  if(frost){
    // A twin-wall insulated hood, wing clamps and one heated reveal.
    t.loft(pearl,[[-3,1.6,11.4,1,18],[5,2.4,14.8,1.8,19.8],
      [17.5,2.4,14.8,1.8,19.8],[23,1.7,10.4,1.02,17.1]])
    for(const s of [-1,1]){
      t.beam(steel,[4,19,13*s],[11,10.8,15.1*s],3.11,3.34,.46)
      path([[4.2,19.2,14.91*s],[17.5,19.2,14.91*s],[22.9,17.7,10.46*s]],.48,1.12,.61)
    }
    arc(16.3,0,0,18.51,.75,5.49,.63,1.59,.92)
  }else if(dry){
    // Deep sunshade and a slotted return below the cover.
    t.loft(resin,[[3,1.65,10,1.12,17.7],[10,2.91,13,1.94,18.1],
      [24,2.91,13,1.94,18.1],[31,1.31,9.91,.86,17.7]])
    for(let j=0;j<5;j++){
      const x=11+j*3
      t.beam(j?steel:enamel,[x-1.4,21,-10],[x+1.4,21,10],1.46,1.53)
    }
    path([[30,16.4,-10],[30,17.8,-8],[30,17.8,8],[30,16.4,10]],.54,1.46,.95)
  }else{
    // A second, offset pickup in an angular shoe above the fast rail.
    t.loft(resin,[[-7,3.2,3.2,1.8],[4,5.3,4.8,1.9],[10,4.2,4.2,1.6]],[0,14.5,-14.7])
    t.band(steel,[0,14.5,-14.7],9.6,13,4.5,3.12,0,14)
    t.pipe(insert,[9,14.5,-14.7],[12.1,14.5,-14.7],3.44,12)
    arc(13,14.5,-14.7,3.69,0,tau,.51,1.38,.76)
  }
  const count=frost?5:dry?3:4
  for(let j=0;j<count;j++){
    const u=(j+.5)/count-.5
    const tip=42.61-5.82*Math.abs(u)
    const v=(x:number,w:number):V=>[x,1.3+u*(x-18)+w,u*(x-11)*.69+w*.24]
    path([v(27.7,-.74),v(27.7,.74),v(tip,.74)],.59,1.44,j===1?.37:1)
    path([v(28,-.74),v(tip-2.13,-.74)],.42,.92,.82)
  }
}

// First light. AX7 optical relay, opened through the elbow. The large
// upward collector and the offset forward lens read at right angles even
// during a full revolution. A folded film bridges the two exposed bays.
function relay(p:Plate,theme:PortTheme){
  const {t,path,ribbon}=p
  const frost=theme==='ice',dry=theme==='badlands'
  const shaft:V=[0,0,-2.4]
  const ring=(y:number,r:number,l:number,h:number,w:number,tint:number)=>{
    const n=Math.ceil(24*(h-l)/tau)
    path(Array.from({length:n+1},(_,j):V=>{
      const a=l+(h-l)*j/n
      return [r*Math.sin(a),y,r*Math.cos(a)-2.4]
    }),w,1.13,tint)
  }
  // Dovetailed tail and the black, stepped light trap below the prism.
  t.loft(resin,[[-39.2,6.6,9.1,2.9,-4.2],[-32,11.8,12.7,5.1,-5],
    [-22.5,15.4,15.1,6.8,-2.7],[-16.7,15.4,15.1,6.8,-2.7],
    [-12,12.93,11,4.9]],centre,vertical)
  ribbon(enamel,0,-32.51,-4,26.7,3.5,23.6,4.8)
  ribbon(steel,0,-27.33,-3.76,29.7,3.68,26.5,5.68)
  t.loft(steel,[[-27,2.47,7.1,1.65,-14],[-18,5.34,14.1,3.8,-16],
    [5,5.34,14.1,3.8,-16],[11,3.4,11.1,2,-13.7]],centre,vertical)
  for(const s of [-1,1]){
    path([[9*s,-39.1,-4],[13.5*s,-32.7,-4],[15.5*s,-22.41,-4],[15.5*s,-16,-4]],
      .63,1.28,.86)
    path([[8.8*s,-24,-16.5],[12*s,-18,-20.4],[12*s,4,-20.4],[9.5*s,10,-17.1]],
      .48,1.1,.29)
  }
  // One angled half mirror held by its diagonal rails. The centre stays
  // clear. Both projected beams meet on its face and turn out of the case.
  const lo:V=[-10.5,-18.9,5.5],hi:V=[-10.5,-2,-11.4]
  t.face([lo,hi,[10.5,-2,-11.4],[10.5,-18.9,5.5]],insert,[0,1,1])
  for(const s of [-1,1]){
    t.beam(enamel,[s*10.5,-18.9,5.5],[s*10.5,-2,-11.4],2.75,2.82)
    t.beam(resin,[s*11,-17,5],[s*11,-9,11],4.3,4.26,.55)
    for(const d of [.7,1]){
      const a=s*6.39*d
      path([[a,25,-2.4],[a,-11,-2.4],[a,-11,16]],d===1?.68:.34,1.09,d)
    }
  }
  objective(p,[0,-11,10.2],face,14.75,true)
  // Three open filter seats. Edge tabs carry each seat across to the
  // exposed side of an asymmetric bearing yoke.
  const q=(r:number,y:number,a:number):V=>[r*Math.sin(a),y,r*Math.cos(a)-2.4]
  const tabs=frost?3:dry?5:4
  for(let k=0;k<tabs;k++){
    const a=(k+.5)*tau/tabs+.22
    const d=k===1?20.41:18.3
    t.beam(k===1?enamel:resin,q(13.4,-15,a),q(d,-3,a),2.7,3.29)
    t.beam(k%2?steel:resin,q(d,-4,a),q(d,26.4,a),2.8,3.39)
    path([q(14.4,-14,a),q(d+.82,-3,a),q(d+.82,25.4,a)],.42,1.11,k%2?.92:.29)
  }
  for(let j=0;j<3;j++){
    const y=2+j*7.7,r=j===2?19.14:17.75
    t.band(j===1?enamel:steel,shaft,y,y+2.5,r,13.1,0,20,vertical)
    t.turn(insert,shaft,[[y+.71,13.6],[y+.43,9.6],[y-.29,0]],16,vertical)
    ring(y+1,r+.1,.11+j,4.19+j,.52,j===1?.96:.29)
  }
  objective(p,[0,21.6,-2.4],vertical,21.6)
  if(frost){
    // An enclosed insulated carrier with three thermal bridges.
    t.loft(pearl,[[-11,4.1,7,2.3],[-2,5.4,10,3.3],[19,5.4,10,3.3],
      [27,3.8,6.8,2.3]],[-19.1,0,-3.2],vertical)
    for(const y of [-1,8.5,18.1])ribbon(enamel,-21.1,y,-3.2,9.5,2.14,16.2,2.8)
  }else if(dry){
    // A removable stack of cooling lamellae on the shadowed back.
    ribbon(resin,0,12,-20.2,20.17,26,6.7,2.8)
    for(let i=0;i<6;i++)ribbon(i===3?enamel:steel,0,1.6+i*4,-23.15,22.4,1.53,8.88,2.21)
    path([[-7,1.53,-27.61],[7,1.53,-27.61]],.55,1.23,.73)
  }else{
    // Paired wheels and geared journals on either end of the pivot.
    for(const s of [-1,1]){
      const x=s*18.5,y=-11,z=-2.7
      t.pipe(resin,[s*11,y,z],[s*21,y,z],8.31,16)
      t.band(steel,[x,y,z],s*2.7-1.6,s*2.7+1.6,7.73,4.46,0,16)
      p.arc(s*22.83,y,z,6.36,.2,5.87,.56,1.29,.76)
    }
  }
}

export function optics(p:Plate,theme:PortTheme,second:boolean){
  if(second)relay(p,theme)
  else wedge(p,theme)
}
