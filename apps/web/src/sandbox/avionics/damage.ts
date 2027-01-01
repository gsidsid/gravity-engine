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
  if(!levels.some(p=>lost(p)||p.damage>=.1))return
  const missing=(id:number)=>lost(levels[id])
  const wings=paired('wing',missing(9),missing(10))
  const engines=paired('engine',missing(nacelleIds[0]),missing(nacelleIds[1]))
  const major=[wings,engines,missing(0)?'Centre engine':undefined].filter(Boolean)
  if(major.length)return {title:major.join(' · ')+' lost',urgent:true}
  for(const [name,a,b] of pairs){
    const parts=paired(name,missing(a),missing(b))
    if(parts)return {title:parts+' lost',urgent:true}
  }
  const index=levels.findIndex(lost)
  if(index>=0)return {title:(singles[index]??'Part')+' lost',urgent:false}
  return {title:'Airframe damage',urgent:false}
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
  const valves=kestrel.attitude
  const jets=valves.filter(m=>!lost(levels[m.part])).length
  return {items,jets,total:valves.length,main:Math.round(100*h.thrust_fraction)}
}
