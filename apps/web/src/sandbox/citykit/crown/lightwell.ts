import { metal } from '../../port/metalwork'
import type { Drawing } from '../../urban/estates/drawing'
import { type Plot, type Shop, shop, casing, sides, zinc, iron, seal, cast, steel, copper } from './shop'
import { type Edge, type Section, type Stock, join } from './seam'
import { fins, fan, flue } from './machine'
import { hatch } from './service'

export type Opening='sawtooth'|'nursery'|'ribbon'|'clerestory'|'sunroom'
type Layout={ count:number; exchange:boolean; reverse:boolean; blind:boolean }

// Follow the use of the room below. A theatre needs a deep black-out
// shutter, a nursery two strips of glass, a mill a bank of north lights.
function section(a:Shop, name:string, kind:Opening):Layout {
  const { hot,cold,width }=a
  switch(kind){
    case 'sawtooth':return {
      count:Math.min(5,Math.max(cold?1:2,Math.round(width/(cold?7.66:hot?6.38:5.46)))),
      exchange:name==='Blue Slip'||name==='Hammer Yard'||hot||cold,reverse:hot,blind:false,
    }
    case 'ribbon':return {
      count:cold&&width<15?1:hot&&width>12?3:name==='Pool House'?3:name==='Toolsmith'?1:2,
      exchange:name!=='Pavilion'||hot,reverse:name==='Millwright',blind:hot,
    }
    case 'nursery':return {
      count:Math.min(3,Math.max(1,Math.round(width/(hot?11.425:cold?8.613:7.12)))),
      exchange:true,reverse:name==='Pollen',blind:hot,
    }
    case 'clerestory':return {
      count:cold&&width>11?2:hot&&width>14?3:name==='Despatch'||name==='Fairing'?2:1,
      exchange:name!=='The Prism',reverse:name==='Lyric'||cold,blind:name==='Lyric',
    }
    case 'sunroom':return {
      count:cold&&width>11?2:hot&&width>13?3:name==='Dawn Chorus'||name==='Groundswell'?2:1,
      exchange:name!=='Chart Room',reverse:name==='Indigo'||hot,blind:hot||name==='Indigo',
    }
  }
}

// Each strip has two splayed shoulders and one exposed flat ridge. The
// return at the low edge and the dark sill remain vertical. Pitched faces
// receive their own normals and lights, including the pole-facing panes.
function profile(f:Section,kind:Opening,b:number,d:number,k:number,order:Layout) {
  const { a,top:h }=f
  const rear = order.reverse !== ((kind==='ribbon'||a.cold) && k%2===1)
  const inside=a.cold||kind==='nursery', gable=kind==='sawtooth'
  const side=a.cold?.226:a.hot?.461:kind==='ribbon'?.261:kind==='sunroom'?.534:inside?.297:.379
  const lo=h*side
  const hi=h*(a.cold?.506:a.hot?.274:kind==='nursery'?.318:kind==='sunroom'?.369:.417)
  const left=gable ? .074 : a.cold?.313:a.hot?.146:kind==='nursery' ? .194 :
    kind==='ribbon' ? .073 : kind==='sunroom' ? .183 : .112
  const right=gable ? .12 : a.cold?.674:a.hot?.373:kind==='nursery' ? .731 :
    kind==='ribbon' ? .308 : kind==='sunroom' ? .759 : .409
  const broad=kind==='ribbon'||kind==='sunroom'||kind==='nursery'
  const roof:Stock=order.blind?'shade':'window'
  // In a steep chamber preserve a full bearing for the peak cover.
  const take=Math.min(.188*d,Math.max(.331,(h-lo)*.664))
  const u=gable?Math.min((a.cold?.373:.262)*d,take):Math.max(.347,d*left)
  const end=gable?u+Math.max(.274,.057*d):Math.max(u+.279,d*right)
  const line:Edge[]=[
    [0,0,'back'],
    [0,lo,gable?'window':a.cold?'roof':kind==='ribbon'?'fin':roof],
    [u,h,broad&&kind!=='ribbon'&&!a.cold&&!a.hot&&roof==='window'?'split':'ridge'],
    [end,h,gable? a.cold?'fin':'roof':broad?roof:a.cold?'window':'roof'],
    [d,hi,'sill'],
    [d,0,'back'],
  ]
  if(!rear)return line.map(([z,y,m]):Edge=>[b+z,y,m])
  return line.map((_,i):Edge=>{
    const j=line.length-1-i
    const [z,y]=line[j]
    return [b+d-z,y,line[Math.max(0,j-1)][2]]
  })
}

function gutter(f:Section,line:Edge[],side:number) {
  const { a, left,right }=f
  if(!a.lod)return
  const { at,g,near,block }=a
  const [z,y]=line[side<0?1:line.length-2]
  const x=(left+right)*.5, l=right-left
  const h=Math.min(.219,.399*y), u=z+side*.086
  block(a.cold?a.band:iron,x,y-h*.639,u,l-.117,h,.184)
  if(!near)return
  block(zinc,x,y-h*.243,z+side*.181,l-.187,.043,.053)
  for(const k of sides) {
    const q=x+k*(l*.5-.336)
    g.pipe(a.hot?cast:copper,at(q,.058,u),at(q,y-h*.811,u),.061,9)
    g.pipe(zinc,at(q,.148*y,u),at(q,.289*y,u),.079,9)
    block(iron,q,.042,u,.187,.084,.174)
  }
}

function enclosure(f:Section,line:Edge[],kind:Opening) {
  const { a, left, right }=f
  join(f,line)
  if(!a.lod)return
  for(const side of sides)gutter(f,line,side)
  const [z,lo]=line[1],[v,hi]=line[line.length-2]
  const mid=(v+z)*.5,d=v-z
  const {block,near}=a
  const h=Math.min(lo,hi)
  for(const s of sides) {
    const x=s<0?left:right
    const w=Math.min(d*.754,5.374)
    block(iron,x,h*.481,mid,.098,h*.749,w)
    block(kind==='sunroom'?f.tint:a.paint,x+s*.042,h*.48,mid,.078,h*.623,w-.107)
    if(!near)continue
    if(kind==='sunroom'){
      for(const k of [-1,0,1])block(steel,x+s*.079,h*.477,mid+w*.221*k,.053,h*.691,.057)
    }else{
      const n=Math.max(3,Math.min(8,Math.round(h/.156)))
      for(let i=0;i<n;i++){
        block(i%4?cast:zinc,x+s*.089,h*(.217+.493*i/(n-1)),mid,.082,h*.249/n,w*.763)
      }
    }
    if(h>.53) {
      block(a.band,x+s*.084,h*.613,mid+w*.43,.077,h*.234,w*.074)
      block(a.light,x+s*.113,h*.632,mid+w*.437,.03,.04,w*.039)
    }
  }
}

// Filtration plant occupies a real, bounded cut-out at the end of the
// strip. The roof inlet is a horizontal cassette, a cowl or a dust trap.
function filter(a:Shop,x:number,z:number,l:number,d:number,peak:number) {
  const { hot,cold,lod,near,block,paint,band } = a
  const h=peak*.546
  const lip=Math.min(.142,.091*h)
  const c=Math.min(.474,l*.166,d*.164)
  if(!lod) {
    block(a.seam,x,h*.719,z,l,h*1.438,d)
    return
  }
  casing(a,x,z,[[0,l-.143,d-.143,c*.842,iron],[.29*h,l,d,c,paint],
    [h-lip,l,d,c,band],[h,l-2*lip,d-2*lip,c-.586*lip,paint]],cast)
  const r=Math.min(l,d)*.314
  if(cold) {
    hatch(a,x,z-d*.168,h,l*.743,d*.474,a.insulator,peak*.193)
    block(band,x,h+.04*peak,z+d*.282,l*.581,.092*peak,d*.104)
  } else if(hot) {
    flue(a,x-l*.177,h,z-d*.183,r*.854,peak*.327,paint)
    flue(a,x+l*.214,h,z+d*.139,r*.572,peak*.21,a.seam)
  } else {
    fan(a,x,h,z,r,peak*.234,9,true)
    hatch(a,x,z+d*.39,h,l*.573,d*.096,band,.156)
    block(iron,x,h+.049,z-d*.387,l*.609,.098,d*.091)
    if(near){
      for(const k of [-3,-2,-1,0,1,2,3]){
        block(k%3?zinc:paint,x+k*l*.083,h+.108,z-d*.386,l*.032,.023,d*.087)
      }
    }
  }
  if(near)for(const s of sides){
    const u=x+l*.5*s
    const D=d*.394
    block(iron,u,h*.467,z,.061,h*.31,D)
    block(paint,u+s*.024,h*.465,z,.045,h*.263,D*.92)
    block(s===1?a.light:zinc,u+s*.047,h*.534,z-D*.21,.028,h*.055,D*.287)
    block(band,u+s*.039,h*.468,z+D*.268,.04,h*.246,D*.185)
  }
  if(!near)return
  fins(a,x,h*.532,z+d*.5,l*.566,h*.247,1,a.seam,5)
  block(seal,x,h*.522,z-d*.5,l*.659,h*.284,.044)
}

export function lightwell(site:Drawing,frame:Plot,h:number,kind:Opening) {
  const a=shop(site,frame,h)
  const order=section(a,site.lease.name,kind)
  const length=frame.length*.864, width=frame.width*.793
  const n=order.count, pitch=width/n
  const d=pitch-(n===1?.08:.541)
  const e=length*.5
  for(let j=0;j<n;j++) {
    const b=(j+.5-n*.5)*pitch-d*.5
    const end=(j+site.index+(a.hot?1:0))%2===0
    const plant=order.exchange&&(j===0||kind==='nursery'&&j===n-1)
    const trim=plant?Math.min(6.28,Math.max(2.391,length*(a.cold?.283:a.hot?.167:.227))):0
    // Each row has its own service end, staggered around the aisle.
    const shift=j===0?0:Math.min((a.cold?.215:a.hot?.149:.096)*length,a.cold?4.816:3.218)
    const left=-e+(end?trim:shift),right=e-(end?shift:trim)
    const top=j===0?h:h*(j%2?a.cold?.696:.813:a.hot?.668:.906)
    const f:Section={
      a,left,right,phase:11*j+site.index,lights:kind==='nursery'||kind==='sunroom',
      bays:Math.max(2,Math.round((right-left)/(a.near?2.846:5.984))),
      tint:kind==='nursery'?metal.glass(a.cold?0x42616d:a.hot?0x455044:0x385453):a.pane,
      top:top-(a.near?.1545:a.lod?.1355:0),
    }
    const line=profile(f,kind,b,d,j,order)
    enclosure(f,line,kind)
    if(plant) {
      const l=trim-.417, span=Math.min(1.671*l,d-.244)
      const s=end?-1:1, axis=b+d*.5
      filter(a,s*(e-.5*trim),axis,l,span,top)
      if(a.lod){
        // Supply and return bridge the gap between the removable machine
        // and the chamber. Set the flange below the lowest glazed sill.
        const x=(end?left:right)+s*.118
        for(const k of sides) {
          const z=axis+k*span*.303
          a.block(iron,x,top*.122,z,.509,top*.097,span*.162)
          if(a.near) {
            a.block(k===1?a.band:steel,x,top*.122,z,.062,top*.139,span*.209)
            a.block(zinc,x+s*.084,top*.122,z,.043,top*.119,span*.185)
          }
        }
      }
    }
  }
}
