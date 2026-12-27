import type { Drawing } from '../../urban/estates/drawing'
import { type Plot, type Shop, shop, sides, folded, casing, seal, iron, caution, steel,
  cast, charcoal, zinc, copper } from './shop'
import { fan, fins, flue } from './machine'
import { cowl, supply } from './supply'
import { power } from './power'

// Nominal unit dimensions include the side seals. Keep the back wall of
// every intake on the same station even when its damper projects forward.
function screen(a:Shop,x:number,z:number,l:number,d:number,y:number,rise:number,j:number) {
  const {block,band,paint,near,hot,cold,seam,insulator}=a
  const left=x-.5*l,right=x+.5*l
  const h=y+rise
  if(cold) {
    // Split snow hood. The return grille is under its overhang, with
    // contrasting gaskets at the two lower leading edges.
    const k=d*.337, m=Math.min(.274*rise,k*.436)
    const front=z+d*.383
    folded(a,left,right,[[z-k,y,seam],[z-k,h-m,paint],[z-k+m,h,j%3?insulator:paint],
      [front-m,h,zinc],[front,h-m,cast],[front,y,seam]],paint)
    cowl(a,x,(front+z-k)*.5,l*.972,front-z+k-2*m,h,j)
    const offset=(h-m-y)*.5
    if(near)fins(a,x,y+offset,front,l*.741,offset*1.35,1,iron,6)
    else block(iron,x,y+offset,front,l*.756,offset*1.56,.079)
    for(const k of sides)block(j%2?band:seam,x+k*l*.437,h-rise*.441,front-.119,
      .124,rise*.613,.277)
    if(!near)return
    for(const t of [-1,0,1]){
      const q=x+l*.291*t
      block(copper,q,h-.817*rise,z-d*.333,l*.233,.042,.088)
      block(iron,q,h-.563*rise,z-d*.333,l*.173,rise*.263,.049)
    }
  }else if(hot) {
    // Captured blast baffle. The upper facing is solid on the dust side
    // while the air path exits below the bright forward strike plate.
    const half=d*.333, bevel=Math.min(half*.635,rise*.661)
    folded(a,left,right,[[z-half,y,iron],[z-half,h-bevel,paint],
      [z-half+bevel,h,band],[z+half,h,iron],[z+half,y,iron]],seam)
    cowl(a,x,z+bevel*.5,l*.973,2*half-bevel,h,j)
    block(seal,x,y+rise*.551,z+half,l*.921,rise*.728,.073)
    const n=near?Math.max(3,Math.ceil(l/.398)):4
    const gap=l*.845/n
    for(let k=0;k<n;k++){
      const q=x+gap*(k+.5-n*.5)
      block(k%4?cast:zinc,q,y+rise*.558,z+half+.066,gap*.401,rise*.639,.163)
    }
    if(!near)return
    block(caution,x-.262*l,y+rise*.758,z-half+Math.max(0,bevel-.242*rise),l*.194,rise*.133,.089)
    block(iron,x+l*.289,y+rise*.323,z-half,l*.208,rise*.24,.079)
  }else{
    // Deep individual plates with a folded bright nose. They seat in
    // a dark inlet under two side rails that contain the actuator.
    const k=.716*d, n=near?Math.min(17,Math.max(7,Math.ceil(k/.286))):4
    const p=k/n, w=p*.443
    const top=y+rise*.862
    for(let i=0;i<n;i++) {
      const v=z+p*(i+.5-n*.5)
      const front=v+w, back=v-w
      const s=Math.min(2*w*.437,rise*.443)
      folded(a,left+.16,right-.16,[[back,y,iron],[back,top-s,i%6?paint:seam],
        [back+s,top,steel],[front,top,cast],[front,y,iron]],cast)
    }
    for(const s of sides) {
      const q=x+s*(l*.5-.08)
      block(iron,q,y+rise*.5,z,.16,rise,d*.811)
      block(zinc,q,y+rise*.97,z,.144,.092*rise,k)
      if(!near)continue
      block(band,q+s*.052,y+rise*.595,z,.193,.36*rise,k*.388)
      block(charcoal,q+s*.141,y+rise*.571,z,.071,.262*rise,k*.224)
    }
    if(near&&l>5) {
      const count=Math.max(1,Math.floor(l/3.979))
      for(let j=0;j<count;j++){
        const q=x+l*(j+.5-count*.5)/(count+1)
        block(iron,q,top,z,.116,rise*.186,k+.146)
      }
    }
  }
}

function unit(a:Shop,x:number,z:number,l:number,d:number,j:number,screens:boolean) {
  const {h,hot,cold,paint,seam,block,near,band} = a
  const y=h*(screens ? cold?.463:hot?.484:.608 : cold?.61:hot?.542:.574)
  const cut=Math.min(.53,d*.14)
  const q=Math.min(.123,.13*y)
  const w=l-.136
  casing(a,x,z,[[0,w-.212,d-.212,cut-.061,iron],[.228*y,w,d,cut,paint],
    [y-q,w,d,cut,band],[y,w-2*q,d-2*q,cut-.586*q,band]],screens?seal:seam)
  const length=l-2*cut-.215
  const z0=z+.5*d
  block(iron,x,.513*y,z0,length,y*.377,.064)
  const n=near?Math.min(6,Math.max(2,Math.ceil(length/2.42))):1,pitch=length/n
  for(let i=0;i<n;i++){
    const u=x+pitch*(i+.5-n*.5)
    block(near&&i===n-1?seam:paint,u,y*.511,z0+.029,pitch-.074,.332*y,.053)
    if(!near)continue
    block(i===0?a.light:steel,u-.28*pitch,y*.546,z0+.051,pitch*.24,.041,.019)
    block(iron,u+.242*pitch,y*.477,z0+.061,.074,.164*y,.087)
    block(seam,u,y*.554,z0-d,pitch-.061,y*.448,.058)
    block(a.insulator,u,y*.393,z0-d-.029,pitch*.703,y*.048,.032)
  }
  const rise=h-y
  const high=rise*(j%3===1?.612:.801)
  if(screens) {
    screen(a,x,z,w-.409,d,y,high,j)
  }else{
    const r=Math.min(w*.413,d*.408)
    if(hot && j%3===1) {
      flue(a,x-w*.213,y,z-d*.103,r*.538,high,paint)
      flue(a,x+w*.163,y,z+d*.137,r*.512,high*.866,seam)
    } else if(cold&&j%2)screen(a,x,z,w-.423,d,y,high,j)
    else{
      fan(a,x,y,z,r,high*(cold?.69:.81),11,j%2===0)
      if(!near)return
      for(const side of sides) {
        const u=x+(w*.5-.187)*side
        block(iron,u,y+.014,z,.142,.052,d*.546)
        block(steel,u,y+.049,z-.144*d,.119,.043,.104)
        block(caution,u,y+.051,z+.141*d,.117,.046,.134)
      }
    }
  }
}

export function exchanger(site:Drawing,frame:Plot,h:number,screens:boolean) {
  const a=shop(site,frame,h)
  const {length,width,lod}=a
  const e=length*.43, r=Math.min(2.37,width*.205,length*.235)
  const z=width*.1496, d=2*r+.273
  power(a,e,-.354*width,.169*width)
  const n=Math.min(screens?8:6,Math.max(2,Math.round(2*e/(d*(screens?1.177:1.286)))))
  const l=2*e/n
  supply(a,l,n,z,d)
  if(!lod) {
    const y=h*(screens?.676:.578)
    a.block(a.paint,0,y*.5,z,2*e,y,d)
    if(screens)a.block(a.seam,0,y+h*.078,z,2*e-.655,h*.156,d-.253)
    else for(let j=0;j<n;j++){
      const x=l*(j+.5-n*.5)
      fan(a,x,y,z,Math.min(d*.404,l*.397),h*.267)
    }
    return
  }
  for(let j=0;j<n;j++)unit(a,l*(j+.5-n*.5),z,l,d,j,screens)
}
