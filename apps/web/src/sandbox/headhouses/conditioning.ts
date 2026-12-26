// The solids berth carries two services in parallel. A dry conditioning
// plant and a calibration laboratory share the gas backbone. The smaller
// emergency bays use just the exhaust stack and the control bridge.
import { type Works, tile } from '../port/kit'
import { metal, formedTube } from '../port/metalwork'
import type { Pier } from './plan'
import { type V } from '../vessel/geometry'
import { airhouse, railings } from './plant'
import { warm, limbs, core, zinc, loom, seam, skin, obstruction, windows, panel } from './section'

const {white,dark,accent}=skin.badlands
const nickel=metal.satin(0x968e7f)
const bronze=metal.amber(0xbf713d)

function riser(g:Works,a:V,b:V,close:boolean){
  const t=g.g
  const [x,y0,z]=a, y1=b[1], d=y1-y0
  t.turn(nickel,a,[
    [0,1.56],[2.18,1.56],[2.7,1.24],[d-1.43,1.24],[d-.61,1.52],[d,1.52],[d,1.17],[d-.67,1.17],[d-1.63,1.09],[d-1.63,0],
  ],close?20:8,[[0,1,0],[1,0,0],[0,0,-1]])
  if(!close)return
  for(let y=y0+2.64;y<y1-1.69;y+=4.71){
    t.pipe(dark,[x,y-.181,z],[x,y+.184,z],1.383,20)
    t.pipe(zinc,[x,y-.056,z],[x,y+.066,z],1.414,20)
  }
  t.pipe(loom,[x,y0,z-1.42],[x,y1-.54,z-1.42],.117,9)
}

export function conditioning(g:Works,p:Pier,deck:number,close:boolean){
  const t=g.g
  const {w,d,height,kind,front:f}=p
  const lab=kind===1
  const W=w-13.26,D=d-29.1,z=f+D+3.21
  const x=-W*.264
  const radius=W*(lab?.488:.41), depth=D*.657
  const top=height-7.82,rise=top-deck
  const y=deck+rise*(lab?.491:.641)
  const c=Math.min(radius*.213,depth*.301)
  const v=z+D*.094
  // The datum slab steps back twice as airside control replaces the
  // shielded ground process. Windows on the long return serve the lab.
  core(g,x,v,[
    [deck-.51,radius+3.4,depth+2.93,c,loom],
    [deck+3.21,radius+3.4,depth+2.93,c,accent],
    [deck+4.48,radius,depth,c,white],
    [y-2.11,radius,depth,c,windows(tile.vent,lab?tile.ribbon:tile.vent,tile.vent)],
    [y-.12,radius+3.81,depth+4.21,c,loom],
    [y+1.14,radius+3.81,depth+4.21,c,white],
    [y+3.42,radius-2.19,depth-2.41,c-.46,dark],
    [top-2.89,radius-2.19,depth-2.41,c-.46,windows(tile.glazing,tile.ribbon,tile.vent)],
    [top-1.86,radius+1.88,depth+1.82,c+.34,dark],
    [top-.71,radius+1.88,depth+1.82,c+.34,accent],
    [top,radius,depth,c,zinc],
  ])
  const flank=v-depth
  for(const s of limbs) {
    const u=x+s*(radius-c-.86)
    t.beam(loom,[u,deck+.6,flank-7.11],[u,top-.78,flank-.61],4.11,5.16)
    t.beam(white,[u,deck+.6,flank-9.16],[u,top-.78,flank-2.62],1.114,3.173)
    t.beam(bronze,[u,deck+.6,flank-9.81],[u,top-.78,flank-3.27],.461,.791)
    if(close){
      for(const n of limbs)t.beam(zinc,[u+n*1.14,deck+.6,flank-9.87],[u+n*1.14,top-.78,flank-3.26],.294,.287,.05)
    }
  }
  const access=x+radius-1.76
  const airD=Math.min(depth*.51,22.19)
  airhouse(g,x,top,v,Math.min(radius*.611,13.61),airD,white,close)
  obstruction(g,x-radius*.716,v+depth*.428,height,7.82,close)

  // The heat-rejection wall stands clear of the occupied bridge. Its
  // service path is carried by the flue risers and two gauge manifolds.
  const manifoldX=W*.623
  const pipeW=Math.max(11.48,W*.145)
  const lower=deck+rise*.267
  const raised=deck+rise*(lab?.57:.79)
  const beamV=z+D*.188
  const span=D*.639
  core(g,manifoldX,beamV,[
    [deck-.74,pipeW+4.17,span+1.91,2.47,loom],
    [deck+2.02,pipeW+4.17,span+1.91,2.47,accent],
    [lower-.54,pipeW,span,2.47,dark],
    [lower+.28,pipeW,span,2.47,white],
  ])
  core(g,manifoldX,beamV,[
    [lower+.24,pipeW*.671,span-2,1.61,dark],
    [raised-2.94,pipeW*.671,span-2,1.61,windows(tile.vent,tile.vent,tile.vent)],
    [raised-1.13,pipeW+1.11,span+1.23,2.47,accent],
    [raised,pipeW+1.11,span+1.23,2.47,white],
  ])
  const stackX=manifoldX-pipeW*.81
  const n=Math.min(6,Math.max(2,Math.floor((span*2-3.74)/13.41)))
  const pitch=2*(span-3.21)/n
  for(let i=0;i<n;i++){
    const v=beamV-span+3.21+pitch*(i+.5)
    riser(g,[stackX,lower,v],[stackX,raised+4.11,v],close)
    t.box(dark,[manifoldX,raised+.115,v],[pipeW*1.26,.427,pitch*.828])
    if(close){
      for(const s of limbs)t.beam(zinc,[manifoldX+s*pipeW*.59,raised+.51,v-pitch*.42],[manifoldX+s*pipeW*.59,raised+.51,v+pitch*.42],.196,.336)
      t.box(warm,[manifoldX+pipeW+1.21,raised-.527,v],[.31,.273,2.18])
    }
  }
  const last=manifoldX-pipeW*.51
  const range=last-access
  const mid=(last+access)*.5
  const z1=beamV-span*.32
  const level=lower+1.61
  t.loft(loom,[[access,.941,3.66,.46],[last,.941,3.66,.46]],[0,level,z1])
  for(const s of limbs)t.pipe(nickel,[access-2.71,level+1.74,z1+s*1.62],[last,level+1.74,z1+s*1.62],.848,close?20:6)
  if(close){
    for(const s of limbs){
      const side=z1+s*3.28
      railings(g,[access,level+.917,side],[last,level+.917,side])
      formedTube(t,bronze,[[access-1.68,y-4.21,side],[mid,y-4.21,side],[mid,level-.63,side],[last,level-.63,side]],.179,.464,11)
    }
  }
  // The lateral exhaust crosses the long wall, never the forward glazing.
  panel(g,tile.vent,mid,level,z1-3.721,range-2.2,.847)
  if(!lab)t.box(seam,[mid,level+1.14,z1],[range*.71,.461,.841])
}
