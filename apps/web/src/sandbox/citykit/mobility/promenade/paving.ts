import { metal } from '../../../port/metalwork'
import type { Coating } from '../../../vessel/geometry'
import { palette, streetStone } from '../../../urban/pavement/surface'
import { lane } from '../../../urban/carriageways/plan'
import { divider, promenade, rail } from '../passage'
import { type Side, amber, bone, dark, rubber, steel, zinc } from './work'

const tar=metal.asphalt(0x393d41), faded=metal.asphalt(0x454847)
const track=metal.wheelpath(0x34393b), seal=metal.elastic(0x272729)
const sand=metal.asphalt(0x59554c), change=metal.asphalt(0x303539)
const grit=metal.grate(0x555953), dust=metal.grate(0x5c554d)
const guide=metal.tactile(0xc49242), start=metal.tactile(0xd5b46b)
const kerb=metal.footway(0x5e6464), gasket=metal.elastic(0x33353a)
const stones=[
  [0x777873,0x74766f,0x686e6b,0x6c706b],
  [0x82878b,0x7c8286,0x70787c,0x777a7c],
  [0x807567,0x877c6e,0x776d62,0x6f685d],
].map(row=>row.map(rgb=>metal.footway(rgb)))

type Run=[end:number,paint:Coating][]
// Each stone, joint and painted arrow is part of the travel surface.
// There are no coincident decals or grade-dependent vertical offsets.
export function paving(a:Side){
  const {web,t,p,near,ice,dry,d}=a
  const stone=stones[ice?1:dry?2:0]
  function sheet(l:number,r:number,paint:Coating,lo=-50,hi=50){
    web(l,0,r,0,paint,lo,hi)
  }
  function lay(l:number,r:number,runs:Run){
    let z=-50
    for(const [end,m] of runs){
      sheet(l,r,m,z,end)
      z=end
    }
  }

  sheet(0,.065,tar)
  sheet(.065,.2,amber)
  const wheel=near?.218:.243
  let x=.2
  for(const z of [lane-.84,lane+.84]){
    sheet(x,z-wheel,tar)
    sheet(z-wheel,z+wheel,track)
    x=z+wheel
  }
  sheet(x,4.096,tar)
  if(near){
    lay(4.096,5.643,[[-38,tar],[-32,faded],[13.13,tar],[22.73,change],[50,tar]])
    sheet(5.643,5.78,dry?sand:faded)
    // A metal gutter and intake grilles outside the swept vehicle.
    sheet(5.922,5.957,faded)
    for(let i=-5;i<5;i++){
      const z=10*i
      sheet(5.957,divider,dry?sand:seal,z,z+4.404)
      sheet(5.957,divider,zinc,z+4.404,z+4.486)
      sheet(5.957,divider,grit,z+4.486,z+5.514)
      sheet(5.957,divider,zinc,z+5.514,z+5.596)
      sheet(5.957,divider,dry?sand:seal,z+5.596,z+10)
      if(i%2===0)continue
      t.box(rubber,p(.306,.009,z+5),[.136,.032,.218],.012)
      t.box(amber,p(.304,.019,z+5-.092*d),[.094,.023,.056])
    }
  }else{
    sheet(4.096,5.78,tar)
    sheet(5.922,divider,dark)
  }
  sheet(5.78,5.922,bone)

  // Service gutter along the wall, then the raised guidance line.
  sheet(promenade,6.784,dark)
  sheet(6.946,6.992,zinc)
  sheet(6.992,7.183,kerb)
  sheet(8.607,8.674,zinc)
  sheet(8.674,8.857,dry?dust:grit)
  sheet(8.857,rail,gasket)
  lay(7.183,7.415,[[-47.6,start],[47.6,guide],[50,start]])
  if(!near){
    sheet(6.784,6.946,grit)
    sheet(7.415,8.607,streetStone(palette(a.s.theme))(stone[0][0]))
    return
  }
  const cuts=ice?2:dry?4:7
  for(let i=-10;i<10;i++){
    const z=5*i
    sheet(6.784,6.946,gasket,z,z+.095)
    sheet(6.784,6.946,dry?dust:grit,z+.095,z+3.621)
    for(let k=0;k<cuts;k++){
      const u=z+3.621+1.33*k/cuts
      sheet(6.784,6.946,zinc,u,u+.43/cuts)
      sheet(6.784,6.946,rubber,u+.43/cuts,u+1.33/cuts)
    }
    sheet(6.784,6.946,zinc,z+4.951,z+5)

    const u=7.415,v=8.607
    const group=Math.abs(i+3*d)
    const joint=i%5===0
    const end=i===-10||i===9
    const split=z+(i%2===0?2.91:2.09)
    const first=stone[group%3],second=stone[(group*3+1)%4]
    sheet(u,v,joint?steel:kerb,z,z+.052)
    sheet(u,v,gasket,z+.052,z+.113)
    sheet(u,v,end&&i<0?start:first,z+.113,split-.034)
    sheet(u,v,gasket,split-.034,split)
    sheet(u,v,end&&i>0?start:second,split,z+5)
    if(!end&&group%3===1){
      // Flush service lids in the outboard return carry a keyed latch.
      t.box(dark,p(8.76,.001,z+1.2),[.151,.014,.569])
      t.box(zinc,p(8.767,.008,z+1.184),[.081,.011,.404])
    }
  }
}
