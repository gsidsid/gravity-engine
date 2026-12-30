import type { Works } from '../../../port/kit'
import { chassis, coachSlot, expressPlates } from './identity.ts'
import { h82Ink } from './h82Plan.ts'
import { coupeInk } from './coupePlan.ts'
import { d2Ink } from './d2Plan.ts'
import { micaInk } from './micaPlan.ts'
import { consulInk, consulLine } from './consulPlan.ts'

// The first pigment is the launch car. The other four are catalogue
// colours. Roof ceramic, trim, wheel caps and safety panels keep their
// own paint code, including the D7's rail yellow and the Nami's chalk.
export const pigments: Readonly<Record<number, readonly number[]>> = {
  10: [0x752631, 0x172d44, 0x344841, 0x905635, 0xa6a09f], // ROTHE
  11: [0x1b3941, 0x858e90, 0x652b20, 0x26374b, 0xaa9776], // SEN
  12: [0x485050, 0x515833, 0x843d26, 0x213744, 0xb09574], // HARROW
  13: [consulInk, 0x582031, 0xa49885, 0x123c39, 0x243470], // ROTHE Consul
  14: [micaInk, 0x485e67, 0x7d5345, 0x51635a, 0x414850], // SEN Mica
  15: [d2Ink, 0x864a37, 0x556556, 0x626d74, 0xb88b45], // HARROW D2
  16: [h82Ink, 0xa86842, 0x485661, 0x9a9383, 0x5e5954], // HARROW H82
  17: [coupeInk, 0x8b3525, 0x126b8f, 0xb0b4a9, 0x43243e], // SEN Sumi
}

// Secondary coach line is satin nickel for private hire and tinted
// enamel for licensed orbital transfers. Both use the same registration.
const transfer=[consulLine,0xb09073,0x48423e,0xdeb570,0xc1ced7]

// Only fourteen numbers can draw the coupe on an express route. A
// second random choice on that small set can starve a colour, even if
// its distribution over every integer looks good. Assign the register
// once in factory batches. Dispatch randomises the order on the road.
// Zero denotes a number outside this model's express roster.
const batch = [0, 1, 3, 0, 2, 4] as const
const finishByPlate: Record<number, Uint8Array> = {}
for (const key of Object.keys(pigments)) {
  const id = Number(key), base = chassis(id)
  const line = new Uint8Array(expressPlates + 1)
  let next = 0
  for (let plate = 1; plate <= expressPlates; plate++) {
    if (coachSlot(base, plate, true) === id) line[plate] = 1 + batch[next++ % batch.length]
  }
  finishByPlate[id] = line
}

// Number survives culling, bends and LOD changes. Mix upper and lower
// bits so the 16-wide parking register does not repeat a single colour.
// The display car's zero bypasses the vertex multiply altogether.
export function roadDye(id:number, number:number, showroom=false){
  if(id<10||id>17||showroom)return 0
  const finish=finishByPlate[id]?.[number]
  if(finish)return finish-1
  let h=Math.imul(number ^ (id*0x52e33),0x85ebca6b)
  h=Math.imul(h^(h>>>16),0xc2b2ae35)
  const run=((h^(h>>>13))>>>0)%7
  return run<3?0:run-2
}

// Riva and Ordo take their pigment from cityCoat. The pickup shares the
// latter's running gauge, colours and part of the die, but its paint is
// different. Identify these two bodies here, while we still have the draw
// slot. Take the exact primer from the blank door skin, before the bake.
function roadEnamel(g:Works,id:0|4){
  const {pos,uv,tint,finish}=g.g.content()
  let base=-1
  for(let i=0;i<pos.length;i+=3){
    if(Math.abs(pos[i])<.85||pos[i+1]<.41||pos[i+1]>.748||Math.abs(pos[i+2])>.882)continue
    const j=i/3*2
    if(finish[j+1]!==72||uv[j+1]!==-1)continue
    base=j*2
    break
  }
  if(base<0)return
  const r=tint[base],green=tint[base+1],b=tint[base+2]
  const previous=g.chartStock,parts=g.uniforms.slice()
  g.chartStock=(points,face)=>{
    previous?.(points,face)
    let next=0
    for(let j=0;j<face.length;j+=4){
      if(face[j+2]!==72||face[j]!==0||face[j+1]!==0||uv[j/2+1]!==-1)continue
      if(tint[j]!==r||tint[j+1]!==green||tint[j+2]!==b)continue
      while(next<parts.length&&j>=4*parts[next][1])next++
      if(next<parts.length&&j>=4*parts[next][0])continue
      // Spare width on undecaled, unarticulated enamel only. The plate
      // and fleet stripes are masked in their actual die coordinates.
      face[j]=220+id
    }
  }
}

// Raw stock has no chart dimensions. Stamp the exact lacquered panels
// once per prototype during upload, before the labelled varnish reaches
// either lighting pipeline. The shell still has the authored pigments
// here, while the upload copy already has baked lighting on each vertex.
export function registerDye(g:Works,id:number){
  if(id===0||id===4)return roadEnamel(g,id)
  const batch=pigments[id]
  if(!batch)return
  const lead=batch[0]
  const r=(lead>>>16)/255,green=((lead>>>8)&255)/255,b=(lead&255)/255
  const {tint,uv}=g.g.content()
  const wheels=g.uniforms.filter(([,,k])=>k< -23.5&&k> -43)
  const previous=g.chartStock
  g.chartStock=(points,face)=>{
    previous?.(points,face)
    let next=0
    for(let j=0;j<face.length;j+=4){
      while(next<wheels.length&&j>=4*wheels[next][1])next++
      if(next<wheels.length&&j>=4*wheels[next][0])continue
      // The laminate already encodes the running chassis in U. A
      // separate aperture register lets bodies with the same wheelbase
      // carry different jambs. It never changes the glass UV or stock.
      const u=Math.abs(uv[j/2]),v=uv[j/2+1]
      if(v< -9.95&&v> -11.95&&u>.25&&u<.5&&face[j+1]===0)face[j+1]=id
      if(face[j]!==0)continue
      // The passenger chassis also serves the taxi and estate. Mark
      // ceramic heater caps separately so their ivory enamel never
      // inherits either of those fleet codes through cityCoat.
      if(face[j+2]===64&&id<=12)face[j]=100+id
      else if(id===13&&face[j+2]===69&&tint[j]===(consulLine>>>16)/255&&
        tint[j+1]===(consulLine>>>8&255)/255&&tint[j+2]===(consulLine&255)/255)face[j]=213
      else if(face[j+2]===69&&tint[j]===r&&tint[j+1]===green&&tint[j+2]===b)
        face[j]=id
    }
  }
}

// Multiply in the original pigment space. The baked occlusion survives
// exactly, including the oblique rain channel and the underside. No
// extra interpolator, per-pixel branch or dynamic texture is required.
function factory(id:number,run:readonly number[]){
  const gain=(rgb:number)=>[16,8,0].map(k=>(((rgb>>>k)&255)/((run[0]>>>k)&255)).toFixed(8)).join(',')
  return 'if(portFace.x=='+id+'.){\n'+run.slice(1).map((v,k)=>
    'if(motorPhase.z=='+(k+1)+'.)vColor.rgb*=vec3('+gain(v)+');').join('\n')+'\n}'
}

// The Z phase drives the crawler belt on tracked port machines only.
// The public road bank uses negative demand and four independent tyres.
export const coachDye=String.raw`
#if defined(THIN_INSTANCES) && defined(MOTOR_TRACTION) && defined(PORT_FACE) && defined(VERTEXCOLOR) && defined(UV1)
  #if defined(LUMEN) && defined(DIFFUSE) && !defined(PROFILE_PANES) && !defined(CITY_SHAPES)
    // Phase W is spare on the wheeled passenger bodies. Its paired
    // draw contains only the two leaves of glass over an open sightline.
    if(motorDemand.w<0.&&motorPhase.w==1.&&uv.y< -9.95&&uv.y> -11.03&&abs(uv.x)>.25&&abs(uv.x)<.5)
      fitted.x=319.;
    if(motorDemand.w<0.&&motorDemand.z>3.5){
      // The tyre maker stamps a rubbed land and dirty shoulders with
      // grit (74). A cleaned demonstrator has the same tread relief,
      // but moulded rubber under the dirt. Never change unsteered stock.
      if(uv.y< -23.5&&uv.y> -43.&&portFace.z==74.){
        fitted.zw=vec2(67.,.821);
        // Divide out only the local salt pigment stamped in axleTyre.
        // The actual vertex occlusion and root shadow beneath the
        // mudguard must match the next mould land on the same wheel.
        float yard=mod(-floor(motorDemand.w*.5+.25)-1.,64.);
        vec3 powder=yard<21.?vec3(65.,67.,63.):yard<42.?vec3(100.,106.,103.):vec3(90.,81.,70.);
        vColor.rgb*=vec3(24.,26.,25.)/powder;
      }
      // The showroom interlock cuts power at the relays. The parked
      // LEDs already report zero emission to Lumen, but their daytime
      // chip colours would still read as lit under inspection lights.
      // Multiplying in pigment space models the outward and return
      // trips through the smoked lens. Preserve carrier, UV and clock.
      if(uv.x>.017&&uv.x<.211&&uv.y< -13.99&&uv.y> -23.01){
        int displayLens=int(floor((-4.-uv.y)*.5+.025));
        if(displayLens==5)vColor.rgb*=vec3(.313,.342,.371);
        else if(displayLens==6)vColor.rgb*=vec3(.431,.371,.347);
        else if(displayLens==9)vColor.rgb*=vec3(.443,.378,.307);
      }
      // Show stands are horizontal, with a known angle to the ceiling
      // rails. Carry the yaw in the spare component coordinate on the
      // charted enamel alone. Glass uses this varying for its own rays.
      if(uv.y<0.&&uv.y> -1.5&&portFace.z==69.&&portFace.x>9.5&&portFace.x<17.5)
        componentP=finalWorld[2].xyz;
    }
  #endif
  if(motorDemand.w<0.&&motorPhase.z>.5&&portFace.z==69.&&uv.y> -1.5){
    ${factory(213,transfer)}
    ${Object.entries(pigments).map(([key,run])=>factory(+key,run)).join('\n')}
  }
#endif
`
