import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { type Coating, type V, Y, Z } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import { opal } from '../roadlights/lightbox'
import { label, legend as pictogram } from '../../port/legends'
import { metal } from '../../port/metalwork'
import { cast, lamp, slab, weld } from '../fabric/armour'
import { boot, hands, ochre, steel, tie } from './section'

const lowOpal=metal.optic(0x878377)
export const blue=metal.enamel(0x285b73)
export const pearl=metal.ceramic(0xc3c6b9)
export const jade=metal.optic(0xade5df)
export const bronze=metal.turned(0xb18a59)
export const grate=metal.grate(0x424b4e)

// Every reading retains the same city master and exact cap triangles.
// Between service areas a whole letter can cover less than a pixel.
// Keep its attached edge then, and return every edge at ordinary range.
export function routeLegend(d:Yard,text:string,x:number,y:number,z:number,w:number,h:number,m:Coating,
  rise=Math.min(.63,Math.max(0,(h-1.25)*.038))) {
  let tab=false
  const sheet:Pick<typeof d.t,'face'>=d.mid?d.t:{
    face(p,paint,n,ns,tag){
      if(p.length===3)tab=true
      else if(!tab)return
      else tab=false
      d.t.face(p,paint,n,ns,tag)
    },
  }
  castText(sheet,d.standard,text,w,h,m,Z,(u,v,k)=>[x+u,y+v,z+rise+k],rise+.041,weld,true)
}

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
    routeLegend(d,name,x,y+3.281,z+.374,1.998,.388,opal)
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
  const {box,t,ice,dry,mid,fine}=d
  const line=word==='CITY LINE'
  const crown=w>40
  const post=word==='LIFTS'||word==='SUBWAY'||word==='PLATFORM'
  if(crown){
    // The 45 m casing is carried on the concrete edge. Its separate
    // end boxes contain drivers, not oversize copies of a lift indicator.
    box(d.spine,x,y,z+.037,w*.938,h*.89,.342)
    box(ink,x,y,z+.236,w*.898,h*.827,.112)
    for(const s of hands){
      const end=x+s*w*.471
      const v=ice?d.hull:dry?bronze:blue
      if(ice){
        // Drainage slots stay below the compression seal.
        box(v,end,y,z+.077,w*.055,h,.384,.087)
        box(steel,x,y+s*.442*h,z+.167,w*.902,h*.092,.213)
        t.pipe(zinc,[x-w*.443,y+s*.42*h,z+.241],[x+w*.443,y+s*.42*h,z+.241],.078,mid?10:6)
      }else if(dry){
        box(v,end,y-.031*h,z+.099,w*.057,h*.833,.344)
        box(rib,x,y+s*.431*h,z+.132,w*.972,h*.067,.216)
        if(s>0)box(d.alum,x,y+.471*h,z+.194,w*.991,h*.058,.25)
      }else{
        slab(d,[end,y,w*.056,h,s<0?[.03,.03,.03,.647]:[.03,.03,.647,.03]],z-.107,z+.262,v,.069)
        box(d.lip,x,y+s*.438*h,z+.109,w*.897,h*.066,.263)
      }
      box(rib,end,y,z+.253,.687,.633*h,.115)
      box(line?jade:opal,end,y,z+.312,.237,h*(line?.413:.53),.06)
      if(!mid)continue
      for(const k of hands){
        box(weld,end,y+k*.328*h,z+.262,.917,.176,.129)
        if(fine)for(const a of hands)t.pipe(zinc,[end+a*.292,y+k*.328*h,z+.307],
          [end+a*.292,y+k*.328*h,z+.34],.052,6)
      }
    }
  }else if(post){
    // Narrow return with a square heel sits on a concrete lift core.
    // Both retainer straps are replaceable from the passenger aisle.
    box(steel,x,y,z+.046,w*.948,h,.36)
    box(ink,x,y,z+.212,w*.915,h*.903,.16)
    for(const s of hands){
      const end=x+s*w*.474
      box(d.dry?bronze:d.service,end,y,z+.126,.051*w,h*.922,.312)
      box(opal,end,y,z+.273,.023*w,h*.482,.113)
      if(fine)for(const k of hands)t.pipe(zinc,[end,y+k*h*.367,z+.261],
        [end,y+k*h*.367,z+.318],.033,6)
    }
  }else{
    // Corridor and terminus trays expose one lower cable outlet. The
    // upper LED channel aligns with the framing of the opening below.
    slab(d,[x,y,w,h,[h*.251,.021,.021,.021]],z-.134,z+.292,ink,.034)
    box(d.lip,x,y+.445*h,z+.279,w*.983,.082*h,.126)
    box(d.feature,x+.461*w,y-.007*h,z+.273,h*.175,.757*h,.12)
    if(mid)box(opal,x-.454*w,y+.006*h,z+.286,.042,.455*h,.097)
  }
  routeLegend(d,word,x,y,z+.31,w*(crown?.832:.866),h*.75,crown?lowOpal:opal)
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
