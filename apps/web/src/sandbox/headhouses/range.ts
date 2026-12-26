import { type Works, tile } from '../port/kit'
import type { Pier } from './plan'
import { airhouse, railings } from './plant'
import { label, legend } from '../port/legends'
import { type Coating, type V } from '../vessel/geometry'
import { metal } from '../port/metalwork'
import { limbs, core, concrete, cool, loom, obstruction, skin, web, windows, zinc, seam } from './section'

const {white,dark,accent}=skin.alpine
const ivory=metal.ceramic(0xd1cabc)
const facet=metal.ceramic(0xabaea5)

// A snow canopy with a shallow central valley. The aluminium lip folds
// back over the black pressure gap, shielding the glazed arrivals floor.
// Water drains towards the service trunk rather than onto the road.
function wing(g:Works,w:number,y:number,z:number,depth:number,lift:number,close:boolean){
  const t=g.g
  const n=close?22:10
  const stations=Array.from({length:n+1},(_,i)=> {
    const a=i/n*2-1, k=Math.abs(a)
    const rise=lift*(.722*k*k+.278*Math.pow(k,5))
    const sweep=depth*(.127*k*k+.121*Math.pow(k,10))
    return [w*a,y+rise,z+sweep] as V
  })
  function ply(m:Coating,dy:number,dz:number,h:number,d:number,cut:number) {
    t.loft(m,stations.map(([x,y,z])=>[x,h,d,cut,y+dy,z+dz]))
  }
  ply(dark,-1.46,depth-.54,.95,depth-.99,.46)
  ply(zinc,-.48,depth-.42,.338,depth,.17)
  ply(white,.631,depth,.929,depth,.411)
  ply(ivory,1.43,depth+.07,.28,depth-.68,.238)
  if(!close)return
  ply(seam,-1.62,.561,.68,.231,.112)
  ply(zinc,-1.17,.31,.066,.108,.041)
  ply(accent,.764,.033,.14,.07,.047)
  for(let i=1;i<=n;i++){
    const [a,h,u]=stations[i-1], [b,k,v]=stations[i]
    if(i%4===2||i%4===3)t.beam(cool,[a,h-1.68,u+.303],[b,k-1.68,v+.303],.104,.142)
    if(i>1&&i<n&&i%2===1){
      t.beam(loom,[b,k-2.22,v+1.69],[b,k-2.22,v+2*depth-2.19],.622,.422,.106)
      t.beam(facet,[b,k+1.71,v+1.6],[b,k+1.71,v+2*depth-1.8],.33,.533,.096)
    }
  }
}

// The lookout has one occupied glass spine and a much thinner windbreak
// shielding the upper stairs. The toe and crown both return to the core.
function lookout(g:Works,p:Pier,x:number,z:number,w:number,d:number,start:number,close:boolean){
  const t=g.g
  const rise=p.height-start
  const h=p.height-Math.min(9.2,.118*rise)
  const cut=Math.min(5.71,w*.26,d*.28)
  const crown=h-Math.min(10.16,.198*rise)
  core(g,x,z,[
    [start-2.93,w+1.67,d+1.87,cut,concrete],
    [start+.86,w+1.67,d+1.87,cut,dark],
    [start+2.1,w,d,cut,zinc],
    [crown-3.12,w,d,cut,windows(tile.offices,tile.ribbon,tile.vent)],
    [crown-1.89,w+2.21,d+2.81,cut+.35,loom],
    [crown-.43,w+2.21,d+2.81,cut+.35,white],
    [crown,w+1.14,d+1.96,cut+.48,zinc],
    [h-2.41,w+1.14,d+1.96,cut+.48,windows(tile.glazing)],
    [h-1.97,w+3.27,d+3.12,cut+.71,loom],
    [h-.84,w+3.27,d+3.12,cut+.71,ivory],
    [h,w+1.49,d+1.81,cut,zinc],
  ])
  const a=rise*.065
  for(const s of limbs){
    const q=x+s*(w-1.48)
    // Asymmetric stairs and return ventilation are on opposite sides of
    // the atrium. The outer vane rises above the observation floor.
    const peak=s<0?h+1:crown-2.56
    const b=d*.47
    core(g,q,z-b*.061,[
      [start-2,4.91,b+6.32,2,dark],
      [start+a,4.91,b+6.32,2,facet],
      [start+2*a,4.34,b+3.21,1.74,white],
      [peak-6.32,3.18,b,1.25,white,1.14*s,4],
      [peak-.97,3.18,b-.36,1.25,facet,1.14*s,5.1],
      [peak,1.83,b-.65,.73,zinc,1.08*s,5.33],
    ])
    const foot:V=[q+s*2.78,start+2.18,z-d-1.23]
    const head:V=[q+s*1.41,crown-2.13,z-d+.92]
    t.beam(facet,foot,head,4.43,4.1,close?.422:0)
    const frontA:V=[foot[0],foot[1],foot[2]-2.13], frontB:V=[head[0],head[1],head[2]-2.13]
    t.beam(white,frontA,frontB,.511,2.84,close?.13:0)
    t.beam(accent,[foot[0],foot[1],foot[2]-2.39],[head[0],head[1],head[2]-2.39],.182,.464)
    t.box(dark,[q,crown-1.31,z-d-2.85],[.94,.62,.41])
    t.box(cool,[q,crown-1.31,z-d-3.081],[.811,.138,.081])
    g.lamp([q,crown-1.31,z-d-3.214],0x9ee5ff,1.97)
    if(close)for(const k of limbs){
      t.beam(zinc,[foot[0]+k*1.27,foot[1],foot[2]-2.41],[head[0]+k*1.27,head[1],head[2]-2.41],.162,.091)
      t.beam(loom,[q+k*1.1,h-1.66,z-d-3.22],[q+k*1.1,h-1.66,z+d+2],.174,.236)
    }
  }
  // A second cliff face screens the lift and public stair, leaving a
  // change of section where those circulation floors meet the bridge.
  const spine=x+w*.493, span=w*.301
  const transfer=start+.389*rise
  web(g,white,spine,span*2,[
    [start-.47,z-d-6.32],[transfer-.57,z-d-5.16],[transfer+2.62,z-d-1.72],
    [transfer+2.62,z-d+1.44],[start-.47,z-d+1.44],
  ])
  const step=transfer-4.16
  web(g,dark,spine,span*1.61,[
    [start-.42,z-d-6.67],[step,z-d-5.68],[transfer+1.66,z-d-3.12],
    [transfer+1.66,z-d-1.87],[start-.42,z-d-1.91],
  ])
  core(g,spine,z-d-4.02,[
    [step-.69,span+.96,3.31,.87,dark],
    [step+.73,span+2.04,4.22,1.23,ivory],
    [step+1.21,span+2.04,4.22,1.23,accent],
    [step+2.01,span+.37,3.9,1.12,loom],
    [transfer+.28,span+.37,3.9,1.12,windows(tile.glazing)],
    [transfer+.65,span+1.21,4.35,1.2,zinc],
    [transfer+1.02,span+1.21,4.35,1.2,white],
  ])
  const stroke=Math.min(5.33,1.13*span)
  t.box(accent,[spine,step-3.37,z-d-6.57],[stroke+.19,stroke*.31,.893])
  legend(t,label.identity,[spine,step-3.37,z-d-7.041],stroke,stroke*.246,.27,[-1,0,0])
  for(const s of limbs){
    t.beam(zinc,[spine+s*span*.631,start-.47,z-d-6.84],[spine+s*span*.631,step-.53,z-d-5.97],.57,.39)
  }
  if(close)railings(g,[spine-span+.41,transfer+1.02,z-d-8.12],[spine+span-.41,transfer+1.02,z-d-8.12])
  obstruction(g,x-w+1.16,z+5.21,p.height,p.height-h-.9,close)
  if(!close)return
  core(g,x+w*.26,z+.56,[
    [h-.19,w*.51,d*.65,1.58,dark],
    [h+1.12,w*.51,d*.65,1.58,windows(tile.vent)],
    [h+1.75,w*.48,d*.59,1.12,white],
  ])
  for(const s of limbs){
    const v=z+s*(d+3.16)
    t.beam(loom,[x-w*.68,h-1.57,v],[x+w*.68,h-1.57,v],.36,.38)
    for(let i=-2;i<=2;i++)t.box(cool,[x+i*w*.26,h-1.58,v+.22*s],[w*.198,.081,.063])
  }
}

export function range(g:Works,p:Pier,close:boolean){
  const {w,d,height,front}=p
  const t=g.g
  const D=d-18, z=front+D-7.65
  const y=Math.min(33.61,20.26+(height-38)*.263)
  const seat=y-1.52
  const W=w-9.13,cut=Math.min(14,D*.33,W*.248)
  core(g,0,z,[
    [13.75,W-5,D-7.51,cut,seam],
    [15.17,W-5,D-7.51,cut,loom],
    [16.96,W,D,cut,zinc],
    [17.71,W,D,cut,white],
    [18.16,W-1.31,D-1.31,cut,dark],
    [seat,W-1.31,D-1.31,cut,windows(tile.glazing,tile.ribbon,tile.offices)],
    [y+.32,W+1.81,D+1.81,cut,loom],
    [y+2.11,W+1.81,D+1.81,cut,white],
    [y+2.74,W,D,cut,zinc],
  ])
  const lift=Math.min(9.25,1.27+w*.05)
  wing(g,w-1.29,y+1.31,front-18.5,Math.min(15.12,D*.39),lift,close)
  for(const s of limbs){
    // The two tapering outriggers carry the snow load directly down to
    // the retaining wall. A separate shaded overhang covers the concourse.
    const foot=s*(w-15.3), peak=s*(w-9)
    const h=y+1.31+lift*.72
    const pad=front-7.51
    web(g,concrete,foot,6.62,[[-4,pad-1.26],[2.26,pad-1.26],[14.76,pad+4.15],[14.76,pad+12],[-4,pad+12]])
    t.beam(dark,[foot,4.2,pad+2.31],[peak,h-1.4,pad-1.32],4.26,5.11,close?.571:0)
    t.beam(white,[foot,4.2,pad+.16],[peak,h-1.4,pad-3.5],.721,3.36,close?.264:0)
    t.beam(loom,[peak,h-1.19,pad-2.29],[s*(w-8),h-1.19,pad+6.66],1.56,6.21)
    if(close){
      for(const side of limbs)t.beam(zinc,[foot+side,4.2,pad-.196],[peak+side,h-1.4,pad-3.86],.12,.119)
      web(g,accent,foot,4.18,[[.33,pad-1.36],[2.25,pad-1.36],[4.18,pad-.51],[4.18,pad+1.1],[.33,pad+1.1]])
    }
  }
  const deck=y+2.74
  // The long gallery is daylit by north-facing monitor windows. The
  // lanterns terminate at a chiller by the aircraft-facing end wall.
  const plantX=w*.496
  const plantWidth=Math.min(13.3,.143*w)
  const plantD=Math.min(26,.348*D)
  const plantZ=z+.291*D
  airhouse(g,plantX,deck,plantZ,plantWidth,plantD,white,close)
  const lightWidth=Math.max(5.81,Math.min(.163*w,plantX-plantWidth-6.2))
  const start=front+3.82
  const finish=z+D*.647
  const liftHeight= Math.min(4.46,(finish-start)*.12)
  const lanternX=plantX-plantWidth-lightWidth-2.71
  core(g,lanternX,.5*(start+finish),[
    [deck-.17,lightWidth,(finish-start)*.5,2.17,loom],
    [deck+.65,lightWidth,(finish-start)*.5,2.17,zinc],
    [deck+liftHeight,lightWidth*.736,(finish-start)*.5-1.29,1.42,windows(tile.glazing)],
    [deck+liftHeight+.53,lightWidth*.79,(finish-start)*.5-.96,1.73,white],
  ])
  const a=lanternX-lightWidth*.751,b=lanternX+lightWidth*.751
  t.box(dark,[lanternX,deck+liftHeight+.58,(finish+start)*.5],[(b-a)*.726,.27,finish-start-4.34])
  if(close){
    for(let v=finish-4.41;v>start+2.66;v-=3.38){
      t.beam(zinc,[a,deck+liftHeight+.81,v],[b,deck+liftHeight+.81,v],.316,.342,.061)
    }
  }
  // Snow truss cantilevers over the open drop-off, separating the
  // main façade from the sheltered front rather than clipping through.
  for(const s of limbs){
    const x=s*w*.523
    const peak=y+lift*.207
    t.beam(dark,[x,15.64,front-1.62],[x,peak-.82,front-13.93],1.61,1.31,close?.131:0)
    t.beam(white,[x,15.64,front-2.12],[x,peak-.82,front-14.5],.461,.872,close?.08:0)
    t.beam(loom,[x,peak-.83,front-15.16],[x,peak-.83,front-2.4],.93,1.625)
    t.beam(loom,[x,peak-.96,front-13.93],[x*.81,peak-.91,front-5.23],.611,.822)
  }
  if(height>63){
    lookout(g,p,-.346*w,z+D*.227,w*.268,D*.374,y+2.61,close)
  } else {
    const top=height-4.71
    core(g,-w*.19,z+D*.352,[
      [y+2.51,w*.59,D*.51,5.92,dark],
      [y+4.38,w*.58,D*.48,5.92,white],
      [top-2.68,w*.58,D*.48,5.92,windows(tile.ribbon)],
      [top-2.08,w*.606,D*.52,6.18,loom],
      [top-.42,w*.606,D*.52,6.18,white],
      [top,w*.571,D*.498,5.73,zinc],
    ])
    obstruction(g,-w*.61,z+D*.463,height,4.71,close)
  }
}
