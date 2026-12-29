// Node 24. Same lookup substitute as jambLight, with the actual emitter
// writer, vehicle schedule, thermal power, direction and float upload.
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {library,root} from '../terrace/load.mjs'
const page=new URL('urban/carriageways/lighting.ts',root)
const lookup=registerHooks({
  resolve(spec,ctx,next){
    if(ctx.parentURL===page.href&&spec==='../../light/pipeline')
      return {url:'data:text/javascript,export%20const%20pipelineOf%3Ds%3D%3Es',shortCircuit:true}
    return next(spec,ctx)
  }
})
const {spill}=await import(page)
lookup.deregister()
const {EMBER}=await library('../light/embers.ts')
const {Matrix}=await import(new URL('../../node_modules/@babylonjs/core/Maths/math.vector.js',root))
const {lowBeam,rearLamp}=await library('mobility/motor/contactLight.ts')
const {coachSlot}=await library('mobility/workshop/identity.ts')
const {abs,max,min,hypot,cos,sin,PI}=Math
const issues=new Set(),check=(ok,...msg)=>{if(!ok&&issues.size<32)issues.add(msg.join(' '))}
const hazeSource=readFileSync(new URL('light/haze.ts',root),'utf8').replace(/\s/g,'')
check(hazeSource.includes('lobe=max(0.,-dot(e.axis,to/d))+.25*(1.-share)'), 'updated light law, revisit fixture')
const scene={lamps:new Set(),haze:{local:new Set()},frame:{sunward:{y:0},air:{sight_m:3000,precipitation:0}}}
const m=Matrix.Identity()
const effects=spill({getScene:()=>scene,getWorldMatrix:()=>m,onDisposeObservable:{addOnce(){}}})
const [haze]=scene.haze.local,beams=[...scene.lamps],{data}=haze
const active=new Set(),ratios=new Map()
const colour=[[.87,1.02,1.19],[3.96,.181,.042]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const response=(axis,power,eye)=>power*(max(0,dot(axis,eye))+.25*(1-hypot(...axis)))
const angles=[0,20,45,60,75]
let back=0,axial=0,front=0,flood=0,records=0,samples=0,worst=1
for(const [y,sight_m,precipitation] of [[.78,16000,0],[-.6,4700,.27],[.013,529,.44]]){
  const frame=scene.frame
  frame.sunward.y=y;frame.air={sight_m,precipitation}
  const dip=lowBeam(y,frame.air)
  for(const id of [0,1,2,3,4,5])for(const brake of [0,.31,1])for(const angle of [0,.568,-1.88,2.985]){
    for(const [grade,bank] of [[0,0],[.175,.082],[-.174,-.079]]){
      const dx=sin(angle),dz=cos(angle),pitch=1/hypot(1,grade),number=19
      const p={x:2,y:308,z:27,brake,grade,bank,dx,dz}
      const cars=[{p,id,number,range:8*8,local:true},{p,id,number:angle===0?13:angle<0?7:4,range:18*18}]
      effects.update(cars)
      check(haze.count===8,'wrong emitter count',haze.count)
      const f=[dx*pitch,grade*pitch,dz*pitch],u=[-grade*dx*pitch,pitch,-grade*dz*pitch],l=[dz,0,-dx]
      for(const [i,car] of cars.entries()){
        active.add(car.id===0||car.id===4?coachSlot(id,car.number,!car.local):id)
        for(const e of [0,1]){
          const power=e?rearLamp(brake,dip):630*dip
          const beam=beams[2*i+e]
          for(let j=0;j<3;j++)flood=max(flood,abs(beam.color[j]-colour[e][j]*power*.000057))
          check(beam.reach===(e?2.97:7.42),'beam reach')
          const prior=f.map((v,j)=>(e?-.704:.962)*v-(j===1?.117:0))
          for(const side of [0,1]){
            const offset=(4*i+2*e+side)*EMBER
            const axis=data.slice(offset+8,offset+11),cd=data[offset+3]
            records++
            for(let j=0;j<3;j++)check(abs(colour[e][j]-data[offset+4+j])<1e-6,'chroma')
            check(abs(data[offset+7]-(e?.113:.182))<1e-6,'aperture')
            if(!e){
              front=max(front,abs(cd/power-1),...axis.map((a,k)=>abs(a-prior[k])))
              continue
            }
            const share=hypot(...axis)
            check(share>.99998&&share<=1,'invalid rear axis',share)
            const axialGain=response(axis,cd,f.map(v=>-v))/response(prior,power,f.map(v=>-v))
            axial=max(axial,abs(axialGain-1))
            // The old broad lobe was visible straight through a near
            // tyre. Compare directions that actually face the driver
            // with the forward half directed into/beyond the chassis.
            for(const yaw of [0,21,57,79])for(const sign of [-1,1]){
              const t=sign*yaw*PI/180,eye=f.map((v,j)=>v*cos(t)+l[j]*sin(t))
              back=max(back,response(axis,cd,eye)/response(prior,power,eye))
            }
            for(const yaw of angles)for(const sign of [-1,1])for(const rise of [0,.075,.16,.34]){
              const t=sign*yaw*PI/180
              const eye=f.map((v,j)=>cos(rise)*(-v*cos(t)+l[j]*sin(t))+u[j]*sin(rise))
              const ratio=response(axis,cd,eye)/response(prior,power,eye)
              const band=ratios.get(yaw)??[Infinity,-Infinity]
              band[0]=min(band[0],ratio);band[1]=max(band[1],ratio)
              ratios.set(yaw,band);samples++
              if(yaw<=60)worst=min(worst,ratio)
              check(ratio>=(yaw<=60?.884:.707)&&ratio<=1.083,'exposure',grade,yaw,rise,ratio)
            }
          }
        }
      }
    }
  }
}
effects.update([])
check(!haze.count&&beams.every(beam=>!beam.reach),'lingering emitters')
effects.dispose()
check(!scene.haze.local.size&&!scene.lamps.size,'cleanup')
check(active.has(17),'coupe missing')
check(axial<.05&&back<.0001,'axis',axial,back)
check(front<1e-6&&flood<1e-7,'front or road power',front,flood)
console.log({active:[...active],records,samples,axialError:axial,maxBackwardFraction:back,
  headlampError:front,surfacePowerError:flood,nearRearMin:worst,response:Object.fromEntries(ratios),flags:issues.size})
if(issues.size){console.log([...issues]);process.exitCode=1}
