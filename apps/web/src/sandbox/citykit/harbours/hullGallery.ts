import type { Yard } from '../../urban/admiralty/works'
import { coat, seat } from '../summits/section'
import { throat } from '../summits/duct'
import { axis as a, flank, patch, ash, pump, raw, lining, forged, copper, stain, bone, lamp, yardLight } from './hullStock'

// Common access gallery between the thrust blocks. Both dogged airlocks
// open onto grating at the same sill. The rear handrail is omitted
// deliberately along the pressure boundary.
export function gallery(d:Yard) {
  const y=-165.64
  seat(d,raw,[a-62,a+62,y-1.08,y,106.62,117.96],2.32)
  coat(d,ash,[a-59,a+59,y-.91,y-.16,117.79,118.35],.27)
  seat(d,patch,[a-59.6,a+59.6,y-.05,y+.16,116.98,117.71])
  for(const s of flank){
    const x=a+34*s
    const back=throat(d,x,-163.08,8.7,5.86,106.89,110.1,1.48,.67,pump,lining)
    for(const j of flank){
      const p=x+j*1.61
      coat(d,j<0?raw:patch,[p-1.54,p+1.54,y-.06,y+4.48,back-.03,back+.48],.59)
      if(d.mid)coat(d,lining,[p-.91,p+.91,y+2.4,y+3.11,back+.39,back+.62],.23)
    }
    coat(d,yardLight,[x-2.16,x+2.16,y+4.42,y+4.91,109.93,110.33],.15)
    const u=a+15.41*s
    const port=throat(d,u,-158.46,25.42,6.43,106.79,111.84,1.82,.98,patch,lining)
    coat(d,lamp,[u-10.97,u+10.97,-159.28,-157.46,port-.08,port+.67],.59)
    for(let j=-1;j<=1;j++){
      const q=u+j*5.51
      coat(d,ash,[q-.36,q+.36,-160.84,-156.13,port+.33,111.41],.27)
    }
    const p=a+49.3*s
    coat(d,raw,[p-10,p+10,-163.13,-156.78,106.8,109.04],1.72)
    coat(d,lining,[p-8.16,p+8.16,-161.96,-157.93,108.85,109.67],.85)
    if(d.mid)for(let j=0;j<4;j++){
      const q=p-6.3+4.19*j
      coat(d,j===0?stain:patch,[q-1.68,q+1.68,-161.44,-158.46,109.46,110.32],.42)
    }
    for(const i of [8.8,19.4,48.1,57.7]){
      const q=a+s*i
      coat(d,ash,[q-1.31,q+1.31,y-1.61,y-.8,106.9,117.22],.38)
    }
    if(!d.mid)continue
    // The feed is actually mounted to the cowling shelf behind the
    // guard rail, with isolation collars on the central take-off.
    for(let i=0;i<2;i++){
      const p=-163.61+i*1.14
      d.t.pipe(i?copper:raw,[a+s*.68,p,107.68],[a+s*28.46,p,107.68],.41,8)
      for(const t of [7.24,19.7,27.86]){
        const q=a+t*s
        coat(d,forged,[q-.29,q+.29,p-.53,p+.53,106.92,108.22],.22)
      }
    }
    coat(d,stain,[a+s*2.42-1.87,a+s*2.42+1.87,y+.18,y+3.72,106.87,109.22],.62)
    coat(d,bone,[a+s*2.42-1.16,a+s*2.42+1.16,y+1.32,y+1.78,109.1,109.34],.12)
    const b=a+49.66*s
    seat(d,ash,[b-4.32,b+4.32,y-.12,y+1.47,112.54,115.24],.54)
    seat(d,stain,[b-4.41,b+4.41,y+1.41,y+1.78,112.41,115.36],.46)
  }
  const z=117.36
  for(let i=0;i<=30;i++){
    const p=a-58.8+i*3.92
    seat(d,i%5?raw:stain,[p-.093,p+.093,y+.08,y+1.37,z-.091,z+.091])
    if(d.fine&&i%2===0)
      seat(d,lining,[p+.31,p+.48,y-.02,y+.044,111.46,116.15])
  }
  for(const h of d.mid?[.77,1.35]:[1.35])
    seat(d,forged,[a-58.93,a+58.93,y+h-.078,y+h+.078,z-.084,z+.084])
}
