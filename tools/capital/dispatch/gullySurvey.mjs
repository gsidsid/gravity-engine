// Hosted in Node 24 against a real district plan. Map recorded street
// cameras to the occupied local bays before choosing a detail pass.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'
const {streetPlan}=await library('projectors/plan.ts')
const {sills,paving}=await library('../urban/terraces.ts')
const {accessLots}=await library('access/routes.ts')
const {setback}=await library('../urban/pavement/survey.ts')
const {way,across}=await library('../urban/pavement/surface.ts')
const {address}=await library('../urban/chart.ts')
const {sub,dot,unit,cross}=await library('../vessel/geometry.ts')
const {abs,hypot,min,max}=Math
const fixed=(a,j=3)=>a.map(x=>+x.toFixed(j))
const source=JSON.parse(readFileSync(process.argv[2],'utf8'))
const raw=source.capital??source.site?.capital??source
const city=streetPlan(raw),masks=sills(city)
const town=city.gate[6],theme=['alpine','badlands','ice'][town]
const site=['spaceport','dustport','snowport'][town]
const cameras={
 "spaceport": [
  {
   "name": "range-avenue-terrace",
   "from": [
    -4631.356,
    361.716,
    -382.1578
   ],
   "at": [
    -4642.976580094275,
    362.776,
    -365.4868036808672
   ],
   "fov": 1.018,
   "metric": true,
   "wait": 136
  },
  {
   "name": "range-avenue-cinema",
   "from": [
    -3472.12342,
    361.65,
    2582.94615
   ],
   "at": [
    -3466.350703503078,
    364.16999999999996,
    2602.580592804576
   ],
   "fov": 1.018,
   "metric": true,
   "wait": 136
  },
  {
   "name": "range-avenue-workyard",
   "from": [
    -3594.7628,
    337.65,
    940.79574
   ],
   "at": [
    -3597.167686493648,
    339.92999999999995,
    961.9500899298057
   ],
   "fov": 1.018,
   "metric": true,
   "wait": 136
  },
  {
   "name": "range-avenue-main",
   "from": [
    -2914.8545362,
    505.661,
    3180.0262104
   ],
   "at": [
    -2940.32303691,
    506.822,
    3184.05998779
   ],
   "fov": 1.04,
   "metric": true,
   "wait": 166
  },
  {
   "name": "range-avenue-restaurant",
   "from": [
    -3023.47536,
    505.65,
    3211.06966
   ],
   "at": [
    -3023.9126665883555,
    506.90999999999997,
    3231.900271199573
   ],
   "fov": 1.018,
   "metric": true,
   "wait": 136
  }
 ],
 "snowport": [
  {
   "name": "frost-avenue-counter",
   "from": [
    -1603.0367,
    481.65,
    -3859.35131
   ],
   "at": [
    -1587.5633312765897,
    481.46999999999997,
    -3872.023123617213
   ],
   "fov": 1.014,
   "metric": true,
   "wait": 136
  },
  {
   "name": "frost-avenue-gallery",
   "from": [
    -3699.38343,
    361.65,
    2319.93
   ],
   "at": [
    -3696.314010532051,
    362.95,
    2300.16693687381
   ],
   "fov": 1.135,
   "metric": true,
   "wait": 136
  }
 ],
 "dustport": [
  {
   "name": "copper-avenue-counter",
   "from": [
    3852.2642,
    481.65,
    -3517.98708
   ],
   "at": [
    3869.5717810437545,
    481.46999999999997,
    -3528.0094369290796
   ],
   "fov": 1.014,
   "metric": true,
   "wait": 136
  },
  {
   "name": "copper-avenue-kiln",
   "from": [
    7518.98442,
    361.65,
    -4134.6136
   ],
   "at": [
    7501.419458756844,
    360.72999999999996,
    -4125.049493323137
   ],
   "fov": 1.14,
   "metric": true,
   "wait": 136
  },
  {
   "name": "copper-avenue-gallery",
   "from": [
    1662.72785,
    385.65,
    5209.8341
   ],
   "at": [
    1643.4440266884387,
    386.95,
    5215.138264259192
   ],
   "fov": 1.135,
   "metric": true,
   "wait": 136
  },
  {
   "name": "copper-avenue-arches",
   "from": [
    7507.1206589,
    361.661,
    -4138.3591473
   ],
   "at": [
    7489.956833720001,
    362.822,
    -4129.804945039999
   ],
   "fov": 1.04,
   "metric": true,
   "wait": 166
  }
 ]
}[site]
const wards=new Set(),targets=[]
function frame(i){
  const w=city.wards[i],[x,z,u,v,y,,c,s]=w
  const pose=(a,b,d)=>[x+a*c+d*s,y+b,z-a*s+d*c]
  const local=([a,b,d])=>[(a-x)*c-(d-z)*s,b-y,(a-x)*s+(d-z)*c]
  const lots=accessLots(raw,w),{street,cross}=setback(lots)
  const openings=lots.flatMap(l=>l.paths??[]).filter(q=>q.kind==='drive')
  return {i,w,u,v,y,mask:masks[i],lots,street,cross,openings,pose,local}
}
function survey(v){
  const {name,from,at,fov}=v
  const best=city.wards.map(([x,z,u,v,y,,c,s],i)=>{
    const a=(from[0]-x)*c-(from[2]-z)*s,b=(from[0]-x)*s+(from[2]-z)*c
    return {i,d:hypot(max(0,abs(a)-u),max(0,abs(b)-v),from[1]-1.65-y)}
  }).sort((a,b)=>a.d-b.d)[0]
  assert(best?.d<.1,'no ward '+name)
  const {i,w,u,v:depth,y,mask,lots,street,cross:walk,openings,pose,local}=frame(best.i)
  wards.add(i)
  const eye=local(from),dir=unit(sub(local(at),eye))
  const right=unit(cross(dir,[0,1,0])),up=cross(right,dir)
  const point=(px,py)=>{
    const f=382.5/Math.tan(fov/2)
    const ray=dir.map((n,j)=>n+right[j]*(px-680)/f+up[j]*(382.5-py)/f)
    const p=eye.map((n,j)=>n-ray[j]*eye[1]/ray[1])
    return fixed([p[0],p[2]],2)
  }
  const marks=[point(155,717),point(668,707),point(1240,706),point(1121,616)]
  const close=[]
  for(let j=w[8];j<w[8]+w[9];j++){
    const [x,z,h,k,,f,b,t]=address(city,j)
    const near=hypot(max(0,abs(eye[0]-x)-(t%2?k:h)),max(0,abs(eye[2]-z)-(t%2?h:k)))
    close.push({j,f,b,t,bounds:fixed([x,z,h,k],2),near:+near.toFixed(2)})
  }
  close.sort((a,b)=>a.near-b.near)
  const drives=openings.map(o=>[o.source,...fixed(o.steps.flat()),o.half])
  console.log(name,JSON.stringify({i,u,v:depth,y,use:w[10],mask,street,cross:walk,
    eye:fixed(eye),dir:fixed(dir),marks,closest:close.slice(0,2),drives}))
  targets.push({i,name,camera:v,marks})
}
for(const camera of cameras)survey(camera)
