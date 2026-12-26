import { publicRealm } from './public'
import { courts } from './court'
import type { Yard } from '../../port/fabrication'
import { type Interchange, mounts, concoursePlan } from './section'
import {ticketing} from './booth'
import { station } from './platform'
import { architecture } from './arcade'

export {surveyConcourse, foundations} from './survey'
export { concoursePlan, type Interchange, type Design, rail as concourseRail, floor as concourseFloor } from './section'
export function concourse(yard:Yard, sites:readonly Interchange[], level:'near'|'far') {
 // Reject a malformed site before registering any shared prototypes.
 if(!Array.isArray(sites)||!['near','far'].includes(level))throw RangeError('Invalid interchange level')
 for(const site of sites){
  if(!site) throw RangeError('Missing interchange survey')
  const {design,x,z,base,turn,seed,embed=8,links}=site
  if(!Object.hasOwn(concoursePlan,design)||![x,z,base,turn,seed,embed].every(Number.isFinite)||embed<=0||embed>1024||links!==undefined&&(!Array.isArray(links)||links.length!==2||typeof links[0]!=='boolean'||typeof links[1]!=='boolean')) throw RangeError('Invalid interchange survey')
 }
 if(!Array.isArray(sites)||!['near','far'].includes(level))throw RangeError('Invalid interchange level')
 for(const site of sites){
  if(!site) throw RangeError('Missing interchange survey')
  const mount=mounts(yard,site,level)
  station(mount)
  ticketing(mount)
  publicRealm(mount)
  architecture(mount)
  courts(mount)
 }
}
