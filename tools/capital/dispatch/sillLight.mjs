// Hosted Node 24. Real Works drawings, pane tags, room lights, survey and
// lane pools. Only Babylon scene state and GPU buffer upload are replaced.
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {strict as assert} from 'node:assert'
import {Works,library,root} from '../terrace/load.mjs'
const {lanePools}=await library('roadlights/spill.ts')
const {Kindling,EMBER,placeEmbers,candelaOf}=await library('../light/embers.ts')
const {facesOf,roomLights}=await library('../light/rooms.ts')
const {shopfronts}=await library('nightfall/shopfront.ts')
const {addressModel}=await library('../urban/models.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {services}=await library('streetside/services.ts')
const {appendSignLights}=await library('companies/spectrum.ts')
const {Vector3}=await import('../../../apps/web/node_modules/@babylonjs/core/Maths/math.vector.js')
const read=name=>readFileSync(new URL(name,root),'utf8')
const script=read('urban/illuminance.ts'),glass=read('light/glass.ts')
const body=source=>stripTypeScriptTypes(source.replaceAll('export ',''))
const glaze=Function('facesOf',body(glass.slice(glass.indexOf('const known ='),glass.indexOf('/** All lit windows')))+';return glaze')(facesOf)
const pipe={lamps:new Set(),haze:{local:new Set(),active:true,pools:true}}
const fall=x=>x*x/12742000
const source=body(script.slice(script.indexOf('export function sources')))
const {sources,streetLighting,nearLights}=Function('appendSignLights','Vector3','Kindling','EMBER','placeEmbers','candelaOf','pipelineOf','lanePools','fall',
  source+';return {sources,streetLighting,nearLights}')(appendSignLights,Vector3,Kindling,EMBER,placeEmbers,candelaOf,()=>pipe,lanePools,fall)
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const pose=(x=0,y=0,z=0,angle=0,w=1,h=1,d=1)=>{
  const c=Math.cos(angle),s=Math.sin(angle)
  return Float32Array.of(c*w,0,-s*w,0, 0,h,0,0, s*d,0,c*d,0, x,y,z,1)
}
const near=(a,b,msg,eps=.00055)=>assert.ok(Math.abs(a-b)<eps,msg+' '+a+' v '+b)
const table=slot=>Array.from({length:slot.count},(_,i)=>Array.from(slot.data.slice(i*EMBER,(i+1)*EMBER)))
const direct=()=>Array.from(pipe.lamps,l=>[...l.from.asArray(),...l.to.asArray(),l.radius,l.reach,...l.color,!!l.shielded])
function meshOf(w,name){
  const {g}=w,position=Float32Array.from(g.pos),uv=Float32Array.from(g.uv)
  const portFace=new Float32Array(position.length/3*4)
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x)
  for(let i=0;i<position.length/3;i++){
    portFace[4*i+2]=g.finish[2*i+1];portFace[4*i+3]=g.finish[2*i]
    for(let j=0;j<3;j++){
      lo[j]=Math.min(lo[j],position[i*3+j]);hi[j]=Math.max(hi[j],position[i*3+j])
    }
  }
  const data={position,portFace,normal:g.norm,color:g.tint,uv}
  const center=new Vector3(...lo.map((x,i)=>(x+hi[i])*.5))
  const extendSize=new Vector3(...lo.map((x,i)=>(hi[i]-x)*.5))
  return {name:'Urban • '+name,getVerticesData:k=>data[k],getIndices:()=>g.idx,
    getBoundingInfo:()=>({boundingBox:{center,extendSize}}),setVerticesData(k,a){data[k]=a}}
}
function fixture(w,name,sills){
  const mesh=meshOf(w,name)
  return {mesh,data:pose(),count:16,sources:sources(mesh,w.lamps,sills)}
}
let reads=0
const sills=shopfronts(mesh=>{reads++;return glaze(mesh)})
let m=pose(),close
const road=streetLighting({getScene(){},onDisposeObservable:{addOnce:f=>close=f},computeWorldMatrix:()=>({m})},sills)
const [slot]=pipe.haze.local
const draw=(sun=-.22)=>{road.update(sun);return table(slot)}
const survey=(models,eye,sun=-.22)=>{road.survey(models,eye);return draw(sun)}
const aperture=(theme,x=0,y=.46,H=3.2)=>{
  const w=new Works(),t=buildingWorks(w,theme).g
  t.face([[x-8,y,2],[x+8,y,2],[x+8,y+H,2],[x-8,y+H,2]],[0x526463,.4,71],[0,0,1])
  return fixture(w,'display',sills)
}
// Evaluate the light/haze pool receiver at full night adaptation, before
// material response, including the emitter radius and finite cut-off.
function lux(row,x,y,z){
  const dx=x-row[0],dy=y-row[1],dz=z-row[2],d2=dx*dx+dy*dy+dz*dz
  const p=row[3]*(24/17900)*24**.7*1.16,reach=Math.min(Math.sqrt(p/.12),90)
  if(d2>=reach*reach)return 0
  const lobe=Math.max(0,(dx*row[8]+dy*row[9]+dz*row[10])/Math.sqrt(d2))
    +.25*(1-Math.hypot(...row.slice(8,11)))
  return p*lobe*(1-d2*d2/reach**4)**2/(d2+row[7]**2+.3)
}
const eye={x:0,y:1.68,z:8}
let checks=0
for(const theme of themes){
  const front=aperture(theme),tall=aperture(theme,0,.46,5.92)
  assert.ok(front.sources&&front.sources.length===0,'display-only bank')
  assert.equal(aperture(theme,0,11).sources,undefined,'upper office strip must stay off')
  const shifted=aperture(theme,1700)
  assert.ok(nearLights(-1700,0,eye,shifted.sources,pose(-1700,0,0)),'outlying origin')
  assert.equal(nearLights(800,0,eye,shifted.sources,pose(800,0,0)),false)
  let open=0,dark=0,received=0,peak=0,back=0,count=0
  const seedOffset=(x,y,z)=>(((Math.floor(x+.5)%211+211)%211)*13+
    ((Math.floor(Math.fround(y+z)+.5)%199+199)%199)*29)%401
  for(const model of [front,tall])for(let j=0;j<32;j++){
    const [face]=glaze(model.mesh)
    assert.ok(face?.shop)
    const q=pose(j*49.3-715.325,(j%5)*.5-1,224.128-19.18*j,j*Math.PI/8, .75+(j%5)*.17,1,.96)
    const [x,y,z]=q.slice(12,15),a=Math.hypot(q[0],q[2]),nx=-q[2]/a,nz=q[0]/a
    const obs={x:x+7*nx,y:y+1.64,z:z+7*nz}
    const base=face.corner.map((p,k)=>q[k+12]+face.corner[0]*q[k]+face.corner[1]*q[k+4]+face.corner[2]*q[k+8])
    const wall={...face,corner:base,across:[q[0]*16,0,q[2]*16]}
    const rise=face.up[1]/Math.max(1,Math.round(face.up[1]/3.6))
    const expected=roomLights(wall,seedOffset(x,y,z)).filter(l=>l.at[1]<base[1]+rise)
    model.data=q
    model.lightPlacements=j%2?{stakes:q,offsets:[0]}:undefined
    const lit=survey([model],obs)
    const parts=expected.reduce((n,l)=>n+(l.area/(rise*(rise>2.6?.8:.9))>5.5?2:1),0)
    assert.equal(lit.length,parts,'placed seed/yaw/scale '+j)
    count+=lit.length
    if(lit.length)open++
    else dark++
    for(const row of lit){
      const [X,Y,Z,cd,r,g,b,radius]=row
      assert.ok(cd>0&&cd<=3500&&radius>=.32-.00001&&row[11]===0)
      near(row[8],nx,'axis x');near(row[9],0,'axis y');near(row[10],nz,'axis z')
      near((X-base[0])*nx+(Z-base[2])*nz,.105,'front glass clearance')
      near(Y-base[1]+fall(1)*(X*X+Z*Z),.5*rise,'first storey only')
      near(.2126*r+.7152*g+.0722*b,1,'luminance')
      assert.ok(expected.some(l=>Math.abs(r/b-l.color[0]/l.color[2])<.0001&&
        Math.hypot(l.at[0]-X,l.at[2]-Z)<l.area/(rise*.8)*.34+.14),'wrong tint/room')
      const glow=lux(row,X+nx*2,y,Z+nz*2)
      received+=glow;peak=Math.max(peak,glow)
      back=Math.max(back,Math.abs(lux(row,X-nx*2,y,Z-nz*2)))
    }
    assert.deepEqual(draw(.23),[],'daylight cutoff')
    const half=draw(.018-.137/2)
    assert.equal(half.length,lit.length)
    half.forEach((r,i)=>near(r[3]*2,lit[i][3],'twilight ramp'))
    assert.deepEqual(draw(),lit,'steady night')
    assert.equal(survey([model],{x:x-10*nx,y:y+2,z:z-10*nz}).length,0,'rear room survey')
    assert.equal(survey([model],{x:x+120*nx,y:y+2,z:z+120*nz}).length,0,'far room survey')
    checks++
  }
  assert.ok(received>0&&back<.0001&&open>0&&dark>0,'light or occupancy regression')
  console.log(theme,'tracked',count,'samples',open,'lit and',dark,'shut openings, mean / peak / reverse',
    (received/count).toFixed(4),peak.toFixed(4),back.toExponential(2))
  const glass=[]
  for(const lod of [1,2]){
    const w=new Works()
    addressModel(w,theme,45,0,lod)
    const market=fixture(w,'gallery 45',sills)
    assert.ok(market.sources&&sills.lookup(market.sources),'gallery intake '+theme+'/'+lod)
    const displays=glaze(market.mesh).filter(f=>f.shop&&f.across[0]>24&&Math.abs(f.corner[2]-26.34)<.14)
    assert.equal(displays.length,2,'gallery count')
    const obs={x:0,y:1.72,z:31}
    const matches=[]
    for(let j=-5;j<=5;j++){
      market.data=pose(j*3)
      const rows=survey([market],obs)
      const glows=rows.filter(r=>r[10]>.999&&displays.some(f=>Math.abs(r[2]-f.corner[2]-.105)<.001)&&r[7]>.3)
      matches.push(glows.length)
    }
    assert.ok(matches.some(n=>n>0),'no gallery receiver')
    glass.push(matches)
    checks++
  }
  let fittings=0
  for(const kit of services(theme))for(const fine of [false,true]){
    const w=new Works()
    kit.build(w,fine)
    const cabinet=fixture(w,kit.id,sills)
    cabinet.data=pose(0,0,0,.2,.66,.66,.66)
    const lights=survey([cabinet],eye)
    assert.ok(lights.every(r=>r[7]>=.13),'unhoused point at '+kit.id)
    fittings+=lights.length;checks++
  }
  console.log(theme,'actual gallery, median & close',glass.map(x=>x.join('/')).join(' '),'cabinet optics',fittings)
}

const bench=aperture(themes[0])
const stakeCount=4096,poses=new Float32Array(16*stakeCount)
for(let k=0;k<stakeCount;k++){
  const near=k%73===0
  poses.set(pose(near?(k%16-8)*4:122+(k%64)*3,0,near?-Math.floor(k/500)*6:-173-k%112),k*16)
}
const street={...bench,count:poses.length,data:poses}
const local=survey([street],eye)
assert.equal(local.length,20,'display reserve')
assert.ok(local.every((p,i)=>i===0||p[3]/(28+p[0]**2+(p[1]-eye.y)**2+(p[2]-eye.z)**2)<=
  local[i-1][3]/(28+local[i-1][0]**2+(local[i-1][1]-eye.y)**2+(local[i-1][2]-eye.z)**2)+.002),'bad ordering')
const emissions=[]
for(let j=0;j<4;j++){
  emissions.push(-6+j*4,12,-j*8,9000,1,1,1,.36,0,-.96,.28,-1)
}
for(let j=0;j<490;j++){
  const marker=j%11===1,beacon=j%13===1
  emissions.push(j%51-25,2+(j%4),-80-j%31,310-j*.21,1,1,1,marker?.12:.26,0,0,marker?0:1,beacon?2:0)
}
const native={count:16,data:pose(),sources:Float32Array.from(emissions)}
const ordinary=survey([native],eye),reflectors=direct()
assert.equal(ordinary.length,480)
assert.ok(reflectors.some(a=>a[7]>0),'no road light reference')
const full=survey([native,street],eye)
assert.equal(full.length,480,'haze capacity')
assert.deepEqual(direct(),reflectors,'lane specular disturbed')
const changed=full.filter((r,i)=>r[3]!==ordinary[i][3])
assert.equal(changed.length,20)
for(let i=0;i<480;i++){
  if(ordinary[i][11]!==0||ordinary[i][7]<.13)assert.deepEqual(full[i],ordinary[i],'protected signal or road lens')
}
assert.deepEqual(draw(.8),ordinary,'restore all panels on dawn')
assert.deepEqual(draw(),full,'stable dusk')
m=pose(6432,9,-9927,.603)
const offset=draw()
assert.deepEqual(draw(),offset,'curvature accumulates')
for(let i=0;i<full.length;i++){
  const [x,y,z]=full[i],p=x*m[0]+z*m[8]+m[12],q=x*m[2]+z*m[10]+m[14]
  near(offset[i][1],y+fall(1)*(x*x+z*z-p*p-q*q),'curvature after origin change')
}
m=pose()
assert.deepEqual(draw(),full,'restore chart')
const protectedSet={...native,sources:native.sources.slice()}
for(let j=0;j<protectedSet.sources.length;j+=EMBER)protectedSet.sources[j+11]=2
assert.deepEqual(survey([protectedSet],eye),survey([protectedSet,street],eye),'signals cannot lose a slot')
const panel={sources:Float32Array.of(1,1,1,380,1,1,1,.131,0,0,1,0, 4,4,4,130,1,1,1,.12,0,0,0,0),count:16,data:pose(0,0,0,0,.6,.6,.6)}
const diffusers=survey([panel],eye)
assert.equal(diffusers.length,2)
assert.ok(diffusers[0][7]>=.13&&diffusers[1][7]<.13,'scale should protect panels and leave marker lights alone')
const before=reads
const times=[]
for(let i=0;i<40;i++){
  const t=performance.now()
  road.survey([street,native],eye)
  road.update(-.22)
  times.push(performance.now()-t)
}
times.sort((a,b)=>a-b)
assert.equal(reads,before,'per-survey glazing scan')
close()
assert.equal(pipe.haze.local.size+pipe.lamps.size,0)
console.log(checks,'placed/physical cases, 480/480 total, 20/20 shop slots, protected highway optics and day restore verified')
console.log(stakeCount,'placements,',emissions.length/EMBER,'fittings, survey+update median / p95 ms',times[20].toFixed(3),times[37].toFixed(3),'prototype reads on repeat',reads-before)
