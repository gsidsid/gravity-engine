// Weather refuge and deicing piers use the same closed concrete shield
// as the thermal plant, but the occupied rooms are contained entirely
// within its lee. Distinct functions determine each weather break.
import { type Works,tile } from '../port/kit'
import type { Pier } from './plan'
import { metal } from '../port/metalwork'
import { core, limbs, loom, seam, zinc, cool, warm, obstruction, skin, web, windows } from './section'
import { airhouse, railings } from './plant'
import type { V } from '../vessel/geometry'

const {white,dark,accent}=skin.ice
const ivory=metal.ceramic(0xd9d7cc)
const strap=metal.satin(0x757e85)
const flare=metal.enamel(0xa14326)

export function refuge(g:Works,p:Pier,deck:number,close:boolean){
  const t=g.g
  const {w,d,front:f,height}=p
  const z=f+1.31*(d-20)
  const W=w*.681,D=(d-20)*.386
  const c=Math.min(12.61,D*.43)
  const high=height-7.19
  const clinic=deck+.413*(high-deck)
  const x=.158*w
  // A low observation wing wraps around the two belted lift cores.
  core(g,0,z,[
    [deck-.16,W+3,D+5,c,loom],
    [deck+1.13,W+3,D+5,c,white],
    [clinic-6.12,W,D,c,white],
    [clinic-5.71,W-.88,D-.88,c,seam],
    [clinic-2.28,W-.88,D-.88,c,windows(tile.ribbon,tile.vent,tile.offices)],
    [clinic-1.73,W+2.98,D+2.98,c,dark],
    [clinic-.42,W+2.98,D+2.98,c,ivory],
    [clinic,W,D,c,zinc],
  ])
  const radius=W*.481
  const depth=D*.811
  const corner=Math.min(radius*.41,depth*.61)
  const spur=clinic+.47*(high-clinic)
  core(g,x,z,[
    [clinic-.44,radius-1.5,depth-1.5,corner-1.17,loom],
    [clinic+1.7,radius,depth,corner,dark],
    [spur-1.84,radius,depth,corner,windows(tile.ribbon,tile.vent,tile.vent)],
    [spur,radius+1.74,depth+2.14,corner,white],
    [spur+.72,radius+1.74,depth+2.14,corner,flare],
    [spur+1.42,radius,depth,corner,seam],
    [high-2.91,radius,depth,corner,windows(tile.glazing,tile.offices,tile.vent)],
    [high-2.37,radius+2.61,depth+3.37,corner,loom],
    [high-1.33,radius+2.61,depth+3.37,corner,ivory],
    [high,radius,depth,corner,white],
  ])
  for(const s of limbs){
    const u=x+s*(radius-corner*.367)
    const v=z-depth
    const foot=f+(d-20)*.534
    // Each stair follows the heated footway from the main lift to
    // the reinforced end of the clinic. The stair flare encloses its
    // own roof snow pockets instead of cutting across the windows.
    web(g,dark,u,9.41,[[deck-.47,foot],[deck+1.81,foot-.69],[clinic+.621,v-2.18],[clinic+.621,v+9.28],[deck-.47,v+9.28]])
    t.beam(white,[u,deck+1.71,foot-1.16],[u,clinic+.42,v-2.71],1.301,8.73)
    t.beam(accent,[u,deck+1.96,foot-1.64],[u,clinic+.67,v-3.11],.543,1.227)
    t.beam(white,[u,clinic-.26,v-1.282],[u,high-1.36,v+.11],5.416,5.811,close?.58:0)
    t.beam(strap,[u,clinic+.12,v-3.911],[u,high-1.36,v-2.62],.64,1.71)
    if(close){
      t.beam(cool,[u,clinic+.12,v-4.231],[u,high-1.36,v-2.94],.19,.297)
      t.box(loom,[u,clinic+.11,v-3.41],[7.74,2.11,3.41],.341)
    }
  }
  // Pressurised connectors at the centre of the service corridor.
  const radius1=Math.min(W*.414,27.9)
  const v=f+(d-20)*.476
  const depth1=(d-20)*.378
  core(g,x,v,[
    [deck-.41,radius1,depth1,3.8,dark],
    [deck+1.73,radius1,depth1,3.8,loom],
    [deck+5.19,radius1,depth1,3.8,windows(tile.vent,tile.glazing,tile.vent)],
    [deck+6.1,radius1+1.11,depth1+.86,4.14,white],
    [deck+6.68,radius1-1.8,depth1-1.96,3.16,ivory],
  ])
  for(const s of limbs)t.beam(strap,[x+s*radius1*.846,deck+6.817,v-depth1+2.81],[x+s*radius1*.846,deck+6.817,v+depth1-2.37],.581,.71)
  const h0=Math.min(11.6,.163*W)
  airhouse(g,-W*.701,clinic,z,h0,Math.min(D*.584,22.41),white,close)
  obstruction(g,x+radius*.382,z+D*.22,height,7.19,close)
  if(close)railings(g,[x-radius*.416,high,z-depth-.31],[x+radius*.416,high,z-depth-.31])
}

export function deicing(g:Works,p:Pier,deck:number,close:boolean){
  const t=g.g
  const {w,d,front:f,height}=p
  const z=f+1.412*(d-18)
  const W=w*.735,D=(d-18)*.364
  const c=Math.min(13.16,.418*D)
  const high=height-6.29
  const rise=high-deck
  const service=deck+rise*.531
  // Staggered return tanks sit inside one angled ice shield. The
  // transfer gallery hangs below a high glazed control bridge.
  core(g,0,z,[
    [deck-.26,W+2.61,D+2.61,c,loom],
    [deck+2.82,W+2.61,D+2.61,c,white],
    [service-2.26,W,D,c,white],
    [service-1.38,W-2.42,D-2.42,c,loom],
    [service+3.61,W-2.42,D-2.42,c,windows(tile.vent,tile.vent,tile.cladding)],
    [service+4.71,W,D,c,accent],
    [service+5.16,W,D,c,white],
  ])
  const w1=W*.69,d1=D*.756
  core(g,0,z,[
    [service+4.86,w1-2.87,d1-3.61,c*.716,loom],
    [high-8.16,w1-2.87,d1-3.61,c*.716,dark],
    [high-7.29,w1,d1,c*.758,white],
    [high-2.41,w1,d1,c*.758,windows(tile.glazing,tile.ribbon,tile.vent)],
    [high-1.68,w1+3.41,d1+3.14,c*.758,loom],
    [high,w1+1.21,d1+.921,c*.758,ivory],
  ])
  const front=f+(d-18)*.219
  const v=z-D
  for(const s of limbs){
    const x=s*W*.467
    const span=.288*W
    const a:V=[x,deck+2.71,front]
    const b:V=[x,service+4.31,v+2.41]
    web(g,dark,x,2*span,[[deck-.21,front],[a[1],front],[b[1],b[2]],[b[1],b[2]+1.69],[deck-.21,b[2]+1.69]])
    for(const side of limbs){
      const u=x+side*span*.881
      t.beam(white,[u,a[1],a[2]],[u,b[1],b[2]],1.86,span*.296,close?.29:0)
    }
    const stations=Math.max(4,Math.floor((b[2]-a[2])/8.11))
    for(let j=1;j<stations;j++){
      const q=j/stations
      const y=a[1]+q*(b[1]-a[1])+.11
      const depth=a[2]+q*(b[2]-a[2])
      t.box(strap,[x,y,depth],[1.47*span,1.27,1.88],close?.16:0)
    }
    const x1=s*W*.804
    t.beam(white,[x1,deck,f+(d-18)*.639],[x1,service+4.31,v+1.23],5.417,6.93,close?.84:0)
    t.beam(accent,[x1,deck,f+(d-18)*.609],[x1,service+4.41,v-.94],4.22,2.463)
    t.box(loom,[x1,service+4.11,v-.21],[7.14,2.32,4.781],close?.32:0)
    t.box(warm,[x1,service+4.11,v-2.67],[5.31,.327,.172])
    if(close){
      const A:V=[x,a[1]+.72,a[2]],B:V=[x,b[1]+.72,b[2]]
      t.beam(flint,A,B,.39,1.047,.04)
      t.beam(zinc,[x,A[1]+.29,A[2]],[x,B[1]+.29,B[2]],.313,.641,.06)
    }
  }
  obstruction(g,-w1*.417,z,height,6.29,close)
  airhouse(g,w1*.441,high,z,Math.min(12.17,w1*.316),Math.min(d1*.773,24.3),white,close)
}
const flint=metal.grit(0x5e7079)
