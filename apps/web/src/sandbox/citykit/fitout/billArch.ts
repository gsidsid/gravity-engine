import type { Site } from '../../urban/fronts/site'
import type { V,Coating } from '../../vessel/geometry'
import { hands, brass, nickel, iron, porcelain, steel } from './supportsKit'
import { black, copper, oxide, grey } from './skylineRig'

// Two visible faces share a pressed U-channel in section. The dark beds
// follow the light, including its straight returns. The sightlines
// between the top chord and the ribs stay open through the entire sign.
export function proscenium(b:Site,x:number,y:number,z:number) {
  const {t,box,fine}=b
  const spring=y+1.397
  const on=(a:number,r:number,d=0):V=>[x+d,spring+r*Math.sin(a),z+r*Math.cos(a)]
  const n=fine?22:11
  const bow=(m:Coating,web:Coating,r:number,h:number,d:number)=>{
    const section=(a:number)=>[on(a,r-h,-d),on(a,r+h,-d),on(a,r+h,d),on(a,r-h,d)]
    let a=section(0)
    for(let i=1;i<=n;i++){
      const c=section(i*Math.PI/n)
      for(const k of hands){
        const j=k<0?0:2
        t.face([a[j],c[j],c[j+1],a[j+1]],m,[k,0,0])
        const j0=k<0?0:1,j1=3-j0
        const out=(q:number):V=>[0,k*Math.sin(q),k*Math.cos(q)]
        const left=out((i-1)*Math.PI/n),right=out(i*Math.PI/n)
        t.face([a[j0],c[j0],c[j1],a[j1]],web,out((i-.5)*Math.PI/n),[left,right,right,left])
      }
      a=c
    }
  }
  for(let i=0;i<3;i++){
    const r=1.321-i*.347
    bow(black,iron,r,.158,.111)
    for(const k of hands){
      const foot=y-1.469
      box(black,x,(foot+spring)*.5,z+k*r,.222,spring-foot,.316)
    }
  }
  // Cast tie and the hanging porcelain key in the open throat.
  box(iron,x,y+1.069,z,.216,.793,.381)
  box(steel,x,y+1.686,z,.151,.62,.129)
  if(fine){
    box(porcelain,x,y+1.486,z,.182,.14,.255)
    box(copper,x,y+.717,z,.233,.058,.373)
  }
  // The curved warren truss lands on two separate steel saddles. The
  // cantilever tie runs into the inboard leg above the spring line.
  bow(oxide,grey,1.804,.065,.124)
  const bays=fine?10:6
  for(let i=0;i<bays;i++){
    const a=i*Math.PI/bays,c=(i+1)*Math.PI/bays
    const apex=on((a+c)*.5,1.808)
    t.beam(iron,on(a,1.439),apex,.076,.091)
    t.beam(iron,apex,on(c,1.439),.088,.099)
    if(fine&&i%2){
      const p=on(c,1.799)
      box(grey,...p,.263,.111,.108)
      t.pipe(brass,on(c,1.799,-.154),on(c,1.799,.154),.04,6)
    }
  }
  box(steel,x,y+2.537,z-1.47,.194,.127,.425)
  for(const k of hands){
    box(iron,x,spring-.066,z+k*1.636,.278,.14,.506)
    for(const h of [-.863,.553,1.329])
      box(grey,x,y+h,z+k*1.111,.143,.082,1.135)
    if(!fine)continue
    box(oxide,x,spring-.248,z+k*1.526,.267,.283,.211)
    t.pipe(nickel,[x-.218,spring-.211,z+k*1.554],[x+.218,spring-.211,z+k*1.554],.056,7)
    for(const h of [-.863,.553]){
      box(iron,x,y+h,z+k*1.537,.269,.229,.165)
      t.pipe(brass,[x-.159,y+h,z+k*1.521],[x+.159,y+h,z+k*1.521],.048,6)
    }
  }
}
