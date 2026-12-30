import { platformTrail } from '../transfers/trailMarks'
import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { label } from '../../port/legends'
import { cast, pad } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import { boot, hands, ochre, rim, steel, tie } from './section'
import { board, flight, jade, lift, wayfinding, windows } from './portalFixtures'
import { indexSign, waiting } from './portalWaiting'
import { canopy } from './portalCanopy'

// Both 64 m section tiles retain their glazed outside parapets. Board
// from the centre instead: 2.810 m from track axis to platform, leaving
// 87.5 mm to the coach threshold. Sill and strip reference the same four
// 22 m cars and the two 10.648 m-spaced boarding positions on each car.
export function island(d:Yard){
  const {box,mid,fine}=d
  box(d.spine,63.75,.45,0,123.5,1.8,10.38)
  for(const s of hands){
    const z=s*4.936
    box(ochre,63,1.337,z,120,.067,.233)
    box(boot,62.91,.718,5.197*s,120.093,.228,.059)
    if(!mid)continue
    for(const centre of [31,53,75,97])for(const side of hands){
      const x=centre+5.324*side
      box(steel,x,1.342,s*4.423,2.68,.076,.649)
      box(d.light,x,1.379,s*4.474,2.34,.032,.104)
      for(const j of hands)box(d.service,x+j*1.19,1.391,s*4.372,.139,.041,.484)
      if(fine)for(let i=-3;i<=3;i++)
        box(rib,x+i*.318,1.382,s*4.271,.096,.032,.247)
    }
    for(let j=0;j<17;j++){
      const x=6.74+j*6.96
      box(tie,x,7.291,s*4.649,4.83,.372,.672)
      box(j%3?d.light:d.fire,x,7.104,s*4.646,4.52,.136,.397)
    }
  }
  // The two passenger lifts face each other. Side clearways remain
  // wider than two metres even at the edges of the jambs.
  for(const s of hands){
    const a=64+s*24.5
    pad(d,a,0,5,5.36,1.273,7.51,.43,d.service)
    lift(returnWall(d,a-s*2.5,0,s<0?1:-1),0,1.35,0,true,s<0?'LIFT A':'LIFT B')
    for(const j of hands){
      const side=j>0?d:inland(d,a,0),x=j>0?a:0
      board(side,'LIFTS',x,4.668,2.68,4.01,.923)
      box(j>0?d.light:d.fire,a,3.192,j*2.671,3.17,.148,.162)
    }
  }
  platformTrail(d.g,true)
  waiting(d)
  canopy(d)
  for(const x of [14,64,114]){
    box(ink,x,5.852,0,.4,1.039,4.181)
    for(const s of hands){
      box(steel,x,6.886,s*1.613,.219,1.348,.231)
      // Approach from side s, travelling in direction -s. The signs
      // facing out of the platform lead to the nearest bank ahead.
      const route=x===64?(s>0?'LIFT A':'LIFT B'):
        s*(x-64)<0?null:x<64?'LIFT A':'LIFT B'
      indexSign(returnWall(d,x+s*.2,0,s),route)
    }
  }
  // Close the entire gallery cut, including the cavity above the way.
  // The resilient end stops begin behind the X=124 clear running limit.
  box(cast,126.5,3.981,0,3,19.467,39.34)
  const end=returnWall(d,125,0,-1)
  for(const s of hands){
    const z=s*8
    box(boot,124.783,2.089,z,.583,4.725,7.12,mid?.29:0)
    box(d.feature,124.413,2.447,z,.207,1.837,6.376)
    box(d.fire,124.304,2.586,z,.131,.376,5.617)
    if(!fine)continue
    for(const j of hands)d.t.pipe(rim,[124.5,2.09,z+j*2.821],[124.173,2.09,z+j*2.821],.232,12)
  }
  board(end,'TERMINUS',0,5.193,0,6.97,1.47)
}

// Outside the rail gallery each stair has four flights of 19 risers.
// The open slot is cut physically out of its surrounding floor. Its
// lower landing leads sideways to either lift below the running ways.
function sideHall(d:Yard,s:number) {
  const {box,mid,fine}=d
  const z=29.5*s, run=19*.308, landing=1.84, rise=(1.35+12.31)/4
  const span=4*run+3*landing,a=64-span*.5,b=64+span*.5
  for(let i=0;i<4;i++){
    const x=a+(run+landing)*i,y=-12.31+rise*i
    flight(d,x,x+run,y,y+rise,z,4.31,19)
    if(i<3)box(steel,x+run+landing*.5,y+rise-.18,z,landing,.36,4.43)
  }
  // An uninterrupted service passage faces the station windows.
  box(d.hull,64,.497,z-s*6.881,114,1.706,9.032)
  box(d.spine,64,.637,z+s*6.1275,113,1.426,7.525)
  box(d.hull,(a+7)*.5,.456,z,a-7,1.788,4.73)
  box(d.hull,(121+b)*.5,.456,z,121-b,1.788,4.73)
  for(const side of hands){
    const q=z+side*2.739
    box(steel,64,1.884,q,span+.61,1.112,.177)
    box(d.lip,64,2.474,q,span+.76,.123,.288)
    if(!mid)continue
    for(let j=0;j<9;j++){
      const u=50.352+j*3.412
      box(j%3?d.spine:d.feature,u,1.882,q,.223,1.236,.378)
      if(fine)box(zinc,u,2.441,q,.268,.246,.419)
    }
  }
  for(const x of [43,85]){
    box(d.service,x,7.28,z,1.32,12.23,12.71)
    for(const j of hands){
      const door=returnWall(d,x+j*.66,z,j)
      windows(door,0,5.179,0,10.927,2.102,4)
      wayfinding(door,0,2.933,0,label.stairs,2.883)
    }
  }
}

export function transfer(d:Yard){
  const {box}=d
  pad(d,64,0,127.41,80.66,-17.79,-12.31,6.63,d.spine,.76)
  // Seat both ways on the actual underside of the suspended gallery.
  box(rib,63.968,-4.7515,0,127.103,1.957,25.512)
  for(const s of hands){
    const x=64+32.5*s
    pad(d,x,0,21,16.8,-12.72,-4.903,1.92,d.hull,.39)
    lift(returnWall(d,x-10.5*s,0,s<0?1:-1),0,-12.31,0,true,s<0?'LIFT A':'LIFT B')
    const p=x+3.617*s
    for(const j of hands){
      const face=j===1?d:inland(d,p,0)
      board(face,'SUBWAY',j===1?p:0,-8.047,8.4,9.472,1.63)
      pad(d,x,j*20.372,9.172,5.72,-12.43,3.46,.807,d.service,.329)
    }
    sideHall(d,s)
    for(const u of [52,76]){
      box(ink,u,-5.872,s*5.076,.812,.489,7.246)
      box(jade,u,-6.121,s*5.076,.533,.173,6.551)
    }
  }
}
