// Copper's airside piers handle the separated stages on their way out
// to the heavy-lift stand. The upper transfer drive runs between two
// splays. The lower openings are for road vehicles and are much smaller.
import { conditioning } from './conditioning'
import type { Pier } from './plan'
import { type Works, tile } from '../port/kit'
import { type V } from '../vessel/geometry'
import { legend, label } from '../port/legends'
import { metal } from '../port/metalwork'
import { core, limbs, loom, seam, zinc, warm, obstruction, skin, web, windows, brass, panel } from './section'
import { airhouse, railings } from './plant'

const {white,dark,accent}=skin.badlands
const oxide=metal.enamel(0xa95331)
const sodium=metal.amber(0xe19546)
const ceramic=metal.ceramic(0xc1ac88)
const alloy=metal.satin(0x7a7671)
const carbide=metal.carbon(0x3f3d3b)

// Exposed transfer truss with a stepped bottom flange over a service
// gallery. Diagonals meet the node lines on both chords.
function bridge(g:Works,w:number,z:number,h:number,height:number,close:boolean){
  const t=g.g
  const span=w*.86
  const r=Math.min(4.72,height*.096)
  const count=Math.max(4,2*Math.round(span/(r*2.46)))
  const pitch=span*2/count
  for(const y of [h-r,h+r]) {
    t.loft(accent,[[-w,.68,3.41,.38],[-span,.951,3.82,.54],[span,.951,3.82,.54],[w,.68,3.41,.38]],[0,y,z])
    t.box(seam,[0,y-.88,z],[2*span,.168,8.24])
    if(close){
      t.box(zinc,[0,y+.91,z],[span*2,.198,7.59])
      t.box(brass,[0,y+.34,z-3.819],[span*2,.18,.149])
    }
  }
  for(const s of limbs){
    const v=z+s*2.96
    for(let i=0;i<count;i++){
      const a:V=[-span+i*pitch,h+(i%2?1:-1)*r,v]
      const b:V=[-span+(i+1)*pitch,h+(i%2?-1:1)*r,v]
      t.beam(oxide,a,b,.78,.793,close?.137:0)
      if(close)t.box(loom,a,[2.21,2.49,1.88],.182)
    }
    if(close){
      t.pipe(zinc,[-w,h+r+1.14,v],[w,h+r+1.14,v],.21,11)
      railings(g,[-w*.68,h+r+1.03,v],[w*.68,h+r+1.03,v])
    }
  }
  t.box(dark,[0,h,z],[w*1.859,r*1.47,4.49])
  panel(g,tile.vent,0,h,z+2.362,w*1.61,r*1.22,1)
  const labelWidth=Math.min(27.48,r*5.38)
  t.box(seam,[0,h,z-4.07],[labelWidth+1.1,labelWidth*.279,.63],close?.19:0)
  legend(t,label.identity,[0,h,z-4.48],labelWidth,labelWidth*.248,.53,[-1,0,0])
}

function launchColumn(g:Works,p:Pier,deck:number,close:boolean){
  const t=g.g, {w,d,height,front:f}=p
  const span=w*.541,D=d-23.32,z=f+D
  const top=height-7.68,rise=top-deck
  const radius=Math.min(w*.179,26.1)
  const depth=D*.818
  const shoulder=deck+.247*rise, crown=deck+.787*rise
  const seamZ=z-depth
  for(const s of limbs){
    const x=s*span
    const c=Math.min(4.42,radius*.184)
    core(g,x,z,[
      [deck-.58,radius+6.87,depth+4.24,c+1.86,loom,s*w*.069],
      [shoulder,radius+3.44,depth+2.47,c+.61,oxide,s*w*.034],
      [shoulder+1.28,radius,depth,c,dark],
      [crown-2.19,radius,depth,c,windows(tile.vent,tile.cladding,tile.cladding,accent)],
      [crown,radius+1.46,depth+2.76,c+.51,alloy],
      [crown+1.42,radius+1.46,depth+2.76,c+.51,oxide],
      [crown+2.13,radius,depth,c,carbide],
      [top-3.31,radius,depth,c,windows(tile.ribbon,tile.offices,tile.vent,loom)],
      [top-1.96,radius+2.66,depth+2.83,c+.48,loom],
      [top-1.06,radius+2.66,depth+2.83,c+.48,white],
      [top,radius+.79,depth+.89,c,ceramic],
    ])
    // Cantilever bearings at each end of the overhead guideway. The
    // pale leading fin takes the sun and shields the return water leg.
    const x0=s*(span+radius*.75)
    const toe:V=[x0+s*w*.058,deck-4.71,f-8.72]
    const head:V=[x0,crown,seamZ+.61]
    t.beam(dark,toe,head,5.46,6.07,close?.44:0)
    t.beam(white,[toe[0],toe[1],toe[2]-2.48],[x0,crown,seamZ-1.87],1.91,3.63,close?.361:0)
    const u=x-s*(radius-.08)
    core(g,u,seamZ-1.82,[
      [deck-.47,2.91,4.72,1.04,loom],
      [shoulder,2.91,4.72,1.04,carbide],
      [shoulder+.88,2.36,4.28,.89,oxide],
      [top-1.96,2.36,4.28,.89,oxide],
      [top+.19,1.76,3.41,.89,white],
    ])
    t.box(seam,[u,deck+rise*.561,seamZ-6.23],[2.43,rise*.79,.55])
    t.box(sodium,[u,deck+rise*.561,seamZ-6.54],[.619,rise*.79,.141])
    // The external riser and louvred hot-side walk interrupt the broad
    // wall at each bearing, with the truss gallery tied to both ends.
    const slope=s*(span+radius)
    const length=depth*.78
    const level=(shoulder+crown)*.5
    const reach=Math.min(7.31,(crown-shoulder)*.24)
    t.box(loom,[slope+s*1.1,level,z],[3.61,reach*2,length*2])
    g.face(tile.vent,slope+s*2.942,level,z,length*1.95,reach*1.88,s)
    for(const n of limbs){
      const run=z+n*length
      const toe=slope+s*4.83
      t.beam(oxide,[toe,shoulder-.17,run],[slope,crown+.42,run],3.823,4.911)
      t.beam(ceramic,[toe+s*2.19,shoulder-.17,run],[slope+s*2.19,crown+.42,run],1.17,2.481)
      t.box(white,[slope+s*.891,level+n*reach,z],[5.17,.816,2*length+1.37])
      if(close){
        t.pipe(alloy,[toe+s*3.14,shoulder+.37,run],[slope+s*3.14,crown-.42,run],.61,14)
        t.box(loom,[toe+s*.729,shoulder+.46,run],[6.78,1.68,6.97],.342)
      }
    }
    const plantD=Math.min(19.18,depth*.462)
    airhouse(g,x,top,z-plantD*.456,Math.min(radius*.61,12.14),plantD,white,close)
    if(s>0)obstruction(g,x,z+depth*.66,height,7.68,close)
    else{
      t.box(dark,[x,top+.56,z+depth*.66],[1.91,1.82,1.91],close?.131:0)
      g.lamp([x,top+1.64,z+depth*.66],0xff4834,3.3,1)
    }
    if(close){
      for(let j=0;j<3;j++){
        const X=x+s*(j-1)*1.62
        const v=seamZ-2.72
        t.pipe(alloy,[X,deck,v],[X,crown,v],.527,16)
        for(let y=shoulder+1.84;y<crown-.61;y+=8.61){
          t.pipe(loom,[X,y-.21,v],[X,y+.21,v],.722,16)
          t.pipe(loom,[X,y,v],[X,y,v+3.31],.329,11)
        }
      }
      for(let j=0;j<4;j++){
        const h=shoulder+2.18+(crown-shoulder-5.61)*j/3
        t.box(loom,[x,h,seamZ-1.97],[radius*.793,.68,4.32],.14)
        t.box(warm,[x,h,seamZ-4.17],[1.91,.118,.19])
      }
    }
  }
  const width=span-radius+1.84
  const rear=z+depth+.308
  // One weather shutter behind the erection gantry. No gap in this
  // collision volume invites a flight through an apparent open portal.
  const H=deck+rise*.843
  core(g,0,z+depth*.191,[
    [deck-.21,width,depth*.704,3.42,loom],
    [H-3.68,width,depth*.704,3.42,windows(0,tile.vent,tile.cladding)],
    [H-2.79,width,depth*.704,3.42,dark],
    [H,width-1.78,depth*.679,2.18,white],
  ])
  const door=z-depth*.513,doorH=H-deck-3.86
  const widthGate=width-3.41
  for(const s of limbs){
    const x=widthGate*s*.5
    panel(g,tile.shutter,x,deck+.5*doorH,door-.281,widthGate-.51,doorH)
    t.beam(loom,[widthGate*s,deck,door-.51],[widthGate*s,deck+doorH,door-.51],1.622,1.462)
    const n=Math.max(2,Math.round(doorH/11.89))
    const pitch=doorH/n
    for(let j=0;j<n;j++){
      const y=deck+(j+.5)*pitch
      t.box(carbide,[x,y,door-.71],[widthGate-.244,.78,1.27])
      t.box(brass,[x+s*widthGate*.226,y,door-1.39],[widthGate*.262,.441,.21])
      if(close){
        t.beam(loom,[s*1.41,y-pitch*.29,door-.71],[s*(widthGate-2.41),y+pitch*.29,door-.71],.231,.421,.06)
        t.box(warm,[s*(widthGate-.62),y,door-1.42],[.461,.541,.11])
      }
    }
  }
  bridge(g,span+2,seamZ-2.03,deck+rise*.679,rise,close)
  if(rise>71)bridge(g,span+1.7,rear,deck+rise*.482,rise,close)
  // Internal service lift is suspended off the head rails. Cable drops
  // and trunnions run to a common landing at the roof's forward edge.
  const craneZ=z-depth*.722
  const y=deck+rise*.212
  const hookX=-width*.29
  const high=deck+rise*.729
  t.box(loom,[0,high,craneZ],[2*span,2.3,7.51])
  t.loft(sodium,[[-11.41,1.256,2.19,.43],[-7.69,1.77,3.48,.82],[7.69,1.77,3.48,.82],[11.41,1.256,2.19,.43]],[hookX,high-1.87,craneZ])
  for(const s of limbs){
    const x=hookX+s*7.34
    t.beam(white,[x,y,craneZ],[x,high-1.92,craneZ],.287)
    if(close)t.pipe(zinc,[x+s*.47,y,craneZ],[x+s*.47,high-1.92,craneZ],.11,7)
  }
  t.loft(sodium,[[-10.8,.586,.87,.231],[-8,.872,1.31,.47],[8,.872,1.31,.47],[10.8,.586,.87,.231]],[hookX,y,craneZ])
}


export function copper(g:Works,p:Pier,close:boolean){
  const {w,d,height,front:f}=p
  const t=g.g
  const D=d-19.8,z=f+D-4.19,W=w-6.87
  const deck=Math.min(39.6,18.64+height*.108)
  const c=Math.min(W*.162,D*.26)
  core(g,0,z,[
    [13.42,W,D,c,carbide],
    [15.58,W+1.37,D+3.72,c+1.28,accent],
    [16.87,W+1.37,D+3.72,c+1.28,white],
    [17.49,W-.92,D+1.84,c,loom],
    [deck-2.81,W-.92,D+1.84,c,windows(tile.offices,tile.ribbon,tile.vent,loom)],
    [deck-1.97,W+1.44,D+4.33,c+1.8,loom],
    [deck-1.08,W+1.44,D+4.33,c+1.8,accent],
    [deck,W-.43,D+2.01,c,zinc],
  ])
  for(const s of limbs){
    const x=w*.691*s
    web(g,dark,x,8.51,[[-3,f-16.22],[4.18,f-16.22],[deck+.83,f-8.75],[deck+.83,f+8.45],[-3,f+8.45]])
    web(g,accent,x,6.77,[[.13,f-16.98],[4.46,f-16.98],[deck+.87,f-9.64],[deck+.87,f-4.82],[.13,f-11.21]])
    t.beam(sodium,[x,4.84,f-17.19],[x,deck+.61,f-9.99],.38,1.41)
    t.box(dark,[x,3.14,f-17.1],[4.77,1.297,.618])
    legend(t,label.warning,[x,3.14,f-17.46],4.5,1.111,.24,[-1,0,0])
    g.lamp([x,5.14,f-17.28],0xfca147,1.98,-1)
  }
  if(p.kind===3)launchColumn(g,p,deck,close)
  else conditioning(g,p,deck,close)
}
