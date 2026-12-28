import { metal } from '../../port/metalwork'
import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import type { V } from '../../vessel/geometry'
import { legend, slab } from '../fabric/armour'
import { returnWall } from '../harbours/reveal'
import { hands, ochre, steel } from '../interline/section'
import { arrow, cityCode, district } from '../transfers/approachMarks'
import { routes } from '../transfers/finishes'
import { aperture } from './regionalArm'
import type { Reading } from './regionalSurvey'

import { lightbox, opal as pearl, amber as caution, arrowGreen as clear } from './lightbox'

const warm=metal.optic(0xa68050)
const headerLens=metal.optic(0x5d8068)
const forest=metal.enamel(0x193d39), indigo=metal.enamel(0x203641)
const hazard=metal.enamel(0x864721)
const names=['WORKS','ACADEMY','MEDICAL','GARDENS','DISTRICT','MINE','COOP','FOUNDRY','CENTRAL']

// A repair closes the shoulder only. Keep each green lane arrow live
// and add the amber hazard on the OUTER side of the running pair.
function repeater(d:Yard,u:number,h:number,works:boolean){
  const {mid,fine,box,t}=d
  if(mid)slab(d,[u,h+1.012,3.924,1.686,.206],.461,1.392,ink,.094,rib)
  else box(ink,u,h+1.012,.912,3.924,1.686,.96)
  arrow(d,u,h+1.025,1.392,1.221,0,clear)
  if(works){
    for(const v of [-.303,.245]){
      const lens:V[]=[[u+1.038,h+.849+v,1.445],[u+1.537,h+.849+v,1.445],
        [u+1.537,h+1.184+v,1.445],[u+1.038,h+1.184+v,1.445]]
      t.face(lens,caution,[0,0,1])
      for(let i=0;i<4;i++){
        const a=lens[i],b=lens[(i+1)%4]
        t.face([a,b,[b[0],b[1],1.371],[a[0],a[1],1.371]],rib,[b[1]-a[1],a[0]-b[0],0])
      }
    }
  }
  if(!mid)return
  box(steel,u,h+1.714,1.464,3.636,.182,.809,.046)
  for(const v of hands){
    box(rib,u+v*1.714,h+.941,1.407,.153,1.037,.152)
    if(fine)for(const a of hands)t.pipe(zinc,[u+v*1.714,h+.944+a*.347,1.438],
      [u+v*1.714,h+.944+a*.347,1.518],.051,6)
  }
}

// Everything travels in the mounting frame, with +X forward. A sign
// facing the opposite direction is rotated with its complete post, never
// reflected. This preserves both the lettering and the open shoulder.
export function regionalSign(d:Yard,mode:number,reading:Reading,key:number){
  if(reading==='lamp')return
  const narrow=mode===3
  const r=returnWall(d,0,narrow?3.35:7.2,-1)
  const {t,box,mid,fine,dry,ice}=r
  const h=aperture(narrow),w=narrow?6.238:12.189
  const works=reading==='repair'
  const colour=works?hazard:key===8?indigo:forest
  const header=works?'SHOULDER':reading==='lift'?mode===2?'LIFT   RAIL':'LIFT':
    narrow?'HAUL':mode===2?'RAIL':cityCode(d)
  const title=names[key]
  const logo=narrow?-2.179:-4.385
  const size=narrow?1.273:2.532
  const centre=narrow?.686:1.454
  const span=narrow?4.176:8.244
  for(const s of hands){
    const z=s*(narrow?1.824:4.084)
    box(steel,z,h+3.095,.734,.393,4.516,.583,mid?.062:0)
    if(mid)box(rib,z,h+4.14,.413,.622,2.934,.222)
  }
  lightbox(r,[0,h+3.942,w,3.942,[.301,.377,.669,.301]],.87,1.295,colour,
    works?'advisory':key===8?'port':'way')
  slab(r,[logo,h+3.884,size+.322,size+.322,.226],1.218,1.428,
    works?ochre:routes[key===8?4:key].paint,mid?.049:0)
  if(works){
    // Black keyhole surrounded by retroreflective yellow enamel.
    slab(r,[logo,h+4.287,.481,1.339,.163],1.382,1.519,ink)
    slab(r,[logo,h+3.059,.481,.481,.106],1.382,1.519,ink)
  }else district(r,key===8?4:key,logo,h+3.884,1.428,size)
  if(narrow)repeater(r,0,h,false)
  else for(const s of hands)repeater(r,s*2.7,h,works&&s>0)
  // Distant silhouettes can be the first available stock after a jump.
  // Preserve the actual destination and warning through that handoff.
  const face={...r,mid:true}
  const text=works?warm:headerLens
  // The cut letters have passive metal returns. Only the outward faces
  // are backlit so there is no second source shining down the mast.
  legend(face,title,centre,h+3.334,1.313,span,narrow?1.221:1.587,works?warm:pearl)
  legend(face,header,centre,h+5.033,1.313,span*.884,narrow?.586:.834,text)
  box(works?ochre:d.lip,centre,h+4.391,1.327,span,.084,.111)
  if(!mid)return
  if(dry){
    // A forward dust visor keeps grit off the lamp cassette seals.
    box(d.service,0,h+5.875,1.312,w-.713,.223,1.261,.086)
    for(const v of hands)box(steel,v*(w*.5-1.106),h+5.903,1.284,.262,.311,1.381)
  }else if(ice){
    box(d.hull,0,h+2.096,1.328,w-.577,.293,.817,.083)
    box(steel,0,h+2.141,1.724,w-1.031,.11,.194)
  }else{
    box(d.service,0,h+5.883,1.333,w-.691,.143,.684)
    box(steel,0,h+5.975,1.624,w-.839,.148,.173)
  }
  if(!fine)return
  for(const s of hands){
    const a=s*(w*.5-.219)
    t.pipe(zinc,[a,h+3.151,1.264],[a,h+3.151,1.369],.067,6)
    t.pipe(zinc,[a,h+4.742,1.264],[a,h+4.742,1.369],.067,6)
    // Ballast trays and cable risers on the reverse of the signboard.
    const b=s*(narrow?.816:2.212)
    box(rib,b,h+3.607,.672,narrow?1.309:2.636,1.371,.531,.079)
    for(let j=0;j<5;j++)box(steel,b,h+3.151+.213*j,.394,narrow?.934:2.194,.084,.147)
  }
}
