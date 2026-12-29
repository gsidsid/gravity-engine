// Hosted WebGL2. Reuse the actual upload/chart and frame extraction from
// salon + coupePane, adding the parked material's real PORT_FINISH seam.
// Run from tools/capital/dispatch with those two fixture files alongside.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs'
import {root} from '../terrace/load.mjs'
const read=p=>readFileSync(new URL(p,root),'utf8')
const bind=read('port/finish.ts'),commit=read('urban/carriageways.ts')
assert.match(commit,/metadata = \{ gravityMobile: true, skipRadiance: true, city: true \}/)
assert.match(commit,/mesh\.metadata\.parked = standing/)
assert.match(bind,/if\(mesh\.metadata\?\.gravityMobile&&mesh\.metadata\?\.city&&mesh\.metadata\?\.parked\)\{[\s\S]{1,310}ubo\.updateFloat4\('citySun',0,0,0,pipelineOf\(scene\)\?\.frame\.kindled\?\?1\)/)
assert.match(read('light/passes.ts'),/unpack\(drawn.rgb\)\*\(kind==4\?\.04:kindled\)/)
assert.match(read('light/haze.ts'),/Math\.min\(24,/)
assert.match(read('light/haze.ts'),/Math\.pow\(lamp, 0.6\)/)
const fixture=async(name,transform)=>{
  let src=readFileSync(new URL('./'+name+'.mjs',import.meta.url),'utf8')
  const change=(a,b)=>{
    assert.equal(src.split(a).length,2,name+' fixture seam '+a)
    src=src.replace(a,()=>b)
  }
  transform(change)
  // Use unique throwaway files on the runner to retain relative fixture
  // imports. Never modify the original tests, app or assets.
  const path=new URL('./.measured-'+name+'-'+process.pid+'.mjs',import.meta.url)
  writeFileSync(path,src,{flag:'wx'})
  try{await import(path.href)}finally{unlinkSync(path)}
}
if(!process.env.GLASS_ONLY)await fixture('salon',change=>{
  change("'#define MOTOR_TRACTION'","'#define PORT_FINISH 3','#define MOTOR_TRACTION','uniform vec4 citySun;'")
  change('const views=[',`const views=[
  {id:17,eye:[-2.827,1.368,-4.872],aim:[-.301,.69,-1.864],zoom:2.43},
  {id:17,eye:[-2.655,1.026,-2.669],aim:[-.61,.63,-2.1],zoom:3.84},`)
  change("writeFileSync('salon-'","writeFileSync('finishline-'")
  change('Existing display   /','Traffic substrate   /')
  change('Dry finish   /   same neutral light','Polished display   /   same neutral light')
  change('const get=(p,signal,yaw,dye)=>','const get=(p,signal,yaw,dye,gain=1)=>')
  change("gl.useProgram(p);number(p,'scene',0)","gl.useProgram(p);number(p,'scene',0);gl.uniform4f(loc(p,'citySun'),0,0,0,gain)")
  // Apply the exact luminosity gain to measured lamp return values only,
  // before an RGBA8 readback. Do not multiply the substrate or seals.
  change('if(surface==3){result=vec4(glow,1.);return;}', 'if(surface==3){result=vec4(glow*(stock==69&&signal==4.?citySun.w:1.),1.);return;}')
  change('const yaw=get(programs[1],4,-2.296,0)',`
      const night=get(programs[1],4,.713,0,Math.pow(24,.6)),dusk=get(programs[1],4,.713,0,2.63)
      const yaw=get(programs[1],4,-2.296,0)
      const gloss={trim:0,minTrim:1,maxTrim:0,stable:0,peak:0,residual:0}
  `)
  change('measure={controls,models:{}','measure={controls,gloss,models:{}')
  change("if(v.role==='focus'){",`
        if(v.role==='trim'&&v.line[11]<0.&&v.line[11]>-3.5&&v.face[2]===68){
          gloss.trim++
          gloss.minTrim=Math.min(gloss.minTrim,b[0][3]/255)
          gloss.maxTrim=Math.max(gloss.maxTrim,b[0][3]/255)
        }
        if(v.role==='focus'){
          if(v.goal)gloss.stable++
          gloss.peak=Math.max(gloss.peak,...b[2].slice(0,3))
          gloss.residual=Math.max(gloss.residual,difference(now,night,i),difference(now,dusk,i))`)
  change("assert.equal(measure.invalid,0)",`
    console.log('Bound display light gain and plastic specular range',measure.gloss)
    const {stable,trim,minTrim,maxTrim,peak:highlight,residual}=measure.gloss
    assert.equal(measure.invalid,0)
    // The measured emitter is now 5.61–6.73 units at normal incidence, through 3.9% clear coat.
    // Require that return on the targeted strip, without any lift between strips or on parking bays.
    assert(stable===21&&highlight>56&&highlight<=114&&residual<=1,'plate gain or identity')
    assert(trim>20&&minTrim>.45&&maxTrim<.611,'high-frequency cast return')
  `)
})
if(process.env.PAINT_GL==='1'||process.env.GLASS_ONLY){
  process.env.PAINT_GL='1'
  const {library}=await import('../terrace/load.mjs')
  const {trafficPaint}=await library('mobility/trafficPaint.ts')
  const bank=trafficPaint.slice(trafficPaint.indexOf('float ceilingReturn('),trafficPaint.indexOf('void presentationPress('))
  assert(bank.includes('showSourceHeight'))
  await fixture('coupePane',change=>{
    change('in vec3 surface,normal,component,positionW;', 'in vec3 surface,normal,component,positionW;\n#ifdef LUMEN\n#define DEALER_FLOOR\n'+bank+'\n#endif\n')
    change('    #define PORT_FACE','    #define PORT_FACE\n    #define PORT_FINISH 3\n    uniform vec4 citySun;')
    change('parked=0,shift=0,turn=0','parked=0,shift=0,turn=0,gain=1')
    change("gl.uniform3fv(loc('look'),look)","gl.uniform3fv(loc('look'),look);gl.uniform4f(loc('citySun'),0,0,0,gain)")
    change("writeFileSync('coupepins-'+theme+'.json'","writeFileSync('finishline-laminate-'+theme+'.json'")
    change("writeFileSync('coupepins-'+theme+'.jpg'","writeFileSync('finishline-laminate-'+theme+'.jpg'")
    change('const far=path?origin:draw',`
        if(!path&&id===17){
          const cap=Math.pow(24,.6)
          const a=draw(2,p,hand,id,view,0,4/3,0,1,1)
          const b=draw(2,p,hand,id,view,0,4/3,0,1,cap)
          const moving=draw(2,p,hand,id,view,0,0,0,1,cap)
          const kerb=draw(2,p,hand,id,view,0,1,0,1,cap)
          const ratio=mean(b)/mean(a)
          if(!(ratio>.32&&ratio<.64)||mean(moving,origin)>0||mean(kerb,stopped)>0)
            throw Error('window gain leaking into street or kerb '+hand+' '+ratio)
          item.display??=[]
          item.display.push({hand,ratio,mean:mean(b)})
        }
        const far=path?origin:draw`)
  })
}
