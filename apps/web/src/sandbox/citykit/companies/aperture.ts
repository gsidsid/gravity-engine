import { campaignRows, posterWidth, posterHeight } from './campaigns.ts'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { V } from '../../vessel/geometry'

export { campaignRows, posterWidth, posterHeight }
const glass=metal.glass(0x18242a)

// Atlas page directions as seen from the pavement. The small portrait
// uses the first 336 pixels of the same image as a high-rise banner.
// Two adjacent half-strips reproduce its signature and product line.
export function adPane(g:Works,row:number,center:V,u:V,n:V,w:number,h:number,counter=false){
  if(row<0||row>=campaignRows||!Number.isInteger(row))throw new RangeError('Unknown glass campaign')
  const ratio=w/h
  const point=(a:number,b:number):V=>[center[0]+a*u[0],center[1]+b,center[2]+a*u[2]]
  const pane=(left:number,right:number,x:number,y:number,dx:number,dy:number,turned=false)=>{
    const t=g.g,{uv}=t.content(),i=uv.length
    t.face([point(left,h*.5),point(right,h*.5),point(right,-h*.5),point(left,-h*.5)],glass,n)
    for(let j=0;j<4;j++){
      const a=j===1||j===2?1:0,b=j<2?0:1
      const s=x+(turned?b:a)*dx
      const v=y+(turned?1-a:b)*dy
      uv[i+2*j]=-1.06-.4*s/posterWidth
      uv[i+2*j+1]=-40-(row*256+v)/posterHeight
    }
  }
  if(counter){
    const pair=ratio>6.3
    const span=ratio*34/(pair?2:1)
    if(span>166)throw new RangeError('Counter glass is wider than the strip')
    if(pair)pane(-w*.5,0,1764-span*.5,213,span,34)
    pane(pair?0:-w*.5,w*.5,1954-span*.5,213,span,34)
  }else if(ratio>6.3){
    pane(-w*.5,0,1544,8,496,88)
    pane(0,w*.5,1544,112,496,88)
  }else if(ratio>3.32)pane(-w*.5,w*.5,1544,8,496,88)
  else if(ratio<1.11)pane(-w*.5,w*.5,584,8,336,240,true)
  else pane(-w*.5,w*.5,8,8,560,240)
}
