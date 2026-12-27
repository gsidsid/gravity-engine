import type { Coating, V } from '../../vessel/geometry'
import { Z } from '../../vessel/geometry'
import type { Yard } from '../../urban/admiralty/works'
import { inscription } from '../../urban/estates/front'
import { weld } from '../fabric/armour'

// The municipal stencil is alphabetic. Miter a separate terminal flag
// onto the 1 rather than borrowing a letter or stretching a bitmap.
export function a1(d:Yard,x:number,y:number,z:number,h:number,m:Coating){
  const k=h*.1,rise=Math.min(.122,k*.29)
  inscription(d.g,'A',[x-k*1.862,y,z],h*.83,h,m,true,true,rise)
  const stamp=(p:[number,number][])=>{
    const points=p.map(([a,b]):V=>[x+a*k,y+b*k,z+rise])
    const back=([a,b]:V):V=>[a,b,z-.017]
    d.t.face(points,m,Z)
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length]
      d.t.face([a,b,back(b),back(a)],weld,[b[1]-a[1],a[0]-b[0],0])
    }
  }
  stamp([[3.834,-4.69],[5.214,-4.69],[5.214,4.69],[3.834,4.69]])
  stamp([[2.23,1.16],[3.834,2.764],[3.834,4.69],[2.23,3.086]])
}
