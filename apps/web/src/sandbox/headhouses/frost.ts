import { type Works, tile } from '../port/kit'
import { metal } from '../port/metalwork'
import { legend,label } from '../port/legends'
import { refuge,deicing } from './refuge'
import type { Pier } from './plan'
import { core, limbs, loom, seam, concrete, zinc, warm, obstruction, skin, web, windows, panel } from './section'
import { airhouse, railings } from './plant'

const {white,dark,accent}=skin.ice
const shell=metal.ceramic(0xd4d2c9)
const gutter=metal.enamel(0x4d6270)
const red=metal.enamel(0x984c36)

function apron(g:Works,p:Pier,top:number,close:boolean){
  const t=g.g, {w,d,front:f}=p
  const D=d-18,W=w-6.4,z=f+D-9
  const edge=Math.min(W*.169,D*.38)
  core(g,0,z,[
    [12.89,W-3,D-5.24,edge,dark],
    [14.81,W,D,edge,loom],
    [16.56,W,D,edge,zinc],
    [top-6.49,W-5,D-4.67,edge-.71,white],
    [top-6.08,W-6.31,D-6.38,edge-.74,seam],
    [top-2.89,W-6.31,D-6.38,edge-.74,windows(tile.ribbon,tile.vent,tile.offices)],
    [top-2.41,W-5.28,D-5.32,edge-.67,loom],
    [top-1.23,W-5.28,D-5.32,edge-.67,shell],
    [top,W-6.73,D-6.62,edge-.94,white],
  ])
  // Splayed avalanche shoes keep the two lift galleries clear of drift.
  for(const s of limbs){
    const x=w*.588*s, half=w*.162
    const z1=f-20.12, z2=f+7.12
    const ridge=top+2.22
    web(g,concrete,x,half*2+.72,[[-5,z1-3.4],[2.7,z1-3.4],[6.24,z1-.28],[6.24,z2],[-5,z2]])
    web(g,gutter,x,half*2,[[1.08,z1-2.1],[6.63,z1-2.1],[ridge-.16,z1+10.9],[ridge-.16,z2+11.88],[1.08,z2]])
    web(g,white,x,half*1.86,[[4.72,z1-2.22],[7.14,z1-2.22],[ridge+.12,z1+9.66],[ridge+.12,z2+11.48],[2.28,z2]])
    web(g,red,x,half*.52,[[4.72,z1-2.39],[7.14,z1-2.39],[ridge+.26,z1+9.51],[ridge+.26,z2+11.07],[4.72,z2]])
    web(g,accent,x,half*.36,[[6.82,z1-2.58],[7.14,z1-2.58],[ridge+.37,z1+9.36],[ridge+.37,z2+10.56],[6.82,z2]])
    for(const sign of limbs){
      const u=x+sign*half*.812
      t.beam(loom,[u,7.24,z1-2.46],[u,ridge-.046,z1+9.42],.49,.611)
      if(close){
        t.beam(zinc,[u,7.24,z1-2.7],[u,ridge-.046,z1+9.17],.174,.285)
        t.box(loom,[u,6.12,z1-2.52],[1.26,1.625,1.1],.21)
        t.box(warm,[u,6.38,z1-3.09],[.771,.381,.13],.036)
      }
    }
    g.lamp([x-s*half*.812,6.38,z1-3.26],0xffb468,2.34,-1)
    if(close){
      t.box(dark,[x,3.78,z1-2.67],[8.07,2.19,1.43],.13)
      legend(t,label.pressure,[x,3.78,z1-3.401],7.89,1.932,.38,[-1,0,0])
    }
    // Narrow corrugated return catches wind without standing out
    // beyond the side clearance of the transport line.
    const span=D-edge-3.7
    const n=Math.max(2,Math.round(2*span/28))
    for(let i=0;i<=n;i++){
      const v=z-span+2*span*i/n, pitch=span*2/n
      const foot=s*(W+.79)
      t.beam(gutter,[foot,14.48,v],[s*(W-4.81),top-.84,v],1.891,2.28)
      if(i<n)t.beam(gutter,[s*(W-.49),17.97,v],[s*(W-.49),17.97,v+pitch],.581,.79)
      if(close){
        t.beam(white,[foot+s*.617,14.77,v],[s*(W-4.12),top-.69,v],1.241,1.82,.141)
        t.box(dark,[s*(W-4.87),top-.87,v],[2.37,1.33,2.86],.083)
      }
    }
  }
  // A continuous brow, not a second arbitrary roof, links both shoes.
  const span=w*.503
  web(g,loom,0,2*span,[[13.33,f-13.17],[14.91,f-15.61],[16.84,f-15.61],[17.4,f-.41],[13.33,f-.41]])
  web(g,gutter,0,2*span,[[15.76,f-15.91],[17.78,f-15.91],[top-7,f-6.51],[top-7,f-1.55],[15.76,f-1.55]])
  web(g,white,0,2*span,[[16.62,f-16.12],[17.94,f-16.12],[top-6.85,f-6.48],[top-6.85,f-4.41],[16.62,f-4.41]])
  const mid=top-7
  // The inlet returns are separate from the pale inclined overhang.
  if(mid>22.31){
    const low=18.61,high=mid-1.68
    const edge=(y:number)=>f-16.12+(y-17.94)/(top-6.85-17.94)*9.64
    const d1=edge(low),d2=edge(high)
    const width=span*.487
    web(g,gutter,0,2*width,[[low-.26,d1-.68],[high+.29,d2-.81],[high+.29,f-2.74],[low-.26,f-2.74]])
    const count=Math.max(2,Math.round((high-low)/1.06))
    for(let i=0;i<=count;i++){
      const y=low+(high-low)*i/count, v=edge(y)
      t.box(dark,[0,y,v-.972],[width*1.951,.172,.66])
    }
    for(const s of limbs)t.beam(zinc,[s*width,low-.21,d1-1.03],[s*width,high+.18,d2-.98],.26,.68)
  }
  const width=Math.min(11.5,w*.116)
  t.box(seam,[0,16.22,f-15.92],[width+1.16,3.24,.81],close?.23:0)
  legend(t,label.identity,[0,16.22,f-16.34],width,width*.247,.497,[-1,0,0])
  for(const s of limbs){
    t.beam(warm,[s*(width*.5+1.),14.79,f-15.68],[s*w*.398,14.79,f-15.68],.206,.273)
    if(close)for(let j=0;j<3;j++){
      const x=s*(span*.587+j*span*.117)
      t.beam(loom,[x,13.32,f-11.72],[x,10.11,f-2.72],.81,.49,.09)
      t.beam(zinc,[x,13.12,f-11.85],[x,9.91,f-2.86],.473,.124,.026)
    }
  }
}

function circulation(g:Works,p:Pier,deck:number,close:boolean){
  const t=g.g, {w,d,front:f,height}=p
  const z=f+(d-18)*1.16
  const D=(d-18)*.649,W=w*.391
  const upper=height-8.16
  const hearth=deck+(upper-deck)*.318
  const c=Math.min(W*.357,D*.327)
  const crown=upper-11.73
  // The return air rises between two raking pressure hulls and exhausts
  // behind the upper bridge. Insulated lower sides taper into a dark intake.
  core(g,0,z,[
    [deck-.48,W+2,D+1,c,loom],
    [hearth,W,D,c,windows(tile.cladding,tile.vent,tile.vent)],
    [hearth+2.38,W-4,D-3.64,c,white],
    [crown-2.91,W-4,D-3.64,c,windows(tile.glazing,tile.vent,tile.vent)],
    [crown,W+1.24,D+.97,c,dark],
    [crown+1.84,W+1.24,D+.97,c,gutter],
    [crown+2.42,W-.89,D-.89,c-.49,seam],
    [upper-4.13,W-.89,D-.89,c-.49,windows(tile.ribbon,tile.glazing,tile.vent)],
    [upper-3.29,W+2.11,D+1.82,c,loom],
    [upper-1.85,W+2.11,D+1.82,c,shell],
    [upper,W,D,c,white],
  ])
  for(const s of limbs){
    const x=s*(W+4),base=s*w*.531
    const stack=Math.min(12.82,(w*.5-W+12)*.54)
    const run=D*.826
    core(g,x,z,[
      [deck-.63,stack+4,run+2.31,3.61,dark,base-x],
      [deck+2.31,stack+4,run+2.31,3.61,accent,base-x],
      [hearth-2.38,stack,run,3.32,shell,1.391*s],
      [crown-2.31,stack-1.48,run-2.54,3.32,white],
      [upper-4.43,stack-3.11,run-5.11,3.42,gutter,0,3.61],
      [upper,stack-3.11,run-5.11,3.42,white,0,3.61],
    ])
    // Junction plates cover the insulated flues. Below them runs a
    // counterweighted stack, with the high level shutter frame above.
    const uid=s*(W+stack+1.72)
    const tall=crown-hearth
    const active=run*.348
    if(tall>11){
      t.box(seam,[uid,hearth+tall*.511,z],[6.96,tall*.773,active*2],close?.38:0)
      g.face(tile.vent,uid+3.56*s,hearth+tall*.511,z,active*1.89,tall*.686,s)
      for(const side of limbs){
        const v=z+side*active
        t.beam(gutter,[uid+3.66*s,hearth+tall*.128,v],[uid+3.66*s,hearth+tall*.894,v],1.1,2.41)
      }
    }
    // Cold air intake and shutter boxes on the service spine.
    const u=x+s*(stack-1.03)
    t.loft(dark,[
      [deck+3.23,3.405,D*.431,1.13,s*(w*.531+stack)],
      [crown-1.8,3.405,D*.431,1.13,u],
    ],[0,0,z],[[0,1,0],[1,0,0],[0,0,-1]])
    const z1=z-D-1.75
    web(g,loom,s*W*.706,stack*1.123,[[deck-.05,f+1.47],[deck+1.42,f-2.41],[crown-1.41,z1+2.18],[crown-1.41,z1+8.72],[deck-.05,z1+14.15]])
    const x1=s*W*.706
    t.beam(white,[x1,deck+1.42,f-2.41],[x1,crown-1.41,z1+2.18],1.153,stack*.81)
    t.beam(accent,[x1,deck+1.16,f-2.78],[x1,crown-1.89,z1+1.81],1.191,stack*.171)
    const flankZ=z-D-2.19
    const bandHeight=Math.min(7.83,hearth-deck-1.4)
    if(s===1&&bandHeight>3.32){
      const w1=W*.511
      web(g,loom,0,w1*2,[[hearth-bandHeight-.62,flankZ-.86],[hearth+.41,flankZ-.86],[hearth+1.26,flankZ+.21],[hearth+1.26,z-D+4.1],[hearth-bandHeight-.62,z-D+4.1]])
      panel(g,tile.vent,0,hearth-bandHeight*.5,flankZ-.91,w1*1.92,bandHeight)
      web(g,white,0,w1*2+.21,[[hearth+.46,flankZ-1.36],[hearth+1.26,flankZ-1.36],[hearth+1.98,flankZ+.33],[hearth+1.98,z-D+4.06],[hearth+.46,z-D+4.06]])
    }
    if(close){
      // Compression keys follow the rake of the shoulder all the way
      // into its socket. No axis-aligned stripes over a sloped wall.
      for(const dir of limbs){
        const x2=x1+dir*.39*stack
        t.beam(zinc,[x2,deck+1.24,f-3.12],[x2,crown-1.58,z1+1.49],.28,.49,.064)
      }
      for(let i=1;i<4;i++){
        const q=i/4, v=f-2.41+q*(z1+2.18-f+2.41)
        const h=deck+1.42+q*(crown-deck-2.83)
        t.box(loom,[x1,h,v-1.27],[stack*.48,.448,1.58],.039)
      }
    }
    const airD=Math.min((d-18)*.428,27)
    const airX=s*(w*.769)
    airhouse(g,airX,deck,z-.09*D,Math.min(w*.088,13),airD,white,close)
    if(close){
      for(let i=-1;i<=1;i++){
        const v=z+i*D*.193
        t.beam(gutter,[s*(w*.531+stack+3.14),deck+3.23,v],[u+s*3.31,crown-1.8,v],1.16,.819,.146)
      }
      t.box(loom,[x1,crown+.911,z1+.63],[stack*.82,1.416,1.73],.146)
      t.box(warm,[x1,crown+.911,z1-.245],[stack*.611,.187,.079])
    }
  }
  const y1=deck+2.14,y2=crown-1.41
  // Intake shutters inside the shadow of the upper bridge.
  const throat=Math.min(W*.387,19.21)
  if(y2-y1>12){
    core(g,0,f+(z-D-f)*.481,[
      [deck-.41,throat+1.29,(z-D-f)*.49,1.67,loom],
      [deck+1.01,throat+1.29,(z-D-f)*.49,1.68,gutter],
      [deck+3.69,throat,(z-D-f)*.46,1.56,windows(tile.vent)],
      [deck+4.12,throat+.62,(z-D-f)*.47,1.62,white],
    ])
  }
  const d2=Math.min(D*.347,21.31)
  airhouse(g,0,upper,z,Math.min(W*.431,15.82),d2,gutter,close)
  obstruction(g,W*.71,z+D*.472,height,8.16,close)
  if(close)railings(g,[-W*.62,upper,z-D+2.51],[W*.62,upper,z-D+2.51])
}

export function frost(g:Works,p:Pier,close:boolean){
  const deck=Math.min(42.8,27.4+(p.height-49)*.158)
  apron(g,p,deck,close)
  if(p.kind===3)circulation(g,p,deck,close)
  else if(p.kind===1)refuge(g,p,deck,close)
  else deicing(g,p,deck,close)
}
