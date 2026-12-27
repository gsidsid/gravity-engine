// Secondary plant along a street. Drawings face the channel at +Z.
// One continuous cable walk and insulated return pair run between
// the circulation lifts. Valves, glands and guards stay on the dry side.
import type {PortTheme} from '../../berths/reserve'
import {tile,type Works} from '../../port/kit'
import {metal,formedTube,gland} from '../../port/metalwork'
import {type Coating,X,Y,Z,type V} from '../../vessel/geometry'
import {stock} from '../terminal/profiles'

type Level=0|1|2
const iron=metal.carbon(0x272d32),black=metal.elastic(0x121a1d)
const alloy=metal.turned(0x85908e),red=metal.amber(0xbc582e)
const wire=metal.cord(0x20292a),lid=metal.satin(0x999993)

function wall(g:Works,m:Coating,cx:number,y:number,z:number,w:number,h:number){
  const x=w/2
  g.g.face([[cx-x,y+h,z],[cx+x,y+h,z],[cx+x,y,z],[cx-x,y,z]],m,Z)
}

function carriage(g:Works,y:number,z:number,w:number){
  g.g.box(iron,[0,(y-7.8)/2,z],[64,y+7.8,w])
  for(let k=0;k<8;k++)g.roof(tile.checker,k*8-28,y+.004,z,7.984,w-.14,0x939994)
}

function guard(g:Works,y:number,z:number,level:Level){
  const body=g.g
  body.box(black,[0,y+.081,z],[64,.162,.11])
  if(level===0)return
  for(let n=0;n<16;n++)body.box(alloy,[n*4-30,y+.54,z],[.075,1.08,.075])
  body.box(alloy,[0,y+.56,z],[64,.048,.044])
  body.box(red,[0,y+1.08,z],[64,.072,.08])
  if(level===1)return
  for(let n=0;n<16;n++){
    const x=n*4-30
    body.box(lid,[x,y+.184,z],[.196,.048,.176],.009)
    body.box(iron,[x,y+.974,z],[.096,.084,.113])
  }
  for(const h of [.34,.8])body.pipe(wire,[-32,y+h,z],[32,y+h,z],.009,5)
}

export function conduit(g:Works,theme:PortTheme,kind:number,lod:Level){
  const p=stock[theme],b=g.g
  if(!lod){
    g.roof(tile.rib,0,-5.6,0,64,16,0x393e3b)
    wall(g,iron,0,-5.6,-3.24,64,1.04)
    for(const z of [0,4.5]){
      b.box(z?p.flank:p.frame,[0,-3.54,z],[64,3.9,3.96])
      b.box(p.dark,[0,-5.52,z],[64,.1,4.32])
    }
    return
  }
  g.roof(tile.vent,0,-7.795,0,64,16,0x414748)
  carriage(g,-4.804,-5.64,4.72)
  guard(g,-4.8,-3.44,lod)
  for(let n=0;n<4;n++){
    const x=-24+n*16
    b.box(p.dark,[x,-6.48,2.36],[1.26,2.62,10.88])
    b.box(p.rib,[x,-5.14,2.36],[1.44,.34,10.8],.085)
    for(const z of [.02,4.58]){
      b.box(iron,[x,-4.88,z],[1.03,.44,3.04])
      b.box(black,[x,-4.62,z],[.83,.16,2.7])
    }
  }
  for(const [i,z] of [.02,4.58].entries()){
    const y=-3.01
    b.pipe(i?p.flank:p.frame,[-32,y,z],[32,y,z],1.68,lod===1?10:24)
    const stations=lod===1?[-16,16]:[-24,-16,-8,0,8,16,24]
    for(const x of stations){
      b.pipe(x%16===0?p.trim:lid,[x-.19,y,z],[x+.19,y,z],1.76,lod===1?10:24)
      if(lod===2&&x%16===0){
        for(const d of [-1,1]){
          const q=x+.24*d
          b.pipe(black,[q-.06,y,z],[q+.06,y,z],1.807,24)
          b.pipe(alloy,[q-.09+.16*d,y,z],[q+.09+.16*d,y,z],1.842,24)
        }
        for(let j=0;j<12;j++){
          const a=j*Math.PI/6
          b.pipe(lid,[x-.51,y+Math.sin(a)*1.78,z+Math.cos(a)*1.78],[x+.51,y+Math.sin(a)*1.78,z+Math.cos(a)*1.78],.05,6)
        }
      }
    }
  }
  const span=kind===0?[-22,10]:kind===1?[-12,20]:[-2]
  for(const x of span){
    b.box(iron,[x,-4.17,-7.57],[2.24,1.26,.74],.075)
    b.box(p.trim,[x,-3.45,-7.56],[2.36,.21,.84],.065)
    b.box(p.frame,[x,-2.22,-7.78],[3.62,.22,.38])
    b.box(p.light,[x,-2.34,-7.75],[2.87,.04,.26])
    if(lod===1)continue
    for(const sign of [-1,1]){
      b.box(p.flank,[x+.55*sign,-4.14,-7.183],[1.045,1.01,.065],.014)
      b.box(alloy,[x+.17*sign,-4.02,-7.13],[.035,.19,.08],.009)
      for(let y=0;y<6;y++)b.box(black,[x+.63*sign,-4.35+.043*y,-7.145],[.44,.018,.016])
    }
    b.box(iron,[x,-3.13,-7.83],[.82,.43,.28],.046)
    b.box(metal.optic(0xa6edcd),[x,-3.12,-7.683],[.62,.245,.024])
  }
  if(lod<2)return
  for(let i=0;i<3;i++){
    const z=7.15+.301*i
    b.pipe(i===1?red:wire,[-32,-4.33,z],[32,-4.33,z],.111,8)
  }
  if(!kind)return
  const x=kind===2?-12:8
  const y=-3.01
  for(const z of [.02,4.58]){
    b.pipe(iron,[x,y+1.32,z],[x,-.8,z],.68,16)
    b.pipe(p.trim,[x,-.87,z],[x,-.68,z],.795,16)
    b.pipe(lid,[x,-.68,z],[x,-.51,z],.59,16)
    gland(b,[x,-.46,z],Y,.214,10)
  }
  // Protected pressure equalization loop between both insulated mains.
  formedTube(b,alloy,[[x,-.545,.02],[x,-.237,.02],[x,-.237,4.58],[x,-.545,4.58]],.112,.216,9)
  gland(b,[x,-.237,2.3],Z,.138,10)
}

export function railbed(g:Works,theme:PortTheme,kind:number,lod:Level){
  const b=g.g,p=stock[theme]
  g.roof(tile.rib,0,-7.74,0,64,12,0x252c2f)
  if(lod===0){
    for(const s of [-1,1])b.box(p.frame,[0,-6.2,2.92*s],[64,3.05,2.6])
    return
  }
  for(const s of [-1,1]){
    const z=2.92*s
    b.box(p.dark,[0,-6.56,z],[64,2.35,1.54])
    b.box(iron,[0,-5.23,z],[64,.36,2.75])
    b.box(lid,[0,-4.96,z],[64,.26,1.66],.053)
    for(const q of [-1,1]){
      b.box(black,[0,-4.974,z+q*1.17],[64,.16,.225])
      b.box(metal.turned(),[0,-4.875,z+q*1.17],[64,.069,.15])
    }
    b.box(p.frame,[0,-6.22,s*5.57],[64,3.12,.77])
    b.box(p.rib,[0,-4.67,s*5.54],[64,.15,.84])
    for(const x of [-20,12])b.box(p.light,[x,-4.576,s*5.31],[9,.046,.128])
    if(lod===2){
      for(let n=0;n<32;n++){
        const x=n*2-31
        b.box(p.frame,[x,-6.53,z],[.19,2.31,2.39])
        b.box(iron,[x,-4.557,s*5.51],[.66,.08,.46],.024)
      }
      for(let j=0;j<3;j++){
        const a=-5.32-.215*j
        b.pipe(j===0?red:wire,[-32,a,s*5.12],[32,a,s*5.12],.068,8)
      }
    }
  }
  if(!kind)return
  // Frame the lift at the end of each lane. Maintain 4.1 m headroom and
  // keep the centre of each rail clear for the autonomous freight pods.
  for(const x of [-19,19]) {
    for(const s of [-1,1]){
      b.box(iron,[x,-2.59,s*5.67],[.62,4.1,.47],.06)
      b.beam(p.trim,[x,-2.63,s*5.51],[x,-.48,s*4.59],.24,.27)
      b.box(p.light,[x,-2.9,s*5.406],[.23,.66,.055])
    }
    b.box(p.frame,[x,-.36,0],[.82,.71,11.96],.09)
    b.box(p.flank,[x,-.105,0],[.95,.149,11.94])
    if(lod===2){
      b.box(iron,[x,-.38,0],[.852,.19,10.72])
      for(const z of [-2.9,2.9])b.box(p.light,[x,-.73,z],[.55,.062,2.9])
    }
  }
}

export function lobby(g:Works,theme:PortTheme,rail:boolean,lod:Level){
  // Negative X abutment, opposite end is a half-turn with its doors
  // flipped to line up with the walking edge.
  const b=g.g,p=stock[theme]
  b.box(p.frame,[-.65,-3.91,0],[1.7,7.78,16])
  b.box(p.dark,[.85,-6.3,0],[1.3,3,16])
  b.box(p.flank,[-.12,-.28,0],[2.76,.519,15.9],.07)
  if(!lod)return
  const gate=(z:number,w:number)=>{
    const h=rail?3.88:2.46
    b.box(black,[.26,-4.8+h/2,z],[.166,h,w])
    for(const t of [-1,1]){
      b.box(lid,[.42,-4.8+h/2,z+t*(w/2+.147)],[.45,h,.301],.055)
      b.box(p.trim,[.68,-4.36,z+t*(w/2+.147)],[.095,.86,.29])
      b.box(iron,[.38,-4.8+h*.5,z+t*w*.25],[.063,h-.04,w*.5-.034])
    }
    b.box(p.trim,[.55,-4.75+h,z],[.805,.28,w+.65],.055)
    b.box(p.light,[.84,-4.927+h,z],[.118,.076,w-.05])
    if(lod<2)return
    if(rail){
      g.face(tile.shutter,.426,-4.85+h*.5,z,w-.06,h-.23,1,0xc3c0ac)
    }else{
      for(const t of [-1,1]){
        const offset=z+t*w*.25
        b.box(p.flank,[.416,-4.8+h*.5,offset],[.04,h-.15,w*.5-.08])
        b.box(black,[.441,-3.21,offset],[.04,.61,.55],.015)
        b.box(p.glass,[.465,-3.21,offset],[.021,.525,.493])
      }
    }
    for(let i=0;i<6;i++){
      b.box(p.trim,[1.245,-4.785,z+(i-2.5)*w/6],[.178,.028,.073])
    }
  }
  if(rail){
    for(const s of [-1,1])gate(s*2.92*4/3,5.1)
  }else{
    gate(-6.27,2.24)
    gate(5.52,2.55)
    g.face(tile.vent,.221,-2.51,0,6.18,2.83,1,0x968980)
    b.box(p.trim,[.344,-2.48,-3.62],[.364,3.5,.39])
    if(lod===2)for(const z of [-2.34,-2,-1.66]){
      const a:V=[.638,-4.78,z]
      b.pipe(z===-2?red:alloy,a,[a[0],-.55,z],.112,10)
      for(const y of [-4.22,-1.93,-.88])gland(b,[a[0],y,z],Y,.115,10)
      b.pipe(lid,[.18,-3.72,z],[.611,-3.72,z],.065,8)
      gland(b,[.46,-3.72,z],X,.087,10)
    }
  }
}
