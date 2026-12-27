import { house } from './houses.ts'
import { type Dot, cut } from './vector.ts'
import { type Stamp, lockup, logo, hex, word } from './layout.ts'

export type Print=(a:Dot,b:Dot,c:Dot,rgb:number)=>void
function print(stamps:Stamp[],triangle:Print) {
  for(const {path,x,y,w,h,rgb,shear} of stamps){
    const p=([a,b]:Dot):Dot=>[x+w*a*.01+h*(.5-b*.01)*shear,176-y-h*b*.01]
    for(const band of cut(path,10).tiles) {
      triangle(p(band[0]),p(band[1]),p(band[2]),rgb)
      if(band.length>3)triangle(p(band[2]),p(band[3]),p(band[0]),rgb)
    }
  }
}

export function signature(id:number,triangle:Print) {
  const {dst}=lockup(id,768,162)
  for(const st of dst)st.y+=88
  print(dst,triangle)
}
export function headline(id:0|1|2):Stamp[] {
  const b=house(id),dst:Stamp[]=[]
  const product={...b,type:'engineering',stem:17,width:1.05,tracking:6}
  const small={...product,stem:13,tracking:17}
  if(id===0){
    // A promise in a single italic line, with a publisher's seal.
    word(dst,b,'Long after.',-79,80,572,134,hex(b.light),.15,3.6)
    logo(dst,0,315,65,79)
    word(dst,b,b.display,317,131,151,37)
  }else if(id===1){
    // The part number takes precedence over the supplier's lockup.
    word(dst,{...product,stem:20},'M90',-173,88,421,148,hex(b.accent),0,4)
    logo(dst,1,93,64,81)
    word(dst,b,b.display,273,64,233,70)
    word(dst,small,'ORBITAL REFIT',218,137,334,34)
  }else{
    logo(dst,2,-305,86,156)
    word(dst,{...product,stem:15,width:1.27},'AX7',-40,86,311,134,hex(b.light),.13,6)
    word(dst,b,b.display,267,63,230,62)
    word(dst,small,'NIGHT OPTICS',267,119,224,36,hex(b.accent))
  }
  return dst
}
export function campaignType(id:0|1|2,triangle:Print) {
  print(headline(id),triangle)
}
