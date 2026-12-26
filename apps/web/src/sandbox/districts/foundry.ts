// Freight houses. The outer walls are structural bays between portals, with
// one continuous crane runway and a roof that admits light from the valley.
// The longitudinal face is set back from the neutral line of the ribs. The
// shutter, its gaskets and inspection gantry have independent depth.
import { type Axes, type Shell, type Coating, Y, Z } from '../vessel/geometry'
import { sides, up, type Drawing, steel, utility, graphite, lantern, nav } from './engineering'

const enamel:Coating=[0xc4c4b3,.398,15],
  concrete:Coating=[0x888780,.702,14],
  returnSteel:Coating=[0x4a5158,.392,15],
  shade:Coating=[0x151c20,.664,3],
  amber:Coating=[0xbf7139,.452,0],
  rail:Coating=[0x8d8c7c,.343,0],
  skylight:Coating=[0x334851,.192,30],
  seal:Coating=[0x535758,.498,31],
  zinc:Coating=[0xa0a59d,.446,32],
  intake:Coating=[0x3a4146,.54,33]
const cross:Axes=[Z,Y,[-1,0,0]]

export function warehouse(g:Shell, sorting:boolean, main:boolean, d:Drawing){
  const belt=sorting?13.83:12.28
  // A deep north wall protects the rail and folded doors. Just enough
  // space remains outside it for the travelling hoist and collector.
  if(main){
    g.loft(concrete,[[0,9.89,9.93,.99],[1.14,9.63,9.62,.96],[1.49,9.26,9.38,.72]],[0,0,0],up)
    g.loft(returnSteel,[[1.41,9.19,8.68,.78],[belt-3.17,9.19,8.68,.78],[belt,8.73,8.46,.68]],[0,0,0],up)
    g.loft(shade,[[belt-3.81,9.37,8.72,.71],[belt-2.94,9.37,8.72,.71]],[0,0,0],up)
    g.loft(skylight,[[belt-2.95,9.13,8.59,.58],[belt+.07,9.03,8.55,.48]],[0,0,0],up)
    g.loft(graphite,[[belt-.48,9.24,8.84,.48],[belt+.37,9.73,9.56,.81]],[0,0,0],up)
    g.loft(enamel,[[belt+.32,9.73,9.61,.81],[belt+.67,9.72,9.61,.8],[belt+.86,9.49,9.24,.7]],[0,0,0],up)
  }
  const pitch=sorting?5.5:4.125
  if(!main)for(const sign of sides){
    const far=sign<0
    if(far){
      g.box(steel,[0,1.865,-9.514],[18.44,.281,.718])
      for(let i=-5;i<=5;i++)g.beam(utility,[1.757*i,.73,-8.876],[1.757*i,1.826,-9.778],.186,.19)
    }
    // Bay widths follow the spacing of the carrying ribs, never the
    // number of windows. The south face has a dispatch office on one end.
    const count=sorting?3:4
    for(let i=0;i<count;i++){
      const x=pitch*(i+.5-count*.5)
      const office=!far && (sorting?i===count-1:i===0)
      const w=pitch-.421, h=belt-5.27
      {
        g.box(shade,[x,1.65+h*.5,sign*8.694],[w+.302,h+.47,.138])
        g.box(office?zinc:seal,[x,1.61+h*.5,sign*8.769],[w,h,.11])
        if(office) g.box(skylight,[x,2.34+h*.56,sign*8.891],[w-.25,2.45,.141])
        g.box(steel,[x,belt-3.742,sign*8.907],[pitch-.32,.617,.627])
      }
      {
        const z=sign*8.947
        for (const edge of sides){
          g.box(rail,[x+edge*(w*.5-.063),1.54+h*.5,z],[.117,h+.23,.288])
          g.box(graphite,[x+edge*(w*.5-.169),1.62+h*.5,sign*8.833],[.067,h,.042])
        }
        g.box(returnSteel,[x,belt-4.077,sign*9.046],[w+.08,.24,.566])
        g.box(lantern,[x,belt-4.22,sign*9.24],[w*.48,.058,.088])
        g.box(amber,[x,belt-3.61,sign*9.248],[w*.964,.109,.094])
        if(office){
          g.box(enamel,[x,3.58+h*.56,9.156],[w,.186,1.094],.047)
          for (const y of [-1.205,1.205]) g.box(steel,[x,2.34+h*.56+y,9.001],[w,.117,.286])
        }else{
          g.box(shade,[x,1.651,sign*8.881],[w-.28,.227,.186])
          g.box(rail,[x,1.83,sign*8.895],[w-.286,.114,.132])
          // Two backlit glazed strips behind safety bars in each door.
          const y=1.81+h*.512
          g.box(shade,[x,y,sign*8.841],[w-.58,.991,.064])
          g.box(skylight,[x,y,sign*8.892],[w-.741,.682,.052])
          for (const t of [-1,0,1]) g.box(steel,[x+t*(w-.71)*.292,y,sign*8.933],[.046,.782,.065])
        }
        for(let k=-1;k<=1;k++){
          g.box(returnSteel,[x+w*.286*k,belt-1.623,sign*8.698],[.089,2.762,.299])
        }
        g.box(steel,[x,belt-2.79,sign*8.744],[pitch,.148,.452])
      }
    }
    for(let i=0;i<=count;i++){
      const x=pitch*(i-count*.5)
      {
        const y=belt-2.29
        g.loft(sorting?zinc:concrete,[
          [.63,.367,.472,.116],[2.06,.347,.446,.092],
          [3.24,.218,.329,.07],[y,.218,.329,.074],[belt-.26,.301,.537,.091]
        ],[x,0,sign*8.909],up)
      }
      {
        g.box(graphite,[x,1.533,sign*9.323],[.527,.242,.131])
        g.box(amber,[x,2.521,sign*9.35],[.317,.511,.089])
        g.pipe(steel,[x,3.121,sign*9.289],[x,belt-2.19,sign*9.289],.076,8)
        g.beam(returnSteel,[x,belt-2.331,sign*9.251],[x,belt,sign*9.462],.143,.193)
        for(const t of [-1,1])g.box(rail,[x,belt-5.19+1.782*t,sign*9.293],[.234,.141,.186])
      }
    }

    // End walls carry insulated exhaust plenums and the return trusses.
    // Polygonal recesses replace a large uninterrupted slab at the ends.
    for(const t of sides){
      const z=4.37*t
      {
        g.loft(zinc,[[.96, .413,3.314,.208],[belt-5.92,.331,3.314,.224],[belt-4.12,.287,2.671,.162]],[9.187*sign,0,z],up)
        g.box(shade,[9.556*sign,belt-6.12,z],[.159,2.51,5.019])
        g.box(intake,[9.633*sign,belt-6.12,z],[.079,2.231,4.73])
        g.box(steel,[9.575*sign,belt-4.788,z],[.617,.19,5.42])
      }
      {
        for(let k=-1;k<=1;k++)g.box(rail,[9.715*sign,belt-6.11,z+k*1.2],[.116,2.485,.058])
        g.box(steel,[9.67*sign,belt-7.356,z],[.42,.114,5.357])
        g.box(returnSteel,[9.563*sign,(belt-6.12)*.5,z],[.124,belt-9.12,.16])
        for (let k=-2;k<=2;k++)g.box(returnSteel,[9.211*sign,belt-1.615,z+k*1.573],[.398,2.664,.084])
      }
    }
    {
      g.box(graphite,[sign*9.239,belt*.474,0],[.342,belt*.923,1.862])
      g.box(enamel,[sign*9.351,belt*.479,1.017],[.549,belt*.931,.381])
    }
    {
      for (const t of sides){
        g.pipe(t>0?rail:amber,[9.629*sign,1.04,t*.3],[9.629*sign,belt-.23,t*.3],.162,12)
        for(let i=0;i<4;i++)g.pipe(steel,[9.629*sign,1.83+i*2.949,t*.3],[9.629*sign,2.031+i*2.949,t*.3],.206,12)
      }
      g.box(steel,[9.259*sign,belt-2.804,0],[.395,.179,17.11])
      g.box(rail,[9.724*sign,belt+.667,0],[.16,.147,17.31])
      g.box(nav,[sign*8.548,belt+.943,-8.919],[.163,.277,.184])
    }
  }
  if(sorting) transferRoof(g,belt,main,d)
  else laylights(g,belt,main,d)
}

// Staggered seamed roof with daylight on the steep face. The upper
// extrusion is a thin weather cap. Its eave gives the glazing a shadow.
function laylights(g:Shell,belt:number,main:boolean,d:Drawing){
  const n=d.bays===6?4:3, stride=17.2/n
  for(let j=0;j<n;j++){
    const a=-8.6+stride*j,b=a+stride, low=belt+1.24
    const high=j===n-1?20:19.126
    if(main){
      g.loft(utility,[[a,.533,9.243,0,low-.39],[b-.217,(high-belt-1.27)/2,9.243,0,(high+belt+.22)/2]],[0,0,0],cross)
      g.loft(zinc,[[a-.129,.216,9.39,0,low],[b,.219,9.39,0,high-.219]],[0,0,0],cross)
      g.box(skylight,[0,high-2.203,b-.072],[17.704,2.81,.297])
    }else{
      for(let k=-5;k<=5;k++) {
        const x=k*1.758
        g.box(returnSteel,[x,high-2.163,b+.137],[.13,3.974,.188])
        if(k%2===0)g.beam(rail,[x,low+.161,a-.093],[x,high-.068,b-.068],.099,.098)
      }
      for(const t of sides)g.beam(steel,[9.256*t,low-.982,a+.167],[9.256*t,high-.84,b-.16],.209,.226)
      g.box(enamel,[0,high-.57,b+.035],[18.521,.189,.48])
      g.box(steel,[0,high-3.749,b+.023],[18.45,.188,.411])
    }
  }
}

// A building-wide dispatch loft on two shear walls. The narrow stack is
// a maintenance riser for the adjoining belt drive, with a shaded inlet.
function transferRoof(g:Shell,belt:number,main:boolean,d:Drawing){
  const x=-3.37+d.offset*.283
  if(main){
    g.loft(utility,[[belt+.81,5.026,8.417,.964],[16.76,4.42,7.887,.88]],[x,0,0],up)
    g.loft(skylight,[[16.74,4.456,7.92,.886],[19.421,4.683,8.048,.828]],[x,0,0],up)
    g.loft(enamel,[[19.412,4.965,8.54,.972],[19.741,4.956,8.55,.98],[20,4.621,8.176,.819]],[x,0,0],up)
    g.loft(returnSteel,[[belt+.69,2.841,7.365,.764],[16.162,2.57,7.18,.692]],[5.921,0,-.72],up)
    g.box(intake,[5.98,16.165,-.72],[4.361,.237,12])
  }else{
    for(const sign of sides){
      for (let i=-3;i<=3;i++){
        const z=i*2.141
        g.beam(steel,[x+sign*4.452,16.632,z],[x+sign*4.735,19.431,z],.136,.143)
      }
      for (let i=-2;i<=2;i++)g.beam(rail,[x+1.873*i,16.756,sign*7.926],[x+1.873*i,19.502,sign*8.114],.109,.164)
      g.box(graphite,[x+4.477*sign,16.699,0],[.541,.362,14.422])
      g.box(graphite,[x,16.693,7.916*sign],[7.428,.325,.681])
      g.box(amber,[x,16.912,8.169*sign],[7.365,.114,.319])
      g.box(steel,[5.971+sign*2.23,16.284,-.72],[.183,.351,12.114])
    }
    for(let k=0;k<8;k++)g.box(steel,[5.935,16.28,-6.621+1.681*k],[4.629,.147,.167])
  }
}
