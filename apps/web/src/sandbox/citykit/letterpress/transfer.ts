import { pressurePrint, type Press, type Stencil } from '../../light/ink'
import { setLine, type Outline, type Standard } from './measure'

type Cut = { left:number; right:number; top:number; bottom:number; outline:Float32Array }
const dies = new WeakMap<Outline,Cut>()

/** Normalize the oriented outline into a square and split it across eight
 * horizontal bands. A close pixel usually sees only two or four edges.
 * Vertical bars in adjacent bands butt exactly at the band boundary. */
function cut(form:Outline):Cut {
  const old=dies.get(form)
  if(old)return old
  let left=Infinity, right=-Infinity, top=-Infinity, bottom=Infinity
  const [,xy,ends]=form
  for(let i=0;i<xy.length;i+=2){
    left=Math.min(left,xy[i]); right=Math.max(right,xy[i])
    bottom=Math.min(bottom,xy[i+1]); top=Math.max(top,xy[i+1])
  }
  const x=(i:number)=>(xy[2*i]-left)*2/(right-left)-1
  const y=(i:number)=>(xy[2*i+1]-bottom)*2/(top-bottom)-1
  const table=new Array<number>(12).fill(0)
  for(let k=0;k<8;k++){
    table[k]=table.length/4
    const low=k*.25-1, high=low+.25
    let start=0
    for(const end of ends){
      for(let i=start;i<end;i++){
        const j=i+1<end?i+1:start
        const a=y(i), b=y(j)
        if(a===b||Math.min(a,b)>=high||Math.max(a,b)<=low)continue
        const p=Math.max(low,Math.min(high,a)), q=Math.max(low,Math.min(high,b))
        const slope=(x(j)-x(i))/(b-a)
        table.push(x(i)+(p-a)*slope,p,x(i)+(q-a)*slope,q)
      }
      start=end
    }
  }
  table[8]=table.length/4
  const result={ left,right,top,bottom,outline:Float32Array.from(table) }
  dies.set(form,result)
  return result
}

type Anchor = 'left' | 'centre' | 'middle'
/** Draw the identical ink on the vector receiver and the low-frequency
 * canvas. The vertical registration is the baseline except on a centred
 * surface marking. Supply dimensions in the sheet's own coordinate space. */
export function transfer(
  c:CanvasRenderingContext2D, words:string, x:number, y:number, width:number, height:number,
  anchor:Anchor='left', bold=true, standard:Standard='flight',
){
  const line=setLine(standard,words,width,height,bold)
  if(!line.sorts.length||!(line.scale>0))return
  const dx=x+(anchor==='left'?line.width*.5:0)
  const dy=y-(anchor==='middle'?line.baseline:0)
  const fill=(brush:CanvasRenderingContext2D)=>{
    brush.beginPath()
    for(const {x:offset,form:[,xy,ends]} of line.sorts){
      let j=0
      for(const end of ends){
        brush.moveTo(dx+(offset+xy[2*j])*line.scale,dy-xy[2*j+1]*line.scale)
        for(j++;j<end;j++)brush.lineTo(dx+(offset+xy[2*j])*line.scale,dy-xy[2*j+1]*line.scale)
        brush.closePath()
      }
    }
    brush.fill()
  }
  const print=(c as typeof c & {[pressurePrint]?:Press})[pressurePrint]
  if(!print)return fill(c)
  const stamps:Stencil[]=[]
  for(const {x:offset,form} of line.sorts){
    const {left,right,top,bottom,outline}=cut(form)
    stamps.push({
      x:dx+(offset+.5*(left+right))*line.scale,
      y:dy-.5*(top+bottom)*line.scale,
      width:(right-left)*line.scale,height:(top-bottom)*line.scale,outline,
    })
  }
  print(stamps,fill)
}
