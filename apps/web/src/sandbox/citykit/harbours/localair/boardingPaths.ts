import { type Yard, ink } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import type { Coating } from '../../../vessel/geometry'
import { paint } from '../sill'
import { stationNumber } from '../rangespan/joinery'
import { amber, cyan, hands } from './airType'
import type { LocalPad } from './locations'

const airside=metal.stripe(0xdb9a49),landside=metal.stripe(0x4dacae)
const slate=metal.footway(0x37464a),grill=metal.grate(0x484341)
const ceramic=metal.footway(0xa7b5b2),brass=metal.tactile(0xa4794a)
const ash=metal.stripe(0xf1e9cc)
function barb(d:Yard,x:number,y:number,z:number,side:number,m:Coating,r:number){
  for(const k of hands){
    const a=x+k*r,b=z-side*r*.67,v=z+side*.32*r
    d.t.face([[x,y,v],[a,y,b],[a,y,b+side*.38*r],[x,y,v+side*.38*r]],m,[0,1,0])
  }
}

// An interchange at each stand. A teal run points down to the railway,
// amber returns to air. Guides stay on the lit side of the tactile line.
export function routes(d:Yard,pads:LocalPad[],edge:number){
  const {x,y}=pads[1],z=edge-31
  const span=pads[2].x-x
  for(const s of hands){
    const colour=s>0?airside:landside
    const light=s>0?amber:cyan
    for(const p of pads){
      const u=p.x
      paint(d,slate,u,y+.096,z+s*7.798,4.032,10.96)
      paint(d,colour,u,y+.101,z+s*7.729,3.875,10.747)
      paint(d,ink,u,y+.106,z+s*7.782,3.646,10.525)
      for(let j=0;j<3;j++)barb(d,u,y+.111,z+s*(3.381+j*2.534),s,j===1?light:ash,.874)
      if(s>0)stationNumber(d,pads.indexOf(p)+1,u,y+.115,z+11.431,1.732,true)
      if(!d.mid)continue
      for(const k of hands){
        const a=u+k*4.824
        paint(d,d.dry?grill:d.ice?ceramic:slate,a,y+.095,z+s*8.992,2.916,7.916)
        paint(d,colour,a+k*1.313,y+.106,z+s*9.072,.172,7.392)
        for(let i=0;i<6;i++){
          const q=z+s*(5.614+i*1.31)
          paint(d,i===1?light:ink,a,y+.108,q,2.046,.119)
          if(d.fine)paint(d,ash,a-k*.986,y+.118,q,.21,.189)
        }
      }
    }
    for(const dir of hands){
      const a=x+dir*span*.5
      const strips=d.dry?11:d.ice?14:9,step=(span-12)/strips
      for(let i=0;i<strips;i++){
        const u=a+(i+.5-strips*.5)*step
        if(d.dry){
          paint(d,grill,u,y+.092,z+s*2.912,step-.374,1.917)
          paint(d,brass,u,y+.096,z+s*2.06,step-.463,.184)
          if(d.mid)for(let j=-2;j<=2;j++)paint(d,ink,u+j*step*.173,y+.097,z+s*2.975,.128,1.366)
        }else if(d.ice){
          paint(d,slate,u,y+.094,z+s*2.24,step-.188,3.404)
          paint(d,ceramic,u,y+.098,z+s*2.174,step-.431,2.98)
          if(d.mid)paint(d,landside,u,y+.104,z+s*2.403,step-.56,.228)
        }else{
          paint(d,slate,u,y+.095,z+s*3.266,step-.283,1.362)
          paint(d,ash,u,y+.103,z+s*2.62,step-.216,.19)
          if(d.mid)paint(d,colour,u,y+.111,z+s*3.134,step*.686,.244)
        }
        paint(d,light,u,y+.112,z+s*3.66,d.ice?1.618:2.14,.116)
      }
    }
  }
}
