import type { Hardware, Level } from '../simulation/schema.ts'
import { nacelleIds } from '../simulation/airframe.ts'
import { kestrel } from '../simulation/installation.ts'

// The panel follows the same part numbers as the pressure hull and its
// fittings. Side names are relative to the pilot looking forward.
const singles = ['Centre engine','Aft frame','Aft tank','Forward tank','Hull','Cabin','Canopy','Nose fairing','Radome']
const pairs = [
  ['engine',...nacelleIds], ['wing',9,10], ['fin',11,12], ['elevon',13,14], ['rudder',15,16],
] as const
const lost = (level?:Level) => !!level?.away || level?.damage===1
const both = (name:string) => name==='engine' ? 'Outer engines' : 'Both '+name+'s'

function paired(name:string,left:boolean,right:boolean){
  return left && right ? both(name) : left ? 'Left '+name : right ? 'Right '+name : undefined
}

/** One persistent warning per incident. Report the largest lost assemblies
 * here, with their individual controls available in Flight systems. */
export function damageWarning(h?:Hardware){
  const levels=h?.parts
  if(!levels || h.failed)return
  // The airframe limit is 32 parts. A later control surface can come
  // off while the same major loss still owns the short cockpit label.
  const lossMask=levels.reduce((bits,p,i)=>lost(p)?bits|(1<<i):bits,0)
  if(!lossMask&&!levels.some(p=>p.damage>=.1))return
  const warning=(title:string,urgent:boolean)=>({title,urgent,lossMask})
  const missing=(id:number)=>lost(levels[id])
  const wings=paired('wing',missing(9),missing(10))
  const engines=paired('engine',missing(nacelleIds[0]),missing(nacelleIds[1]))
  const major=[wings,engines,missing(0)?'Centre engine':undefined].filter(Boolean)
  if(major.length)return warning(major.join(' · ')+' lost',true)
  for(const [name,a,b] of pairs){
    const parts=paired(name,missing(a),missing(b))
    if(parts)return warning(parts+' lost',true)
  }
  const index=levels.findIndex(lost)
  if(index>=0)return warning((singles[index]??'Part')+' lost',false)
  return warning('Airframe damage',false)
}

export function attitudeJets(h?:Hardware){
  const valves=kestrel.attitude
  let jets=0
  for(const m of valves)if(!lost(h?.parts?.[m.part]))jets++
  return {jets,total:valves.length}
}

export function damageReport(h?:Hardware){
  const levels=h?.parts
  if(!levels || !levels.some(p=>p.away||p.damage>=.005))return
  const items:{label:string,value:string,lost:boolean}[]=[]
  const report=(label:string,p?:Level)=>{
    if(!p)return
    if(lost(p))items.push({label,value:'Lost',lost:true})
    else if(p.damage>=.005)items.push({label,value:Math.min(99,Math.round(p.damage*100))+'% damage',lost:false})
  }
  for(const [name,a,b] of pairs){
    if(lost(levels[a])&&lost(levels[b]))report(both(name),levels[a])
    else {
      report('Left '+name,levels[a])
      report('Right '+name,levels[b])
    }
  }
  singles.forEach((name,i)=>report(name,levels[i]))
  return {items,...attitudeJets(h),main:Math.round(100*h.thrust_fraction)}
}
