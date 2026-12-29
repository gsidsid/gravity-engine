import {bakeShell,shellMesh} from '../vessel/upload'
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import {Texture} from '@babylonjs/core/Materials/Textures/texture'
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import { surfaceMaterial } from '../../gpu/surfaces.ts'
import { warmPortMaterial } from '../light/portOpening.ts'
import {TransformNode} from '@babylonjs/core/Meshes/transformNode'
import {Mesh} from '@babylonjs/core/Meshes/mesh'
import type {Scene} from '@babylonjs/core/scene'
import {Vector3,Quaternion,Vector4} from '@babylonjs/core/Maths/math.vector'
import type {Motion} from '../port/fabrication'
import {airborne,type AirLane} from '../simulation/aviation'
import type {Theme} from '../simulation/worlds'
import {supportCraft} from './supportCraft'
import {liftCraft} from './liftCraft'
import {pipelineOf,type Pipeline} from '../light/pipeline'
import type {Built,Slices} from './slices'
import {coarsen,gather} from '../light/coarse'
import {substances} from '../light/substance'
import {craft as lit,craftAttributes,craftPaint,craftSamplers,craftUniforms,dress,stencils,plates} from '../light/craft'

// The same bent normals, cavity visibility and single-bounce transfer
// baked for the player's hull also shade the fleet. No high-resolution
// capture or duplicate cockpit pass for a craft a kilometre away.
const vertexSource=`
 precision highp float;
 attribute vec3 position,normal,bent,transfer;
 attribute vec2 uv,uv2;
 attribute vec4 color;
 uniform mat4 worldViewProjection,world;
 varying vec3 n,bounce,pos,focus,local,bodyNormal;
 varying vec4 finish,base;
 void main(){
    n=normalize(mat3(world)*normal);
    focus=normalize(mat3(world)*bent);
    bounce=transfer;
    pos=(world*vec4(position,1.)).xyz;
    local=position;bodyNormal=normal;
    finish=vec4(uv,uv2);
    base=color;
    gl_Position=worldViewProjection*vec4(position,1.);
 }
`
const fragmentSource=`
 precision highp float;
 varying vec3 n,bounce,pos,focus,local,bodyNormal;
 varying vec4 finish,base;
 uniform vec3 eye,sun,haze,daylight;
 uniform float density,seconds,cloud,serial,liveProbe;
 uniform sampler2D badges;
 #ifdef REFLECTION_FIELD
 uniform highp samplerCube field;
 #endif
 float hash(vec3 p){
    vec3 q=fract(p*.1031);q+=dot(q,q.yzx+31.32);
    return fract((q.x+q.y)*q.z);
 }
 float noise3(vec3 p){
    vec3 q=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(mix(hash(q),hash(q+vec3(1,0,0)),f.x),
                   mix(hash(q+vec3(0,1,0)),hash(q+vec3(1,1,0)),f.x),f.y),
               mix(mix(hash(q+vec3(0,0,1)),hash(q+vec3(1,0,1)),f.x),
                   mix(hash(q+vec3(0,1,1)),hash(q+1.),f.x),f.y),f.z);
 }
 vec3 compressor(vec2 uv){
    float radius=length(uv);
    float theta=atan(uv.y,uv.x);
    float stator=theta*1.432+radius*.716;
    float fin=abs(fract(stator+.5)-.5);
    float frame=1.-smoothstep(.015,.046,fin);
    float motion=fract((theta-.37*radius+seconds*10.544)*3.342);
    float scroll=sin(theta*3.-radius*3.22+seconds*14.);
    float blade=.073+.063*motion+.035*scroll;
    float center=smoothstep(.196,.34,radius);
    float ring=1.-smoothstep(.728,1.,radius);
    float glow=exp(-pow(abs(radius-.801)*95.,2.));
    return (mix(vec3(.29,.34,.38)*blade,vec3(.106,.14,.15)*(.57+fin),frame)*center*ring+
            vec3(.017,.086,.161)*glow);
 }
 void main(){
    vec3 v=normalize(eye-pos),N=normalize(n),B=normalize(focus);
    vec3 r=reflect(-v,N),toward=normalize(v+sun);
    float nv=max(0.,dot(N,v));
    float fres=pow(1.-min(nv,1.),5.);
    float rough=finish.z,kind=finish.w,ao=base.a;
    vec3 paint=base.rgb;
    float aa=length(fwidth(local));
    float details=1.-smoothstep(.19,1.1,aa);
    // Recessed joints and corrosion around the rim of the actual panel.
    if(finish.x< -1.5){
       vec2 p=vec2(-finish.x-2.,finish.y);
       vec2 mm=min(p,1.-p)/max(fwidth(p),vec2(.0001));
       float seam=min(mm.x,mm.y);
       float edge=1.-smoothstep(.22,.69,seam);
       float trim=smoothstep(.36,1.16,seam)-smoothstep(1.19,1.85,seam);
       paint*=1.+details*(.095*trim-.263*edge);
       rough+=.224*edge;
    }
    if(kind>9.5){
       vec2 identity=vec2(finish.x,(serial+finish.y)/12.);
       vec4 code=texture2D(badges,identity);
       paint=mix(paint,code.rgb,code.a*(.73+.19*ao));
       rough+=.12*code.a;
    }
    // Die-cast service skins. Choose the coordinates from the actual
    // normal so rolled shoulders, intakes and side hatches share scale.
    vec3 axis=abs(bodyNormal);
    vec2 st=axis.y>max(axis.x,axis.z)?local.xz:axis.x>axis.z?local.zy:local.xy;
    if(details>.001&&(kind<1.5||kind>9.5)){
       vec2 grain=st*vec2(.716,1.64);
       grain.x+=floor(grain.y+.34)*.378;
       vec2 cell=floor(grain+vec2(.13,.34));
       vec2 q=fract(grain+vec2(.13,.34))-.5;
       float panel=hash(vec3(cell,serial+.37));
       vec2 edge=(.5-abs(q))*vec2(1.39,.61);
       float d=min(edge.x,edge.y);
       float joint=1.-smoothstep(.003,.014+aa*.43,d);
       float rim=smoothstep(.006,.013,d)-smoothstep(.013,.027+aa*.27,d);
       float stud=length(edge-vec2(.052,.049));
       float rivet=1.-smoothstep(.012,.016+aa*.19,stud);
       float gleam=1.-smoothstep(.002,.009+aa*.18,stud);
       float wing=step(.267,panel);
       float gate=1.-smoothstep(.015,.132,aa);
       float chute=(1.-smoothstep(.044,.057,abs(q.x+.34)))*(1.-smoothstep(.206,.24,abs(q.y)));
       float vane=1.-smoothstep(.08,.24,abs(fract(q.y*24.)-.5));
       float darken=step(.818,panel)*chute*(.26+.41*vane);
       float scale=(kind>9.5?.22:1.)*details;
       float nicks=noise3(17.*local+serial);
       float wear=smoothstep(.537,.778,nicks)*rim;
       paint*=1.+scale*(.109*(panel-.5)+gate*(wing*(.157*rim-.41*joint)-.686*rivet+.37*gleam-darken));
       paint=mix(paint,vec3(.637,.614,.578),wear*gate*scale*.531);
       rough+=scale*(.136*joint-.119*wear+.102*rivet);
    }
    float fleck=hash(floor(local*97.));
    float oil=noise3(local*vec3(.479,7.68,2.31)+.719*serial);
    float erosion=.46*noise3(local*vec3(.62,1.884,1.827))+.54*oil;
    float dust=smoothstep(.41,.904,erosion+.212*(1.-ao));
    paint*=1.+details*(.068*(fleck-.5)+.173*(oil-.5)-.176*dust);
    paint=mix(paint,haze*.532,details*dust*.159);
    rough+=dust*.163;
    rough=clamp(rough+details*.22*(fleck-.5),.11,.96);
    float metal=kind<1.?kind:0.;
    float glass=step(2.9,kind)*(1.-step(3.8,kind));
    float diffuse=max(0.,dot(N,sun));
    float hemi=.5+.5*B.y;
    float shine=pow(max(0.,dot(N,toward)),mix(190.,8.,rough*rough));
    float overcast=1.-.56*cloud;
    vec3 sky=mix(haze*.64+.18,vec3(.259,.404,.522),smoothstep(.02,.52,r.y));
    vec3 reflected=mix(haze*.32,sky,smoothstep(-.25,.12,r.y));
    #ifdef REFLECTION_FIELD
    vec3 reflection=textureLod(field,r*vec3(1.,-1.,-1.),rough*4.87).rgb;
    reflected=mix(reflected,reflection,liveProbe*(.947-.22*rough));
    #endif
    float grazing=.022+.49*metal+.32*glass+.241*fres;
    vec3 indirect=pow(haze,vec3(2.2))*(.246+.31*hemi)+.124*hemi+.21*bounce;
    vec3 c=paint*paint*(indirect+daylight*diffuse*overcast*1.158)*(.18+.82*ao);
    c+=reflected*reflected*grazing*ao*(1.-.49*rough);
    c+=shine*daylight*(grazing+.154)*overcast*ao*(1.-rough)*2.65;
    c+=daylight*fres*(.021+.09*diffuse)*ao;
    c+=daylight*pow(max(0.,dot(r,sun)),33./max(.072,rough*rough))*(.311+grazing)*ao*overcast;
    vec3 surface=sqrt(max(vec3(0.),c));
    if(kind>8.5&&kind<9.5)surface=sqrt(compressor(finish.xy));
    if(kind>=3.88&&kind<8.5){
       float flash=pow(max(0.,cos(seconds*4.72)),36.);
       float lamp=(kind>7.5)?1.63+.19*sin(seconds*62.8+local.z):
          kind>6.5?.22+3.31*flash:kind>5.5?.76+1.54*flash:1.16;
       surface=paint*lamp;
    }
    float path=length(eye-pos)*density;
    gl_FragColor=vec4(mix(haze,surface,exp(-path*path)),1.);
 }
`

function registrations(scene:Scene,theme:Theme,lanes:AirLane[]){
 const canvas=document.createElement('canvas')
 canvas.width=384;canvas.height=12*128
 const c=canvas.getContext('2d',{willReadFrequently:true})!
 const letters=theme==='ice'?'FR':theme==='badlands'?'CP':'RG'
 lanes.slice(0,12).forEach(({seed,fleet},i)=>{
    const code=String((seed>>>0)%8192).padStart(4,'0')
    const color=theme==='ice'?'#bd4d20':theme==='badlands'?'#f1ac50':'#88c3cb'
    c.save()
    c.translate(0,i*128)
    c.fillStyle='#161f26';c.fillRect(7,12,371,104)
    c.fillStyle=color
    c.fillRect(8,11,8,106)
    for(let j=0;j<3;j++){
       c.save();c.translate(55+j*24,51);c.rotate(.38)
       c.fillRect(-6,-32,11,53-j*8);c.restore()
    }
    c.fillStyle='#cbcbb6'
    c.font='bold 54px monospace'
    c.fillText(letters+' '+code,129,66,229)
    c.fillStyle=color;c.fillRect(37,74,319,2)
    c.font='bold 22px monospace'
    c.fillText(fleet==='lighter'?'HEAVY LIFT':fleet==='ferry'?'REGIONAL':'SURVEY',37,103)
    c.fillStyle='#929585'
    for(let j=0;j<54;j++)c.fillRect(198+j*3,85,1+((seed>>j)&1),17)
    c.restore()
 })
 const data=c.getImageData(0,0,canvas.width,canvas.height)
 const map=RawTexture.CreateRGBATexture(new Uint8Array(data.data.buffer),canvas.width,canvas.height,scene,true,false)
 map.name='Fleet • registry stencils'
 map.wrapU=map.wrapV=Texture.CLAMP_ADDRESSMODE
 map.anisotropicFilteringLevel=4
 return map
}

export type Flying = Motion & {lane:AirLane, scale:number}
const scaleOf=(lane:AirLane)=>(lane.fleet==='lighter'?1.98:lane.fleet==='tender'?1.31:1.79)*(.89+.17*((lane.seed>>>0)%31)/30)
const issueOf=(lane:AirLane,i:number)=>(Math.abs(lane.seed)+i)%3
// Local X is the nose. Bank around the pitched longitudinal axis.
const bank=Quaternion.Identity()
function fly(node:TransformNode,lane:AirLane,seconds:number,base:number){
 const q=airborne(lane,seconds)
 node.position.set(q.x,q.y-base,q.z)
 Quaternion.RotationYawPitchRollToRef(q.yaw,0,q.pitch,node.rotationQuaternion!)
 Quaternion.RotationYawPitchRollToRef(0,q.roll,0,bank)
 node.rotationQuaternion!.multiplyInPlace(bank)
}
const routeOf=(lane:AirLane,scale:number,base:number):Flying=>Object.assign(((seconds:number)=>{
 const q=airborne(lane,seconds)
 return [q.x,q.y-base,q.z,1+q.yaw*2/Math.PI]
}) as Motion,{lane,scale})

/** A lighter model with cells of the given size, in the craft's own units. */
function reduced(mesh:Mesh,cell:number){
 const position=mesh.getVerticesData('position')!,normal=mesh.getVerticesData('normal')!
 const color=mesh.getVerticesData('color')!,finish=mesh.getVerticesData('uv2')!
 const {index,source}=coarsen(position,normal,mesh.getIndices()!,cell,i=>
   Math.round(finish[i*2+1]*500)*4096+Math.round(color[i*4]*15)*256+Math.round(color[i*4+1]*15)*16+Math.round(color[i*4+2]*15))
 const far=new Mesh(mesh.name+' • '+cell,mesh.getScene())
 for(const [kind,size] of [['position',3],['normal',3],['uv',2],['uv2',2],['color',4],['bent',3]] as const){
   const data=mesh.getVerticesData(kind)
   if(!data)continue
   const kept=gather(data,size,source)
   // Merged corners no longer mark the edge of a panel.
   if(kind==='uv')kept.fill(-1)
   far.setVerticesData(kind,kept,false,size)
 }
 far.setIndices(index)
 return far
}
// Cell size of each model, and the height on screen in pixels that needs it.
// The first two are built, the others are reduced from the second.
const steps=[[0,250],[0,75],[.45,24],[1.1,0]] as const

/** Craft for the light stage: a livery and a history each, four levels of
 * detail, shadows for the rays, and a place of their own in its memory. */
function* litTraffic(scene:Scene,root:TransformNode,theme:Theme,lanes:AirLane[],base:number,pipeline:Pipeline){
 const {grain,finish}=substances(scene),labels=stencils(scene,theme,lanes)
 const paint=new ShaderMaterial('Port • lift craft',scene,lit,{
   attributes:craftAttributes,samplers:[...craftSamplers],uniforms:craftUniforms,
 })
 surfaceMaterial(paint,'solid')
 warmPortMaterial(paint)
 paint.setTexture('inkMap',labels.map).setTexture('inkFar',labels.small)
   .setVector4('inkGrid',Vector4.FromArray(labels.grid)).setVector4('inkPlace',Vector4.FromArray(labels.place))
 paint.setTexture('grainMap',grain).setTexture('finishMap',finish)
 paint.setFloat('rows',Math.max(1,lanes.length))
 const models=new Map<string,Mesh[]>()
 const model=function*(lane:AirLane,issue:number):Slices<Mesh[]>{
   // Only the heavy lifter carries different loads.
   if(lane.fleet!=='lighter')issue=0
   const key=lane.fleet+issue
   let set=models.get(key)
   if(!set){
     // Both bakes run on other threads while the page draws.
     const shells=[]
     for(const fine of [true,false]){
       const shell=yield* liftCraft(lane.fleet,issue,fine)
       bakeShell(shell,true)
       shells.push(shell)
       yield
     }
     set=[]
     for(const [i,shell] of shells.entries()){
       const mesh=yield* shellMesh(shell,'Port • '+key+(i?' light':''),root,scene,paint,true)
       mesh.setEnabled(false)
       set.push(mesh)
       yield
     }
     for(const [cell] of steps.slice(2)){
       const mesh=reduced(set[1],cell)
       mesh.setEnabled(false)
       set.push(mesh)
       yield
     }
     models.set(key,set)
   }
   return set
 }

 const build=function*(lane:AirLane,i:number){
   const scale=scaleOf(lane),look=dress(theme,lane.fleet,lane.seed,i),body=pipeline.motion.claim()
   const node=new TransformNode('Port • '+lane.fleet+' '+i,scene)
   node.parent=root;node.scaling.setAll(scale);node.rotationQuaternion=Quaternion.Identity()
   const levels=(yield* model(lane,issueOf(lane,i))).map((source,j)=>{
     const mesh=source.clone(node.name+' • '+j,node,true)
     mesh.material=paint
     mesh.metadata={registration:i,skipRadiance:true}
     mesh.isPickable=false
     mesh.setEnabled(false)
     return mesh
   })
   const pose=new Float32Array(16)
   const drop=pipeline.web.follow(levels[2],pose,()=>1,craftPaint(levels[2],look))
   return {node,lane,levels,look,body,scale,pose,drop,track:routeOf(lane,scale,base)}
 }
 const craft:Built<typeof build>[]=[]
 for(const [i,lane] of lanes.entries()){craft.push(yield* build(lane,i));yield}
 paint.onBindObservable.add(mesh=>{
   const effect=paint.getEffect(),i:number=mesh?.metadata?.registration??0,{look,lane,scale,body}=craft[i]
   effect?.setFloat('serial',i).setFloat('size',scale).setFloat('body',body)
     .setFloat3('plate',...plates[lane.fleet]).setFloat4('wear',...look.wear).setFloatArray3('coats',look.coats).setFloatArray3('fans',look.fans)
 })
 return {
   routes:craft.map(c=>c.track),
   update(seconds:number,_sun:Vector3,_haze:readonly [number,number,number],_density:number,_cloud:number){
     const camera=scene.activeCamera
     if(!camera)return
     paint.setFloat('seconds',seconds%3600)
     const focal=camera.getProjectionMatrix().m[5]*scene.getEngine().getRenderHeight()*.5
     for(const c of craft){
       fly(c.node,c.lane,seconds,base)
       const world=c.node.computeWorldMatrix(true)
       c.node._localMatrix.copyToArray(c.pose)
       pipeline.motion.move(c.body,world)
       const pixels=10*c.scale*focal/Math.max(1,Vector3.Distance(camera.globalPosition,c.node.absolutePosition))
       const level=steps.findIndex(([,least])=>pixels>=least)
       c.levels.forEach((mesh,j)=>mesh.setEnabled(j===level))
     }
   },
   dispose(){
     for(const c of craft){c.drop();pipeline.motion.release(c.body);c.node.dispose(false,false)}
     for(const set of models.values())for(const mesh of set)mesh.dispose(false,false)
     paint.dispose();labels.map.dispose();labels.small.dispose()
   }
 }
}

/** Built in pieces. */
export function* airTraffic(scene:Scene,root:TransformNode,theme:Theme,lanes:AirLane[],base:number){
 const pipeline=pipelineOf(scene)
 if(pipeline)return yield* litTraffic(scene,root,theme,lanes,base,pipeline)
 const meshTypes=new Map<string,Mesh>(), fog=new Vector3()
 const paint=new ShaderMaterial('Port • lift craft',scene,{vertexSource,fragmentSource},{
    attributes:['position','normal','color','uv','uv2','bent','transfer'],
    samplers:['badges','field'],
    uniforms:['world','worldViewProjection','eye','sun','daylight','haze','seconds','density','cloud','serial','liveProbe'],
 })
 const labels=registrations(scene,theme,lanes)
 paint.setTexture('badges',labels)
 paint.onBindObservable.add(mesh=>paint.getEffect()?.setFloat('serial',mesh?.metadata?.registration??0))
 let bound=false
 if(theme==='ice')paint.setVector3('daylight',new Vector3(1,.965,.912))
 else if(theme==='badlands')paint.setVector3('daylight',new Vector3(1,.759,.481))
 else paint.setVector3('daylight',new Vector3(1,.856,.664))
 const craft:{mesh:Mesh;lane:AirLane;track:Flying}[]=[]
 for(const [i,lane] of lanes.entries()){
    const scale=scaleOf(lane),issue=issueOf(lane,i)
    const key=lane.fleet+issue
    const name='Port • '+lane.fleet+' '+i
    let mesh=meshTypes.get(key)?.clone(name,root,true)
    if(!mesh){
       mesh=yield* shellMesh(supportCraft(lane.fleet,theme,issue),name,root,scene,paint,true)
       meshTypes.set(key,mesh)
    }
    mesh.metadata={registration:i,skipRadiance:true}
    mesh.scaling.setAll(scale)
    mesh.rotationQuaternion=Quaternion.Identity()
    mesh.isPickable=false
    craft.push({mesh,lane,track:routeOf(lane,scale,base)})
    yield
 }
 return {
   routes:craft.map(c=>c.track),
   update(seconds:number,sun:Vector3,haze:readonly [number,number,number],density:number,cloud:number){
      const eye=scene.activeCamera?.globalPosition
      if(!eye)return
      const map=scene.metadata?.gravityRadiance
      if(!bound&&map?.isCube&&map.isReady()){
         paint.setTexture('field',map)
         paint.setDefine('REFLECTION_FIELD',true)
         bound=true
      }
      paint.setFloat('liveProbe',Number(bound&&scene.metadata?.gravityRadianceTarget==='vessel'))
      paint.setVector3('eye',eye).setVector3('sun',sun)
      paint.setVector3('haze',fog.set(...haze))
      paint.setFloat('density',density).setFloat('cloud',cloud).setFloat('seconds',seconds%3600)
      for(const {mesh,lane} of craft)fly(mesh,lane,seconds,base)
   },
   dispose(){
     for(const {mesh} of craft)mesh.dispose(false,false)
     paint.dispose()
     labels.dispose()
   }
 }
}
