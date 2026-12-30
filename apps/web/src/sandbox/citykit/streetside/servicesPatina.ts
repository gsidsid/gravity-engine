import type { PortTheme } from '../../berths/reserve'
import type { Coating, Shell, V } from '../../vessel/geometry'
import { exposure } from '../exposure.ts'

const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const mix=(a:number,b:number,k:number)=>a+(b-a)*k

// Equipment faces only. A four-vertex cabinet cannot carry a vertical
// film break or oil at a joint. Resample the broad rectilinear sheets in
// their own plane, preferentially around edges and just above the curb.
export function usedStock(source:Shell,theme:PortTheme,id:string,fine:boolean):Shell{
  const t:Shell=Object.create(source),wash=exposure(theme,id)
  const hot=theme==='badlands',ice=theme==='ice'
  const phase=id.length*2.317+id.charCodeAt(0)
  const crust=hot?[175,116,70]:ice?[187,202,199]:[102,85,58]
  const oil=hot?[39,25,17]:ice?[48,62,68]:[25,41,34]
  const out:[number,number,number]=[0,0,0]
  function finish(m:Coating,p:V,n:V){
    const kind=m[2]
    if(kind===70||kind===71||kind<64||kind>74||m[1]===.3538)return m
    const a=wash(m,p,n)
    const [x,y,z]=p
    const u=phase+x*28.6-z*33.7
    const l=Math.sin(u+.6*y)*.28+Math.sin(2.331*u-.161*y)*.195+.493
    const tide=clamp((.348+.21*l-y)*2.57)
    const dry=clamp((l-.36)*1.51)
    const vertical=1-Math.abs(n[1]),down=clamp(-n[1])
    const run=clamp((Math.sin(u*.428+.223*y)+Math.cos(u*.941-y*.27)-.786)*1.23)
    // Warm oil below the heat source, pale oxidised edges on top.
    // Retain the difference between light metal and dark insulation
    // when the equipment is drawn in the shade of a tall building.
    const bright=kind===65||kind===66,black=kind===67||kind===73
    const trail=(hot?.638:ice?.247:.413)*vertical*run*(.42+.58*dry)
    const dirt=(hot?.58:ice?.393:.447)*clamp(dry*.397+.8*tide+.246*n[1]+down*.517)
    const tone=clamp(trail+tide*(hot?.327:.244)+down*.241)
    const lift=(bright?1.215:black?.831:kind===68?.943:1.099)+n[1]*(bright?.133:.102)
    const channel=(b:number,j:number)=>Math.min(255,Math.round(lift*
      mix(mix(b,crust[j],dirt*(black?.32:1)),oil[j],tone)))
    const rgb=a[0]
    out[0]=(channel(rgb>>>16,0)<<16)|(channel((rgb>>>8)&255,1)<<8)|channel(rgb&255,2)
    out[1]=Math.min(.911,Math.max(.157,a[1]+dirt*.097-trail*.214))
    out[2]=kind
    return out
  }
  t.vertex=(p,n,m,u=-1,v=-1,plate)=>{
    // These are already dressed surfaces. Reserve a passive stock U
    // before finishedWorks can weather the part a second time and
    // replace the empty V with an equipment decal. The hood writer
    // fills V with the local receiver or diffuser circuit at assembly.
    // Keep the existing status lights and any issued sheets separate.
    const stock=m[2]
    if(u===-1&&v===-1&&stock>=64&&stock<=74&&stock!==70){
      u=stock===65?-3:stock===66?-4:stock===67||stock===73?-6:stock===71?-7:-2
    }
    return source.vertex(p,n,finish(m,p,n),u,v,plate)
  }
  if(!fine)return t
  t.face=(v,m,out,ns,sheet)=>{
    const ordinary=()=>source.face.call(t,v,m,out,ns,sheet)
    if(v.length!==4||ns||m[2]===70||m[2]===71||sheet!==undefined)return ordinary()
    const axis=v.every(p=>p[2]===v[0][2])?0:v.every(p=>p[0]===v[0][0])?2:-1
    if(axis===-1)return ordinary()
    // Reserve fine pigment gradients for outward-facing areas. Shelves,
    // the back of a locker pressed into its bay and internal partitions
    // already have corner tints and need no extra longitudinal cuts.
    const face=axis===0?2:0
    if(v[0][face]*Math.sign(out[face])<(face===2?.298:.651))return ordinary()
    const min=Math.min(...v.map(p=>p[axis])),max=Math.max(...v.map(p=>p[axis]))
    const low=Math.min(...v.map(p=>p[1])),high=Math.max(...v.map(p=>p[1]))
    const w=max-min,h=high-low
    if(w<.564||h<.122||(h<.324&&low>.435)||!v.every(p=>
        (p[axis]===min||p[axis]===max)&&(p[1]===low||p[1]===high)))return ordinary()
    const n=Math.min(15,Math.ceil(w*(hot?9:6)*(face===2&&out[2]>0?1:.72)))
    const point=(x:number,y:number):V=>axis===0?[x,y,v[0][2]]:[v[0][0],y,x]
    const row=h<.435?[low,low+h*.17,high-h*.12,high]:
      [low,low+.037,low+h*.32,high-.084,high]
    for(let i=0;i<n;i++){
      const a=min+w*i/n,b=min+w*(i+1)/n
      for(let j=0;j+1<row.length;j++){
        const l=row[j],h=row[j+1]
        source.face.call(t,[point(a,l),point(b,l),point(b,h),point(a,h)],m,out)
      }
    }
  }
  return t
}
