import { type Yard, sides, ink, rib, zinc } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { flightLabel as inscription } from '../letterpress/cast'
import { slab, pad, jamb, cast, identity, weld, recess, intake } from './armour'
import { reclaim, interchange } from './arrivalsStreet'
import { balconies, weatherLock } from './arrivalsGallery'

// The inboard door of each lift meets the three galleries. The outer
// door serves the kerb. Both wells replace one section of curtain wall,
// never the landing approach, and bear on the original shoulder at y=0.
export const shaftAxis = 64
const landings = [19.4, 30.13, 40.73]
const brass = metal.satin(0x986e49)
const cable = metal.cord(0x363834)

// Four-sided exposed steel guides. Keep the back of each landing at
// the slab, and stop the sill 72 mm short of the moving deck at z=144.
function well(d: Yard, x: number, floor: number) {
  const { box, mid, fine, service, spine, hull, lip, alum, light, feature } = d
  box(recess,x,23.538,140.193,18.04,47.076,4.036)
  for (const s of sides) {
    const a = x + s*7.545
    box(spine,a,23.69,146.97,3.146,47.38,14.67)
    box(cast,a,1.118,147.66,3.582,2.236,15.087)
    slab(d,[a,24.357,2.64,45.037,[.36,.36,1.12,1.12]],154.031,155.367,service,.212,lip)
    slab(d,[a,12.855,3.572,6.67,.81],141.014,157.93,hull,.284,alum)
    slab(d,[a,12.225,2.517,3.638,.384],157.67,158.131,cast,.106)
    box(feature,a,13.371,158.123,2.076,.496,.127)
    const q = x + s*5.752
    box(rib,q,25.093,147.812,.785,43.412,1.109)
    box(weld,q-s*.355,25.151,147.79,.216,43.278,1.291)
    if (!mid) continue
    box(zinc,q-s*.454,25.14,147.81,.117,43.394,.548)
    for (let i=0;i<7;i++) {
      const y=6.797+i*6.197
      box(lip,q+s*.36,y,147.815,1.272,.678,1.77)
      if (fine) {
        for (const z of [147.287,148.377]) box(cast,q+s*.037,y,z,.365,.816,.179)
      }
    }
    for (const z of [145.493,150.617])
      box(weld,x+s*5.901,25.935,z,.212,41.713,.185)
    intake(d,a,11.968,158.117,1.964,1.689,7)
  }
  for (const y of landings) {
    const here = y===floor
    // The tread and its support meet at z=143.798. Their upper faces
    // share an edge at floor level; wheels see no step into the car.
    box(cast,x,y-.406,142.063,12.632,.812,3.47)
    box(zinc,x,y-.102,143.863,10.845,.204,.13)
    slab(d,[x,y+2.139,9.647,4.967,.632],142.123,142.521,lip,.119)
    slab(d,[x,y+2.069,8.595,4.177,.425],142.364,142.695,ink,.073)
    for (const s of sides)
      box(here?d.sheen:service,x+s*1.922,y+1.886,142.657,3.753,3.747,.341)
    box(here?feature:light,x,y+4.213,142.587,5.184,.187,.192)
    if (mid) for (const s of sides)
      box(alum,x+s*3.893,y+2.373,142.794,.183,2.837,.294)
  }
}

function traveller(d: Yard, x: number, floor: number) {
  const { t, box, mid, fine, light, alum, spine, feature, lip } = d
  const goods = x<0, at = floor
  // The car and its insulated glazing sit inside the running shoes.
  // Its tail is the back opening. No fixed sill spans the travel.
  pad(d,x,148,9.618,8,at-.667,at,.681,cast,.115)
  pad(d,x,148,9.486,7.934,at+4.033,at+4.601,.713,spine,.183)
  const v=at+2.041
  if (goods) {
    slab(d,[x,at+1.847,7.946,3.7,[.711,.711,.26,.26]],144.644,151.579,d.hull,.146,lip)
    slab(d,[x,v,7.258,2.674,.222],151.449,151.665,d.service,.043)
    box(identity,x+1.893,v+.372,151.675,2.091,.719,.091)
    for (const s of sides) box(feature,x+s*3.127,v,151.701,.313,3.436,.34)
    if (fine) for(let j=0;j<7;j++)
      box(ink,x+1.082+j*.197,v+.348,151.717,j%3?.084:.112,.519,.04)
  } else {
    slab(d,[x,v,8.217,4.252,.541],144.258,151.723,d.glass,.127,d.sheen)
    slab(d,[x,v+.305,7.928,2.86,.513],151.604,151.833,d.sheen,.06)
    box(light,x,v+1.368,151.832,7.161,.192,.131)
    for (const q of [-2.441,0,2.441])
      box(lip,x+q,v,151.818,.155,4.176,.338)
  }
  for (const s of sides) {
    const q=x+4.423*s
    box(alum,q,v,148.019,.499,4.297,6.783)
    box(lip,q,v,151.468,.611,4.992,.498)
    box(brass,q,v+1.531,151.693,.49,.694,.179)
    for(const y of [at+.331,at+3.726])
      box(weld,x+4.978*s,y,147.786,.765,.506,.361)
    const a=x+3.672*s
    const radius=mid?.088:.141
    const ropes = fine ? [-.267,0,.267] : [0]
    for(const u of ropes) {
      const suspension=a+u
      t.pipe(cable,[suspension,at+4.537,148.128],[suspension,47.723,148.128],radius,mid?8:6)
    }
    box(cast,a,at+4.636,148.128,1.207,.389,.809)
    if (!mid) continue
    box(feature,q,v-.728,151.751,.192,1.271,.115)
    for (const z of [145.62,150.32])
      box(cast,q+s*.243,v,z,.268,4.426,.523)
    if (fine) {
      for (let j=0;j<6;j++) box(weld,q,v-1.628+.619*j,151.707,.698,.093,.133)
    }
  }
}

// Crosshead, service lock and lower public door. The wide roller
// bridges the pit on the bag side. The passenger side has two
// pressure leaves, a fixed threshold and a separate call column.
function headers(d: Yard, x: number) {
  const { box, mid, fine, service, light, alum, hull, glass, feature, p } = d
  const goods=x<0
  pad(d,x,147.452,20.227,17.664,46.576,48.143,1.595,service,.312)
  pad(d,x,147.267,19.385,16.248,47.825,50.573,1.661,hull,.21)
  slab(d,[x,48.147,15.446,3.467,.847],154.544,156.729,p.frame,.137,d.lip)
  intake(d,x,48.667,156.719,11.209,1.599,6)
  box(feature,x,47.044,156.699,12.515,.264,.218)
  box(p.frame,x,3.337,152.93,12.35,6.674,.884)
  slab(d,[x,5.157,16.839,3.693,[.579,.579,1.024,1.024]],153.214,155.934,service,.182,alum)
  slab(d,[x,5.207,15.752,2.709,.549],155.852,156.193,ink,.094)
  // Essential orientation on first approach, including the first streamed mesh.
  inscription(d.g,goods?'RECLAIM':'EXPRESS',[x,5.257,156.219],13.707,2.041,light,true,true,.083)
  box(light,x,3.782,155.987,10.618,.134,.192)
  if (goods) {
    slab(d,[x,1.576,10.493,2.771,.441],153.243,154.067,recess,.091)
    for (const s of sides)
      box(feature,x+s*4.764,1.779,154.053,.217,1.582,.168)
    if (mid) for (let i=0;i<14;i++)
      box(i%4?cast:weld,x+(i-6.5)*.596,2.574,154.084,.573,.769,.107)
  } else {
    box(ink,x,1.864,153.588,9.763,3.728,.737)
    for (const s of sides) {
      const q=x+s*1.969
      box(alum,q,1.679,153.96,3.855,3.358,.359)
      slab(d,[q,1.781,3.522,2.801,.175],154.044,154.18,glass,.034)
      box(feature,q,.513,154.151,3.512,.129,.136)
      if (mid) {
        box(identity,q,1.347,154.18,3.368,.06,.035)
        box(p.dark,x+s*4.883,1.34,153.963,.802,2.68,.558)
        box(d.sheen,x+s*4.883,1.617,154.256,.524,.904,.087)
        box(light,x+s*4.883,1.849,154.293,.38,.066,.046)
        if (fine) for (let j=0;j<4;j++)
          box(j===2?d.fire:alum,x+s*4.883,1.581-j*.096,154.299,.251,.051,.038)
      }
    }
  }
  if (mid) jamb(d,[x,5.214,15.981,2.961,.578],155.926,.383,.209,d.lip)
}

export function arrivals(d: Yard) {
  for (const s of sides) {
    const x = shaftAxis*s
    // Two different jobs on the same schedule. Cabin decks register
    // with real floor returns at all distances, including first load.
    const stop = s<0 ? (d.dry?1:0) : (d.ice?2:d.dry?0:1)
    well(d,x,landings[stop])
    traveller(d,x,landings[stop])
    headers(d,x)
    balconies(d,x,landings)
    weatherLock(d,x)
    if (s<0) reclaim(d,x)
    else interchange(d,x)
  }
}
