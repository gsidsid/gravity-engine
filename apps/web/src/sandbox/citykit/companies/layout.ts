import { house, type House } from './houses.ts'
import { capital } from './caps.ts'
import { book } from './serif.ts'
export type Stamp={path:string;x:number;y:number;w:number;h:number;rgb:number;shear:number}
export const hex=(colour:string)=>parseInt(colour.slice(1),16)

export function logo(dst:Stamp[],id:number,x:number,y:number,size:number) {
  const h=house(id)
  h.plates.forEach((path,i)=>dst.push({path,x:x-size*.5,y:y-size*.5,w:size,h:size,rgb:hex(i?h.accent:h.light),shear:0}))
}

// The same drawing and spacing tables serve the cut lettering, printer's
// proofs, glass media and the suspended phosphor of a projection.
export function word(dst:Stamp[],h:House,value:string,x:number,y:number,
  width:number,height:number,colour=hex(h.light),shear=0,track=h.tracking) {
  const letters=[...value].map(ch=>h.type==='serif'?book[ch]:capital(ch,h))
  const ink=letters.reduce((sum,l)=>sum+l.w,0)*h.width+track*(letters.length-1)
  const k=Math.min(width/(ink+105*Math.abs(shear)),height/100)
  let left=x-ink*k*.5
  for(const letter of letters){
    if(letter.d)dst.push({path:letter.d,x:left,y:y-50*k,w:100*k*h.width,h:100*k,rgb:colour,shear})
    left+=k*(letter.w*h.width+track)
  }
}

export function lockup(id:number,width:number,height:number) {
  const dst:Stamp[]=[]
  const vertical=height>width*2.15
  const length=vertical?height:width
  const short=vertical?width:height
  const b=house(id)
  if(length<2.15*short){
    logo(dst,id,0,0,.955*short)
  }else{
    const size=Math.min(.93*short,length*.239)
    const gap=size*.21
    const start=(size+gap)*.5
    logo(dst,id,(size-length)*.5,0,size)
    word(dst,b,b.display,start,0,length-size-gap,Math.min(.74*short,.972*size))
  }
  return {dst,vertical}
}
