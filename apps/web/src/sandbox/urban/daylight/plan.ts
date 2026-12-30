import { shut, sightlines, turnWindows, wall, type windows } from '../../citykit/nightfall/windows.ts'
import {gateBoxes} from '../admiralty/survey.ts'
import {motorwayBoxes} from '../motorways/section.ts'
import { section } from '../galleries/section.ts'
import {address, type Capital} from '../chart.ts'
import {plazaPlan} from '../../citykit/projectors/survey.ts'
import {plazaBoxes,retired} from '../../citykit/projectors/plan.ts'

/**
 * Terrain and pavement already bend with the planet. Keep the lighting
 * survey in their unbent metres. The two pairs of bytes encode the top
 * and the *underside* in decimetres. A street under an occupied viaduct
 * can see light coming in sideways, even when its sky is occluded.
 */
export const width=768
export const steps=[3,16,72] as const
export const cells=width*width
export type Field={x:number,z:number,unit:number}
type Near={sheet:Uint8Array,read:ReturnType<typeof windows>}
type Frontage={lights:Uint32Array,x:number,z:number,u:number,v:number}

export function tile(unit:number,x:number,z:number):Field{
  const block=width*unit/8
  return {x:block*Math.round(x/block),z:block*Math.round(z/block),unit}
}
const height=(v:number)=>Math.max(1,Math.min(65535,Math.round((v+512)*10)))

/** Scan conversion in the two local axes, with no temporary geometry.
 * Each clipped scanline is tested against both pairs of parallel sides. */
export function draw(page:Uint8Array,field:Field,x:number,z:number,u:number,v:number,c:number,s:number,low:number,high:number,sheet?:Uint8Array,source=shut,front?:Frontage){
  const step=field.unit, cx=(x-field.x)/step+(width-1)*.5, cz=(z-field.z)/step+(width-1)*.5
  const dx=u/step,dz=v/step,reach=Math.abs(s)*dx+Math.abs(c)*dz
  const i0=Math.max(0,Math.ceil(cz-reach)),i1=Math.min(width-1,Math.floor(cz+reach))
  const base=height(low),roof=height(high)
  if(i1<i0||roof<base)return
  const slopeX=Math.abs(c)>1e-7, slopeZ=Math.abs(s)>1e-7
  const reciprocalX=slopeX?1/c:0, reciprocalZ=slopeZ?1/s:0
  const a=Math.abs(dx*reciprocalX), b=Math.abs(dz*reciprocalZ)
  for(let i=i0;i<=i1;i++){
    const row=i-cz
    let left=0,right=width-1
    if(slopeX){
      const mid=cx+row*s*reciprocalX
      left=Math.max(left,mid-a)
      right=Math.min(right,mid+a)
    }else if(Math.abs(row*s)>dx)continue
    if(slopeZ){
      const mid=cx-row*c*reciprocalZ
      left=Math.max(left,mid-b)
      right=Math.min(right,mid+b)
    }else if(Math.abs(row*c)>dz)continue
    const end=4*(i*width+Math.floor(right))
    for(let k=4*(i*width+Math.ceil(left));k<=end;k+=4){
      const old=page[k]*256+page[k+1]
      if(roof>old){
        page[k]=roof>>>8;page[k+1]=roof
        page[k+2]=base>>>8;page[k+3]=base
        if(sheet){
          let record=source
          if(front){
            // Project against the whole lease. A recessed shaft and
            // its podium share a drawing even when their axes differ
            // from the street grid or their centres are offset.
            const col=(k>>2)-i*width-cx
            const east=Math.max(0,Math.min(3,(2+((col*c-row*s)*step+front.x)*front.u)|0))
            const south=Math.max(0,Math.min(3,(2+((col*s+row*c)*step+front.z)*front.v)|0))
            record|=front.lights[east+4*south]
          }
          sheet[k]=record>>>24;sheet[k+1]=record>>>16
          sheet[k+2]=record>>>8;sheet[k+3]=record
        }
      }
    }
  }
}

/** Profiles of the two principal volumes observed from the asset's actual
 * triangles during skyline reduction. The upper plates of a stepped tower
 * must cast a narrower shadow than the entrance hall. */
export type Profile={x:number,z:number,u:number,v:number,top:number}[]

export function* paint(city:Capital, profiles:readonly Profile[], page:Uint8Array, field:Field, templates?:Uint16Array, near?:Near){
  page.fill(0)
  const sheet=near?.sheet
  if(sheet){
    yield
    sheet.fill(0)
    yield
  }
  const front:Frontage|undefined=near?{lights:new Uint32Array(16),x:0,z:0,u:0,v:0}:undefined
  let apertures=0
  const radius=field.unit*width*.5+420
  const distant=field.unit>=steps[2]
  const inset=field.unit===steps[0]?1.6:0
  const plazas=plazaPlan(city).at
  let work=0
  const interval=field.unit===steps[0]?32:1360
  const measured:ReturnType<Near['read']>[]=[]
  for(let i=0;i<city.wards.length;i++){
    // An arrival over bare terrain can skip thousands of distant wards
    // without reaching a single rasterized address.
    if((i&1023)===1023)yield
    const ward=city.wards[i], x=ward[0],z=ward[1]
    if(Math.abs(x-field.x)>radius||Math.abs(z-field.z)>radius)continue
    const [,,u,v,level,d,c,s,start,count,,seed]=ward
    // Bit zero is the suspended deck flag. Never black out older avenues
    // between supports all the way down to the ground.
    const below=level-((seed&1)?32:d)
    draw(page,field,x,z,u,v,c,s,below,level,sheet,0)
    const plaza=plazas.get(ward)
    if(plaza)for(const {box:[a,b,w,l,y,h,r,t]} of plazaBoxes(plaza)){
      draw(page,field,a,b,w,l,r,t,Math.min(y,level+17.8),y+h,sheet,h>6?shut:0)
    }
    if(distant){
      // At this spacing the streets are narrower than a texel. A
      // representative cornice carries steep ridges into the far survey.
      let mean=0
      for(let j=start;j<start+count;j++)if(!plaza||!retired(plaza,j))mean+=address(city,j)[4]
      if(count)draw(page,field,x,z,u-14,v-14,c,s,below,level+mean/count*.73)
    }else for(let j=start;j<start+count;j++){
      if(plaza&&retired(plaza,j))continue
      const [a,b,w,l,h,f,k,turn]=address(city,j)
      const wx=x+a*c+b*s,wz=z-a*s+b*c
      const type=templates?.[j]??(f*4+k)
      const profile=profiles[type]
      if(profile?.length){
        const r=turn===0?c:turn===1?-s:turn===2?-c:s
        const t=turn===0?s:turn===1?c:turn===2?-s:-c
        let openings=0
        if(near&&front){
          if(!measured[type]){
            // A first encounter reads four elevations. Give the caller
            // a chance to defer the next design in a dense new precinct.
            measured[type]=near.read(type,w,l,h)
            yield
          }
          const {sections}=measured[type]
          front.u=2/w;front.v=2/l
          for(let q=0;q<16;q++){
            const lights=turnWindows(sections[q],r,t)
            front.lights[q]=lights
            openings|=lights
          }
          apertures|=openings
        }
        const stamp=openings?front:undefined
        for(const m of profile){
          if(stamp){stamp.x=m.x;stamp.z=m.z}
          draw(page,field,wx+m.x*r+m.z*t,wz-m.x*t+m.z*r,Math.max(1,m.u-inset),Math.max(1,m.v-inset),r,t,below,level+m.top,
            sheet,stamp?wall(0,m.top):shut,stamp)
        }
      }else draw(page,field,wx,wz,(turn%2?l:w)-inset,(turn%2?w:l)-inset,c,s,below,level+h+(f>=9&&f<=15?22:0),sheet)
    }
    work+=count+1
    if(work>=interval){work=0;yield}
  }
  yield
  if(city.gate)for(const {box} of gateBoxes(city.gate,{x:field.x,z:field.z,radius})){
    const [x,z,u,v,low,h,c,s]=box
    draw(page,field,x,z,u,v,c,s,low,low+h,sheet,h>6?shut:0)
    if(++work>=interval||u*v>12000*field.unit*field.unit){work=0;yield}
  }
  yield
  if(!distant)for(const {box} of motorwayBoxes(city, {x:field.x,z:field.z,radius})){
    const [x,z,u,v,low,h,c,s]=box
    // The road collision envelope includes a 13 m underslung chord
    // and 1.46 m of barrier. Check deck heights in the shader so both
    // the carriageway and the road below can receive lateral light.
    draw(page,field,x,z,u,v,c,s,low,low+h,sheet,u<4.25&&h>15.5?shut:0)
    if(++work>=interval){work=0;yield}
  }
  if(!distant)for(const [i,j] of city.galleries??[]){
    const a=city.wards[i]
    if(Math.abs(a[0]-field.x)>radius||Math.abs(a[1]-field.z)>radius)continue
    const {x,z,u,v,c,s,bottom,level}=section(a,city.wards[j])!
    draw(page,field,x,z,u,v,c,s,bottom,level,sheet,0)
    if(++work>=interval){work=0;yield}
  }
  // No reason to trace an empty page in transit between settlements.
  if(sheet&&apertures)yield* sightlines(sheet,width)
}
