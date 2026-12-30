import type { PortTheme } from '../../berths/reserve'
import { core, windows } from '../../headhouses/section'
import { type Works, tile } from '../../port/kit'
import { facade } from '../../port/fabrication'
import { type V, type Coating, add, sub, mul, X } from '../../vessel/geometry'
import { metal, press, milled, captive } from '../../port/metalwork'
import { label,legend } from '../../port/legends'
import { letters } from '../../frontage/sign'
import { stock } from '../terminal/profiles'

export const sides=[-1,1]
export const seal=metal.elastic(0x202527)
export const zinc=metal.satin(0x868f90)
export const alloy=metal.turned(0xa8a8a3)
export const bronze=metal.satin(0xad784d)
export const steel=metal.carbon(0x3b4044)
export const lining=metal.carbon(0x222b2f)
const down:V=[0,-1,0]

// Each institution has its own glazing, secondary enamel and wayfinding
// hue. The climate determines the primary skin, depth of weather breaks,
// closure of galleries and the way a roof deals with the local weather.
const colours=[
  [0x315864,0x91e2f2], [0x913e27,0xffa965], [0x43546b,0xffe5bb],
  [0x8e693e,0xffca75], [0x485368,0x9cd6f9], [0x40766b,0xa2e4d5],
]

function specifications(g:Works,theme:PortTheme,site:number,detail:boolean,role:number,u:number,v:number,h:number) {
  const [oxide,ink]=colours[site]
  return {g,theme,site,detail,role,u,v,h,...stock[theme],oxide:metal.enamel(oxide),ink,
    cold:theme==='ice',dry:theme==='badlands'}
}
export type Wing=ReturnType<typeof specifications>

// Work on the long axis of the service hall. Rotate all newly appended
// metadata as well as the mesh, so an audience on any side of the cut sees
// the outward face and the measured windows and lights stay registered.
export function construct(g:Works,theme:PortTheme,site:number,detail:boolean,row:readonly number[],make:(b:Wing)=>void){
  const [x,z,w,d,h,role]=row
  const eastWest=w>d
  const c=eastWest?-Math.sign(z):0
  const s=eastWest?0:-Math.sign(x)
  const t=g.g
  const start=t.pos.length, lamps=g.lamps.length, faces=g.faces.length, rings=t.rounds.length
  make(specifications(g,theme,site,detail,role,Math.max(w,d),Math.min(w,d),h))
  const point=([a,y,b]:V):V=>[x+c*a+s*b,y,z+c*b-s*a]
  const direction=([a,y,b]:V):V=>[c*a+s*b,y,c*b-s*a]
  for(let i=start;i<t.pos.length;i+=3){
    const a=t.pos[i],b=t.pos[i+2],nx=t.norm[i],nz=t.norm[i+2]
    t.pos[i]=x+c*a+s*b
    t.pos[i+2]=z+c*b-s*a
    t.norm[i]=c*nx+s*nz
    t.norm[i+2]=c*nz-s*nx
  }
  for(let j=lamps;j<g.lamps.length;j++)g.lamps[j].at=point(g.lamps[j].at)
  for(let j=faces;j<g.faces.length;j++){
    const f=g.faces[j]
    f.p=f.p.map(point)
    f.normal=direction(f.normal)
  }
  for(let j=rings;j<t.rounds.length;j++)t.rounds[j].at=point(t.rounds[j].at)
}

export function glow(b:Wing,x:number,y:number,z:number,w:number,h:number,c=b.ink){
  if(b.detail)return
  facade(b.g,tile.ice,[x,y,z],w,h,'z',1,c)
  b.g.lamp([x,y,z],c,Math.min(4.72,1.6+w*.12),-1)
}

export function idPlate(b:Wing,x:number,y:number,z:number,id:string,h:number) {
  if(!b.detail)letters(b.g,id,[x,y,z],X,down,h,b.ink,true,b.theme)
}

// Each office floor has a pocket between a projected sill and a folded
// lintel. Site-scale glazing goes to the room shader with metre coordinates.
export function hall(
  b:Wing, x:number,z:number,w:number,d:number,y:number,top:number,
  m:Coating, glass=tile.glazing, corner=5,
){
  const {g,detail}=b
  const r=Math.min(corner,w*.46,d*.37),step=Math.min(1.86,(top-y)*.14)
  if(!detail){
    core(g,x,z,[
      [y,w,d,r,b.dark],
      [y+step*.57,w,d,r,m],
      [y+step,w-.86,d-.86,r,b.frame],
      [top-step,w-.86,d-.86,r,windows(glass,tile.offices,glass,m)],
      [top-step*.57,w,d,r,b.frame],
      [top,w,d,r,m],
    ])
    return
  }
  const a=x-w+r+.86,c=x+w-r-.86
  const face=z+d-.86
  const n=Math.max(1,Math.ceil((c-a)/(glass===tile.offices?10.2:9.6)))
  for(let i=0;i<=n;i++){
    const px=a+(c-a)*i/n
    g.g.beam(i%4===0?m:b.frame,[px,y+step*.74,face+.26],[px,top-step*.74,face+.26],b.dry?1.54:.86,.32)
  }
  const levels=Math.round((top-y-2*step)/3.6)
  for(let i=2;i<levels;i+=2){
    const height=y+step+(top-y-2*step)*i/levels
    g.g.beam(b.frame,[a,height,face+.3],[c,height,face+.3],.43,b.cold?.84:1.7)
  }
}

// A folded Warren girder. The web and the two continuous chords use the
// very same stations, including all bearing plates and the last panel.
export function girder(b:Wing,a:V,end:V,rise:V,n:number,gauge:number,m:Coating){
  const {g,detail}=b
  const at=(j:number,k:number)=>add(add(a,mul(sub(end,a),j/n)),mul(rise,k))
  if(!detail){
    g.g.beam(m,a,end,gauge,gauge*1.31)
    g.g.beam(m,add(a,rise),add(end,rise),gauge,gauge*1.31)
    for(let j=0;j<n;j++)g.g.beam(b.frame,at(j,j%2),at(j+1,1-j%2),gauge*.67,gauge*.76)
    for(const j of [0,n])g.g.beam(m,at(j,0),at(j,1),gauge,gauge*.9)
  }else{
    for(let j=1;j<n;j++){
      const p=at(j,j%2)
      g.g.box(m,p,[gauge*1.72,gauge*1.47,gauge*1.52],.13*gauge)
      if(j%2===0)g.g.beam(zinc,at(j,0),at(j,1),.37*gauge,.33*gauge)
    }
  }
}

export function rail(b:Wing,a:V,end:V,endPost=true){
  if(!b.detail)return
  const t=b.g.g
  const n=Math.ceil(Math.hypot(...sub(end,a))/3.2)
  for(const y of [.11,.57,1.21]){
    const h:V=[0,y,0]
    t.beam(y===1.21?alloy:b.frame,add(a,h),add(end,h),y===.11?.26:.096,.14)
  }
  for(let i=0;i<=(endPost?n:n-1);i++){
    const v=add(a,mul(sub(end,a),i/n))
    t.beam(b.frame,v,add(v,[0,1.21,0]),.119,.11)
  }
}

// A recessed pressure door is the handoff between each enormous service
// volume and the human-scale gallery. Entry joints, alarm plates and the
// shallow canopy all mount on the same forward face.
export function entry(b:Wing,x:number,z:number,sign:number){
  const {g,frame,ink,detail,shell,oxide}=b
  const t=g.g
  const d=b.cold?5.1:b.dry?7.52:6
  if(!detail){
    core(g,x,z-1.18,[
      [0,12.8,3.17,.94,lining],[.41,12.8,3.17,.94,oxide],
      [7.83,12.8,3.17,.94,windows(tile.vent,tile.glazing,0,frame)],
      [8.31,12.81,3.21,.94,oxide],
    ])
    for(const s of sides){
      const px=x+s*7.75
      facade(g,tile.glazing,[px,3.27,z+2.05],7.69,5.4,'z',1)
      facade(g,tile.door,[x+s*1.79,2.19,z+2.04],3.49,4.38,'z',1)
      const anchor:V=[x+s*11.04,.81,z+3.57]
      t.box(frame,anchor,[1.32,1.62,1.48])
      t.beam(shell,anchor,[x+s*10.23,6.63,z+d-1.26],.79,.93)
    }
    t.box(shell,[x,6.71,z+3.13],[26.6,1.23,2*d-6.26])
    t.box(frame,[x,5.38,z+2.56],[9.42,1.52,1.33])
    legend(t,sign,[x,5.38,z+3.26],6.24,1.28,.87)
    glow(b,x,6.24,z+d+.073,20.31,.21,ink)
    return
  }
  press(t,alloy,[x,2.23,z+2],[
    [-.17,7.83,4.43,.32],[.94,7.83,4.43,.32],[1.03,7.58,4.28,.29],
    [.98,7.36,4.11,.23,seal],[.12,7.21,4.08,.19,seal],[-.1,7.21,4.08,.19],
  ],3)
  for(const s of sides){
    const px=x+s*3.44
    t.box(zinc,[px,2.25,z+2.11],[.097,3.59,.21])
    milled(t,frame,[x+s*4.36,1.44,z+2],.7,1.1,.41,.134,.056,3)
    legend(t,label.pull,[x+s*4.36,1.74,z+2.22],.51,.13,.71)
    t.box(seal,[x+s*4.36,1.36,z+2.23],[.42,.38,.12])
    for(const k of sides)captive(t,[x+s*4.36+k*.196,1.049,z+2.204],.056,false)
    t.box(lining,[x+s*7.21,6.005,z+4],[4.4,.32,1.45],.113)
    t.box(metal.optic(ink),[x+s*7.21,5.837,z+4],[4.06,.11,1.18])
  }
}

// Closely spaced service panels only where the eye can reach them. Their
// directional letters use the same cut profiles as the flightline signs.
export function cooler(b:Wing,x:number,y:number,z:number,w:number,d:number,h:number){
  const {g,detail,frame,flank}=b
  if(!detail){
    core(g,x,z,[
      [y,w,d,1.8,frame],[y+h*.21,w,d,1.8,flank],
      [y+h*.33,w-1,d-1,1.8,frame],[y+h*.86,w-1,d-1,1.8,windows(tile.vent,tile.rib,tile.vent,frame)],
      [y+h,w,d,1.8,b.rib],
    ])
  }else{
    for(let i=0;i<6;i++){
      const level=y+h*(.36+.093*i)
      g.g.beam(zinc,[x-w+3,level,z+d-1],[x+w-3,level,z+d-1],.168,1.44)
    }
    for(const s of sides) {
      const px=x+s*.42*w
      g.g.beam(frame,[px,y+h*.2,z+d-.7],[px,y+h*.93,z+d-.7],1.43,.54)
    }
  }
}
