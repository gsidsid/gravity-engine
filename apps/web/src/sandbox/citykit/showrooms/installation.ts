import { core } from '../../headhouses/section'
import { metal } from '../../port/metalwork'
import { station } from '../fabric/local.ts'
import { explorer } from '../products/explorers.ts'
import { lounge } from './lounge.ts'
import { instrument } from './instrument.ts'
import { both, seal, edge, nickel, iron, lamp, type Drawing } from './stock.ts'

const dais=.93,level=.108
const black=metal.satin(0x35383b)
const slab=metal.ceramic(0x817c70)
const porcelain=metal.ceramic(0xbfb5a2)

// The room is permanently lit, including on the night side. Project the
// actual two overhead strips onto the exhibit at authoring time. Attach
// the scalar irradiance to unprinted materials only. Keep the original
// substrate lookup, the measured openings and all sample labels intact.
function illuminated(d:Drawing,draw:()=>void){
  const {t,g,h,pg,arc}=d
  const first=t.pos.length/3
  g.heatedFloor(draw)
  const {pos,norm,uv,finish}=t.content()
  const band=pg?11.8:arc?14:9.61
  const reach=pg?27:arc?34:24
  const code=pg?43:arc?44:45
  for(let i=first;i<pos.length/3;i++){
    const k=2*i,j=3*i
    if(uv[k]>-.5||uv[k+1]<-1.01||finish[k+1]===70)continue
    const x=pos[j],y=pos[j+1],z=pos[j+2]
    const height=h.soffit-y-1.48
    const dz=Math.max(-reach,Math.min(reach,z))-z
    const top=norm[j+1]
    const spread=128+.45*height*height
    let light=.19+.089*top
    for(const s of both){
      const dx=band*s-x
      const r2=dx*dx+height*height+dz*dz
      const angle=(dx*norm[j]+height*top+dz*norm[j+2])/Math.sqrt(Math.max(1,r2))
      light+=Math.max(0,angle)*spread/(spread+r2)
    }
    const aisle=Math.abs(x)/h.x
    light+=.195*aisle*Math.max(.1,top+.55)
    uv[k+1]=-code-Math.max(.046,Math.min(.96,light))
  }
}

// The compression slab, replaceable black recess and luminous outline
// share one clipped octagonal footprint. End plates stand proud of the
// entrance track, leaving a walkable loop around the entire ship.
function displayBase(d:Drawing){
  const {g,h,pg,arc,box,mid,fine,face,rim,neon}=d
  const y=h.floor
  const x=pg?21.46:26.63,z=pg?25.7:21.46
  const a=pg?2.9:arc?3.6:4.25
  core(g,0,0,[
    [y+.01,x,z,a,seal],[y+.28,x,z,a,iron],
    [y+.52,x,z,a,neon],[y+.79,x,z,a,rim],
    [y+.866,x-.076,z-.076,a-.044,rim],[y+dais,x-.076,z-.076,a-.044,black]
  ])
  for(const s of both){
    const rail=pg?16.82:arc?18.42:19
    // Recessed linear tract on either side of the saddle load path.
    // Leave the measured 3.08 by 4.44 m support shoes unobstructed.
    const u=pg?rail*s:0,v=pg?0:rail*s
    const w=pg?.387:2*(x-a-.7),b=pg?2*(z-a-.7):.387
    box(edge,u,y+dais+.009,v,w,.076,b,.021)
    box(lamp,u,y+dais+.059,v,w*.927,.043,b*.927)
    if(!mid)continue
    const n=pg?5:8
    for(let j=0;j<n;j++){
      const offset=(2*j+1-n)/n
      const length=pg?z-a:x-a
      const q=(length-1)*offset
      box(face,u+(pg?0:q),y+dais+.079,v+(pg?q:0),pg?.438:.28,.082,pg?.28:.438,.024)
      if(!fine)continue
      for(const k of both){
        const p=s*(rail+1.02)+k*.21
        box(nickel,pg?p:q,y+dais+.014,pg?q:p,.084,.037,.084,.011)
      }
    }
  }
}

function concourse(d:Drawing){
  const {h,g,box,pg,arc,post,mid,fine,face,rim,neon}=d
  const y=h.floor
  const clear=arc?33:pg?25.7:32
  const span=pg?2:arc?4:5
  const outer=h.x-3
  const half=h.z-2.84
  core(g,0,0,[
    [y-.2,h.x-.17,h.z-.17,h.cut,black],
    [y+level,h.x-.17,h.z-.17,h.cut,pg?slab:arc?iron:rim]
  ])
  for(const s of both){
    const a=pg?27:arc?35.72:39
    // Structural support behind the long vision band. The same grid
    // continues through the lower apartments into the transfer plate.
    for(const q of both){
      const z=q*(h.z-10.2)
      const x=s*a
      const w=arc?1.52:pg?1.18:1.64
      core(g,x,z,[
        [y-.1,w,w,.39,iron],[y+.81,w,w,.39,rim],
        [h.soffit-2.51,w,w,.39,face],[h.soffit+.1,w,w,.39,rim]
      ])
      post(arc?edge:rim,x+s*w,z,y+.33,h.soffit-1,.216,.7,.038)
      if(mid)post(neon,x+s*w,z,y+1.61,y+4.72,.28,.165,.024)
      const start=(clear+outer)*.5
      box(edge,s*start,y+level-.053,q*half,outer-clear,.172,.41,.041)
      box(lamp,s*start,y+level+.041,q*half,outer-clear-.65,.077,.13)
    }
    const step=(outer-clear)/span
    for(let i=0;i<span;i++){
      const x=s*(clear+step*(i+.5))
      const w=step-.104
      // Flush perimeter flooring. Do not raise a panel under the
      // exhibition feet or the legs of the public furniture.
      box(arc?rim:face,x,y+level-.044,half-1.71,w,.174,2.38,.047)
    }
    if(!mid)continue
    const width=pg?20.32:arc?22.6:32.1
    const end=h.x-width*.5-3.56
    const n=pg?3:arc?5:4
    for(let j=0;j<n;j++){
      const x=s*(end+width*((j+.5)/n-.5))
      box(iron,x,y+level-.034,-half+2.61,width/n-.07,.152,1.89,.06)
      if(fine)box(nickel,x,y+level+.052,-half+2.24,1.97,.048,.146)
    }
    // A low wayfinding pedestal at either end of the carrier. Panels
    // face outwards, well below the ship's bridge and nose.
    const x=s*(clear+2.84),z=pg?18.7:arc?24.4:21.43
    box(iron,x,y+.24,z,3.11,.44,1.32,.091)
    box(rim,x,y+.86,z,2.65,1.12,.85,.11)
    box(porcelain,x,y+1.42,z,3.01,.26,1.23,.05)
    box(seal,x,y+1.56,z,2.77,.1,.94,.037)
    for(let j=0;j<5;j++){
      const length=[1.49,1.61,.87,1.21,1.62][j]
      box(j===0?neon:edge,x-1.21+length*.5,y+1.617,z-.31+.13*j,length,.022,j?.048:.098)
    }
  }
}

export function installation(d:Drawing){
  const {g,h,pg,arc,theme,lod}=d
  const x=pg?38:arc?57:66
  const z=arc?19:12
  illuminated(d,()=>{
    concourse(d)
    displayBase(d)
    station(g,0,h.floor+dais,0,h.turn,()=>explorer(g,theme,h.id,lod))
    station(g,x,h.floor+level,z,0,()=>lounge(g,theme,h.id,lod))
    station(g,-x,h.floor+level,pg?1:9,0,()=>instrument(g,theme,h.id,lod))
  })
}
