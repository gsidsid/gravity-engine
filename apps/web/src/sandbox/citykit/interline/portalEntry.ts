import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { cast, lamp, slab } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import { arrow, cityCode, lineOne } from '../transfers/approachMarks'
import { hands, steel } from './section'
import { bronze, grate, jade, pearl, routeLegend as legend } from './portalFixtures'

// Work in the approach frame looking through the north face. A complete
// ten-metre-wide throat is kept free, including the first door reveal.
function fascia(d:Yard,y:number){
  const {box,ice,dry,fine}=d
  const h=y+6.924
  // The P1 cassette locates both jambs and clears the raised city code.
  // Cold-side seals wrap around the frame. The dry-side dust lip is a
  // full, straight upper return. The valley sign drains at its left end.
  if(ice){
    box(d.service,0,h,41.491,25.44,3.302,.689,.094)
    for(const s of hands)box(d.hull,0,h+1.466*s,41.805,24.925,.233,.193)
  }else if(dry){
    box(d.service,0,h-.161,41.491,24.816,2.968,.689)
    box(steel,0,h+1.424,41.513,25.44,.439,.724)
  }else slab(d,[0,h,25.44,3.302,[.451,.031,.031,.097]],41.147,41.838,d.service,.105)
  box(ink,0,h,41.831,24.723,2.753,.302)
  for(const s of hands){
    const u=s*7.795
    box(cast,u,y+2.723,41.725,2.38,5.107,.474)
    box(d.alum,u+s*.731,y+2.859,42.024,.643,4.838,.513)
    box(d.light,u-s*.96,y+2.824,41.966,.136,4.18,.178)
    // Low mounted access indicator. Keep the inside jamb light separate
    // from the backlit letters on the pressed steel sign.
    box(d.sheen,u-.163*s,y+1.654,41.991,.884,1.78,.181)
    lineOne(d,u-.163*s,y+2.08,42.0815,.56,jade)
    box(lamp,u-.163*s,y+1.355,42.097,.628,.119,.14)
    if(fine)for(let i=0;i<6;i++)box(i===3?d.feature:steel,u+s*.727,y+.83+i*.633,42.293,.465,.368,.162)
  }
  lineOne(d,-10.564,h,41.982,1.934,d.light)
  legend(d,'METRO LIFTS',-.961,h,42.001,15.68,1.817,pearl)
  box(d.feature,9.728,h,41.992,4.086,2.061,.097)
  legend(d,cityCode(d),9.728,h,42.058,3.283,1.351,ice?ink:dry?cast:jade)
  box(lamp,-.157,h-1.468,41.857,19.673,.096,.201)
}

// The inner face is the actual wall of the street wing. A trip panel,
// collection slot and reader return all the way into this wall.
function ticket(d:Yard,y:number){
  const {box,mid,fine}=d
  slab(d,[0,y+1.592,5.217,3.059,[.191,.191,.537,.537]],-.306,.442,d.service,.158)
  box(ink,-.831,y+1.619,.454,2.932,1.607,.147)
  box(d.sheen,-.852,y+1.629,.534,2.734,1.423,.109)
  box(d.alum,1.438,y+1.506,.617,1.346,2.691,.583)
  legend(d,'TICKETS',-.847,y+2.747,.461,2.762,.433,d.light)
  if(!mid)return
  box(ink,1.438,y+1.541,.927,1.051,1.448,.246)
  box(jade,1.44,y+1.894,1.054,.816,.47,.076)
  box(zinc,1.441,y+1.056,1.091,.724,.134,.199)
  // Raised relief route diagram and intermediate halt indicators.
  box(pearl,-.855,y+1.594,.583,2.415,.091,.083)
  if(fine){
    for(let j=-2;j<=2;j++)d.t.pipe(j===2?lamp:jade,[-.855+j*.494,y+1.594,.604],[-.855+j*.494,y+1.594,.687],.117,10)
    for(let j=0;j<3;j++)box(j===0?d.light:d.lip,1.44,y+1.296+j*.087,1.051,.535,.043,.044)
  }
}

// Air knives at Frost, a dust extraction plenum and exposed feed at the
// mines, or the folded returns of a louvred clerestory at Range.
function streetHall(d:Yard,y:number){
  const {box,mid,fine,t}=d
  if(d.ice){
    for(const z of [36.579,31.428,15.242]){
      box(d.spine,0,y+5.835,z,13.72,3.74,1.934)
      box(d.alum,0,y+4.36,z+.269,12.637,.635,2.224)
      box(ink,0,y+4.069,z+.28,9.778,.291,1.776)
      if(mid)for(const j of hands)box(jade,0,y+3.919,z+j*.473+.28,9.416,.097,.166)
      for(const s of hands){
        slab(d,[s*6.143,y+2.546,1.99,5.013,[.22,.22,.731,.731]],z-1.123,z+1.2,d.hull,.226)
        box(d.service,s*5.417,y+2.242,z+.335,.553,4.394,1.438)
        box(lamp,s*5.398,y+2.242,z+1.069,.115,3.618,.184)
        if(fine)for(let j=0;j<5;j++)box(steel,s*6.15,y+1.029+j*.396,z+1.24,.677,.182,.137)
      }
    }
  }else if(d.dry){
    for(const s of hands){
      t.pipe(bronze,[s*4.321,y+5.871,36.041],[s*4.321,y+5.871,3.661],.491,mid?12:6)
      for(const z of [34,29.785,15.71,5.279]){
        box(d.hull,s*5.908,y+3.093,z,1.692,5.936,1.36)
        box(d.feature,s*4.715,y+6.39,z,3.859,1.302,1.051)
        t.beam(d.lip,[s*5.794,y+3.536,z],[s*3.427,y+5.903,z],.45,.534)
        if(mid)t.pipe(cast,[s*4.321,y+5.871,z-.376],[s*4.321,y+5.871,z+.376],.643,12)
      }
    }
    for(const z of [33,22,11]){
      box(grate,0,y+6.59,z,8.05,1.725,7.149)
      box(d.service,0,y+7.498,z,7.386,1.39,6.331)
      if(mid)for(let j=-2;j<=2;j++)box(j%2?lamp:steel,0,y+5.721,z+j*1.256,6.658,.189,.391)
    }
  }else{
    for(const s of hands){
      box(d.feature,s*3.694,y+6.818,17.24,.878,1.12,37.934)
      box(d.light,s*3.695,y+6.24,17.318,.282,.161,36.214)
      for(const z of [34.452,15.84]){
        box(d.hull,s*6.083,y+3.016,z,1.859,5.964,2.72)
        box(d.service,s*5.296,y+5.263,z,3.29,1.447,2.519)
        box(d.alum,s*4.967,y+5.951,z,3.881,1.126,2.923)
        if(mid)for(let i=-1;i<=1;i++)box(bronze,s*5.176,y+2.569,z+i*.749,.238,4.593,.368)
      }
    }
    for(let i=0;i<18;i++){
      const z=33.275-i*1.986
      box(i%4===0?d.alum:bronze,0,y+7.341,z,10.675,1.587,.439)
    }
  }
}

// Split the two parallel tactile guides into branches at the lift hall.
// All top faces stay within 25 mm of the real pavement.
function paving(d:Yard,y:number){
  if(!d.mid)return
  const {box}=d
  for(const s of hands){
    box(rib,s*2.404,y+.006,22.449,.454,.012,38.748)
    box(jade,s*2.403,y+.015,22.527,.109,.014,38.342)
    box(rib,s*12.04,y+.006,2.661,19.624,.012,.426)
    box(d.light,s*12.04,y+.015,2.649,19.424,.014,.134)
    if(d.fine)for(let j=0;j<9;j++)
      box(s>0?pearl:d.feature,s*2.493,y+.016,39.317-j*4.418,.226,.017,.183)
  }
  for(const z of [38.17,36.514,34.858])box(grate,0,y+.009,z,4.103,.018,1.246)
}

export function stationEntry(d:Yard,y:number){
  const front=inland(d,64,0)
  fascia(front,y)
  streetHall(front,y)
  d.g.heatedFloor(()=>paving(front,y))
  for(const s of hands)ticket(returnWall(d,64+s*6.5,-23.27,s<0?1:-1),y)
  const h=y+4.682
  front.box(ink,0,h,8.33,9.798,1.097,.483)
  for(const s of hands){
    front.box(steel,s*3.922,y+6.692,8.332,.17,3.221,.23)
    arrow(front,s*4.069,h,8.5715,.718,s>0?1:3,jade)
  }
  // The lettering faces out onto the street. This return reverses X,
  // so the low-X bank A is on the right as passengers enter.
  legend(front,'LIFT B   LIFT A',0,h,8.587,6.789,.701,pearl)
}
