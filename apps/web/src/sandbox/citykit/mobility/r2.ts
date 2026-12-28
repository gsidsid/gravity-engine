import type { Leg } from './footsteps'
import type { Position } from './interchanges'
import { aisleEdge, aisleHeight, doorStation, sillEdge, sillFlat, sillHeight } from '../rail/expressDoors.ts'
import { pointOn, type Route } from './lines.ts'

// Dimensions shared by the train stop, passenger route and station work.
// End frames both face inward. Negating the second frame also reverses Z.
export const platform = {
  level:sillHeight-14, edge:10.81, back:13.612, aisle:12.211,
  first:21, last:85, rise:.034, lobby:21.17,
  lifts:[2.818,7.391], shaft:18.89,
} as const

export const coachCentres=[5.4,27.4,49.4,71.4] as const
export const doorway=doorStation
const {level,edge,aisle,rise,lobby,shaft}=platform
const along=coachCentres[0]+doorway
const arrive=coachCentres[3]-doorway
const rail=8,foot=aisleHeight-14

function metres(path:Position[]){
  let d=0
  for(let i=1;i<path.length;i++){
    const [x,y,z]=path[i],q=path[i-1]
    d+=Math.hypot(x-q[0],y-q[1],z-q[2])
  }
  return d
}

// Both boarding passes face the same car door for the whole service.
// The first car to board stops 66 m short of the buffer at the far end.
// Cars do not swap tracks. Use the other lane on the return journey.
export function r2Ride(line:Route,back:boolean):Leg[]{
  const legs:Leg[]=[]
  const lane=back?-1:1
  const {profile,length}=line
  const at=(x:number,z:number,height:number):Position=>{
    const p=pointOn(line,x,lane*z)
    p[1]+=height
    return p
  }
  function stop(leave:boolean){
    const far=back===leave
    const grade=line.level[far?1:0]+rise
    const x=leave?along:arrive
    const lift=platform.lifts[1]
    const upper=(a:number,z:number,h:number=level)=>at(far?length-a:a,z,h)
    const lower=(a:number,z:number):Position=>{
      const [u,,v]=upper(a,z)
      return [u,grade,v]
    }
    const rows:Leg[]=[]
    function add(mode:Leg['mode'],path:Position[],reserve=false){
      const d=metres(path)
      const seconds=mode==='lift'?16+d/8:d/1.4
      rows.push({mode,path,geometry:reserve?'reservation':'structure',metres:d,seconds})
    }
    // The doors open on opposite sides of a straight shaft. Door
    // movement and entry into the cab are reserved. Both approaches
    // and the plumb rise are attached to the actual passenger bank.
    add('walk',[lower(20.95,lobby),lower(lift,lobby)])
    add('transfer',[lower(lift,lobby),lower(lift,shaft)],true)
    add('lift',[lower(lift,shaft),upper(lift,shaft)])
    add('transfer',[upper(lift,shaft),upper(lift,16.35)],true)
    add('walk',[upper(lift,16.35),upper(lift,aisle),upper(x,aisle),upper(x,edge)])
    // Bridge the 87.5 mm horizontal gap at the outer steel tread.
    // The solebar rises another 40 mm to the coach floor.
    add('transfer',[upper(x,edge),upper(x,rail+sillEdge),upper(x,rail+sillFlat),
      upper(x,rail+aisleEdge,foot),upper(x,rail,foot)])
    if(!leave){
      rows.reverse()
      for(const q of rows)q.path.reverse()
    }
    legs.push(...rows)
  }
  stop(true)
  const start=back?arrive:along,last=length-(back?along:arrive)
  const path=[at(start,rail,foot)]
  const step=length/(profile.length-1)
  for(let i=1;i+1<profile.length;i++)
    if(i*step>start&&i*step<last&&Math.abs(profile[i-1]+profile[i+1]-2*profile[i])>1e-7)
      path.push(at(i*step,rail,foot))
  path.push(at(last,rail,foot))
  if(back)path.reverse()
  // Match the running time between dwells, including both acceleration
  // ramps. The routing graph accounts for any wait at the platform.
  const d=metres(path),speed=Math.min(43.8,Math.sqrt(d*1.23))
  legs.push({mode:'regional',path,geometry:'structure',metres:d,seconds:d/speed+speed/1.23})
  stop(false)
  return legs
}
