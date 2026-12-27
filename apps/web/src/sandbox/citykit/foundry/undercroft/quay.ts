// Alpine canyon. The crossing runs through an open catch frame. Two
// enormous retaining blades and a sloping roof stay low on one side to
// protect a rain-swept cable switch. No enclosing side or front wall.
import { add, Z, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import type { Bench } from '../../market/craft.ts'
import { sides, socketHead, vertical } from '../form.ts'
import { cast, basalt, slag } from '../mineral.ts'
import { weep } from '../wear.ts'
import { anchor, asphalt, black, front, iron, landing, lead, left, right, slab } from './site.ts'

const dam=metal.grit(0x636361)
const lichen=metal.grit(0x4d564d)
const wet=metal.enamel(0x31403d)
const ironScale=metal.satin(0x4c4d49)

function wall(b:Bench){
  const {g,fine}=b
  const p:V=[0,.191,-1.621]
  g.box(basalt,p,[6.815,.377,3.458],.027)
  for(const x of [-2.512,.109,2.461]){
    const stock=x>1?dam:slag
    g.box(stock,[x,.256,-.546],[x>1||x< -1?1.659:2.631,.312,.674],.012)
  }
  for(const s of sides){
    const x=s*1.731
    const high=s<0?5.491:4.153
    cast(g,s<0?basalt:dam,[x,high*.5+.026,-.387],front,1.031,high,2.861,fine,
      {lot:61*s,ties:[3,7],pitch:.147,batter:s<0?[.071,.202]:[.022,.211]})
    // Giant hillside anchors rake outwards at the toe of the wall.
    const foot:V=[x,.313,-1.614]
    g.loft(lichen,[
      [-.067,.724,.794,.019,.741*s,.053],[.681,.814,.673,.038,.78*s,-.033],
      [high*.6,.322,.384,.041,.452*s,.128],[high-.336,.146,.38,.022,.224*s,.279],
    ],foot,vertical)
    const top=add(foot,[.836*s,.401,0])
    cast(g,slab,[s*3.394,.881,-1.697],s<0?left:right,2.101,1.633,.774,fine,
      {lot:91+s,ties:[3,3],pitch:.158,batter:[.173,.598]})
    g.box(asphalt,top,[1.497,.312,2.028],.029)
    const support:V=[x,0,-.764]
    g.loft(ironScale,[
      [.084,.416,.433,.017],[.737,.294,.337,.011],[1.641,.153,.341,.017,.085*s],
      [high-.269,.17,.38,.014,-.087*s],
    ],support,vertical)
    g.box(black,[x,.827,-.464],[.501,.164,.312],.016)
    for(const t of sides)anchor(b,[x+t*.186,.827,-.308],Z,.023)
  }
  const face:V=[0,1.978,-1.967]
  g.box(black,face,[2.613,3.435,.973],.019)
  g.box(iron,[0,2.008,-2.532],[2.81,3.371,.226],.037)
  landing(b,0,2.419,3.156,.364,wet)
  for(const s of sides){
    const u=1.227*s
    g.box(lead,[u,1.965,-1.261],[.083,3.053,.183],.011)
    if(fine)for(let j=0;j<8;j++){
      const q:V=[u,.617+j*.393,-1.1695]
      socketHead(g,q,Z,.011)
      if(j%3!==0)weep(g,q,[.001,-.201,0],Z,.029,j+47*s)
    }
  }
  // A header opening remains for the smoke curtain above the rear bay.
  g.loft(asphalt,[
    [-2.037,.464,.798,.043,4.808,-1.348],[-.835,.349,.674,.016,4.387,-1.218],
    [.374,.274,.639,.021,4.168,-1.196],[1.875,.213,.501,.017,3.896,-1.041],
  ])
}
export function quay(b:Bench){
  wall(b)
}
