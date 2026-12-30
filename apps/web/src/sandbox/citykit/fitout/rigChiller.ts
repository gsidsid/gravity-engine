import { articles } from './maker'
import { metal } from '../../port/metalwork'
import { type Bench, sides, upright, towards, gasket, titanium, blackOxide, nickel, bronze,
  cable, soot, fired, seal, tube, legend } from './rigBench'

const oxide = metal.satin(0x66604e)
const pump = metal.satin(0x425a60)
const needle = metal.enamel(0xb16137)

// A pumped two-pass cold trap. The suction accumulator is insulated and
// taller than the oil separator. All four corners of the exchanger are
// bolted into a removable frame. The upper jumper feeds the cold rail.
export function chiller(b:Bench){
  const {at,t,block,union,stud,pad,near}=b
  const tint=articles[1].shell
  const n=near?28:14
  for(const side of sides){
    const tall=side<0,x=tall?-.802:.812,z=.638
    const o=at(x,1.175,z),r=tall?.193:.158,h=tall?1.299:1.037
    pad(x,z,tall?.418:.353,.527)
    t.turn(blackOxide,o,[[.046,.0],[.046,r-.015],[.061,r+.012],[.157,r+.012],[.205,r-.015]],n,upright)
    t.turn(tall?fired:titanium,o,[[.151,r-.028],[.19,r],[h-.114,r],
      [h-.068,r-.014],[h-.024,r-.055],[h,.055],[h,0]],n,upright)
    t.band(tint,o,h-.237,h-.164,r+.008,r-.022,0,n,upright)
    t.band(nickel,o,.286,.347,r+.015,r-.013,0,n,upright)
    t.turn(blackOxide,o,[[h-.02,.041],[h+.038,.041],[h+.059,.066],[h+.114,.066],[h+.134,.029]],10,upright)
    const v=1.175+h+.15
    block(bronze,x,v,z,.19,.081,.099,.013)
    // The manifold is formed above the coil, with a live hand valve
    // attached to each side of the saddle.
    t.pipe(tube,at(x,v,z),at(x,v+.129,z),.029,near?12:7)
    if(near){
      t.band(titanium,o,h-.063,h-.041,r+.004,r-.055,.003,n,upright)
      t.band(gasket,o,.246,.273,r+.006,r-.016,.003,n,upright)
      for(const a of [.162,.37,h-.129]){
        const height=1.175+a
        t.band(a>.39?blackOxide:oxide,o,a,a+.023,r+.005,r-.012,.003,n,upright)
        block(a>.39?nickel:soot,x+.027,height+.012,z+r,.074,.035,.021,.004)
      }
      // Pressure warning die on the service side, protected by two
      // narrow rails. The metal back cuts into the curved skin.
      block(blackOxide,x,1.76,z+r,.182,.228,.061,.009)
      block(tall?seal:oxide,x,1.773,z+r+.032,.155,.174,.013,.003)
      for(let i=0;i<6;i++)
        block(i===0?legend:nickel,x-.015*(i%2),1.843-i*.021,z+r+.039,i%2?.085:.119,i===0?.016:.006,.004)
      for(const sign of sides)block(nickel,x+sign*.085,1.762,z+r+.031,.012,.191,.011)
      const handle=at(x,v,.784)
      t.pipe(titanium,at(x,v,.655),handle,.021,10)
      t.band(tall?pump:seal,handle,-.023,.009,.078,.061,.003,18,towards)
      for(let i=0;i<3;i++){
        const a=2*Math.PI*i/3
        t.beam(blackOxide,at(x+.014*Math.cos(a),v+.014*Math.sin(a),.778),
          at(x+.071*Math.cos(a),v+.071*Math.sin(a),.778),.012,.011)
      }
      stud(x,v,.786,.018)
    }
  }
  // The same pipe remains visible in the long view. There is no loose
  // free end over the discharge manifold.
  union(tube,[[-.802,2.733,.638],[-.802,2.806,.638],[-.721,2.887,.638],
    [.726,2.887,.638],[.812,2.801,.638],[.812,2.481,.638]],.027)
  block(blackOxide,0,1.203,.665,1.232,.149,.521,.016)
  block(tint,-.013,1.826,.577,1.167,1.192,.292,.033)
  block(gasket,-.002,1.879,.721,.984,.881,.108,.009)
  block(blackOxide,.005,1.283,.789,1.098,.128,.247,.012)
  // Horizontal pressed foil with an actual dark gap behind each blade.
  const count=near?24:9
  for(let i=0;i<count;i++){
    const y=1.466+.823*(i+.5)/count
    block(i%3===0?titanium:oxide,-.003,y,.798,.987,.424/count,.114)
    if(near)block(nickel,-.003,y+.006,.856,.956,.005,.009)
  }
  for(const side of sides){
    const x=side*.503
    block(blackOxide,x,1.86,.805,.074,1.05,.198,.011)
    block(titanium,x,1.867,.902,.049,.961,.037,.006)
    if(near){
      for(let i=0;i<5;i++)stud(x,1.435+.217*i,.921,.011)
      t.pipe(tube,at(side*.579,1.292,.616),at(side*.579,2.318,.616),.046,12)
    }
  }
  block(titanium,-.01,2.36,.762,1.146,.123,.297,.014)
  // Input and return fittings actually penetrate the vessels and the
  // bearing blocks of the central core.
  union(bronze,[[-.797,1.589,.767],[-.657,1.589,.767],[-.573,1.505,.767],[-.499,1.505,.767]],.027)
  union(pump,[[.817,2.01,.731],[.675,2.01,.731],[.587,1.922,.731],[.473,1.922,.731]],.035)
  // A pressure bracket is fully supported on the header.
  block(soot,-.053,2.432,.775,.734,.224,.213,.021)
  block(titanium,-.054,2.461,.879,.681,.173,.043,.009)
  for(const x of [-.263,-.041]){
    const o=at(x,2.469,.915)
    t.band(blackOxide,o,-.038,.037,.094,0,.006,near?24:10,towards)
    t.band(nickel,o,.016,.058,.089,.069,.003,near?24:10,towards)
    t.band(fired,o,.033,.043,.072,0,0,near?22:10,towards)
    if(!near)continue
    for(let j=0;j<13;j++){
      const a=1.2*Math.PI-j*.115*Math.PI
      const p=(r:number)=>at(x+r*Math.cos(a),2.469+r*Math.sin(a),.959)
      t.beam(j>10?needle:soot,p(j%3?.051:.044),p(.06),.003,.004)
    }
    t.beam(needle,at(x,2.469,.958),at(x+(x<-.2?-.039:.037),2.497,.958),.007,.005)
    stud(x,2.469,.961,.008,blackOxide)
  }
  if(!near)return
  for(const s of sides){
    // Coil hold-downs and insulating blocks occupy real bracket sites.
    const x=s*.243
    block(soot,x,1.866,.867,.029,.969,.049,.004)
    for(const y of [1.45,2.285]){
      block(pump,x,y,.897,.069,.046,.028,.006)
      stud(x,y,.909,.01)
    }
    block(blackOxide,x,1.315,.913,.154,.083,.045,.008)
    block(tint,x,1.316,.94,.129,.052,.013,.003)
    block(titanium,s*.473,2.385,.828,.088,.224,.113,.01)
    stud(s*.473,2.451,.884,.014)
  }
  // The service branch isolates the test head from the suction line.
  union(nickel,[[-.644,2.887,.638],[-.644,2.76,.638],[-.521,2.637,.638],
    [-.431,2.637,.638],[-.372,2.578,.638],[-.372,2.372,.638]],.019)
  union(cable,[[.19,2.463,.852],[.329,2.463,.852],[.393,2.399,.852],
    [.393,1.371,.852],[.337,1.315,.852],[.258,1.315,.852]],.014)
  for(const side of sides){
    const a=side*.485
    t.pipe(nickel,at(a-.036,2.887,.638),at(a+.036,2.887,.638),.042,8)
    t.pipe(gasket,at(a,2.394,.638),at(a,2.85,.638),.021,8)
    block(blackOxide,a,2.84,.638,.068,.048,.058,.007)
  }
  block(soot,.169,2.455,.909,.155,.077,.03,.007)
  block(pump,.168,2.465,.925,.133,.027,.009)
  for(let i=0;i<4;i++)block(i===3?bronze:nickel,.128+i*.027,2.464,.93,.013,.013,.005)
}
