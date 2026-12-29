import { metal } from '../../../port/metalwork'
import type { Coating } from '../../../vessel/geometry'
import { type Rig, bronze, ebony, gun, nickel, oak, oil, pair, pearl, seal, steel, warm } from './kit'
import type { Programme } from './matineeFilm'

const shell=metal.satin(0x384858),biscuit=metal.ceramic(0xbaa884),red=metal.enamel(0x903c26)
const felt=metal.cord(0x34242f),cork=metal.grit(0x8a6550),aluminium=metal.turned(0x879399)

type Mask='velvet'|'flutes'|'slats'|'honey'|'stays'|'optical'
type Apparatus='gate'|'prism'|'lamphouse'|'planetarium'|'dubbing'|'followspot'
export function mounting(b:Rig,film:Programme):[Mask,Apparatus]{
  const local:Mask=b.ice?'slats':b.dry?'stays':'velvet'
  const house:Apparatus=b.ice?'prism':b.dry?'lamphouse':'gate'
  switch(film){
    case 'freighter':return [b.ice?'optical':'flutes','gate']
    case 'relay':return ['optical',b.dry?'prism':'lamphouse']
    case 'rim':return ['honey',b.ice?'gate':'prism']
    case 'eclipse':return [b.dry?'slats':'optical','planetarium']
    case 'recital':return ['flutes','dubbing']
    case 'gallery':return ['velvet','followspot']
    case 'transfer':return [b.ice?'honey':'slats','dubbing']
    default:return [local,house]
  }
}

// Treatments sit on the original sound boxes. Keep a deep unlit reveal
// behind the picture, clear of both monitors and the overhead relay rail.
export function masking(b:Rig,x:number,w:number,cloth:Coating,kind:Mask){
  const {box,plate,at,rod,t,ice,dry,fine}=b
  for(const s of pair){
    const u=x+s*(w*.5+.416)
    box(gun,u,1.555,.217,.669,3.034,.282)
    if(kind==='velvet'){
      const n=fine?5:3
      for(let j=0;j<n;j++){
        const v=u+(j-(n-1)*.5)*(fine?.137:.217),r=fine?.095:.139
        rod(cloth,[v,.025+j*.0027,.378],[v,2.983-j*.003,.378],r,11,r*.828)
      }
      continue
    }
    if(kind==='flutes'){
      // Thin bowed reflectors form an acoustic fan. Vary the wells on
      // either side as the active zone steps down to the monitor shelf.
      for(let j=0;j<5;j++){
        const a=u+(j-2)*.122*s,h=2.23+.126*j,d=.102+.018*((3*j)%5)
        rod(j===2?biscuit:dry?bronze:ice?aluminium:oak,[a,.149,.356],[a,h,.356],.058,8,.055)
        box(ebony,a,h+.042,.356,.116,.105,d)
        if(fine)box(j===3?warm:nickel,a,h+.065,.357+d*.5,.056,.019,.012)
      }
      box(seal,u,.111,.38,.652,.186,.153)
      continue
    }
    if(kind==='slats'){
      const n=fine?12:8
      for(let j=0;j<n;j++){
        const a=.224+2.478*j/(n-1)
        const d=.074+.028*(j%4)
        box(ice?shell:dry?cork:oil,u,a,.345+d*.5,.621,.128,d)
        box(j===n-1?pearl:ice?aluminium:bronze,u,a-.051,.341+d,.605,.013,.022)
      }
      box(ice?nickel:bronze,u+s*.29,1.498,.433,.047,2.639,.169)
      continue
    }
    if(kind==='honey'){
      // Absorbent cloth cassettes trapped behind staggered retainers.
      for(let j=0;j<4;j++){
        const a=.411+.669*j
        const ink=j===1?(dry?red:ice?shell:felt):j===2?(dry?cork:steel):cloth
        plate(ink,u,a,.358,.573,.627,.126,.024)
        const q=u+s*(j%2?.082:-.066)
        box(ice?nickel:bronze,q,a-.268,.418,.291,.016,.018)
        if(fine)for(const k of pair)b.bolt(q+.127*k,a-.268,.426,.009)
      }
      continue
    }
    if(kind==='stays'){
      const v=u+s*.241
      box(red,v,1.402,.389,.156,2.75,.159)
      for(let j=0;j<3;j++){
        const y=.229+.867*j
        const a=at(v,y,.442),q=at(u-s*.224,y+.376,.378)
        t.beam(steel,a,q,.076,.062)
        t.beam(cork,q,at(v,y+.739,.413),.123,.098)
        box(bronze,v,y+.046,.454,.212,.094,.065)
        if(fine)rod(nickel,[v,y+.046,.475],[v,y+.046,.499],.022,9)
      }
      continue
    }
    // Optical darkroom. Light traps run the full height on the outside.
    const v=u+s*.176
    box(ice?shell:oil,u,1.438,.368,.613,2.634,.103)
    box(steel,v,1.526,.453,.174,2.451,.086)
    box(s<0?nickel:bronze,v,1.574,.494,.131,2.213,.032)
    box(ice?pearl:warm,v,1.599,.51,.029,2.076,.012)
    if(fine)for(const k of pair){
      const y=1.604+k*.942
      box(gun,v,y,.497,.225,.089,.063)
      b.bolt(v+.072*s,y,.526)
    }
  }
}
