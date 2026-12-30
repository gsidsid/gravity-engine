import { metal } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import { type Yard, iron, nickel, seal, sides, steel } from './yard'
import { deckScreen } from './deckScreen'
import { rampX, rampHalf } from './plan'
import { rampCheek } from './rampCheek'

const zinc=metal.satin(0x858887),collet=metal.turned(0x6e7069)
const boot=metal.elastic(0x242627)

// One roof bearing between each pair of two-car modules. Add a final
// intermediate support on the seven-table garage, inside the strip row.
export function deckGrid(b:Yard){
  const {u,tables}=b
  const axes=[rampX+rampHalf+.37,-3.478,3.378]
  for(let i=0;i<tables.length-1;i+=2){
    const station=(tables[i]+tables[i+1])*.5
    axes.push(station)
  }
  if(u-1.39-axes[axes.length-1]>10.5)axes.push((tables[tables.length-2]+tables[tables.length-1])*.5)
  return axes.concat(u-1.39)
}

function bearing(b:Yard,x:number,infill:boolean){
  const {box,t,v,fine,mid}=b
  if(infill)box(b.frame,x,6.955,v-.781,.385,3.594,.586)
  if(!mid)return
  // The roof slab starts at +8.685. Both independent end plates engage
  // the dark elastomer core. The vertical lamp remains in its own slot
  // on the face of each original, deeper pier.
  box(b.earth,x,8.467,v-.855,infill?1.017:1.273,.51,.917)
  box(steel,x,8.228,v-.769,infill?.807:1.124,.148,.984)
  box(boot,x,8.121,v-.787,.721,.124,.863)
  box(b.frame,x,7.941,v-.722,.67,.338,.784)
  box(b.paint,x,5.786,v-.653,infill?.478:.648,.974,.731)
  if(!fine)return
  box(iron,x,5.496,v-.652,infill?.671:.81,.363,.847)
  box(zinc,x,6.256,v-.612,infill?.543:.721,.112,.817)
  box(steel,x,7.807,v-.711,.687,.126,.867)
  for(const s of sides){
    const u=x+s*(infill?.176:.249)
    box(infill?steel:iron,u,7.024,v-.496,.066,1.497,.197)
    box(zinc,u,5.914,v-.301,.057,.477,.067)
    t.pipe(collet,[u,5.548,v-.253],[u,5.548,v-.197],.041,6)
    t.pipe(nickel,[x+s*.274,8.22,v-.303],[x+s*.274,8.22,v-.244],.037,6)
    // These short steel webs act as anti-lift stops on the elastomer.
    box(b.frame,x+s*.375,8.143,v-.766,.087,.248,.702)
  }
}

function guard(b:Yard,x0:number,x1:number,rim:Coating){
  const {v,box,fine}=b
  const m=(x0+x1)*.5,w=x1-x0
  // A telescoping stainless liner bridges the break in the crash cap.
  // Keep the low lip behind the enamel and above the tenant fasciae.
  box(b.frame,m,5.196,v-.672,w-.164,.205,.537)
  box(rim,m,5.32,v-.469,w-.173,.123,.417)
  if(!fine)return
  box(seal,m,5.226,v-.372,w-.33,.071,.113)
  box(nickel,m,5.36,v-.255,w-.301,.041,.061)
  for(const s of sides){
    const a=m+s*(w*.5-.553)
    box(iron,a,5.301,v-.484,.183,.179,.511)
    box(steel,a,5.318,v-.236,.141,.114,.043)
  }
}

export function deckPier(b:Yard){
  const {v,u,mid,box}=b
  const edge=rampX+rampHalf
  const axes=deckGrid(b)
  if(!mid)box(b.skin,(edge+u-.495)*.5,5.145,v-.716,u-edge-.332,.164,.668)
  for(let i=0;i<axes.length;i++){
    bearing(b,axes[i],i>2&&i<axes.length-1)
    if(i===0)continue
    if(mid)guard(b,axes[i-1],axes[i],b.ice?b.skin:b.dry?collet:zinc)
    // Preserve the full view up the middle to the first inspection
    // strip. Also leave the parked noses and far-end strip in view.
    if(i===1||i===3)deckScreen(b,axes[i-1]+.399,axes[i]-.389,i===1)
  }
  if(mid){
    const last=axes[axes.length-1]
    box(iron,(axes[0]+last)*.5,8.531,v-.537,last-axes[0],.374,.394)
    rampCheek(b)
  }
}
