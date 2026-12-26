// Aircraft containers arrive on the road deck and are hoisted onto
// cross-belt sorters. Two pressure shells share a transfer room above
// the loading lane. The stair and boiler spine is accessible from the
// unglazed side of the high bay.
import type { Pier } from './plan'
import { type Works,tile } from '../port/kit'
import { type Coating, type V } from '../vessel/geometry'
import { label, legend } from '../port/legends'
import { metal } from '../port/metalwork'
import { airhouse,railings } from './plant'
import { core,limbs,loom,zinc,brass,warm,skin,obstruction,web,windows } from './section'

const flint=metal.grit(0x62625b)

function monitor(g:Works,x:number,y:number,z:number,w:number,d:number,h:number,m:Coating,close:boolean){
  const t=g.g
  const c=Math.min(w*.27,3.66)
  core(g,x,z,[
    [y-.28,w,d,c,loom],
    [y+.61,w-.24,d-.24,c,flint],
    [y+h*.48,w-1.06,d-.76,c,loom],
    [y+h*.69,w-1.06,d-.76,c,windows(tile.vent,tile.ribbon,tile.vent)],
    [y+h*.762,w-.71,d-.31,c,zinc],
    [y+h,w-1.87,d-1.67,c-.19,m],
  ])
  const span=w-2.09, length=d-2.19
  t.box(loom,[x,y+h+.034,z],[span*1.42,.125,length*1.91])
  if(!close)return
  for(const s of limbs){
    t.beam(zinc,[x+s*span*.72,y+h+.08,z-length],[x+s*span*.72,y+h+.08,z+length],.287,.281,.06)
  }
  const count=Math.max(3,Math.round(2*length/3.33))
  for(let i=0;i<=count;i++){
    const v=z+1.89*length*(i/count-.5)
    t.beam(m,[x-span*.667,y+h+.114,v],[x+span*.667,y+h+.114,v],.36,1.22,.111)
  }
}

// Each sorting belt fits a pair of 4.3 m container gauges. Roof returns
// collect snow on Frost, carry skylights on Range and stay open at Copper.
export function exchange(g:Works,p:Pier,close:boolean){
  const {w,d,height,front:f,theme,kind}=p
  const t=g.g
  const {white,dark,accent}=skin[theme]
  const frost=theme==='ice', copper=theme==='badlands'
  const D=d-21, z=f+D-3.41, W=w-9.84
  const apron=kind===2
  const c=Math.min(9,D*.217)
  const deck=Math.min(32.82,17.17+.147*height)
  const roof=height-5.66
  const rise=roof-deck
  // The loading band is recessed beneath the two long spans.
  core(g,0,z,[
    [13.08,W,D,c,dark],
    [14.66,W+2.8,D+2.18,c,white],
    [16.19,W+2.8,D+2.18,c,accent],
    [16.68,W+.33,D+.51,c,loom],
    [deck-2.21,W+.33,D+.51,c,windows(frost?tile.vent:tile.ribbon,copper?tile.vent:tile.offices,tile.vent)],
    [deck-.66,W+3.41,D+3.16,c,dark],
    [deck,W+3.41,D+3.16,c,white],
  ])
  const X=W*.519, half=W*.352
  const highX=apron?-X:X
  const low=deck+rise*(apron?.521:.714)
  const top=roof-1.78
  for(const s of limbs){
    const x=s*X,high=x===highX
    const back=high?D*.848:D*.621
    const v=z+(high?.064:.27)*D
    const end=high?top:low
    const ledge=deck+(high?.462:.548)*(end-deck)
    const radius=Math.min(half*.291,8.41,back*.232)
    const cut=apron?radius*.71:radius
    const shoulder=high&&frost?4.48:2.49
    const soffit=apron?1.0:2.11
    const jacket=high?white:accent
    const knuckle=radius*.83
    // The brake room projects over a narrower belt hall. Glazing is
    // laid on measured returns, not stretched across the flared collar.
    core(g,x,v,[
      [deck-.33,half-1.26,back-.86,radius,loom],
      [deck+.92,half-1.26,back-.86,radius,flint],
      [deck+1.29,half-2.19,back-2.31,knuckle,dark],
      [ledge-1.52,half-2.19,back-2.31,knuckle,windows(tile.vent,tile.vent,tile.cladding)],
      [ledge-.69,half+.39,back+.61,radius,loom],
      [ledge,half+.39,back+.61,radius,jacket],
      [ledge+.41,half,back,radius,zinc],
      [end-2.24,half,back,radius,windows(copper?tile.vent:tile.ribbon,high?tile.offices:tile.glazing,tile.vent)],
      [end-1.71,half+soffit,back+soffit,cut,dark],
      [end-.88,half+soffit,back+soffit,cut,white],
      [end,half,back,cut,white],
    ])
    const beamZ=v-back
    const outer=s*(X+half-radius*.23)
    const sillZ=Math.min(beamZ-1,f+3.37)
    const size=high?Math.min(half*.293,8.16):Math.min(half*.216,5.41)
    const backZ=beamZ+8.61
    // The sloping hoist shaft carries the belt down to the road floor.
    // Its lower foot follows the actual distance to the front edge.
    const heel=Math.max(f-6.12,sillZ-3.73)
    const peakZ=beamZ-1.69
    web(g,jacket,outer,2*size,[
      [deck-1.32,heel],[deck+1.73,heel],[end-1.61,peakZ],
      [end-.79,backZ],[deck-1.32,backZ+3.41],
    ])
    for(const n of limbs){
      const u=outer+size*.776*n
      t.beam(loom,[u,deck+1.73,heel-.16],[u,end-1.61,peakZ-.16],.714,.919)
    }
    const x1=x-s*(half-radius*.673)
    t.beam(brass,[x1,deck+.44,beamZ-.86],[x1,end-1.68,beamZ-.41],1.176,1.05)
    t.box(dark,[x1,ledge-.059,beamZ-.81],[2.241,1.416,1.296])
    if(close){
      for(const n of limbs){
        const u=outer+size*.237*n
        t.pipe(zinc,[u,deck+1.55,heel-.478],[u,end-1.41,peakZ-.453],.273,13)
        t.beam(loom,[u,deck+1.53,heel-.211],[u,end-1.69,peakZ-.184],.517,.968)
      }
      t.box(warm,[x1,ledge-.01,beamZ-1.507],[1.92,.112,.111])
    }
    // The smaller hall has a weather hood over its belt mouth. It
    // physically extends to the transfer rails, braced under both lips.
    if(!high){
      const ramp=(v-back-f)
      const track= Math.min(half*.392,9.77)
      const toe=f-2.41
      const endY=ledge-.826
      const topZ=beamZ+3.16
      web(g,loom,x,2*track,[
        [deck-.16,toe],[deck+1.63,toe],[endY,topZ-1.27],[endY,topZ],[deck-.16,topZ],
      ])
      for(const n of limbs){
        const u=x+n*(track-1.41)
        t.beam(zinc,[u,deck+1.75,toe],[u,endY+.12,topZ-1.24],.591,1.1)
        t.beam(dark,[u+n*1.26,deck+1.74,toe],[u+n*1.26,endY+.12,topZ-1.24],.867,.422)
      }
      const span=topZ-1.27-toe
      const lanes=Math.max(1,Math.floor((ramp-2.84)/11.16))
      for(let i=1;i<=lanes;i++){
        const q=i/(lanes+1)
        const z1=toe+q*span
        const y=deck+1.86+q*(endY-deck-1.63)
        t.box(jacket,[x,y,z1],[2*track+.79,.64,.81])
      }
    }
    // Vent overhaul access at the exterior of each belt.
    const quarter=high?3:2
    for(let j=0;j<quarter;j++){
      const v1=v+back*1.45*(j/(quarter-1)-.5)
      const a:V=[s*(X+half+4.62),deck-.29,v1]
      const b:V=[s*(X+half+.49),end-1.71,v1]
      t.beam(accent,a,b,2.31,shoulder)
      if(!close)continue
      t.beam(white,[a[0]+s*1.22,a[1],a[2]],[b[0]+s*1.22,b[1],b[2]],1.11,1.47,.179)
      t.box(zinc,[a[0],deck+.93,v1],[4.26,1.96,shoulder+1.66],.176)
    }
    if(high){
      const roofW=Math.min(half*.712,12.81)
      airhouse(g,x,end,v+.23*back,roofW,Math.min(back*.413,26.31),white,close)
      obstruction(g,x-s*half*.331,v-back*.461,height,height-end,close)
    }else{
      const m=metal.satin(0x918c80)
      monitor(g,x,end,v,half*.693,back*.711,Math.min(6.23,top-end-1.19),m,close)
    }
    // The western baggage shed shares the full-size handling lane.
    // Keep the buttress and its anchor shoe beyond the turning apron.
    const knee=s*Math.max(34.42,X+half*.537)
    if(frost)web(g,white,knee,half*.94,[[.04,f-18.61],[3.15,f-18.61],[deck+.12,f-5.38],[deck+.12,f+2.35],[.04,f+2.35]])
    else t.beam(dark,[knee,.13,f-10.14],[knee,deck-.66,f-3.61],3.13,4.31,close?.39:0)
    const footY=frost?3.01:.14
    const footZ=frost?f-18.91:f-12.21
    t.beam(accent,[knee,footY,footZ],[knee,deck-.55,f-5.68],.62,frost?3.46:1.87)
    t.box(flint,[knee,-1.39,footZ+1.31],[5.73,4.56,4.86],close?.161:0)
  }
  // The two lanes connect at the sorter gallery rather than ending
  // independently on the roof. One end is supported by each hall.
  const bridgeSpan= W*.264
  const linkZ=z+.16*D
  const linkY=deck+(low-deck)*.647
  const h=Math.min(6.78,(low-deck)*.481)
  core(g,0,linkZ,[
    [linkY-h*.5-.64,bridgeSpan,7.81,1.18,loom],
    [linkY-h*.5,bridgeSpan,8.63,1.18,zinc],
    [linkY-h*.31,bridgeSpan,8.63,1.18,white],
    [linkY+h*.33,bridgeSpan,8.63,1.18,windows(tile.ribbon)],
    [linkY+h*.414,bridgeSpan,9.02,1.18,loom],
    [linkY+h*.5,bridgeSpan,9.02,1.18,white],
  ])
  const u=low-deck
  const line=linkY-h*.5
  t.beam(dark,[-bridgeSpan,line-.46,linkZ-7.91],[bridgeSpan,line-.46,linkZ-7.91],.71,.81)
  if(close){
    railings(g,[-bridgeSpan*.661,linkY+h*.5,linkZ-7.91],[bridgeSpan*.661,linkY+h*.5,linkZ-7.91])
    for(const s of limbs) {
      t.beam(loom,[0,line-.63,linkZ-6.91],[s*bridgeSpan*.81,line-Math.min(5.61,u*.36),linkZ-6.91],.731,.541,.117)
      t.pipe(zinc,[-bridgeSpan,line-.99,linkZ+s*3.93],[bridgeSpan,line-.99,linkZ+s*3.93],.381,12)
    }
  }
  // Cable trench between the two belt rooms. These articulated return
  // ribs belong to the enclosed line and leave the transfer walk clear.
  const trunk=W*.131
  const endZ=linkZ+3.51
  const startZ=f+3.86
  const y1=line-1.23
  const delta=Math.min(5.71,y1-deck-.91)
  web(g,dark,0,2*trunk,[[deck-.26,startZ],[deck+1.04,startZ],[deck+delta,endZ-.62],[deck+delta,endZ],[deck-.26,endZ]])
  for(const s of limbs){
    const u=trunk*.791*s
    t.beam(zinc,[u,deck+1.15,startZ],[u,deck+delta+.11,endZ-.62],.31,.863)
  }
  const signZ=f-6.81
  const signWidth=Math.min(16.23,.247*W)
  t.box(dark,[0,deck-3.82,signZ+1.11],[signWidth+1.23,signWidth*.339,2.58],close?.37:0)
  legend(t,label.cargo,[0,deck-3.82,signZ-.27],signWidth,signWidth*.248,.431,[-1,0,0])
  for(const s of limbs)t.beam(warm,[s*(signWidth*.5+.86),14.58,f-5.69],[s*W*.57,14.58,f-5.69],.171,.33)
}
