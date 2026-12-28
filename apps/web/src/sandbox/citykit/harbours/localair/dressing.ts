import { type Yard, ink, rib, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { cast, intake, pad, slab, weld } from '../../fabric/armour'
import { amber, cyan, hands, lettering, pearl, placard } from './airType'

const gasket=metal.elastic(0x131d20)
const porcelain=metal.ceramic(0xd4d8c9)
const fuel=metal.enamel(0x8a542d)
const jade=metal.enamel(0x29615f)

// The field behind the independent suit gate and repair kiosk. Keep the
// whole grate and the rear exit clear. The two displays go on either side
// of the operating width of the kiosk, above the occupied seat backs.
function worklights(d:Yard,x:number,y:number,z:number,suit:boolean){
  const {box,mid,fine}=d,m=suit?cyan:amber
  box(ink,x,y+.412,z+1.242,24.814,.753,.267)
  box(weld,x,y+.461,z+1.386,24.547,.128,.118)
  for(const s of hands){
    const u=x+s*3.921
    slab(d,[u,y+1.966,3.141,3.546,.39],z+1.107,z+1.417,d.ice?porcelain:d.lip,.063)
    slab(d,[u,y+2.491,2.702,1.139,.143],z+1.377,z+1.516,ink,.054)
    box(m,u,y+3.439,z+1.415,2.318,.137,.12)
    if(!mid)continue
    lettering(d,suit?s<0?'LOCKERS':'SUIT WASH':s<0?'BAGS':'REPAIR',u,y+2.69,z+1.516,2.337,.354,m)
    for(let j=0;j<4;j++)box(j===3?m:zinc,u+(j-1.5)*.571,y+2.204,z+1.527,.433,.089,.059)
    box(gasket,u,y+1.23,z+1.413,2.236,1.022,.135)
    if(fine){
      if(suit){
        for(let j=-2;j<=2;j++)box(weld,u+j*.364,y+1.241,z+1.488,.219,.839,.101)
        box(m,u,y+1.409,z+1.542,1.856,.084,.058)
      }else{
        for(let j=-2;j<=2;j++){
          const a=u+j*.403
          d.t.pipe(zinc,[a,y+1.088,z+1.434],[a,y+1.088,z+1.527],.127,8)
          box(j===1?d.feature:weld,a,y+1.472,z+1.489,.254,.168,.084)
        }
      }
    }
  }
  // Separate rear tracks for damp clothing or damaged baggage.
  for(const s of hands){
    const q=x+s*15.43
    pad(d,q,z+2.27,7.442,3.254,y-.139,y+.442,.613,cast,.183)
    slab(d,[q,y+2.438,7.133,4.319,.363],z+.927,z+3.036,ink,.159)
    const count=suit?5:3
    for(let i=0;i<count;i++){
      const w=6.817/count,u=q+w*(i+.5-count*.5)
      box(i%2?d.lip:d.service,u,y+2.463,z+3.062,w-.112,3.859,.241)
      box(m,u,y+3.716,z+3.192,w*.668,.094,.107)
      if(!mid)continue
      if(suit){
        box(gasket,u+w*.294,y+2.227,z+3.187,.213,.882,.17)
        box(zinc,u+w*.29,y+2.304,z+3.278,.109,.443,.078)
        if(fine)for(let j=0;j<3;j++)box(weld,u,y+1.053+j*.174,z+3.201,w*.66,.061,.122)
      }else for(let k=0;k<3;k++){
        const h=y+1.124+k*.908
        box(rib,u,h,z+3.214,w-.239,.729,.18)
        box(zinc,u,h+.196,z+3.327,w*.497,.103,.161)
      }
    }
  }
}

export function dressing(d:Yard,x:number,y:number,z:number,suit:boolean){
  const {box,t,mid,fine}=d,m=suit?cyan:amber
  worklights(d,x,y,z,suit)
  placard(d,suit?'CLEAN BAY':'BAG REPAIR',x,y+10.811,z+.773,18.253,1.779,m)
  if(d.dry){
    // Suspended tooling trolley with exposed drums and hose reels.
    box(fuel,x,y+5.612,z+3.868,34.918,.997,2.617)
    box(ink,x,y+5.146,z+3.938,34.362,.237,2.844)
    for(const s of hands){
      const u=x+s*10.343
      t.beam(d.lip,[u,y+8.391,z+.648],[u,y+5.184,z+3.855],.721,.859)
      t.pipe(cast,[u,y+5.522,z+3.627],[u,y+5.522,z+5.67],.934,mid?14:8)
      t.pipe(d.feature,[u,y+5.522,z+5.472],[u,y+5.522,z+5.911],.651,10)
      box(weld,u,y+2.706,z+1.384,1.052,5.249,1.239)
      if(mid)for(const k of hands)t.pipe(fuel,[u+k*.812,y+.42,z+1.55],[u+k*.812,y+9.81,z+1.55],.24,8)
    }
    for(let j=-1;j<=1;j++)box(pearl,x+j*5.823,y+5.019,z+4.247,4.781,.123,.741)
  }else if(d.ice){
    // Warm air sluice above a bank of individual drying cupboards.
    pad(d,x,z+2.707,37.12,6.374,y+5.191,y+6.677,1.09,d.hull,.394)
    box(deepSteel,x,y+5.848,z+5.886,32.576,.995,.361)
    for(let j=-3;j<=3;j++){
      box(amber,x+4.597*j,y+5.741,z+6.061,4.136,.131,.176)
      if(mid)box(ink,x+4.597*j,y+5.218,z+4.536,4.26,.276,1.331)
      if(fine)for(let k=-1;k<=1;k++)box(weld,x+4.597*j,y+5.084,z+4.532+k*.371,4.07,.121,.187)
    }
    for(const s of hands){
      const u=x+10.339*s
      pad(d,u,z+2.556,2.175,4.189,y-.131,y+7.824,.612,sleeve,.317)
      if(mid)intake(d,u,y+3.136,z+4.658,1.713,3.142,7)
    }
  }else{
    // A shelf for rigid flight cases. The open frame is hung from
    // paired steel rods, with a translucent inspection strip below.
    pad(d,x,z+2.392,32.76,5.774,y+5.091,y+5.932,.929,jade,.164)
    box(porcelain,x,y+5.643,z+5.289,30.668,.526,.396)
    for(const s of hands){
      const u=x+s*10.318
      t.pipe(zinc,[u,y+5.136,z+4.917],[u,y+9.971,z+.082],.171,mid?10:6)
      box(jade,u,y+2.781,z+1.354,1.076,5.653,1.27)
      box(m,u,y+2.963,z+1.999,.36,3.862,.159)
      box(pearl,x+s*5.219,y+5.001,z+4.07,9.707,.237,.611)
    }
    if(mid)for(let j=-4;j<=4;j++){
      box(j%3===1?d.lip:d.service,x+j*3.226,y+6.672,z+3.647,2.963,1.738,2.661,.185)
      box(weld,x+j*3.226,y+6.812,z+4.98,.921,.223,.126)
    }
  }
  // Fingers holding the near, eye-line strip stop above the 3.83 m
  // changing chamber. Their only support is the underside of the hood.
  for(const s of hands)box(d.lip,x+s*2.476,y+4.969,z+5.123,.171,1.371,.246)
  placard(d,suit?'SUIT WASH':'BAG REPAIR',x,y+4.47,z+5.302,6.387,.856,m)
}
const deepSteel=metal.enamel(0x254352),sleeve=metal.ceramic(0xb0bdc1)
