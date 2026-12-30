import { type Yard, ink, rib } from '../../urban/admiralty/works'
import { lamp, slab, weld } from '../fabric/armour'
import { routeLegend as legend } from './portalFixtures'
import { arrow, lineOne } from '../transfers/approachMarks'
import { blue, frost, jade, shade } from '../transfers/finishes'
import { a1 } from './motorpostMarks'
import { hands, ochre, steel } from './section'

// The rear skins follow the outside of the shaft. The clear depth for
// these removable service panels is 340 mm behind the hoist casing.
// A pair of uninterrupted narrow rails supports the inspection cradle.
export function cladding(d:Yard,x:number,ground:number){
  const {box,mid,fine,dry,ice}=d
  const a=ground+11.63,b=67.709,h=b-a,m=(a+b)*.5
  const n=Math.ceil(h/(ice?18:dry?24:34))
  for(const s of hands){
    box(steel,x+s*5.607,m,55.637,.733,h+10.219,.228)
    if(mid)box(ink,x+s*5.619,m,55.754,.259,h+9.618,.131)
  }
  for(let i=0;i<n;i++) {
    const span=h/n, y=a+(i+.5)*span
    const marker=i%5===0
    if(ice){
      for(const s of hands){
        slab(d,[x+s*2.529,y,4.816,span-.911,[.42,1.23,.42,1.23]],55.522,55.769,d.hull,.101)
        if(mid)box(s>0?d.alum:steel,x+s*1.187,y,55.772,.837,span-2.586,.148)
      }
    }else if(dry){
      slab(d,[x,y,9.396,span-1.841,1.396],55.533,55.748,d.hull,.086)
      box(ink,x-2.454,y+.61,55.767,3.15,span-5.716,.123)
      if(mid)for(let j=0;j<6;j++)
        box(j===0&&marker?ochre:weld,x-2.449,y+.61+(j-2.5)*(span-6.13)/6,55.837,2.841,.824,.112)
    }else{
      slab(d,[x,y,8.843,span-1.217,1.667],55.499,55.707,shade,.077)
      box(d.sheen,x,y,55.748,7.819,span-4.277,.113)
      if(mid)for(let j=-2;j<=2;j++)
        box(j===0?d.feature:d.lip,x,y+j*(span-4.86)/5,55.788,8.151,.587,.167)
    }
    box(marker?d.feature:rib,x,y-span*.5,55.63,12.119,.782,.443,.068)
    if(fine)for(const s of hands)box(marker?lamp:weld,x+s*4.841,y-span*.5,55.836,.621,.418,.125)
  }
  // At a distance the two reciprocal route plates identify the deck
  // transfer and its street entrance without relying on the small type.
  for(const down of [false,true]){
    const y=down?74.516:ground+6.054
    const colour=down?blue:shade
    if(ice){
      box(colour,x,y,55.611,10.267,8.661,.29,.086)
      for(const k of hands)box(d.lip,x+k*4.913,y,55.702,.261,8.474,.231)
    }else if(dry){
      box(colour,x,y,55.611,10.267,8.661,.29)
      for(const k of hands)box(rib,x,y+k*4.126,55.706,10.122,.228,.281)
    }else slab(d,[x,y,10.267,8.661,down?[.319,.319,.319,1.841]:[1.841,.319,.319,.319]],
      55.466,55.756,colour,.097)
    if(mid)box(steel,x,y-1.591,55.731,8.381,.081,.098)
    if(down)lineOne(d,x-1.633,y+.94,55.756,4.578,jade)
    else a1(d,x-1.667,y+.943,55.756,3.774,lamp)
    arrow(d,x+2.718,y+.946,55.756,2.977,down?0:2,frost)
    legend(d,down?'CITY METRO':'MOTORWAY',x,y-2.394,55.773,7.696,1.269,frost)
  }
}
