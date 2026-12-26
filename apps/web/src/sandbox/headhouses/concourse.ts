import { type Works, tile } from '../port/kit'
import type { Pier } from './plan'
import { metal } from '../port/metalwork'
import { label, legend } from '../port/legends'
import { airhouse, railings } from './plant'
import { core, web, windows, zinc, loom, seam, skin, limbs, obstruction, cool } from './section'

const ivory=metal.ceramic(0xdfd5bd)

// Short Range platforms connect to a single sheltered passenger arcade.
// The mountain-side wall rises into a daylit waiting hall, while the
// aircraft side stays low to give passengers a clear view across the deck.
export function concourse(g:Works,p:Pier,close:boolean){
  const {white,dark,accent}=skin.alpine
  const {w,d,front:f,height}=p
  const t=g.g
  const y=16.8+.185*height
  const W=w-8.11,D=d-18.92,mid=f+D-9.8
  const c=Math.min(W*.151,D*.321)
  const setback=D*.531
  const upper=height-4.82
  core(g,0,mid,[
    [13.87,W-4,D-8.71,c,dark],
    [15.01,W-3,D-8.71,c,white],
    [16.31,W,D,c,loom],
    [17.07,W,D,c,accent],
    [17.51,W-1,D-1,c,seam],
    [y-2.49,W-1,D-1,c,windows(tile.glazing,tile.glazing,tile.offices)],
    [y-1.82,W+2.61,D+3.18,c+1.29,dark],
    [y-.89,W+2.61,D+3.18,c+1.29,white],
    [y,W,D,c,ivory],
  ])
  const mainW=W*.71, mainD=D*.412
  const v=mid+setback-.161*D
  const x=-.129*W
  const radius=Math.min(7,mainD*.41)
  core(g,x,v,[
    [y-.25,mainW-2.83,mainD-2.69,radius,dark],
    [y+1.19,mainW-2.83,mainD-2.69,radius,loom],
    [y+2.73,mainW,mainD,radius,accent],
    [upper-2.74,mainW,mainD,radius,windows(tile.ribbon,tile.offices,tile.vent)],
    [upper-2.13,mainW+1.85,mainD+2.72,radius,loom],
    [upper-1.14,mainW+1.85,mainD+2.72,radius,white],
    [upper,mainW-1.47,mainD-.27,radius,zinc],
  ])
  obstruction(g,x-mainW*.76,v,height,4.82,close)
  const beamZ=mid-D-3.04
  const springX=W*.714
  for(const s of limbs){
    const u=s*springX
    // Wind loads return through a pair of three-hinged frames over
    // the two sheltered pedestrian walks.
    t.loft(dark,[
      [-2.81,4.43,4.12,1.26,u,beamZ+6.38],
      [1.64,4.43,4.12,1.26,u,beamZ+6.38],
      [y*.534,2.11,1.75,.726,u,beamZ+2.24],
      [y-1.63,2.38,2.41,1.02,u,beamZ+2.14],
    ],[0,0,0],[[0,1,0],[1,0,0],[0,0,1]])
    t.beam(white,[u,1.42,beamZ+1.99],[u,y*.534,beamZ+.44],.691,2.56)
    t.beam(white,[u,y*.534,beamZ+.44],[u,y-1.5,beamZ-.31],.691,2.56)
    for(const side of limbs)t.beam(zinc,[u,y*.534,beamZ+1.23],[u+side*8.51,y-1.33,beamZ+2.16],1.34,1.31,close?.171:0)
    if(close) {
      t.box(accent,[u,y-3.31,beamZ-.56],[3.21,2.13,.911],.136)
      t.box(cool,[u,y-3.38,beamZ-1.042],[2.41,.124,.081])
      g.g.beam(loom,[u,y-.53,beamZ+3.86],[u,y-.53,beamZ+12.26],.661,1.19)
    }
  }
  const span=springX-8.61
  const m=(v-mainD+mid-D)*.5
  const depth=(v-mainD-mid+D)*.415
  if(depth>7){
    core(g,0,m,[
      [y-.21,span,depth,2.41,loom],
      [y+1.57,span,depth,2.41,windows(tile.glazing)],
      [y+2.21,span-1,depth-.47,1.93,zinc],
    ])
    const modules=Math.max(2,Math.round(span/11.41))
    const pitch=(span*2-5.42)/modules
    for(let i=0;i<modules;i++){
      const u=(i+.5-modules*.5)*pitch
      web(g,white,u,pitch-.61,[[y+1.62,m-depth+.81],[y+3.91,m-depth+3.41],[y+3.91,m+depth-2.64],[y+1.62,m+depth-.47]])
      t.box(loom,[u,y+3.93,m],[pitch-1.16,.242,depth*2-7.81])
      if(close)t.box(metal.glass(),[u,y+4.06,m],[pitch-2.17,.113,depth*2-8.84])
    }
  }
  airhouse(g,W*.779,y,mid+.231*D,Math.min(.112*W,11.47),Math.min(19.91,.441*D),white,close)
  if(close)railings(g,[-span,y,mid-D+1.87],[span,y,mid-D+1.87])
}

// Line control sits above two separate pressure stairs. The connecting
// volume is occupied and glazed, so no fly-through is implied by the space
// between the buttresses. Only Frost has the heavy split weather visor.
export function relay(g:Works,p:Pier,close:boolean){
  const {w,d,front:f,height,theme}=p
  const {white,dark,accent}=skin[theme]
  const t=g.g
  const W=w-7.37,D=d-20.1,z=f+D-2.86
  const frost=theme==='ice'
  const cap=height-7.42
  const bridge=cap-Math.min(15.93,height*.206)
  const deck=18.23+height*.079
  const C=Math.min(W*.17,D*.33)
  core(g,0,z,[
    [13.68,W,D,C,loom],
    [15.26,W,D,C,white],
    [16.83,W-1.37,D-1.37,C,accent],
    [deck-1.34,W-1.37,D-1.37,C,windows(tile.ribbon,tile.vent,tile.vent)],
    [deck-.83,W+2.43,D+2.47,C,dark],
    [deck,W+1.18,D+1.39,C,white],
  ])
  const narrow=W*.418,wide=W*.792
  const depth=D*.517
  const v=z+D*.219
  const corner=Math.min(narrow*.31,depth*.36)
  const support=narrow-1.14
  core(g,0,v,[
    [deck-.18,narrow,depth,corner,dark],
    [deck+2.51,narrow,depth,corner,white],
    [bridge-3.27,narrow,depth,corner,windows(frost?tile.vent:tile.offices,tile.glazing,tile.vent)],
    [bridge+1.27,wide,depth+6.41,corner*1.67,loom],
    [bridge+2.31,wide,depth+6.41,corner*1.67,accent],
    [bridge+3.26,wide-1.47,depth+4.97,corner*1.67,zinc],
    [cap-3.11,wide-1.47,depth+4.97,corner*1.67,windows(tile.glazing,tile.ribbon,tile.vent)],
    [cap-2.51,wide+2.31,depth+7.44,corner*1.67,dark],
    [cap-1.26,wide+2.31,depth+7.44,corner*1.67,white],
    [cap,wide-1.26,depth+4.72,corner*1.67,zinc],
  ])
  for(const s of limbs){
    const x=s*support
    const radius=Math.min(13.85,.198*W)
    core(g,x,v-depth*.19,[
      [deck-.21,radius+6.74,depth+4.2,4.43,dark,4.1*s],
      [deck+1.11,radius+6.74,depth+4.2,4.43,accent,4.1*s],
      [bridge-4.73,radius,depth,3.54,white],
      [bridge+1.31,radius,depth,3.54,loom],
    ])
    const u=s*(support+radius)
    const footY=deck+1.26
    const beamZ=v-depth*1.19
    t.beam(dark,[x+4.14*s,footY,beamZ-4.31],[x,bridge-2.11,beamZ-.22],2.431,6.33)
    t.beam(accent,[x+4.14*s,footY,beamZ-5.22],[x,bridge-2.11,beamZ-1.44],1.91,1.81)
    t.beam(loom,[u,deck+2.61,v],[s*wide,bridge+1.11,v],6.48,7.71,close?.526:0)
    if(frost){
      web(g,white,s*wide,6.11,[[bridge-1.81,v-depth-6.11],[cap+.12,v-depth-9.32],[cap+.22,v+depth-.23],[bridge-.11,v+depth-.23]])
    }
    if(close){
      g.g.pipe(zinc,[u,deck+2.61,v+2.88],[s*wide,bridge+1.11,v+2.88],.681,16)
      t.box(dark,[s*(wide-corner*1.67-.71),cap-1.59,v-depth-7.62],[2.34,1.22,.86],.169)
      t.box(cool,[s*(wide-corner*1.67-.71),cap-1.59,v-depth-8.05],[1.88,.22,.118])
    }
  }
  const displayWidth=Math.min(13.22,narrow*.71)
  t.box(loom,[0,bridge+1.21,v-depth-6.68],[displayWidth+1.13,displayWidth*.298,.823])
  legend(t,label.identity,[0,bridge+1.21,v-depth-7.14],displayWidth,displayWidth*.237,.392,[-1,0,0])
  airhouse(g,-wide*.476,cap,v,Math.min(12.44,wide*.214),Math.min(21.72,depth*.816),white,close)
  obstruction(g,wide*.641,v,height,7.42,close)
  if(close)railings(g,[-wide*.61,cap,v-depth-2.12],[wide*.61,cap,v-depth-2.12])
}
