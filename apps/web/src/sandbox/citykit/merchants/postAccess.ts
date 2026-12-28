import type { PortTheme } from '../../berths/reserve'
import type { V } from '../../vessel/geometry'

export type PostAction='scan'|'send'|'collect'|'letters'
export type PostPoint={action:PostAction,at:V,target:V}
export type PostAccess={kind:'drop'|'branch'|'courier',name:string,points:readonly PostPoint[]}

const approach=(action:PostAction,target:V,z:number,x=target[0]):PostPoint=>({action,at:[x,0,z],target})

// Floor and machine coordinates in the actual fixture frame. Keep the
// stance outside the parcel stroke. A multi-step visit changes stance,
// for example from the reader to the outbound pneumatic receiver.
// No renderer, registry or city generation imports in the trip planner.
const deposit:PostAccess={
  kind:'drop',name:'City Post',points:[
    approach('scan',[.157,1.498,.5485],1.114),
    approach('send',[0,1.04,.531],1.13),
    approach('letters',[-.951,1.251,.4225],1.051),
    approach('collect',[1.113,.687,.418],1.033),
  ],
}
const cabinets:Record<PortTheme,{id:string,service:PostAccess}>={
  alpine:{id:'street-furniture-service-wharf-parcels',service:{
    kind:'branch',name:'City Post',points:[
      approach('scan',[-.57,1.531,.5378],1.192),
      // Selected mid-height illuminated door on the wet locker bank.
      approach('collect',[.4525,1.144,.6635],1.231),
    ],
  }},
  ice:{id:'street-furniture-service-roller-post',service:{
    kind:'branch',name:'City Post',points:[
      approach('scan',[-.684,1.486,.7288],1.294),
      approach('collect',[.343,.861,.796],1.348),
    ],
  }},
  badlands:{id:'street-furniture-service-dispatch-rack',service:{
    kind:'branch',name:'City Post',points:[
      approach('scan',[0,1.363,.6525],1.207),
      approach('send',[-.974,1.123,.75],1.363),
      approach('collect',[.974,1.123,.75],1.363),
    ],
  }},
}
function privateLocker(name:string,x:number,y:number,z:number,w:number):PostAccess{
  return {kind:'courier',name,points:[
    // Centre of the optical screen and the extended withdrawal grip.
    approach('scan',[x,y+w*.179,z+w*.1985],.969),
    approach('collect',[-.272,.895,.685],1.244),
  ]}
}
const couriers:Record<PortTheme,PostAccess>={
  alpine:privateLocker('VANE',.912,1.317,.22,.467),
  ice:privateLocker('KARST',.743,1.452,.231,.402),
  badlands:privateLocker('LADO',.926,1.488,.178,.437),
}
export function postAccess(theme:PortTheme,id:string):PostAccess|undefined{
  if(id==='kiosk-city-post')return deposit
  if(id==='kiosk-night-post')return couriers[theme]
  return id===cabinets[theme].id?cabinets[theme].service:undefined
}
