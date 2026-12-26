import { type Works, tile } from '../port/kit'
import type { Pier } from './plan'
import { type V } from '../vessel/geometry'
import { metal, formedTube } from '../port/metalwork'
import { core, limbs, brass, concrete, cool, loom, panel, seam, skin, warm, web, windows, zinc } from './section'

export function hall(g:Works,{w,d,front,theme}:Pier,close:boolean){
  const t=g.g
  const {white,dark,accent}=skin[theme]
  const W=w-8, D=d-20, z=front+D, c=Math.min(13,W*.154)
  const publicSide=theme==='alpine'
  const curtain=publicSide?tile.windows:tile.vent
  const sill=publicSide?2.19:5.31
  core(g,0,z,[
    [-4,W+2.17,D,c,concrete],
    [.48,W+2.17,D,c,concrete],
    [sill-.25,W+.47,D,c,concrete],
    [sill,W,D,c,dark],
    [10.63,W,D,c,windows(0,curtain,tile.cladding,dark)],
    [11.21,W+1.47,D+.41,c,loom],
    [13.16,W+1.47,D+.41,c,white],
    [14.04,W+.41,D+.26,c,zinc],
    [14.19,W+.4,D+.22,c,dark],
  ])
  const count=Math.max(1,Math.round((W-c-15.6)/18))
  const pitch=(W-c-15.6)/count
  for(const s of limbs){
    const x0=15.6*s
    const end=(W-c)*s
    // This narrow walk meets the raised verges outside the vestibule.
    t.loft(concrete,[[Math.min(x0,end)-1,.319,2.73,.08],[Math.max(x0,end)+1,.319,2.73,.08]],[0,-.069,front-2.57])
    t.beam(dark,[x0,10.8,front-2.93],[end,10.8,front-2.93],.51,1.38)
    t.beam(white,[x0,11.14,front-1.5],[end,11.14,front-1.5],.48,3.86)
    for(let i=0;i<count;i++){
      const x=x0+s*(i+.5)*pitch
      const last=i+1===count
      if(last&&!publicSide)panel(g,tile.service,x,3.53,front-.079,Math.min(pitch-1.6,7.81),6.56)
      else panel(g,curtain,x,(10+sill)*.5,front-.079,pitch-.68,10-sill)
      const u=x0+s*(i+1)*pitch
      web(g,dark,u,.74,[[.19,front-1.45],[9.06,front-1.2],[10.79,front-.82],[10.79,front+.3],[.19,front+.3]])
      t.beam(loom,[u,7.99,front-.27],[u,10.72,front-3.05],.36,.68)
      if(i===0||last){
        t.box(publicSide?cool:warm,[x,10.59,front-2.46],[pitch*.45,.073,.212])
        g.lamp([x,10.469,front-2.496],publicSide?0x96d8ed:0xffcb91,1.97,-1)
      }
      if(!close)continue
      t.beam(white,[u,1.17,front-1.41],[u,8.85,front-1.24],.177,.481)
      t.box(loom,[x,10.76,front-1.54],[pitch-.48,.302,2.11],.071)
      for(const a of limbs)t.box(zinc,[x+a*(pitch*.5-.71),10.17,front-1.5],[.118,1.42,2.36],.033)
      if(last&&!publicSide){
        const cover=Math.min(pitch-1.6,7.81)
        t.box(accent,[x,7.75,front-.41],[cover+.58,.971,.891],.057)
        for(const a of limbs){
          t.box(seam,[x+a*(cover*.5+.068),3.57,front-.494],[.38,6.81,.427],.064)
          t.box(brass,[x+a*(cover*.5+.068),1.34,front-.714],[.34,1.86,.04])
        }
      } else {
        t.box(loom,[x,sill-.21,front-.327],[pitch-.43,.42,.783],.046)
      }
    }
    // Rain descends on the outside of the concrete abutment, with its
    // stack landing on the low service plinth. No pipe crosses a window.
    const span=2*(D-c)
    const ribs=Math.max(2,Math.round(span/(publicSide?25:19)))
    for(let i=0;i<=ribs;i++){
      const v=z-span*.5+span*i/ribs
      const reach=publicSide?4.99:6.27
      const width=publicSide?1.65:3.1
      const start:V=[s*(W+reach*.86),.49,v],end:V=[s*(W+.56),12.13,v]
      t.beam(loom,start,end,width,width)
      t.box(concrete,[s*(W+reach*.78),-.88,v],[width+1.37,4.21,width+.64],close?.156:0)
      if(!close)continue
      t.beam(concrete,[s*(W+reach*.96),.32,v],[s*(W+1.13),11.39,v],width*.71,width*.78,.15)
      t.box(zinc,[s*(W+1.56),11.79,v],[1.44,1.58,width+.21],.19)
      t.box(accent,[s*(W+2.31),11.91,v],[.162,.59,width-.49],.041)
      if(i%2!==0)continue
      const line=(u:number,y:number):V=>[s*(W+u),y,v+width*.5+.48]
      const tube=metal.satin(0x737776)
      formedTube(t,tube,[line(3.65,.19),line(3.65,2.25),line(2.66,4.74),line(2.66,11.33),line(.36,11.33)],.251,.54,12)
      for(const y of [5.16,8.76]){
        t.pipe(zinc,line(2.66,y-.126),line(2.66,y+.126),.306,13)
        t.pipe(loom,line(.01,y),line(2.66,y),.141,8)
      }
    }
  }
}
