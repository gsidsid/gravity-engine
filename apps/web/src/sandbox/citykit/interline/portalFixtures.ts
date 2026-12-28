import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { type V, Y } from '../../vessel/geometry'
import { label, legend as pictogram } from '../../port/legends'
import { metal } from '../../port/metalwork'
import { cast, lamp, legend, slab } from '../fabric/armour'
import { boot, hands, ochre, steel, tie } from './section'

export const blue=metal.enamel(0x285b73)
export const pearl=metal.ceramic(0xc3c6b9)
export const jade=metal.optic(0xade5df)
export const bronze=metal.turned(0xb18a59)
export const grate=metal.grate(0x424b4e)

// An illuminated transfer plate, either on the platform or at street
// scale. Two clips on the printed margin trap the glazing on its seat.
export function wayfinding(d:Yard,x:number,y:number,z:number,id:number,w:number) {
  const h=w*.25
  d.box(ink,x,y,z+.066,w+.117,h+.093,.236)
  pictogram(d.t,id,[x,y,z+.187],w,h,.47)
  for(const s of hands)d.box(steel,x+s*w*.485,y,z+.176,.066,h+.018,.103)
}

// The lift opening clears two metres. Leaves, header, vision panels,
// push-button and tactile threshold all reference the same landing datum.
export function lift(d:Yard,x:number,y:number,z:number,down:boolean,name?:string){
  const {box,t,mid,fine}=d
  box(cast,x,y+1.799,z+.071,3.94,3.578,.31)
  for(const s of hands){
    const q=x+s*.674
    box(d.alum,q,y+1.437,z+.24,1.328,2.84,.16)
    box(d.service,x+s*1.503,y+1.523,z+.256,.291,3.02,.438)
    box(jade,x+s*1.489,y+1.75,z+.466,.064,1.992,.113)
    if(!mid)continue
    box(boot,q,y+1.722,z+.315,1.182,1.606,.068)
    box(d.glass,q,y+1.751,z+.347,1.032,1.392,.042)
    box(steel,q,y+.512,z+.336,1.182,.163,.079)
    if(!fine)continue
    box(rib,x+s*.065,y+1.406,z+.326,.051,2.73,.076)
    for(let j=0;j<4;j++)box(zinc,q,y+.176+j*.057,z+.31,1.211,.028,.066)
  }
  box(lamp,x,y+2.939,z+.216,2.677,.113,.162)
  box(steel,x,y+.021,z+.405,2.787,.042,.777)
  if(name){
    box(ink,x,y+3.277,z+.238,2.354,.527,.231)
    legend(d,name,x,y+3.281,z+.374,1.998,.388,jade)
  }else wayfinding(d,x,y+3.279,z+.226,down?label.lift:label.transit,1.61)
  if(!mid)return
  const q=x+1.817
  box(ink,q,y+1.392,z+.273,.252,.769,.13)
  box(jade,q,y+1.611,z+.364,.161,.172,.068)
  t.pipe(bronze,[q,y+1.247,z+.295],[q,y+1.247,z+.391],.081,10)
  if(fine)t.pipe(zinc,[q,y+1.247,z+.378],[q,y+1.247,z+.402],.063,8)
}

// A deep shutter, with glazing recessed behind the head and sill.
// This uses ordinary shell material so the same mesh can be instanced
// with the viaduct, including under reflected or quarter-turn poses.
export function windows(d:Yard,x:number,y:number,z:number,w:number,h:number,n:number){
  const {box,mid,fine}=d
  box(boot,x,y,z+.064,w+.17,h+.14,.342)
  box(d.sheen,x,y,z+.243,w-.14,h-.213,.176)
  box(d.alum,x,y+h*.5,z+.544,w+.367,.346,1.362)
  box(d.lip,x,y-h*.5,z+.32,w+.279,.38,1.054)
  if(!mid)return
  for(let j=1;j<n;j++){
    const u=x+w*(j/n-.5)
    box(j%3?steel:d.hull,u,y,z+.437,j%3?.179:.532,h+.13,.641)
    if(fine&&j%3===0)box(zinc,u,y,z+.732,.17,h-.32,.153)
  }
  if(fine)box(tie,x,y+h*.212,z+.382,w-.172,.116,.194)
}

export function board(d:Yard,word:string,x:number,y:number,z:number,w:number,h:number) {
  slab(d,[x,y,w,h,h*.149],z-.134,z+.292,ink,.077)
  legend(d,word,x,y,z+.31,w*.866,h*.75,pearl)
  for(const s of hands)d.box(s>0?lamp:jade,x+s*w*.461,y,z+.278,.17,h*.547,.134)
}

// A continuous steel carriage with a folded walking surface. Along X
// the stair can climb either way. The uppermost riser reaches the landing
// exactly, even for a shaft depth not divisible by the nominal flight.
export function flight(d:Yard,a:number,b:number,y0:number,y1:number,z:number,w:number,n:number,ground=false){
  const {t,box,mid,fine}=d
  const sign=Math.sign(b-a),left=z-w*.5,right=z+w*.5
  const along=(k:number,h:number,v:number):V=>[a+(b-a)*k,y0+(y1-y0)*k+h,v]
  // A cast starter shoe under the first two treads picks up the
  // pitched carriage without running its lower corner below grade.
  if(ground){
    box(cast,a+sign*.172,y0+.078,z,.339,.156,w-.046)
    box(tie,a+sign*.538,y0+.168,z,.461,.268,w-.059)
  }
  t.beam(tie,along(ground?.099:0,-.136,z),along(1,-.136,z),.276,w-.107)
  if(!mid)return
  if(fine)for(let i=0;i<n;i++){
    const [x,y]=along(i/n,0,z),[u,v]=along((i+1)/n,0,z)
    t.face([[x,y,left],[x,y,right],[x,v,right],[x,v,left]],i===0?ochre:rib,[-sign,0,0])
    t.face([[x,v,left],[x,v,right],[u,v,right],[u,v,left]],i===n-1?ochre:steel,Y)
  }
  for(const s of hands){
    const u=z+s*(w*.5-.076)
    t.beam(steel,along(0,.99,u),along(1,.99,u),.09,.082)
    if(fine)t.beam(rib,along(ground?.045:0,.037,u),along(1,.037,u),.324,.118)
    const posts=fine?4:2
    for(let i=0;i<posts;i++){
      const [x,y]=along((i+.21)/(posts-.58),.5,u)
      box(i===0?d.feature:d.lip,x,y,u,.094,1.212,.097)
    }
  }
}
