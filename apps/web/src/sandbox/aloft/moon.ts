import {Constants} from '@babylonjs/core/Engines/constants'
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import type {Scene} from '@babylonjs/core/scene'
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector'
import type {Triple} from '../simulation/schema.ts'
import type {AloftRequest,AloftResult} from './requests.ts'
import {moonAt} from './orbit.ts'
import {grain} from './tiles.ts'

// The Moon in the sky, from the same recipe as the ground on it.

const width=1024,swath=32
export const moonUniforms=['moon','moonEast','moonNorth','moonOut']
export const moonSamplers=['moonColour','moonSlope']

/** `moonLook` gives its light along a view direction, and how much of the sky it covers. */
export const moonView = /* wgsl */ `
uniform moon: vec4f;
uniform moonEast: vec3f;
uniform moonNorth: vec3f;
uniform moonOut: vec3f;
var moonColour: texture_2d<f32>;
var moonColourSampler: sampler;
var moonSlope: texture_2d<f32>;
var moonSlopeSampler: sampler;
fn moonLook(d: vec3f, toSun: vec3f, pixel: f32) -> vec4f {
  let moon = uniforms.moon;
  if (moon.w<=0. || dot(d,moon.xyz)<0.) { return vec4f(0.); }
  let size = max(moon.w,1e-6);
  let off = (d-moon.xyz)/size;
  let p = off-moon.xyz*dot(off,moon.xyz);
  let r = length(p);
  let soft = .6*pixel/size;
  if (r>1.+soft) { return vec4f(0.); }
  let edge = p*min(1.,.9999/max(r,1e-4));
  let n = edge-moon.xyz*sqrt(max(0.,1.-dot(edge,edge)));
  let q = vec3f(dot(n,uniforms.moonOut),dot(n,uniforms.moonEast),dot(n,uniforms.moonNorth));
  let uv = vec2f(atan2(q.y,q.x)/6.2831853+.5,asin(clamp(q.z,-1.,1.))/3.1415927+.5);
  let level = log2(max(1.,soft/.6*${(width / 2 / Math.PI).toFixed(1)}));
  let tone = textureSampleLevel(moonColour,moonColourSampler,uv,level).rgb;
  let lean = (textureSampleLevel(moonSlope,moonSlopeSampler,uv,level).rg-.5)*2.;
  let east = normalize(uniforms.moonEast*(q.x+1e-5)-uniforms.moonOut*q.y);
  let up = normalize(n-1.6*(east*lean.x+cross(n,east)*lean.y));
  // Backscatter keeps the full Moon bright at the rim.
  let lit = smoothstep(-.02,.1,dot(n,toSun))*pow(max(0.,dot(up,toSun)),.55);
  return vec4f(tone*tone*(1.5*lit+.012),1.)*(1.-smoothstep(1.-soft,1.+soft,r));
}
`

/** A number of 16 bits. The tiniest count as nothing. */
function half(bits:number){
 const power=bits>>10&31
 return power?(bits&0x8000?-1:1)*2**(power-15)*(1+(bits&1023)/1024):0
}

/** Maps the Moon once, on a thread of its own that ends with it.
 * `free` tells that the planet has loaded, so the Moon takes no time from a first landing. */
export function createMoon(scene:Scene,shader:ShaderMaterial,free:()=>boolean){
 const texture=(data:Uint8Array,wide:number)=>{
  const t=new RawTexture(data,wide,wide/2,Constants.TEXTUREFORMAT_RGBA,scene,wide>4,false,
   wide>4?Constants.TEXTURE_TRILINEAR_SAMPLINGMODE:Constants.TEXTURE_BILINEAR_SAMPLINGMODE)
  t.wrapU=Constants.TEXTURE_WRAP_ADDRESSMODE;t.wrapV=Constants.TEXTURE_CLAMP_ADDRESSMODE
  return t
 }
 let colour=texture(new Uint8Array(32).fill(128),4),slope=texture(new Uint8Array(32).fill(128),4)
 const show=()=>shader.setTexture('moonColour',colour).setTexture('moonSlope',slope)
 show()
 let worker:Worker|undefined,closed=false
 const place=new Vector4(),[east,north,out]=[new Vector3(),new Vector3(),new Vector3()]
 function survey(){
  const pixels=new Uint8Array(width*width/2*4),leans=new Uint8Array(pixels.length)
  let left=width/2
  const end=()=>{worker?.terminate();worker=undefined}
  worker=new Worker(new URL('./aloft.worker.ts',import.meta.url),{type:'module'})
  // Without a map it stays a plain grey ball.
  const fail=(why:string)=>{end();if(!closed)console.error('The Moon could not be mapped: '+why)}
  worker.onerror=e=>fail(e.message)
  worker.onmessage=({data}:MessageEvent<AloftResult>)=>{
   if('fault' in data)return fail(data.fault)
   const {ask,pixels:rows}=data
   if(ask.kind!=='body')return
   const view=new DataView(rows.buffer,rows.byteOffset,rows.byteLength)
   for(let i=0,to=ask.from*width*4;i<rows.length;i+=grain,to+=4){
    pixels.set(rows.subarray(i,i+3),to);pixels[to+3]=255
    for(const k of [0,1])leans[to+k]=Math.round(127.5+127.5*Math.max(-1,Math.min(1,half(view.getUint16(i+6+2*k,true)))))
    leans[to+3]=255
   }
   left-=ask.end-ask.from
   if(left)return
   end()
   const old=[colour,slope]
   colour=texture(pixels,width);slope=texture(leans,width);show()
   for(const t of old)t.dispose()
  }
  for(let y=0;y<width/2;y+=swath)worker.postMessage({kind:'body',name:'moon',width,from:y,end:y+swath} satisfies AloftRequest)
 }
 scene.onDisposeObservable.addOnce(()=>{closed=true;worker?.terminate()})
 let asked=false
 const patience=performance.now()+20_000
 /** `project` turns a direction of open space into east, up and south of the picture. */
 return (from:Triple,seconds:number,project:(v:Triple)=>Triple)=>{
  const seen=moonAt(seconds,from)
  // A ship that never rests would keep the planet loading for ever.
  if(!asked&&(free()||performance.now()>patience)){asked=true;survey()}
  place.set(...project(seen.way),seen.radius)
  const [e,n,o]=seen.axes.map(project)
  shader.setVector4('moon',place)
   .setVector3('moonEast',east.set(...e)).setVector3('moonNorth',north.set(...n)).setVector3('moonOut',out.set(...o))
 }
}
