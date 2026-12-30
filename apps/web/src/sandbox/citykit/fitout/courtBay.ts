import { type Site } from '../../urban/fronts/site'
import { metal } from '../../port/metalwork'
import { Z } from '../../vessel/geometry'
import { fixtureLight } from '../merchants/fixtureLight'
import { lineSource } from '../merchants/lineSource'
import { indoors } from '../merchants/shelter'
import { bench, hands, nickel, steel, brass, iron, gun, seal, oxide, shell } from './supportsKit'
import { courtService } from './courtService'
import { returnPlan, washShadow } from './passReturn'
import { courtDispatch } from './courtDispatch'

type Light={x:number,y:number,z:number,w:number,power:number}
const pass:Light[]=[
  {x:3.076,y:2.293,z:-.075,w:4.314,power:1.137},
  {x:-3.627,y:1.976,z:-.174,w:2.231,power:.713},
]
const keys:Light[]=[
  {x:-3.277,y:2.589,z:-.118,w:2.874,power:1.032},
  {x:1.574,y:2.214,z:-.062,w:2.155,power:.974},
]
const tea=metal.optic(0xffcf92),pearl=metal.optic(0xc0d8da)
const vault=metal.grit(0x354048),alcove=metal.ceramic(0x96987e)
export const courtLamps=(cold:boolean)=>cold?keys:pass
function bay(b:Site,a:number,c:number,cold:boolean){
  const origin=(a+c)*.5
  const kit=bench(b.t,b.ice?'ice':b.dry?'badlands':'alpine',
    cold?'Apricot lock return':'Apricot hot pass',origin,0,true)
  return {...kit,b,cold,origin,half:(c-a)*.5,lights:courtLamps(cold)}
}
export type Bay=ReturnType<typeof bay>

// A continuous gasket closes the old sheet aperture against both end
// stiles. Large backing sheets are split at their visible fixture pools.
function lining(r:Bay){
  const {at,t,half:h,cold,box,b}=r
  const enamel=cold?(b.ice?shell:b.dry?oxide:gun):(b.ice?steel:b.dry?oxide:brass)
  box(iron,0,1.895,-1.142,2*h,2.998,.093)
  box(iron,0,3.328,-.486,2*h-.074,.155,1.246)
  box(seal,0,.441,-.521,2*h-.082,.108,1.127)
  for(const s of hands){
    box(cold?vault:alcove,s*(h-.082),1.877,-.531,.149,2.972,1.132)
    const post=h-(cold&&s>0?.344:.176)
    if(cold&&s>0)box(vault,h-.214,1.906,-.083,.237,2.969,.197)
    box(enamel,s*post,1.909,.013,.147,2.947,.227)
    box(iron,s*(post-.081),1.873,-.058,.048,2.914,.224)
  }
  for(let i=0;i<12;i++){
    const left=(i/6-1)*(h-.116),right=((i+1)/6-1)*(h-.116)
    for(const [lo,hi] of [[.462,.936],[.936,1.547],[1.547,2.183],[2.183,2.724],[2.724,3.286]])
      t.face([at(left,lo,-1.093),at(right,lo,-1.093),at(right,hi,-1.093),at(left,hi,-1.093)],
        cold?vault:alcove,Z)
  }
  // Large unequal working openings sit on a continuous folded head.
  box(cold?nickel:brass,0,3.265,.038,h*2-.264,.17,.201)
  box(seal,0,3.187,.095,h*2-.325,.067,.103)
  box(cold?iron:enamel,0,3.328,.128,h*2-.43,.083,.082)
}

function diffuser(r:Bay,p:Light){
  const {at,t,cold,box}=r
  const {x,y,z,w}=p
  box(iron,x,y+.064,z-.006,w+.124,.093,.213)
  box(nickel,x,y+.033,z,w+.049,.048,.163)
  // Only the aperture is optical. The back of the diffuser remains
  // a closed piece of metal, including the end returns.
  const k=cold?pearl:tea
  t.face([at(x-w*.5,y,z-.071),at(x+w*.5,y,z-.071),
    at(x+w*.5,y,z+.069),at(x-w*.5,y,z+.069)],k,[0,-1,0])
  t.face([at(x-w*.5,y,z+.069),at(x+w*.5,y,z+.069),
    at(x+w*.5,y+.021,z+.082),at(x-w*.5,y+.021,z+.082)],k,Z)
  for(const s of hands)box(iron,x+s*(w*.5+.011),y+.019,z+.002,.029,.047,.161)
}

function exposure(r:Bay,first:number){
  const {b,lights,cold,origin}=r
  const {pos,norm,finish}=b.t.content()
  const gain=fixtureLight(b.g,first)
  lineSource(b.t,first,lights.map(p=>({x:p.x+origin,y:p.y,z:p.z,half:p.w*.5,power:p.power})))
  const wash=cold?undefined:returnPlan(b)
  for(let i=first,k=3*i;k<pos.length;i++,k+=3){
    if(finish[2*i+1]===70)continue
    let flux=0
    for(const p of lights){
      const u=p.x+origin-pos[k],v=p.y-pos[k+1],d=p.z-pos[k+2]
      if(v<-.094)continue
      const x=Math.sign(u)*Math.max(0,Math.abs(u)-p.w*.431)
      const dist=x*x+d*d
      if(dist>5.4)continue
      const dot=norm[k]*x+norm[k+1]*v+norm[k+2]*d
      const dark=pos[k+1]<(cold?.978:.95)
      const direct=(dark?.054:1)*Math.max(0,dot)/Math.sqrt(.074+dist+v*v)
      const bounce=.082+.104*Math.max(0,norm[k+2])
      const visible=wash&&p.x<0?washShadow(wash,pos[k]-origin,pos[k+1],pos[k+2],x,v,d):1
      flux+=p.power*(direct*visible+bounce)/((.813+.216*v*v)*(1+1.221*dist+.204*dist*dist))
    }
    gain[i-first]=(cold?1:-1)*Math.min(115,Math.round(142*flux/(.862+.423*flux)))
  }
}

export function courtBay(b:Site,a:number,c:number,cold:boolean){
  const r=bay(b,a,c,cold)
  indoors(b.g,()=>{
    const first=b.t.pos.length/3
    lining(r)
    if(cold)courtDispatch(r)
    else courtService(r)
    for(const light of r.lights)diffuser(r,light)
    exposure(r,first)
  })
}
