import { type Outline, bronze, iron, signs, soot, tarmac, weathered } from './outline.ts'
import { gardenTree, shadeOutline } from '../arboretum/index.ts'
import { tuft } from '../arboretum/foliage.ts'

export type GardenProfile='tree'|'shade'|'shade-fork'|'garden'|'trellis'|'nursery'

function bed(a:Outline,nursery:boolean) {
  const {ice,dust,bar,pier,deck}=a
  const bedHeight=nursery?.261:dust?.405:ice?.468:.341
  pier(tarmac,0,0,-.002,.872,bedHeight,.768,.109,.964,.936)
  bar(soot,0,bedHeight+.003,-.013,.834,.071,.804)
  if(nursery){
    const high=ice?.933:dust?.954:.915
    const post=high-(dust?.029:ice?.043:.015)
    for(const s of signs)bar(iron,s*.41,(post+.183)/2,-.279,.051,post-.183,.122)
    deck(dust?bronze:ice?weathered:a.housing,0,high,-.029,.953,.072,.816,ice?-.14:dust?-.094:.018)
    bar(a.glow,0,high+(ice?-.106:dust?-.079:-.035),-.029,.647,.049,.069)
  }
  // A finer crown on the windward edge, coarser wet reeds at the back.
  for(let i=0;i<6;i++){
    const x=(i%3-1)*.273
    const z=i<3?.149:-.139
    const height=(nursery?.155:ice?.206:.241)*(1+.221*Math.cos(i*5.471))
    tuft({bed:a,level:0,variant:0},[x,bedHeight+.024,z],.167,height*1.88,.211,25+i)
  }
  if(!nursery)bar(a.p.frame,-.171,bedHeight*.588,.449,.391,.094,.051)
  if(ice)bar(weathered,.301,bedHeight+.015,-.078,.053,.073,.751)
  else if(dust)bar(bronze,.211,bedHeight-.041,.452,.336,.074,.041)
}

function trellis(a:Outline){
  const {ice,dust,bar,deck,pier}=a
  pier(tarmac,0,0,-.016,.932,.174,.751,.062,.971,.86)
  for(const s of signs)bar(a.p.frame,.404*s,.521,-.299,.063,.893,.133)
  bar(a.housing,0,.568,-.292,.781,.714,.092)
  for(let i=0;i<3;i++){
    const y=.154+i*.252
    const z=.182-i*.136
    deck(i===1?iron:weathered,0,y,z,.836,.118,.498,.018,.869,.16)
    for(const s of signs){
      const x=.204*s+i*.019
      tuft({bed:a,level:0,variant:0},[x,y+.022,z],.203,.249,.192,62+7*s+i)
    }
  }
  if(ice)deck(weathered,0,.966,-.075,.92,.044,.772,-.065)
  else if(dust)bar(bronze,0,.953,-.279,.917,.061,.43)
  else bar(iron,0,.933,-.283,.872,.072,.116)
}

export function planting(a:Outline,kind:GardenProfile){
  switch(kind){
    case 'shade':
    case 'shade-fork':return shadeOutline(a,kind==='shade-fork'?1:0)
    case 'tree':return gardenTree(a)
    case 'nursery':
    case 'garden':return bed(a,kind==='nursery')
    case 'trellis':return trellis(a)
  }
}
