import type { Works } from '../../../port/kit'
import { chassis, coachSlot, expressPlates } from './identity.ts'
import { pigments } from './palette.ts'
import { consulLine } from './consulPlan.ts'
export { pigments } from './palette.ts'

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
