import { metal } from '../../../port/metalwork'
import { type Yard, ink, zinc } from '../../../urban/admiralty/works'
import { inscription } from '../../../urban/estates/front'
import { arrow, district } from '../../transfers/approachMarks'
import { slab, cast, recess, weld, pad } from '../../fabric/armour'
import { returnWall } from '../../harbours/reveal'
import { cartridge } from '../../roadlights/heads'
import { hands, steel } from '../section'
import { carrier } from './racks'

const led=metal.optic(0xb7e4d8),amber=metal.optic(0xedab54)
const olive=metal.enamel(0x233e3e),blue=metal.enamel(0x1d303d)
const frost=metal.optic(0xf6ede2),glass=metal.glass(0x172329)
const tungsten=metal.turned(0x9a8b73)

// One double-depth reading per direction, with the arrows centred on
// the actual axle paths. ReturnWall orients the glyphs into traffic.
export function heading(d:Yard,s:-1|1,check:boolean){
  const r=carrier(d,s,check)
  const {box,mid,fine}=r
  const label=check?s<0?'SECURITY':'DEPART':'TOLL'
  slab(r,[0,11.246,13.801,4.171,[.343,.43,.732,.337]],-.883,.434,cast,.172)
  slab(r,[0,11.387,13.276,3.297,.283],.351,.697,check?blue:olive,.086)
  slab(r,[-4.738,11.437,2.893,2.711,[.302,.517,.212,.212]],.613,.868,ink,.071)
  district(r,check?0:4,-4.738,11.437,.865,2.229,check?amber:led)
  inscription(r.g,label,[1.374,11.348,.681],9.177,2.166,frost,true,true,.095)
  box(d.lip,0,13.303,.44,12.671,.377,1.331,.086)
  for(const k of hands){
    const u=2.7*k
    slab(r,[u,8.219,4.744,2.424,[.492,.177,.177,.493]],-.449,.422,weld,.11)
    slab(r,[u,8.293,4.323,1.964,.239],.363,.614,recess,.064)
    arrow(r,u,8.261,.611,1.592,0,led)
    for(const v of hands){
      box(amber,u+v*1.691,8.272,.615,.18,.865,.123,.036)
      if(!mid)continue
      box(zinc,u+1.486*v,9.321,.064,.332,1.608,.579,.069)
      if(fine)for(const a of hands)
        r.t.pipe(steel,[u+v*1.91,8.272+a*.595,.587],[u+v*1.91,8.272+a*.595,.678],.054,6)
    }
    if(mid)box(steel,5.783*k,12.839,.701,.583,.187,.251,.045)
  }
  if(!mid)return
  box(recess,0,9.442,.423,11.746,.31,.187)
  for(let i=-7;i<8;i++)box(i%4===0?amber:steel,i*.727,9.435,.511,.589,.12,.089)
  if(fine)for(const j of hands)for(const v of hands){
    box(tungsten,j*6.263,11.378+v*1.097,.685,.186,.271,.099,.022)
  }
}

// Each read pair sees a different axle event. A recessed blue lens, steel
// hood and IR illuminators remain visible driving into the shadow line.
export function camera(d:Yard,a:-1|1,z:number,h:number,k:number){
  const r=returnWall(d,k*a,z,a),{box,t,mid,fine}=r
  box(cast,0,h+.667,0,1.084,1.631,1.556,.139)
  slab(r,[0,h,1.784,1.016,.218],-.627,.943,d.spine,.141)
  slab(r,[0,h,1.529,.814,.136],.873,1.009,glass,.046)
  t.pipe(tungsten,[0,h,.961],[0,h,1.113],.317,fine?16:8)
  t.pipe(ink,[0,h,1.05],[0,h,1.211],.232,fine?16:8)
  t.pipe(d.sheen,[0,h,1.173],[0,h,1.239],.169,fine?16:8)
  if(!mid)return
  box(weld,0,h+.474,.863,1.91,.183,1.339,.041)
  for(const j of hands){
    box(j<0?led:amber,.546*j,h,1.037,.187,.342,.129,.027)
    if(fine)for(const v of hands)t.pipe(zinc,[j*.647,h+v*.277,.987],[j*.647,h+v*.277,1.062],.041,6)
  }
}

// Independent apparatus on the dividing strip. The read heads do not
// project across the driving envelope. Attenuators taper out before the
// longitudinal seam of the next chord, leaving two clear 4.3 m slots.
export function splitter(d:Yard,s:-1|1,check:boolean){
  const {box,fine,mid,t}=d,z=s*7.2
  const k=check?15.88:11.611
  pad(d,0,z,k*2,.977,-.117,.293,.271,cast,.085)
  pad(d,0,z,k*2-.27,.789,.214,.811,.238,d.spine,.064)
  for(const a of hands){
    const u=(k-1.196)*a
    pad(d,u,z,1.937,.937,.62,1.121,.262,d.feature,.093)
    box(ink,u,1.123,z,1.627,.219,.741,.039)
    box(amber,u,1.221,z,1.228,.123,.617,.037)
    const x=(check?11.271:6.942)*a
    pad(d,x,z,2.162,.849,.627,9.887,.182,d.lip,.073)
    pad(d,x,z,2.341,.983,.618,3.047,.243,d.service,.172)
    box(ink,x+a,5.642,z,.394,5.283,.628,.097)
    box(check?amber:led,x+a*1.201,5.37,z,.143,3.846,.152,.034)
    if(!mid)continue
    for(const b of hands){
      box(weld,x+b*.713,2.046,z,.182,1.526,1.061)
      box(steel,u+b*.69,1.074,z,.186,.395,.913,.071)
      if(fine)for(const v of hands){
        const p=z+.445*v,q=x+b*.717
        t.pipe(zinc,[q,2.516,p],[q,2.516,z+.556*v],.066,6)
      }
    }
    const c=a*(k-3.022)
    pad(d,c,z,.382,.441,.738,1.842,.081,d.feature,.032)
    box(ink,c,1.631,z,.437,.331,.488,.042)
    t.pipe(frost,[c,1.754,z],[c,1.929,z],.131,8)
  }
}

export function soffit(d:Yard,x:number,h:number,z:number){
  d.box(cast,x,h+.234,z,1.513,.477,2.722,.09)
  cartridge(d.g,d.lod,x,h-.174,z,1.289,2.41,.286,d.fire,d.lip)
}
