// Use the real P1 drawings at the real gate transforms. Check off-axis
// light selection against an exhaustive sweep, then leave the concourse.
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'
import {Vector3} from '../../../apps/web/node_modules/@babylonjs/core/Maths/math.vector.js'
const {commandYard}=await library('fabric/command.ts')
const {terminal}=await library('harbours/localair/terminal.ts')
const {passage}=await library('harbours/localair/passage.ts')
const {localPads,threshold}=await library('harbours/localair/locations.ts')
const {lanePools}=await library('roadlights/spill.ts')
const {Kindling,EMBER,placeEmbers,candelaOf}=await library('../light/embers.ts')
const {light}=await library('../light/lamps.ts')
const {fall}=await library('../land/curve.ts')
const script=readFileSync(new URL('urban/illuminance.ts',root),'utf8')
const source=stripTypeScriptTypes(script.slice(script.indexOf('export function sources')).replaceAll('export ',''))
const pipe={lamps:new Set(),haze:{local:new Set(),active:true,pools:true}}
const {appendSignLights}=await library('companies/spectrum.ts')
const {sources,streetLighting,nearLights}=Function('appendSignLights','Vector3','Kindling','EMBER','placeEmbers','candelaOf','pipelineOf','lanePools','fall',source+';return {sources,streetLighting,nearLights}')(appendSignLights,Vector3,Kindling,EMBER,placeEmbers,candelaOf,()=>pipe,lanePools,fall)
let trials=0,accepted=0,culled=0,legacy=0,sourcesAtNight=0
const themes=['alpine','badlands','ice']
for(const path of process.argv.slice(2)){
  const [x,z,y,,a,b,index]=JSON.parse(readFileSync(path)).capital.gate
  const theme=themes[index]
  const pads=localPads(theme)
  const wld=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,175,170,429,1])
  const stakes=new Float32Array([a,0,-b,0,0,1,0,0,b,0,a,0,x,y,z,1])
  const place=(u,h,f)=>({x:x+a*u+b*f,y:y+h,z:z-b*u+a*f})
  for(const lod of [0,1,2])for(const item of [-1,0,1,2]){
    const w=new Works(),yard=commandYard(w,theme,lod)
    if(item<0)terminal(yard,pads)
    else passage(yard,pads[item],threshold[theme],item)
    const {pos:position,idx,finish,norm:normal,tint:color}=w.g
    const portFace=new Float32Array(position.length*4/3)
    for(let i=0;i<position.length/3;i++){
      portFace[4*i+2]=finish[2*i+1]
      portFace[4*i+3]=finish[2*i]
    }
    const key='Terminal harbour '+item+'/'+lod
    const arrays={position,normal,portFace,color},mesh={name:key,getVerticesData:k=>arrays[k],getIndices:()=>idx}
    const emit=sources(mesh,w.lamps)
    if(!emit){
      console.log(theme,lod,item,'no light source')
      assert(lod===0,'No installed emitter at '+key)
      continue
    }
    const model={key,count:16,data:stakes,mesh,sources:emit}
    let done
    const survey=streetLighting({getScene(){},onDisposeObservable:{addOnce:f=>done=f},computeWorldMatrix:()=>({m:wld})})
    const tower=[...pipe.haze.local][0]
    const p=pads[Math.max(item,0)],eye=place(p.x,p.y+2,threshold[theme]+(item<0?-15:12))
    const sample=[]
    placeEmbers(emit,stakes,0,sample,{eye,radius2:327*327})
    const match=nearLights(x,z,eye,emit,stakes,0)
    legacy+=+nearLights(x,z,eye)
    assert(match&&sample.length>0,theme+'/'+key+' dropped')
    survey.survey([model],eye)
    survey.update(-.52)
    const count=tower.count
    assert(count>0&&count<=480&&count<=sample.length/EMBER,theme+'/'+key+' empty')
    sourcesAtNight+=count
    for(let j=0;j<count;j++){
       const q=j*EMBER,s=tower.data
       const wx=s[q]+wld[12],wz=s[q+2]+wld[14]
       assert(Math.hypot(s[q]-eye.x,s[q+1]+fall(Math.hypot(wx,wz))-eye.y,s[q+2]-eye.z)<327.02)
    }
    for(let j=0;j<5;j++){
      survey.survey([{...model,count:0,lightPlacements:{stakes,offsets:[0]}}],eye)
      survey.update(-.52)
      assert.equal(tower.count,count,'different bank on repeated survey')
    }
    const moved={x:eye.x-8800,y:eye.y,z:eye.z-3600}
    assert(!nearLights(x,z,moved,emit,stakes,0))
    survey.survey([model],moved);survey.update(-.52)
    assert(!tower.count&&[...pipe.lamps].every(l=>!l.reach))
    // Translation, skew, vertical scale and yaw, including matrices
    // at an offset in a larger batch.
    for(let j=0;j<40;j++){
      const i=j%2*16
      const m=new Float32Array(32),a=Math.cos(j*1.853),b=Math.sin(j*1.853)
      m.set([a,j*.002,-b,0,.056,.72,.02,0,b*.8,-.031,a*.8,0,x,y,z,1],i)
      const k=(j*613%(emit.length/EMBER))*EMBER
      const point=q=>m[i+12+q]+emit[k]*m[i+q]+emit[k+1]*m[i+4+q]+emit[k+2]*m[i+8+q]
      const u=point(0)+Math.sin(2*j)*j*19,v=point(1)+Math.cos(j)*73,r=point(2)-j*8
      const test={x:u,y:v,z:r}
      const near=nearLights(x,z,test,emit,m,i),all=[]
      placeEmbers(emit,m,i,all,{eye:test,radius2:327*327})
      assert(!all.length||near,'Dropped an in-range emitter')
      accepted+=+(!!all.length);culled+=+(!near);trials++
    }
    console.log(theme,lod,item,'fittings',emit.length/EMBER,'in range',sample.length/EMBER,'selected',count)
    done()
  }
}
const probe={from:new Vector3(0,12,0),to:new Vector3(0,12,0),radius:.4,reach:38,color:[1,1,1]}
for(const flag of [false,true,false]){
  const uniforms={}
  light({setFloat(){},setFloatArray4(k,v){uniforms[k]=[...v];return this},setFloatArray3(){}},[{...probe,shielded:flag}],new Vector3())
  assert.equal(uniforms.lampTo[3]<0,flag)
}
assert(trials>0&&culled>0&&accepted>0&&legacy===0&&sourcesAtNight>0)
console.log({trials,accepted,culled,legacy,sourcesAtNight})
