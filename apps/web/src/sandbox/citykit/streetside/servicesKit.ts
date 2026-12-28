import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { formedTube, metal, press } from '../../port/metalwork'
import { type Coating, type Shell, X, Y, Z } from '../../vessel/geometry'
import { usedStock } from './servicesPatina.ts'
import { inscription } from '../letterpress/cast.ts'

export const hands=[-1,1] as const
export const frame=metal.carbon(0x3d4446), shoe=metal.grit(0x62635c), iron=metal.carbon(0x252d30)
export const gasket=metal.elastic(0x141b1c), hose=metal.cord(0x373734)
export const zinc=metal.satin(0x86918f), chrome=metal.turned(0xafb1ac), bronze=metal.turned(0xa78459)
export const paper=metal.ceramic(0xc4c3b2), slate=metal.enamel(0x263b42), dial=metal.glass(0x254043)
export const safety=metal.amber(0xc28334), red=metal.enamel(0x893e32)
export const white=metal.optic(0xd1c8ab), pilot=metal.optic(0x7ab09e), ember=metal.optic(0xd08042)

// Build on the supplied writer, including its shared arrays and folds.
// All exposed ends use the same local soil field, through the plinth into
// the rivets. Fine pigment bleeds and film have no per-instance storage.
export function shop(g:Works,theme:PortTheme,id:string,fine:boolean) {
  const t:Shell=usedStock(g.g,theme,id,fine)
  const box=(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number)=>{
    if(fine&&y===h*.5&&w>1.1&&d>1.1)
      return t.loft(m,[[0,d*.5-.012,w*.5-.012,.019],[.016,d*.5,w*.5,.019],
        [h-.014,d*.5,w*.5,.019],[h,d*.5-.014,w*.5-.014,.019]],[x,0,z],[Y,Z,X])
    t.box(m,[x,y,z],[w,h,d])
  }
  // Press square-backed doors with a rolled external lip. The gasket,
  // latch and handle land on this front plane, never on the centreline.
  const cover=(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,r:number)=>{
    if(!fine)return box(m,x,y,z-d*.5,w,h,d)
    const b=Math.min(.014,r*.45,d*.24)
    press(t,m,[x,y,z],[[-d,w,h,r],[-b,w,h,r],[0,w-2*b,h-2*b,r-b]],3,true)
  }
  const bolt=(x:number,y:number,z:number,r=.018,m=chrome)=>{
    if(!fine)return
    t.turn(m,[x,y,z],[[-.61*r,0],[-.61*r,r],[.41*r,r],[.651*r,.787*r],[.651*r,0]],6,[Z,X,Y],0,Math.PI*2,true)
  }
  // Face heights in metres. Every return keys into a rolled sign bed.
  // Send the civic master explicitly, preserving any host type selection.
  const label=(name:string,x:number,y:number,z:number,w:number,h:number,bg=iron)=>{
    cover(bg,x,y,z+.02,w,h,.031,.015)
    if(!fine)return
    // Send both the illuminated cap and its 41 mm metal return through
    // the same cabinet writer. The shared Works still owns the buffers.
    const sign:Works=Object.create(g,{g:{value:t}})
    inscription(sign,name,[x,y,z+.035],w-.065,h-.028,white,true,true,0,theme)
    for(const s of hands)bolt(x+s*(w*.5-.019),y,z+.02,.0088,zinc)
  }
  const pull=(x:number,y:number,z:number,w:number,r=.017)=>{
    if(!fine)return
    const u=w*.5
    for(const q of [x-u,x+u])
      box(frame,q,y,z+.009,r*3.28,r*3.85,.054)
    formedTube(t,zinc,[[x-u,y,z+.014],[x-u,y,z+.086],[x+u,y,z+.086],[x+u,y,z+.014]],r,.037,7)
  }
  // A replaceable grille is one cassette. Its slats break forward and
  // down, with an open shadow between blades and a separate back pan.
  const grille=(x:number,y:number,z:number,w:number,h:number,count:number,m=frame)=>{
    box(iron,x,y,z+.006,w,h,.035)
    if(!fine){
      // Preserve the sloped mouths of the largest air inlets even
      // when the narrow pitch of the full cassette is subpixel.
      const n=h>.41?4:3,s=(h-.021)/n,u=w*.5-.018
      for(let i=0;i<n;i++){
        const v=y+h*.5-.013-i*s
        t.face([[x-u,v,z+.0235],[x+u,v,z+.0235],[x+u,v-.56*s,z+.061],
          [x-u,v-.56*s,z+.061]],m,Z)
      }
      return
    }
    const pitch=(h-.044)/count
    for(let j=0;j<count;j++){
      const a=y-.5*h+.022+(j+.5)*pitch
      t.loft(m,[[-w*.5+.013,pitch*.145,.027,0],[w*.5-.013,pitch*.145,.027,0]],[x,a,z+.042],
        [X,[0,.91,.4146082488],[0,-.4146082488,.91]])
    }
  }
  return {g,t,theme,fine,box,cover,bolt,label,pull,grille}
}
export type Shop=ReturnType<typeof shop>

// Ceramic three-position cutout. The metal hub passes through the fibre
// bezel and the isolator arm returns behind the user's knuckles.
export function cutout(a:Shop,x:number,y:number,z:number){
  const {t,fine,box,bolt}=a
  t.pipe(iron,[x,y,z-.028],[x,y,z+.057],.124,fine?20:7)
  if(!fine){
    box(red,x,y-.027,z+.067,.061,.194,.064)
    return
  }
  t.turn(zinc,[x,y,z],[[.046,.129],[.067,.129],[.081,.115],[.081,.078],[.05,.078]],20,[Z,X,Y])
  t.pipe(gasket,[x,y,z+.039],[x,y,z+.113],.069,12)
  box(red,x,y-.027,z+.109,.057,.192,.061)
  bolt(x,y,z+.1395,.016)
  for(let i=-1;i<=1;i++)box(i?safety:paper,x+i*.092,y+(i?.072:.097),z+.082,.018,.021,.015)
}

// Slot with a cam follower. Barrel contact and the shadow below the
// sprung lid are visible from either normal pedestrian approach.
export function chute(a:Shop,x:number,y:number,z:number,w:number,h:number,m:Coating){
  const {t,box,fine}=a
  box(gasket,x,y,z+.011,w,h,.071)
  const high=y+h*.36
  box(m,x,high,z+.05,w-.031,h*.244,.078)
  if(!fine)return
  t.pipe(zinc,[x-w*.449,high,z+.087],[x+w*.449,high,z+.087],.025,10)
  const u=w*.48
  box(frame,x,y-h*.072,z+.048,w-.137,h*.559,.028)
  for(const s of hands)box(iron,x+s*u,y,z+.064,.059,h+.021,.091)
  box(chrome,x,y-h*.456,z+.058,w+.025,.034,.097)
}
