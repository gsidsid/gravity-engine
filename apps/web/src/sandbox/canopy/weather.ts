import {body,clamp,dot,mag,surfaceVelocity,unit} from '../simulation/frames.ts'
import type { Tick } from '../simulation/schema.ts'

export type Exposure={
  rain:number; wet:number; deposit:number; frost:number; fog:number; dust:number;
  speed:number; slip:number; up:number; flow:number; bank:number;
  evaporation:number; time:number; glassK:number;
  /** Share of the pane's ice that melted in this tick, and how wet the ice is. */
  melt:number; thaw:number
}
const ease=(from:number,to:number,dt:number,rate:number)=>from+(to-from)*-Math.expm1(-rate*dt)
const freezing=273.15

// A thin outer ply thermally bridges the nose and roof. Ambient air cools
// the ply in proportion to density and forced convection. Part temperatures
// include the simulated solar and compressive heating of each skin facet.
export function precipitation(t:Tick,sheltered=0){
  const air=t.air, env=air?.environment
  const basis=body(t.pose),radial=unit(t.craft.state.position_m)
  const v=env?.relative_air_m_s??surfaceVelocity(t.craft.state)
  const speed=air?air.airspeed_m_s:0
  const flight=mag(v)>1?unit(v):basis.nose
  const slip=dot(flight,basis.right),up=dot(flight,basis.roof)
  const facing=dot(flight,basis.nose)
  const water=clamp((env?.rain_mm_h??0)/14+.42*clamp((env?.water_kg_m3??t.skin?.flow.water_kg_m3??0)*3100))
  const snow=clamp((env?.snow_mm_h??0)/3+.67*clamp((env?.snow_kg_m3??t.skin?.flow.snow_kg_m3??0)*4200))
  const airK=env?.temperature_k??t.skin?.flow.temperature_k??295
  const nose=t.skin?.skin[0]?.temp_k??air?.thermal.skin_k??t.hardware?.nose.temp_k??295
  const roof=t.skin?.skin[2]?.temp_k??t.hardware?.cabin.temp_k??nose
  const cabin=t.hardware?.cabin.temp_k??295
  const humidity=env?.humidity??t.skin?.flow.humidity??0
  const frost=t.skin?.frost[0]
  const wet=clamp(frost?.wet??0)
  const ice=clamp(4200*(frost?.ice_m??0)+1650*(frost?.snow_m??0))
  const free=clamp(1-sheltered)
  const density=clamp((t.skin?.flow.density_kg_m3??(air?1.2:0))/1.225)
  const wind=density*Math.min(3,Math.sqrt(speed/85))
  const exchange=(.23*density+.26*wind)*free
  const k=1+exchange+.67*sheltered
  const targetK=(.43*nose+.42*roof+.15*cabin+exchange*airK+.67*sheltered*289)/k
  const rate=.06*k+.0015*Math.min(500,Math.abs(nose-roof))
  return {speed,slip,up,wet,ice,targetK,rate,airK,water:water*free,snow:snow*free,
    dust:clamp((env?.dust_kg_m3??0)*16000)*free,
    bank:dot(radial,basis.right), flow:clamp(facing*.81-up*.58,-1,1),wind,
    mist:free*density*clamp((humidity-.55)*2.3),drying:.06+.28*(1-humidity)+.000098*density*speed*speed}
}

export function glazing(){
 let last=-1,recipe=''
 const frame:Exposure={rain:0,wet:0,deposit:0,frost:0,fog:0,dust:0,speed:0,slip:0,up:0,flow:0,bank:0,evaporation:0,time:0,glassK:295,melt:0,thaw:0}
 function sample(t:Tick,sheltered=0){
   const stamp=t.craft.state.time_s
   const key=t.setup.mission+'/'+t.setup.seed
   // A restored save may be days later in the weather simulation. Only
   // initialize from the actual moisture retained on its airframe.
   const start=last<0||stamp<last||stamp-last>120||key!==recipe
   const dt=start?0:stamp-last
   const e=precipitation(t,sheltered)
   if(start){
     frame.frost=e.ice*.84
     frame.fog=0
     frame.wet=Math.max(e.wet*.45,e.water*.46*clamp((e.targetK-269)/5))
     frame.dust=e.dust*.42
     frame.glassK=e.targetK
   }
   // Integrate while the glass crosses freezing, including at time warp.
   // Flux tends continuously to zero at the phase change. Dry cold air
   // alone cannot form crystals. Existing ice can become liquid on thaw.
   const n=Math.max(1,Math.min(96,Math.ceil(dt*10)))
   const h=dt/n
   frame.melt=0
   for(let i=0;i<n;i++){
     frame.glassK=ease(frame.glassK,e.targetK,h,e.rate)
     const cold=Math.max(0,freezing-frame.glassK)
     const warm=Math.max(0,frame.glassK-freezing)
     const freeze=cold/(cold+5)
     const humidity=e.mist*clamp((freezing+2-e.airK)/7)
     const cloud=clamp(.39*humidity+.72*e.snow+.56*e.water)
     const frostRate=(.086*cloud+.17*frame.wet+.052*e.ice)*freeze*(1+.43*e.wind)
     const thawRate=.145*warm/(warm+10)+.00094*warm+e.wind*.00027
     const rate=thawRate+frostRate
     const old=frame.frost
     if(rate>0)frame.frost=ease(old,frostRate/rate,h,rate)
     const rain=e.water*(1-freeze)+e.snow*clamp(warm/4)*.35
     const evaporation=Math.min(55,e.drying+.046*Math.max(0,warm-16)+1.1*sheltered)
     const freezeWater=.34*freeze
     const flux=rain*(.8+Math.min(e.speed,92)*.037)*clamp(.62+.69*e.flow,.16,1)+.21*e.wet*(1-freeze)
     const drain=flux+evaporation+freezeWater
     // Wind alone takes ice off as vapour. Only warmth turns it into water.
     frame.melt+=Math.max(0,old-frame.frost)*clamp(warm*2)
     frame.thaw=ease(frame.thaw,clamp(warm/2.5),h,1.4)
     frame.wet=ease(clamp(frame.wet+Math.max(0,old-frame.frost)*.68),flux/drain,h,drain)
     const fog=e.mist*clamp((296-frame.glassK)/15)*(.21+.64*freeze)
     frame.fog=ease(frame.fog,fog,h,fog>frame.fog?.078:.13+warm*.007)
     frame.dust=ease(frame.dust,e.dust,h,rain+.044+e.speed*.0008)
     frame.evaporation=evaporation+freezeWater
     frame.rain=rain
     frame.deposit=frostRate
   }
   Object.assign(frame,{time:stamp,speed:e.speed,slip:e.slip,up:e.up,flow:e.flow,bank:e.bank})
   recipe=key;last=stamp
   return {frame,dt,start}
 }
 return {sample}
}
