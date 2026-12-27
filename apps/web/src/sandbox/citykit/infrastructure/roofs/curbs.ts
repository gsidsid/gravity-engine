import { type V, add } from '../../../vessel/geometry.ts'
import { asset, type CitySocket } from '../../asset.ts'
import { type Stock, foundry, signs, socket, down, upright, shoe, gasket, oil } from '../stock.ts'
import { bolt, clip, iron, scuff, stamp, table, zinc } from '../precision.ts'

export function roof(name:string,size:[number,number,number],use:string,
  clearance:[number,number,number,number],draw:(a:Stock)=>void,ports:CitySocket[]) {
  return asset('rooftop-plant','rooftop-plant-'+name,size,{mount:'roof',use,clearance,sockets:ports},
    (w,t,f)=>draw(foundry(w,t,f)))
}

export function supports(x:number,z:number){
  return signs.flatMap(s=>signs.map(t=>socket('curb-'+(s>0?'r':'l')+(t>0?'f':'b'),[x*s,0,z*t],down)))
}

export function curbs(a:Stock,x:number,z:number,h:number) {
  const {g,m,fine,frost,dust,cut}=a
  for(const s of signs) {
    for(const t of signs){
      const q:V=[s*x,0,t*z]
      if(dust) {
        g.loft(m.tread,[[0,.208,.261,.089],[.09,.197,.262,.064],[h-.054,.094,.121,.03]],q,upright)
        g.band(iron,q,.089,.142,.207,.093,.012,fine?14:8,upright)
      }else {
        shoe(a,x*s,z*t,.327,.392,h-.046)
        if(frost)g.band(m.inlay,q,.081,h-.014,.111,.035,.011,fine?14:8,upright)
      }
      g.box(gasket,add(q,[0,h-.077,0]),[.259,.079,.246],cut*.43)
      if(fine)for(const k of signs){
        const u=x*s+.099*k
        g.pipe(zinc,[u,.045,z*t+.066],[u,h-.026,z*t+.066],.017,6)
      }
    }
    g.box(m.frame,[x*s,h,0],[.164,.106,2*z+.217],cut*.48)
    g.box(iron,[0,h-.024,z*s],[2*x+.113,.082,.156],cut*.31)
    if(fine) {
      g.box(oil,[x*s,h-.023,0],[.193,.053,2*z+.221],.009)
      for(const k of signs) {
        const q:V=[x*s,h+.061,z*k]
        stamp(a,scuff,q,table,clip(.154,.185,.017),.042,.006)
        bolt(a,q,table,.029)
      }
    }
  }
}

