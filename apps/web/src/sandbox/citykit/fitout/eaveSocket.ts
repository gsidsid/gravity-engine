import type { Workshop } from '../stackskin/workshop'
import type { V } from '../../vessel/geometry'
import { station } from './ballastKit'
import { iron, felt, brass, shell, nickel, seal, steel } from './supportsKit'

// Only the pair of insulated outer posts have a return on the exposed
// end. The other columns retain the inset, forward-facing warm air grille.
// The side equipment is completely shielded by the structural shoe.
export function eaveSocket(k:Workshop,x:number,foot:number,cap:number){
  const {at,t,site,fine,p}=k
  const s=Math.sign(x)
  if(!fine){
    k.block(iron,0,.678,.563,.253,2.923,4.178)
    k.block(felt,0,.811,.417,.089,3.045,4.027)
    k.block(steel,0,.811,.486,.203,3.079,3.207)
  }
  if(Math.abs(x)<site.u-2.137)return
  const n:V=[s,0,0]
  const a=station(t,at(s*(.538+.387*.5),0,.152),n)
  const {block,fold,nut}=a
  const lo=foot+.148,hi=cap-.291
  // Draft from the recess past the coil rather than into the walkway.
  // Two staggered hoods keep blowing snow off the removable cartridge.
  block(p.frame,0,.574,lo,hi,-.021,.056)
  block(shell,.392*s,.134,lo+.017,hi+.161,-.018,.097)
  fold(steel,0,.862,[[hi-.171,.029],[hi-.137,.143],[hi+.049,.103],[hi+.122,-.039]],true)
  block(felt,0,.496,2.541,hi-.115,.029,.067)
  const nBlades=fine?7:4
  for(let j=0;j<nBlades;j++){
    const y=2.627+(hi-2.873)*j/nBlades
    fold(j===0?nickel:k.jacket,0,.474,[[y,.051],[y+.007,.123],[y+.091,.053]])
  }
  block(k.jacket,0,.539,lo+.086,2.414,.018,.082)
  fold(iron,0,.656,[[lo-.031,-.027],[lo+.018,.14],[lo+.15,.123],[lo+.184,.033]],true)
  if(!fine)return
  for(const h of [1.587,3.562]){
    block(steel,s*.381,.192,h-.049,h+.043,.038,.114)
    nut(iron,s*.381,h,.114,.024)
  }
  block(seal,-s*.117,.113,1.462,2.038,.079,.107)
  block(steel,-s*.117,.068,1.644,1.981,.098,.134)
  nut(brass,-s*.117,1.551,.107,.032)
  for(const h of [2.472,hi-.142])fold(steel,0,.531,[[h-.034,.031],[h,.133],[h+.047,.039]],true)
}
