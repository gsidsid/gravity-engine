import { pair, seal } from '../tenants/workbench'
import { ash, brass, chalk, coal, elm, nickel, olive, paper,
  rust, steel, tea, vertical } from '../merchants/diningRoom'
import { type Room, gun, opal, pearl, slate, soffit, task } from './refectoryKit'

// Rolling test set. A high pressure receiver and its two-stage pump
// sit in a frame. The manometer can be read outside the hose loop.
export function pumpCart(r:Room,x:number,z:number){
  const {t,box,at}=r
  for(const s of pair){
    const u=x+.717*s
    t.pipe(steel,at(u,.173,z-.417),at(u,.173,z+.402),.047,8)
    for(const side of pair){
      const q=z+side*.361
      t.pipe(coal,at(u,.173,q-.068),at(u,.173,q+.067),.164,12)
      t.pipe(rust,at(u,.173,q+.048),at(u,.173,q+.079),.093,10)
    }
  }
  box(gun,x,.239,z,1.966,.179,.587)
  box(steel,x,.364,z-.028,2.076,.136,.791)
  const a=x-.529
  t.turn(olive,at(a,.387,z),[[0,0],[0,.181],[.101,.29],[.998,.291],
    [1.132,.224],[1.197,.076],[1.201,0]],12,vertical)
  for(const y of [.591,1.269]){
    t.pipe(nickel,at(a,y,z),at(a,y+.067,z),.305,12)
  }
  t.pipe(brass,at(a,1.556,z),at(a,1.681,z),.062,9)
  t.pipe(steel,at(a-.104,1.635,z),at(x+.65,1.635,z),.042,8)
  const b=x+.334
  box(rust,b,.56,z,.761,.284,.634)
  t.pipe(steel,at(b,.656,z),at(b,1.297,z),.183,13)
  t.pipe(nickel,at(b,1.243,z),at(b,1.641,z),.057,9)
  t.pipe(brass,at(b,1.121,z-.064),at(b,1.121,z+.266),.071,9)
  t.pipe(coal,at(b,1.121,z+.19),at(b,1.121,z+.314),.259,14)
  t.pipe(chalk,at(b,1.121,z+.289),at(b,1.121,z+.336),.206,14)
  t.beam(rust,at(b,1.121,z+.334),at(b+.079,1.248,z+.343),.024,.021)
  t.pipe(nickel,at(x+.841,.347,z-.193),at(x+.841,1.203,z-.193),.047,8)
  t.pipe(steel,at(x+.837,1.179,z-.193),at(x+1.311,1.322,z-.188),.048,8)
  t.pipe(seal,at(x+1.212,1.291,z-.187),at(x+1.421,1.353,z-.181),.07,8)
  // Compact dustproof head mounted to a fork in the roof channel.
  const q=z+.138,u=x+.101
  box(steel,u,2.999,q,.103,.629,.104)
  box(steel,u,2.674,q,.94,.073,.111)
  for(const s of pair)box(nickel,u+.429*s,2.584,q,.062,.251,.123)
  r.pan(rust,u,2.473,q,.854,.197,.361,.046)
  box(seal,u,2.389,q+.026,.837,.079,.369)
  box(task,u,2.344,q+.042,.73,.043,.233)
  r.light(u,2.311,q+.072,1.236,1.43,true,.24)
}

// Separately baffle the transports and winding drums. The film editor
// has a shallow amber recess. The heavier drums sit underneath a folded
// work light carried on a rail extending from each end of their own bed.
export function reelHood(r:Room,x:number,h:number,film:boolean){
  const {d,box,t,at}=r
  if(film){
    const z=d-.933
    box(gun,x,2.501,z-.177,2.538,.387,.781)
    box(slate,x,2.345,z+.172,2.623,.173,.157)
    box(coal,x,2.303,z-.187,2.439,.121,.511)
    box(opal,x,2.233,z-.09,2.147,.054,.174)
    for(const s of pair){
      const u=x+s*1.043
      t.pipe(steel,at(u,2.588,z-.114),at(u,soffit,z-.114),.022,7)
    }
    r.light(x,2.194,z-.051,1.112,1.21,false,.734)
    return
  }
  const v=d-1.181
  for(const s of pair){
    const u=x+s*1.307
    box(gun,u,h+.697,v,.112,1.459,.193)
    t.beam(steel,at(u,h+1.049,v),at(u,h+1.557,v+.437),.071,.074)
    box(nickel,u,h+1.498,v+.186,.107,.199,.653)
  }
  box(steel,x,h+1.568,v+.36,2.819,.144,.221)
  box(tea,x,h+1.522,v+.461,2.618,.19,.179)
  box(task,x,h+1.481,v+.343,2.497,.076,.156)
  r.light(x,h+1.419,v+.332,.774,1.32,true,.872)
}

// Pharmacy balance. Three hands of fine wire converge on each end of
// the suspended beam. The two pans are at slightly different heights.
export function apothecary(r:Room,x:number,z:number){
  const {box,t,at}=r
  const m=r.dry?ash:tea
  box(coal,x,.109,z,2.154,.189,.643)
  box(m,x,.538,z,2.248,.747,.768)
  box(steel,x,.61,z+.382,2.039,.469,.059)
  for(const s of pair){
    box(pearl,x+.502*s,.614,z+.413,.954,.409,.041)
    box(brass,x+.239*s,.71,z+.443,.231,.052,.024)
  }
  box(chalk,x,.933,z,2.339,.117,.866)
  const a=x-.222
  box(elm,a,1.021,z,1.377,.098,.338)
  t.pipe(brass,at(a,1.049,z),at(a,1.816,z),.041,9)
  t.pipe(steel,at(a,1.751,z-.083),at(a,1.751,z+.107),.073,9)
  t.beam(brass,at(a-.527,1.787,z),at(a+.536,1.72,z),.054,.05)
  for(const s of pair){
    const u=a+s*.499,y=1.193-.032*s
    for(let i=0;i<3;i++){
      const k=i*2.0944
      t.pipe(nickel,at(u+.205*Math.cos(k),y+.032,z+.205*Math.sin(k)),
        at(u,1.767-.033*s,z),.008,5)
    }
    t.turn(brass,at(u,y,z),[[0,0],[.027,.143],[.074,.229],
      [.088,.217],[.032,.101],[.024,0]],11,vertical)
  }
  box(elm,x+.714,1.061,z,.479,.16,.487)
  for(const s of pair){
    const u=x+.71+s*.103
    t.pipe(nickel,at(u,1.104,z+.01),at(u,1.251+.031*s,z+.01),.078,8)
  }
  // Milk glass protected by a ceramic lip on a pair of brass brackets.
  for(const s of pair){
    const u=x+.953*s
    box(brass,u,1.631,z-.289,.045,1.329,.049)
    box(elm,u,2.246,z-.093,.067,.063,.483)
    t.beam(brass,at(u,2.051,z-.284),at(u,2.229,z+.037),.024,.026)
  }
  box(m,x,2.193,z+.037,2.127,.153,.251)
  box(task,x,2.116,z+.045,1.93,.05,.149)
  r.light(x,2.081,z+.103,.861,1.412,true,.697)
}

// The baths use an enclosed ceramic lantern on the counter return.
// The package and pharmacy desks have separate ticket hardware.
export function wicketLight(r:Room,x:number,z:number){
  const {box,t,at,name}=r
  if(name==='LOCKERS'){
    const a=x-.317
    t.pipe(brass,at(a,2.253,z),at(a,soffit,z),.021,8)
    r.pan(tea,a,2.187,z,.549,.239,.373,.068)
    box(coal,a,2.094,z,.531,.086,.414)
    box(opal,a,2.038,z,.449,.064,.301)
    r.light(a,1.984,z+.022,.946,1.44)
    return
  }
  if(name==='FREIGHT'){
    const u=x-.916
    box(steel,u,1.508,z-.211,.116,1.169,.165)
    t.beam(steel,at(u,2.041,z-.197),at(x+.297,2.376,z+.081),.117,.082)
    box(rust,x+.344,2.324,z+.107,.972,.167,.311)
    box(gun,x+.341,2.246,z+.119,1.011,.074,.331)
    box(task,x+.341,2.203,z+.122,.841,.048,.171)
    r.light(x+.336,2.173,z+.148,1.18,1.535,true,.207)
    return
  }
  const wet=name==='PHARMACY'
  // Built into the public counter, the stock columns and header support
  // an inspection surface and shield the operator from direct glare.
  const post=wet?nickel:brass,m=wet?pearl:elm
  const a=x-.357
  for(const s of pair){
    const u=a+.689*s
    box(post,u,1.455,z-.216,.046,.979,.064)
    box(post,u,1.896,z-.059,.073,.072,.36)
  }
  box(m,a,1.933,z+.058,1.526,.178,.249)
  box(seal,a,1.852,z+.028,1.445,.061,.183)
  box(wet?task:opal,a,1.811,z+.051,1.322,.046,.121)
  r.light(a,1.778,z+.064,.634,1.227,wet,.396)
  box(slate,a,1.045,z+.143,.839,.091,.334)
  box(paper,a+.037,1.101,z+.147,.408,.027,.188)
}
