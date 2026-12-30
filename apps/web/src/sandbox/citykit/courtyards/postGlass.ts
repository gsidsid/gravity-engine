import type { Collector } from '../tenants/returnsFilm'
import type { ReturnLight } from '../tenants/returnsPlan'
import { hallFloor } from './postSurvey'

// Two telescopic leaves run in separate tracks on each side. The meeting
// gasket lands at x=11. There is a 50 mm overlap between the moving
// leaves and a 36 mm return behind the fixed jamb when fully closed.
export const doorWidth=.567
export const jamb=1.048
export const passage=1.018
export const sealLines=[42.926,45.537]
export const windows=[12.663,14.286,16.155,18.014,19.792]
export const wingEdges=[[43.14,44.019],[44.303,45.323]]
export const grade=(z:number)=>z<=44.297?hallFloor:hallFloor*(46-z)/(46-44.297)

export function doorLeaves(open:number){
  const leaves=[]
  for(const seal of sealLines)for(const sign of [-1,1])for(let k=0;k<2;k++){
    const shut=k*(doorWidth-.05),park=passage+.047*k
    const x=11+sign*(shut+(park-shut)*open+doorWidth*.5)
    const z=seal+(k?-.056:.056)
    leaves.push({seal,sign,k,x,y:grade(z),z})
  }
  return leaves
}
export const parked=doorLeaves(1)

// Both faces are seen at walking height. ReturnLight faces local -Z.
// Keep the panel definitions stable so a static view can reuse the buffer.
type Lite={panel:ReturnLight;x:number;z:number;side:boolean}
function lites(){
  const table:Lite[]=[]
  const pane=(x:number,z:number,w:number,y0:number,y1:number,side=false)=>{
    const panel:ReturnLight={name:'CITY POST',wall:0,back:0,liner:0,glass:0,
      span:w+.038,sill:y0-.031,head:y1+.024,height:y1-y0,hatch:-1,bars:[0,1]}
    table.push({x,z,side,panel})
  }
  for(const {x,y,z} of parked)pane(x,z,doorWidth-.095,y+.302,y+2.346)
  for(const s of [-1,1])for(const [l,r] of wingEdges)
    pane(11+s*1.663,(l+r)*.5,r-l+.042,.659,2.493,true)
  for(let i=1;i<windows.length;i++)
    pane((windows[i-1]+windows[i])*.5,44.119,windows[i]-windows[i-1]-.111,1.129,2.082)
  return table
}
export const thermalPanes=lites()
export function postGlazing(collector:Collector,stakes:Float32Array,i:number){
  const j=i*16,c=stakes[j],s=stakes[j+8]
  const x=stakes[j+12],y=stakes[j+13],z=stakes[j+14]
  for(const q of thermalPanes){
    const a=x+c*q.x+s*q.z,b=z-s*q.x+c*q.z
    const u=q.side?-s:c,v=q.side?c:s
    collector.set(q.panel,a-.008*v,y,b-.008*u,u,v)
    collector.set(q.panel,a+.008*v,y,b+.008*u,-u,-v)
  }
}
