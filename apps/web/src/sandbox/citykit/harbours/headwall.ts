import type { Works } from '../../port/kit'
import type { Capital } from '../../berths/operations'
import { commandYard } from '../fabric/command'
import { seat, coat, pier } from '../summits/section'
import { casting } from '../summits/copperCast'
import { throat, hood } from '../summits/duct'
import { walk } from './derrickStock'
import { type Yard } from '../../urban/admiralty/works'
import { clampHouse, circuit, shoulder } from './headwallService'
import { fixedPlant } from './c4Plant'

// Both fore and aft bearings face away from the moving roof in local
// +Z. The packed end of a moving leaf reaches 13.73 m beyond its shaft.
// Retain the two unobstructed lantern seats on the y=roof+15 course.
export function headwall(g:Works,c:Capital) {
  const d=commandYard(g,c.leaves===3?'ice':'badlands',1)
  const {wing:u,roof:y,depth}=c,z=c.end-c.v
  seat(d,d.spine,[-u+6,u-6,-depth-2,7,1.11,z-3],38)
  seat(d,d.service,[-u+11,u-11,6.34,16.3,7.73,z-5.2],31.33)
  seat(d,d.lip,[-u+32,u-32,15.81,18.1,45,z-9.5],19.77)
  seat(d,d.spine,[-u+27.36,u-27.36,6.72,y-75,12.83,158.41],33.63)
  seat(d,d.service,[-u+46,u-46,y-77,y-34,18.74,152.43],28.74)
  seat(d,d.lip,[-u+71,u-71,y-36.1,y-11,22.13,148.73],22.19)
  seat(d,d.hull,[-u+89,u-89,y-13.73,y+15,27.1,147.41],24.13)
  transfer(d,c)
  for(const s of [-1,1]){
    const x=s*u*.47
    shoulder(d,c,s)
    circuit(d,c,x,s)
    clampHouse(d,c,s)
    if(d.dry)fixedPlant(d,s,u,y)
    // The hoist bridge is tied to fixed end frames, leaving the service
    // lane below it usable all the way along this retaining apron.
    const q=s*421
    seat(d,d.service,[q-225,q+225,17.45,19.82,z-35,z-14.6],4.4)
    walk(d,q-221,q+221,20.07,z-15.23,1)
    for(let i=-2;i<=2;i++){
      const a=q+84*i
      seat(d,d.lip,[a-9.84,a+9.84,19.52,20.38,z-29.41,z-18.6],1.82)
      seat(d,i===0?d.light:d.dim,[a-5.13,a+5.13,20.13,20.71,z-24.21,z-22.21],.69)
    }
  }
}

function transfer(d:Yard,c:Capital) {
  const {roof:y}=c
  // Vertically split receiving doors below the sealed lock control.
  const z=211
  pier(d,d.hull,[-170,170,15.41,y-51.2,143.13,z],26,3.64,{
    front:[[y-99,y-78,'office',24],[y-72,y-63,'view',31]],
  })
  const h=y-121
  const low=22.3
  const back=throat(d,0,(low+h)*.5,246.51,h-low,z-.72,241.71,16.34,8.31,d.service,d.spine)
  for(const s of [-1,1]){
    const p=s*55.23
    casting(d,s===1?d.service:d.hull,p,low+6.6,h-9.27,108.65,back-.4,219.38,9.32,2.36)
    const q=p+s*33.25
    coat(d,d.spine,[q-7,q+7,low+12,h-13.5,218.76,222.73],3.16)
    const count=d.ice?7:5
    for(let i=0;i<count;i++){
      const b=low+16.1+i*(h-low-34.7)/count
      coat(d,d.lip,[p-42,p+42,b,b+5.41,219.11,221.3],1.73)
    }
    coat(d,d.service,[p-24,p+24,low+29,low+48,218.71,224.64],4.42)
    coat(d,d.alum,[p-16,p+16,low+34,low+43,224.2,226.4],3.1)
    hood(d,p,h-11.73,219.38,60.2,d.dry)
    const u=139.21*s
    coat(d,d.service,[u-8.1,u+8.1,21,h+6,205.67,225.38],5.37)
    coat(d,d.lip,[u-5.44,u+5.44,27.35,h-1.35,224.92,226.59],2.16)
    for(const t of [35,h-13]){
      coat(d,d.hull,[u-9.5,u+9.5,t-5.78,t+5.78,220.15,228.81],2.21)
      coat(d,d.light,[u-5.7,u+5.7,t-1.14,t+1.14,228.41,229.37],.61)
    }
  }
  seat(d,d.spine,[-129,129,15.79,30.71,210.17,267],12.81)
  seat(d,d.lip,[-114,114,30.24,31.39,218.63,264.63],9.4)
  casting(d,d.service,0,h+1.65,h+17,281,209.13,227.37,6.61,1.91)
  for(const s of [-1,1]){
    const x=80.4*s
    coat(d,d.alum,[x-44.37,x+44.37,h+4.6,h+12.32,227,228.73],2.77)
    coat(d,d.fire,[x-34.8,x+34.8,h+6.43,h+8.71,228.51,229.17],.78)
  }
  walk(d,-134,134,y-99.92,212.39,1)
  seat(d,d.spine,[-139,139,y-102.4,y-100.27,199.13,213.38],2.91)
  // The roof beams land on either side of the glazed bridge. No glazing
  // or weather seal is tilted to meet a battered wall.
  seat(d,d.service,[-172,172,y-54.91,y-50.83,144.16,213.41],14.16)
  seat(d,d.lip,[-86,86,y-51.43,y-43.8,151.51,189.8],9.43)
}
