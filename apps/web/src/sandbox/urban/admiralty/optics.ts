import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Lamp } from '../../port/kit'
import { pipelineOf } from '../../light/pipeline'
import type { Eye } from '../../metropolis/intercity'
import type { Gate } from './survey'
import { Batch, optics } from '../media/optics'

// Project the pupil at the physical emitter. The beacon and the shaft
// use scene depth and the very same colour as the opaque fixture. A ray
// has width in metres and fades along the line, before atmospheric haze.
const vertex = String.raw`
attribute vec3 position,axis,uv;
attribute vec4 spec;
uniform float pixel;
varying vec2 coord;
varying vec3 flux;
varying float line;
void main(){
  float mode=spec.w;
  line=step(4.5,mode);
  float warning=step(.5,mode)*(1.-step(1.5,mode));
  float signal=step(2.5,mode);
  float pulse=pow(max(.0,cos(air.x*4.+6.28318*fract(mode))),8.);
  float shutter=mix(1.,.086+1.4*pulse,warning);
  float level=visibilityAt(position)*shutter*mix(.24,1.35,air.y);
  vec4 v=inView(position);
  float scale=max(.001,-v.z*pixel);
  coord=uv.xy;
  if(line>.5){
    vec3 d=(inView(position+axis*uv.z).xyz-v.xyz)/uv.z;
    v.xyz+=d*uv.y*uv.z;
    vec2 tangent=d.xy-v.xy*d.z/min(-.1,v.z);
    vec2 n=vec2(-tangent.y,tangent.x)/max(.00001,length(tangent));
    float halfWidth=1.42+uv.y*10.3;
    float span=max(halfWidth,scale*2.1);
    v.xy+=n*uv.x*span;
    float attenuation=exp(-air.z*uv.y*uv.z)*mix(.35,1.,air.y)*air.w;
    level*=attenuation*halfWidth/span;
  }else{
    float radius=uv.z*(.82+.48*air.y);
    float span=max(radius,7.25*scale);
    v.xy+=uv.xy*span;
    v.z+=min(.13,scale*.35+.022);
    float chase=pow(.5+.5*cos(air.x*5.-fract(mode)*18.85),5.);
    level*=mix(1.,.72+.81*chase,signal)*mix(.26,1.,min(1.,radius/span));
  }
  flux=spec.rgb*level;
  gl_Position=projection*v;
}`
const fragment=String.raw`
precision highp float;
varying vec3 flux;
varying vec2 coord;
varying float line;
void main(){
  float glow;
  if(line>.5){
    float v=abs(coord.x);
    float cone=exp(-v*v*5.6);
    float core=exp(-v*v*75.);
    glow=(.086*cone+.137*core)*(1.-smoothstep(.05,1.,coord.y));
  }else{
    float r2=dot(coord,coord);
    glow=exp(-r2*7.2)*.226+exp(-r2*66.)*1.84+exp(-r2*281.)*4.14;
    glow+=.102*exp(-abs(coord.y)*60.-abs(coord.x)*4.5);
    glow*=1.-smoothstep(.6,1.,r2);
  }
  gl_FragColor=vec4(glow*flux,1.);
}`

export function guideLights(root:TransformNode,site:Gate){
  const scene=root.getScene(),engine=scene.getEngine(),pipeline=pipelineOf(scene)
  const [x,z,y,,c,s]=site
  const opticsBatch=new Batch()
  const atmosphere=new Vector4()
  const fixture=(lamp:Lamp,dx:number,dz:number,h:number,ray:boolean)=>{
    const {color,size,mode=0,at}=lamp
    const a=at[0]+dx,b=at[2]+dz
    const k=opticsBatch.p.length/3
    const p=x+a*c+b*s,q=z-a*s+b*c
    const beam=ray?1:0
    const intensity=ray?1.74:Math.min(1.1,.33+size*.074)
    for(const [i,j]of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      opticsBatch.p.push(p,y+h+at[1],q)
      opticsBatch.uv.push(i,ray?.5*(j+1):j,ray?647:Math.min(33,Math.max(1.14,size*1.79)))
      opticsBatch.axis.push(s*.953*beam,.303*beam,c*.953*beam)
      opticsBatch.spec.push(
        ((color>>16)/255)**2*intensity,(((color>>8)&255)/255)**2*intensity,
        ((color&255)/255)**2*intensity,ray?5:mode)
    }
    opticsBatch.index.push(k,k+1,k+2,k,k+2,k+3)
  }
  const material=optics(scene,'Terminal • visual approach',vertex,fragment)
  return {
    record(lamps:Lamp[],dx:number,dz:number,h:number,runway:boolean){
      for(const lamp of lamps){
        const [a,b,l]=lamp.at
        if(lamp.size<1.41||(lamp.mode??0)<0)continue
        fixture(lamp,dx,dz,h,false)
        if(runway&&lamp.mode===3&&b>12&&l>400&&Math.abs(Math.abs(a)-325.5)<.1)
          fixture(lamp,dx,dz,h,true)
      }
    },
    mount(){
      const mesh=opticsBatch.mount(root,material,'Terminal • axial lights')
      // Include the reach of the beams when only the corridor is in view.
      if(mesh)mesh.alwaysSelectAsActiveMesh=true
      return {
        update(time:number,eye:Eye,sun:number){
          if(!mesh)return
          mesh.isVisible=Math.abs(x-eye.x)<11400&&Math.abs(z-eye.z)<11400&&Math.abs(y-eye.y)<11400
          if(!mesh.isVisible)return
          const night=Math.max(0,Math.min(1,(.19-sun)/.27))
          const haze=pipeline?.frame.haze
          const km=Math.max(.05,haze?.[2]??1)
          const extinction=haze && haze[0]
            ?.001*(.068+.1*haze[1]+(3.9-2.55*Math.max(0,Math.min(1,(km-4)/16)))/km)
            :scene.fogMode?scene.fogDensity:0
          atmosphere.set(time,night,extinction,.51+night*.9)
          const pixel=2*Math.tan(.5*(scene.activeCamera?.fov??.9))/Math.max(1,engine.getRenderHeight())
          material.setVector3('eye',eye).setVector4('air',atmosphere).setFloat('pixel',pixel)
        },
        dispose(){
          mesh?.dispose(false,false)
          material.dispose()
        },
      }
    }
  }
}
