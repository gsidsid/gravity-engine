// Hosted only. Requires salon.mjs & clearShell.mjs. Run with SHEET=1.
// Check all three uploads against the actual schedule's primer. Then
// isolate the tagged road enamel in the same deferred comparison as the
// Sumi, including registration ink and both of the hire car's stripes.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs'
import {library,Works} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {vehicle}=await library('../urban/fleet/schedule.ts')
const {registerDye}=await library('mobility/workshop/dyes.ts')
const {chassis}=await library('mobility/workshop/identity.ts')
const {prepareWorks}=await library('../port/prepared.ts')
function upload(w){const g=prepareWorks(w,false,true);for(;;){const s=g.next();if(s.done)return s.value}}
for(const theme of (process.env.THEMES??'alpine').split(',')){
  let protectedPoints=0,protectedUniforms=0,coated=0,triangles=0
  for(const id of [0,4,9,10,11,12,17])for(const level of [0,1,2]){
    const key=[theme,id,level].join('/'),w=new Works(),passenger=id===0||id===4
    fleet(w,theme,id,level)
    const {tint}=w.g.content()
    const [primer]=vehicle(new Works(),theme,chassis(id),level).ink
    const baseline=passenger?new Works():null
    if(baseline)fleet(baseline,theme,id,level)
    registerDye(w,id)
    const {panel,data}=upload(w),old=baseline&&upload(baseline)
    if(old){
      for(const k of ['indices','uv','uv2','position','normal'])assert.deepEqual(data[k],old.data[k],key+' changed '+k)
      assert.equal(panel.length,old.panel.length)
    }
    let assigned=0,doors=0
    for(let i=0;i<panel.length/4;i++){
      const j=i*4,u=data.uv[i*2],v=data.uv[i*2+1],tag=panel[j]
      const rgb=tint.slice(j,j+3).reduce((p,c)=>(p<<8)+Math.round(c*255),0)
      const empty=old&&old.panel[j]===0&&old.panel[j+1]===0
      const body=passenger&&empty&&rgb===primer&&panel[j+2]===72&&u<0&&v===-1
      if(old){
        for(let k=1;k<4;k++)if(panel[j+k]!==old.panel[j+k])throw Error(key+' chart '+i+':'+k)
        if(!body&&tag!==old.panel[j])throw Error(key+' nonpaint tag '+i)
      }
      if(body){
        if(tag!==220+id)throw Error(key+' missing paint '+i)
        const [x,y,z]=data.position.slice(i*3,i*3+3)
        if(Math.abs(x)>.84&&Math.abs(z)<.85&&y>.4&&y<.77)doors++
        assigned++
      }else{
        if(tag===220||tag===224)throw Error(key+' leaked tag '+i)
        if(u>=0||v!==-1)protectedUniforms++
        protectedPoints++
      }
    }
    const a=data.indices
    if(passenger){
      for(let k=0;k<a.length;k+=3){
        const t=panel[a[k]*4],v=panel[a[k+1]*4],u=panel[a[k+2]*4]
        if(t===220+id||v===220+id||u===220+id){
          if(t!==v||u!==v)throw Error(key+' partial assignment at '+k/3)
          triangles++
        }
      }
      console.log(key,{primer:primer.toString(16),assigned,doors})
      assert(assigned>36&&doors>4,key+' missing door')
      coated+=assigned
    }
  }
  console.log(theme,{protectedPoints,protectedUniforms,coated,triangles})
  assert(protectedPoints>coated&&coated>0&&protectedUniforms>0)
}
function sample(){
  if(id===0||id===4){
    const i=Array.from(indices).find(j=>panel[4*j]===220+id&&Math.abs(position[3*j])>.855)
    assert.notEqual(i,undefined)
    for(const sign of [-1,1]){
      for(let j=-6;j<=6;j++){
        const z=.116*j
        for(const y of [.423,.532,.642,.751])row(i,'door',{p:[sign*.932,y,z],n:[sign,0,0]})
        for(const y of id===0?[.599,.696]:[.321]){
          for(const d of [-.008,0,.008])row(i,'graphic',{p:[sign*.932,y+d,z],n:[sign,0,0]})
        }
      }
      const z=id===0?-2.407:-2.401,h=id===0?.452:.558
      for(const [a,b] of [[0,.034],[.017,.017],[.017,-.017],[0,-.034],[-.017,-.017],[-.017,.017],[0,0]])
        row(i,'plate',{p:[sign*.03+a,h+b,z],n:[0,0,-1]})
    }
  }
}
function adapt(text,section,change,sample){
  change('const images=process.env.SHEET',[
    'types.set(0,{id:0});types.set(4,{id:4})',
    'const {coachSlot}=await library("mobility/workshop/identity.ts")',
    'const images=process.env.SHEET'
  ].join('\n'))
  change('const chart=roadDemand(roadLot(theme,chassis(id)),id,0)',[
    'const car=id===0||id===4',
    'const run=car?Array.from({length:168},(_,i)=>i+1).find(n=>coachSlot(id,n)===id&&n%7===0):id',
    'assert.notEqual(run,undefined)',
    'const chart=roadDemand(roadLot(theme,chassis(id)),run,0)',
  ].join('\n'))
  change(section(text,'const views=[','for(const theme of'),[
    'const views=[',
    '  {id:0,dye:0,eye:[-4.623,1.438,5.411],aim:[0,.689,.194],zoom:2.31},',
    '  {id:0,dye:0,eye:[-3.615,.891,1.519],aim:[-.883,.652,-.166],zoom:1.91},',
    '  {id:4,dye:0,eye:[-5.86,1.495,-4.696],aim:[0,.847,-.175],zoom:2.496},',
    '  {id:4,dye:0,eye:[-3.887,.935,1.79],aim:[-.916,.699,.029],zoom:2.147},',
    ']',''
  ].join('\n'))
  change("    console.log(theme,id,'real samples'",sample+'\n    console.log(theme,id,\'real samples\'')
  change("fragment.indexOf('// Road varnish.')","fragment.indexOf('// Passenger enamel.')")
  change("writeFileSync('clearShell-'","writeFileSync('streetShell-'")
  change('if(v.id===17){','if(v.id===0||v.id===4){')
  change('stock!=69||fitted.x!=17.', 'stock!=72||min(abs(fitted.x-220.),abs(fitted.x-224.))>.5')
  change('P.y>.428&&P.y<.746','P.y>.455&&P.y<.78')
  change('P.y>.167&&P.y<=.31','P.y>.354&&P.y<=.451')
  change('const target=[10,11,12,13,14,17]','const target=[0,4]')
  change('const paint=v.face[2]===69&&target.includes(v.face[0])&&v.face[0]===v.id',
    "const paint=v.face[2]===72&&target.includes(v.id)&&v.face[0]===220+v.id&&v.role!=='plate'&&v.role!=='graphic'")
  change('if(signal>3.5||!paint){',[
    "if(v.role==='plate'||v.role==='graphic'){",
    "  measure[v.role]=(measure[v.role]??0)+1",
    "  if(delta>0)throw Error('changed fleet markings '+[v.role,v.id,delta,v.line.slice(0,3)])",
    "}",
    "if(signal>3.5||!paint){",
  ].join('\n'))
  change('for(const id of [10,11,12,13,14,17]){',[
    "console.log('Preserved plate and stripe samples',measure.plate,measure.graphic)",
    'assert(measure.plate===168&&measure.graphic===1404)',
    'for(const id of [0,4]){',
  ].join('\n'))
  change("measure.views.length,3,'expected bronze, close bronze and blue'","measure.views.length,4,'expected two views per body'")
  change("theme,'Sumi',i,'door before / after'","theme,i<2?'Riva':'Ordo',i,'door before / after'")
  change("    assert(total('mud',1)>total('rough',1),'missing deposited film')",[
    "    assert(total('mud',1)>total('rough',1),'missing deposited film')",
    "    for(let k=0;k<4;k+=2){",
    "      const rows=measure.views.slice(k,k+2)",
    "      assert(rows.every(([old,now])=>now.rough<old.rough),'opaque upper door '+k)",
    "      assert(rows.some(([old,now])=>now.mean>old.mean),'no return gain on door '+k)",
    "    }",
  ].join('\n'))
}
// Reuse clearShell's before/after harness with the second, independent
// shader block. Both input files remain immutable on the hosted runner.
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
const fixture=read('./clearShell.mjs').replace('./.clearShell-','./.streetShell-road-')
const start='const test=new URL('
const run=';('+adapt.toString()+')(text,section,change,'+JSON.stringify(sample.toString().slice(sample.toString().indexOf('{')+1,-1))+')\n'
assert(fixture.includes(start))
const tmp=new URL('./.streetShell-'+process.pid+'.mjs',import.meta.url)
writeFileSync(tmp,fixture.replace(start,()=>run+start),{flag:'wx'})
try{await import(tmp.href)}finally{unlinkSync(tmp)}
