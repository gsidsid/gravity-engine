import { type Coating, type V, X, Z } from '../../vessel/geometry'
import { type Bench, coal, sides, forward, steel, upright } from './craft.ts'
import { aged, ash, blueing, bolt, brass, buff, iron, label, nickel, scuffs } from './fabrication.ts'
import { linen, mill, oxide, runoff, tar } from './salvage.ts'
import { bone, celadon, clay, clinker, cobalt, firedOrder, pitcher } from './pottery.ts'
import { handwheel } from './orders.ts'

// Feedthrough ceramics with glazed rain sheds, an open conductor bore
// and two machined end ferrules. The shed pitch varies by voltage class.
export function bushing(b:Bench,c:V,r:number,h:number,coat:Coating,sheds:number){
  const {g,n,fine}=b
  const [x,y,z]=c
  g.band(coat,c,.024,h-.026,r*.542,r*.279,.005,n,upright)
  g.band(aged(brass,.791),c,0,.07,r*.673,r*.264,.005,n,upright)
  g.band(blueing,c,h-.063,h,r*.604,r*.261,.006,n,upright)
  for(let j=0;j<sheds;j++){
    const v=.066+j*(h-.13)/sheds,t=(h-.13)/sheds
    g.turn(aged(coat,.961+.052*Math.cos(j*9.16)),c,[
      [v+t*.227,r*.513],[v+t*.129,r*.854],[v+t*.046,r*.941],[v+t*.221,r],
      [v+t*.343,r*.993],[v+t*.589,r*.762],[v+t*.711,r*.522],
    ],n,upright)
  }
  if(fine){
    g.box(aged(iron,.717),[x,y+.033,z+r*.645],[.086,.047,.016],.003)
    label(b,[x,y+.033,z+r*.645+.008],.076,.038,'K'+sheds,buff,tar)
  }
}

// Insulating components are checked for hairline damage on individual
// saddles. Tall pieces on the back row share a clamp with the guide bar.
export function testRack(b:Bench){
  const {g,m,n,tube,fine}=b
  const x=-.241,z=-1.591
  g.box(blueing,[x,1.254,z-.208],[1.751,2.331,.31],.019)
  for(const s of sides){
    const u=x+s*.836
    g.box(m.frame,[u,1.32,z],[.089,2.432,.477],.021)
    g.box(iron,[u,.194,z],[.174,.193,.641],.011)
    tube(m.trim,[[u,.173,z-.212],[u,.173,z+.269],[u,2.687,z+.269],[u,2.687,z-.212],[u,2.271,z-.212]],.028,.104)
  }
  for(let j=0;j<3;j++){
    const y=.366+j*.689
    g.box(iron,[x,y,z],[1.727,.081,.506],.017)
    g.box(m.inlay,[x,y,z+.251],[1.734,.097,.038],.009)
    for(let k=0;k<3;k++){
      const u=x+(k-1)*.479
      if(j===1&&k===0)continue
      bushing(b,[u,y+.039,z+.026],.157,.454+.041*j,[bone,cobalt,celadon][(k+j)%3],3+j)
      if(fine)label(b,[u,y,z+.27],.237,.062,'CT'+(j*3+k+1),linen,tar,true)
    }
    g.pipe(steel,[x-.882,y+.138,z+.218],[x+.89,y+.138,z+.218],.011,n)
  }
}

// The firing door swings on a full-height hinge pin. A separate
// eccentric handle pulls the latching yoke against the gasket.
export function firingLatch(b:Bench){
  const {g,m,n,fine,tube}=b
  for(const s of sides){
    const y=1.566+s*.331
    g.box(mill,[2.138,y,1.803],[.279,.17,.339],.016)
    g.pipe(nickel,[2.186,y-.136,1.954],[2.186,y+.139,1.954],.069,n)
    g.box(m.inlay,[.825,y,1.802],[.213,.157,.296],.019)
    g.pipe(iron,[.815,y,1.908],[.815,y,2.039],.047,n)
    bolt(b,[.815,y,2.039],.027)
  }
  g.pipe(steel,[2.186,1.017,1.954],[2.186,2.109,1.954],.037,n)
  tube(aged(iron,.782),[[.822,1.234,1.986],[.622,1.234,1.986],[.622,1.897,1.986],[.821,1.897,1.986]],.042,.081)
  g.pipe(coal,[.622,1.373,1.986],[.622,1.764,1.986],.056,n)
  g.pipe(m.trim,[.625,1.557,1.979],[.792,1.557,2.041],.045,n)
  handwheel(b,[.792,1.557,2.045],.141)
  // A second retainer and the annular heater sit behind the blast bars.
  g.band(blueing,[1.448,1.561,1.739],.078,.12,.566,.463,.004,2*n,forward)
  g.band(aged(m.glow,.819),[1.448,1.561,1.739],.084,.109,.466,.453,0,2*n,forward)
  b.w.lamp([1.441,1.569,1.879],0xff9843,.558,-.617)
  if(fine){
    scuffs(b,[1.051,.533,1.848],X,Z,.811,.013,17,nickel,11)
    runoff(b,[1.393,.808,1.848],Z,.861,.202,aged(m.inlay,.64),76,14)
  }
}

// A porous outer jar sweats into a drained basin. The denser liners
// and spare closures are left above it, dry and clear of the sediment.
export function filterBench(b:Bench){
  const {g,m,n,fine,tube}=b
  const z=-1.613
  g.box(aged(clinker,.927),[1.315,.493,z],[1.991,.786,.759],.023)
  g.box(iron,[1.316,.921,z],[2.074,.131,.893],.021)
  for(const s of sides){
    const u=1.304+s*.581
    g.box(mill,[u,.921,z-.329],[.101,1.618,.127],.011)
    g.box(aged(m.trim,.74),[u,1.817,z-.227],[.143,.474,.417],.021)
    g.pipe(nickel,[u,1.861,z-.224],[u,1.861,z+.121],.024,n)
    g.pipe(iron,[u,1.87,z+.121],[u,1.652,z+.121],.034,n)
    const c:V=[u,.983,z]
    g.turn(clay,c,[[0,0],[0,.129],[.063,.193],[.327,.289],[.529,.244],[.622,.186],[.643,.191],[.657,.167],[.647,.136],[.466,.184],[.342,.211],[.068,0]],n*2,upright)
    for(const y of [.277,.343])g.band(m.trim,c,y,y+.026,.292,.248,.004,n,upright)
    g.pipe(brass,[u,1.17,z+.107],[u,1.17,z+.349],.034,n)
    handwheel(b,[u,1.173,z+.347],.081)
    label(b,[u,.921,z+.4465],.292,.079,'F'+(s+2),linen,tar,true)
  }
  tube(aged(oxide,1.171),[[.725,1.86,z-.311],[.725,2.011,z-.311],[1.885,2.011,z-.311],[1.885,1.863,z-.311]],.033,.074)
  g.box(mill,[1.318,2.099,z],[2.039,.119,.562],.016)
  for(let i=0;i<5;i++){
    const c:V=[.533+.391*i,2.157,z+.021]
    if(i%2)pitcher(b,c,.123,.387,celadon,true)
    else firedOrder(b,c,.116,.319,aged(bone,.722),2)
  }
  if(fine){
    g.box(ash,[1.307,.511,z+.375],[1.844,.547,.053],.012)
    runoff(b,[1.287,.727,z+.4015],Z,1.642,.502,oxide,43,26)
  }
}
