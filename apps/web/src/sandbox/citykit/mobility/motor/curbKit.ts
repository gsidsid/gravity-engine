import { type Car, alloy, iron, seal, steel } from '../../../urban/fleet/schedule'
import { type V, type Axes, type Coating, add, mul } from '../../../vessel/geometry'
import { metal, press } from '../../../port/metalwork'
import { front,spot } from '../heavy/form'

export const shoe=metal.elastic(0x252728),tin=metal.satin(0x989e99),heat=metal.enamel(0xb76128)
export const anodized=metal.satin(0x505756),caution=metal.ceramic(0xd09953)
export const grit=(b:Car)=>metal.grit(b.theme==='ice'?0x606464:b.theme==='badlands'?0x694834:0x44483f)

// The shape enters its substrate along both long edges. Only the broken
// metallic ridge is visible. Control the wear by where boots, tow lines
// and loose stones actually touch the parts.
export function scuff(b:Car,pos:V,axis:Axes,length:number,k:number,finish:Coating=tin){
  const at=(x:number,y:number,h:number)=>spot(pos,axis,x,y,h)
  const a=at(-length*.5,-k,-.001),c=at(length*.5,k,-.001)
  const r=at(-length*.226,.0007,.0017)
  b.t.face([a,r,at(-length*.124,.005,-.001)],finish,axis[0])
  b.t.face([r,c,at(-length*.124,.005,-.001)],finish,axis[0])
}

export function stud(b:Car,p:V,axis:Axes,r:number){
  b.t.turn(alloy,p,[[-.56*r,r],[.182*r,r],[.414*r,0]],6,axis,0,Math.PI*2,true)
}

// Rolled lip around a true recess. The rear flange penetrates the
// cross-member. The inset wall is closed by the member underneath.
// p is the face of the cross-member, rise the projection of the lip.
export function bead(b:Car,p:V,w:number,h:number,r:number,rise:number,stock:Coating){
  const wall=Math.min(.021,.47*r)
  press(b.t,stock,p,[
    [-.018,w,h,r],[rise-.004,w,h,r],[rise,w-.008,h-.008,r-.004,tin],
    [rise,w-2*wall,h-2*wall,r-wall,stock],
    [-.004,w-2*wall,h-2*wall,r-wall,iron],
  ],b.fine?3:2)
}

// Stepped insulating cup, live terminal boots and silver contacts. The
// face datum is the back of the cup. The lip, plugs and key are mounted
// from it. No detached decals are used as holes or fasteners.
export function plug(b:Car,p:V,f:Axes,r:number,rise:number){
  const {t,fine}=b
  const n=fine?20:12
  t.turn(steel,p,[[-.011,r],[rise*.827,r],[rise,.907*r],[rise,.747*r]],n,f)
  t.turn(seal,p,[[rise,.747*r],[.003,.713*r],[.003,0]],n,f)
  if(!fine)return
  for(const [u,v] of [[-.282,.196],[.282,.196],[0,-.276]]){
    const a=spot(p,f,r*u,r*v,0)
    t.turn(iron,a,[[0,.197*r],[rise*.464,.193*r],[rise*.481,.089*r]],10,f)
    t.turn(tin,a,[[rise*.481,.089*r],[rise*.644,.084*r],[rise*.644,0]],8,f)
  }
  t.box(caution,add(p,mul(f[2],.714*r)),[rise*1.37,r*.254,.127*r],0,f)
}

// Fold a short wrap around each delivered lighting cassette. Both ends
// of this drip edge land in the lamp bucket, behind the emitter plane.
export function peak(b:Car,s:number,low:number,inner:number,outer:number){
  const {t,nose,fine,theme}=b
  const frost=theme==='ice',dust=theme==='badlands'
  const a=(x:number,y:number,d:number):V=>[s*x,y,nose-d]
  const x=(inner+outer)*.5,span=outer-inner
  const top=low+(frost?.081:.044)
  t.box(shoe,a(x,low+.012,.054),[span,.031,.084])
  t.beam(frost?b.livery:anodized,a(inner+.027,top,.037),a(outer-.023,top,.041),.022,.063)
  t.box(b.accent,a(outer-.024,low+.008,.047),[.058,.113,.057])
  if(frost)t.box(steel,a(x,low+.043,.057),[span-.063,.054,.073])
  if(!fine)return
  t.box(frost?heat:tin,a(x,low+.019,.015),[span-.09,.008,.016])
  if(dust){
    for(let i=1;i<5;i++){
      const u=inner+span*.174*i
      t.box(grit(b),a(u,low+.028,.032),[.023,.037,.043])
    }
  }else{
    for(const u of [inner+.053,outer-.057])stud(b,a(u,top,.008),front,.007)
    scuff(b,a(x,low+.019,.007),front,span*.32,.002)
  }
}
