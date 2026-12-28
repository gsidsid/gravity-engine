import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { PortTheme } from '../../berths/reserve'
import { type Yard, ink, rib, ruby, yard, zinc } from '../../urban/admiralty/works'
import { type V, type Axes, Y } from '../../vessel/geometry'
import { cassette } from './reader'
import { inscription } from '../../urban/estates/front'
import { cast, lamp, pad, slab } from '../fabric/armour'
import { returnWall } from '../harbours/reveal'
import { hands, steel } from '../interline/section'
import { type Arm, type Gate } from './interlock.ts'
import { head } from './interlockDeck.ts'
import { animated, line, pitch, signals as fixtures } from './rampAspects.ts'
import { paving } from './interlockPaving'
import { gallery } from './interlockGallery'

const green=metal.optic(0x70e8a6)
const letters=metal.ceramic(0xe8ebdb)


function aspect(d:Yard,base:V,dx:number,dz:number,go?:boolean){
  const {t,mid,fine}=d,[x,y,z]=base
  const axes:Axes=[[dz,0,-dx],Y,[dx,0,dz]]
  const p=(h:number,u:number):V=>[x+dx*u,y+h,z+dz*u]
  t.box(ink,p(line,.193),[1.184,3.198,.598],mid?.097:0,axes)
  for(let j=-1;j<=1;j++){
    const k=line+j*pitch,lit=go!==undefined&&(go?j<0:j>0)
    if(mid)t.pipe(rib,p(k,.442),p(k,.642),.407,12)
    t.pipe(lit?(go?green:ruby):cast,p(k,mid?.601:.42),p(k,mid?.69:.559),.332,fine?16:8)
    if(fine)t.box(steel,p(k+.39,.614),[.916,.076,.642],0,axes)
  }
}

// Facing +X/-X on each arm. The downstream heads face upstream along
// the actual belt tangent, including the reversed alternate alignments.
function signals(d:Yard,gate:Gate,a:Arm){
  for(const {base:p,u,v,arrow} of fixtures(gate,a)){
    const [x,y,z]=p
    pad(d,x,z,.976,1.086,y+.64,y+1.747,.148,d.lip,.057)
    d.t.pipe(cast,[x,y+1.682,z],[x,y+6.837,z],.218,d.mid?12:6)
    aspect(d,p,u,v,animated.has(gate)?undefined:!arrow)
  }
}

// A1 shield and cast directional arrow on the driver's side of the
// gantry. The outside terminal has no through arrow beyond the ring.
function board(d:Yard,x:number,text:'PORT'|'CITY'|'RING',turn:number){
  const {box,t,mid}=d,y=8.381
  cassette(d,x,y)
  slab(d,[x,y,12.762,3.587,.292],.188,.712,d.service,.115)
  slab(d,[x-4.517,y,2.822,2.856,[.524,.524,.194,.194]],.616,.847,d.feature,.086)
  inscription(d.g,'A',[x-4.966,y,.861],1.331,2.073,lamp,true,true,.153)
  box(lamp,x-3.938,y,.914,.216,1.59,.193)
  box(lamp,x-4.042,y+.715,.93,.402,.239,.223)
  inscription(d.g,text,[x-.389,y,.724],4.789,1.733,lamp,true,true,.164)
  const u=x+4.413
  const p=(a:number,b:number):V=>[u+a*(turn||1),y+b,.762]
  const tip=(points:V[])=>{
    const v=points.map(([a,b]):V=>[a,b,.911])
    t.face(v,lamp,[0,0,1])
    for(let i=0;i<3;i++){
      const a=v[i],b=v[(i+1)%3],c=v[(i+2)%3]
      t.face([a,b,[b[0],b[1],.623],[a[0],a[1],.623]],letters,
        [.5*(a[0]+b[0])-c[0],.5*(a[1]+b[1])-c[1],0])
    }
  }
  if(turn){
    t.beam(lamp,p(-1.131,0),p(.497,0),.231,.224)
    tip([p(1.168,0),p(.368,-.473),p(.368,.473)])
  }
  if(text!=='RING'){
    const q=turn?-1.029:-.22
    t.beam(lamp,p(q,-.941),p(q,.654),.218,.148)
    tip([p(q,1.24),p(q-.481,.458),p(q+.481,.458)])
  }
  if(mid)for(const s of hands){
    const q=x+s*5.91
    t.pipe(zinc,[q,y+1.389,.656],[q,y+1.389,.79],.087,8)
  }
}

function gantry(d:Yard,gate:Gate,a:Arm){
  const x=head*a.s
  board(returnWall(d,x,0,a.s),7.093,gate.arms.length===1?'RING':a.s<0?'CITY':'PORT',-a.s*Math.sign(gate.tz))
  board(returnWall(d,x,0,a.s>0?-1:1),7.093,a.s<0?'PORT':'CITY',0)
}

export function apron(g:Works,theme:PortTheme,detail:number,gate:Gate){
  const d=yard(g,theme,detail)
  for(const arm of gate.arms){
    paving(d,arm,gate)
    gallery(d,arm)
    signals(d,gate,arm)
    gantry(d,gate,arm)
  }
}
