import { type Yard, ink, rib, sides } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { cast, intake, jamb, lamp, pad, safety, slab, weld } from '../fabric/armour'
import { inland } from './reveal'

const smoked=metal.enamel(0x3e5453)
const copper=metal.turned(0x9a724c)
const weave=metal.grate(0x273134)

// Set the vertical rear face back 6 m for the A/C trunk and release
// headers. Front, sides and drawing limits stay put. The steel flanges
// return to the original rear plane and tie the separate bays together.
function returns(d:Yard,y:number,w:number,h:number) {
  d.box(rib,0,y,2.615,w,h,6.77)
  d.box(weld,0,y+.968,5.884,w-3.492,1.327,.227)
}

// The narrow vertical plates take the plenum loads down to the chord.
// Leave a split in each face for the heater circuit and telltales.
function drain(d:Yard,x:number,y:number,h:number) {
  const {box,mid,fine}=d
  slab(d,[x,y,25.161,h,3.973],-.38,4.723,cast,mid?.596:0)
  box(ink,x,y+.76,4.767,10.682,h-8.719,.917)
  for(const s of sides){
    box(d.lip,x+s*8.334,y+.19,4.724,4.352,h-7.4,2.258)
    if(!mid)continue
    const u=x+s*1.896
    box(s<0?copper:d.service,u,y,5.263,2.281,h-10.37,1.226)
    if(fine)for(const k of [-1,0,1])box(rib,u,y+h*k*.243,5.788,3.623,1.742,.387)
  }
  box(lamp,x,y+h*.18,5.56,7.974,2.456,.731)
}

// The end ducts are open beneath the occupied bays. The central fan
// filters have a common pipe chest behind a pair of service screens.
export function bleedSill(parent:Yard,skin:typeof cast){
  pad(parent,-2,-811,1122,476,48,110,54,skin,3.51)
  const d=inland(parent,-13,-1049)
  const {box,mid,fine}=d
  returns(d,53.577,964,8.117)
  box(ink,0,104.327,1.752,958,4.345,4.237)
  box(weld,0,105.831,3.711,957,2.771,3.319)
  slab(d,[0,80.3,254.822,41.423,6.824],-.381,1.872,smoked,.667)
  for(const s of sides){
    drain(d,s*137.114,80.467,56.138)
    drain(d,s*463.066,79.724,56.618)
    const x=s*298
    slab(d,[x,82.046,283.576,39.54,9.147],-.296,2.273,cast,.693,d.lip)
    jamb(d,[x,82.387,281.476,37.21,8.066],2.129,2.867,3.231,weld)
    box(weave,x,82.271,2.458,267,28.43,.93)
    const n=mid?5:3
    for(let j=0;j<n;j++){
      const y=69.28+(j+.5)*25.681/n
      box(j?rib:d.lip,x,y,3.527,265.271,15.871/n,2.937)
    }
    if(mid)for(let k=-3;k<=3;k++){
      const q=x+k*34.936
      box(rib,q,82.171,4.013,2.686,30.451,3.19)
      if(fine)for(const e of sides)
        box(d.lip,q,82.231+e*12.213,5.591,1.743,3.671,.439)
    }
    box(d.dim,x-s*45.73,65.179,5.11,131.981,1.577,1.373)
    intake(d,s*61.912,85.201,1.936,108.64,19.571,8)
    box(ink,s*62.137,69.017,2.726,114,9.848,3.068)
    for(let k=-1;k<=1;k++){
      const u=s*(62.137+k*35.361)
      box(k===1?safety:d.service,u,68.99,4.166,29.719,7.32,1.731)
      if(mid)box(k?rib:lamp,u,69.327,5.083,21.573,1.742,.752)
    }
  }
}

// A different type of sill below the hoist beds. There are two transport
// galleries with drop shutters, and a pressure manifold in each cheek.
// Telescoping guides align with the roller tracks on the weather deck.
export function freightSill(parent:Yard,skin:typeof cast) {
  pad(parent,-992.5,-896,879,786,20,109,62,skin,1.61)
  const d=inland(parent,-990,-1289)
  const {box,t,mid,fine}=d
  returns(d,27.811,736,13.276)
  box(ink,0,100.314,2.731,729,11.986,5.816)
  box(safety,0,100.794,5.651,711,1.916,.633)
  drain(d,0,64.31,73.019)
  for(const s of sides) {
    const x=s*127
    slab(d,[x,64.742,209.353,59.141,[5.284,5.284,13.73,13.73]],-.421,1.112,cast,.441)
    jamb(d,[x,64.77,207.173,57.17,[4.954,4.954,13.015,13.015]],.996,3.718,4.531,smoked)
    box(ink,x,62.78,1.179,192,43.161,1.222)
    for(let j=-1;j<=1;j++){
      const u=x+j*59.156
      box(j?weave:weld,u,63.387,1.689,56.748,40.587,1.324)
      box(d.service,u,71.32,2.587,54.137,16.392,1.533)
      box(j?d.dim:lamp,u,72.011,3.24,45.134,2.347,1.268)
      if(mid)for(let k=-1;k<=1;k++) {
        const q=u+k*15.928
        box(rib,q,52.016,2.42,13.781,14.421,1.972)
        if(fine)box(d.lip,q,55.343,3.473,10.473,2.547,.705)
      }
    }
    for(const e of sides){
      const q=x+e*27.56
      box(cast,q,65.674,3.381,8.142,53.26,4.497)
      box(d.lip,q,62.184,5.549,4.007,31.64,.716)
      if(mid)for(const k of sides)
        box(ink,q,63.483+18.954*k,5.452,6.891,3.136,.771)
    }
    drain(d,s*249.527,64.237,72.369)
    slab(d,[s*310.184,63.576,86.246,54.752,8.119],-.579,1.197,rib,.694)
    for(const h of [46.62,62.27,77.92]){
      box(smoked,s*309.736,h,1.96,73.872,11.416,2.826)
      t.pipe(h===62.27?copper:weld,[s*277,h,3.469],[s*342,h,3.469],2.361,mid?12:7)
      if(mid)for(const a of sides)box(ink,s*310+a*19,h,3.519,4.887,9.714,4.827)
    }
  }
}
