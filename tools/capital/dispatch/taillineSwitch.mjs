// Hosted WebGL2. Reuse the actual upload/chart and frame extraction from
// salon, adding the parked material's real PORT_FINISH seam.
// Run from tools/capital/dispatch with salon.mjs alongside.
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
assert.match(read('light/port.ts'),/if\(motorLights.x>2.5 && motorLights.y<0. &&[\s\S]{1,178}glow=vec3\(0.\);/)
await fixture('salon',change=>{
  change('const band=rolling?',`const signal=Math.floor((-4-v)*.5+.025)
      const type=[5,6,9].includes(signal)?'lamp'+signal:'other'
      if(type!=='other'&&(counts[type]??0)<22){row(i,type);counts[type]=(counts[type]??0)+1}
      const band=rolling?`)
  change('return [1,2,3,4].map(k=>','return [1,2,3,4,5].map(k=>')
  change('if(surface==4){','if(surface==5){result=vColor;return;}if(surface==4){')
  change('if(stock==70||vDiffuseUV.y< -12.&&vDiffuseUV.y> -23.5)glow*=.018;',
    'if(stock==70||vDiffuseUV.y< -12.&&vDiffuseUV.y> -23.5)glow=vec3(0.);')
  change('const controls=[]','const controls=[],passive={};')
  change('const a=read(old),b=read(now)',`const a=read(old),b=read(now)
        if(v.role.startsWith('lamp')){
          const tag=passive[v.role]??={samples:0,bright:0,dim:0,delta:0}
          const ratio=v.role==='lamp5'?[.313,.342,.371]:v.role==='lamp6'?[.431,.371,.347]:[.443,.378,.307]
          for(let j=0;j<3;j++){
            tag.delta=Math.max(tag.delta,Math.abs(b[4][j]-a[4][j]*ratio[j]))
            tag.bright=Math.max(tag.bright,a[4][j]);tag.dim=Math.max(tag.dim,b[4][j])
          }
          tag.samples++
        }`)
  change('if(models.length===0)return {measure}', 'measure.passive=passive; if(models.length===0)return {measure}')
  change('assert.equal(measure.protected,0,', `console.log(theme,'unpowered diode, stop, indicator',measure.passive)
    for(const k of ['lamp5','lamp6','lamp9']){
      const {samples,dim,bright,delta}=measure.passive[k]
      assert(samples>=20&&bright>55&&dim<.47*bright&&dim>.28*bright&&delta<=1,'lens '+k)
    }
    assert.equal(measure.protected,0,`)
  change("'#define MOTOR_TRACTION'","'#define PORT_FINISH 3','#define MOTOR_TRACTION','uniform vec4 citySun;'")
  change('const views=[',`const views=[
  {id:17,eye:[-2.827,1.368,-4.872],aim:[-.301,.69,-1.864],zoom:2.43},
  {id:17,eye:[-2.655,1.026,-2.669],aim:[-.61,.63,-2.1],zoom:3.84},`)
  change("writeFileSync('salon-'","writeFileSync('tailline-'")
  change('Existing display   /','Untinted lamp substrates   /')
  change('Dry finish   /   same neutral light','Unpowered lamps   /   same neutral light')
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
    assert(stable===21&&highlight>5&&highlight<=31&&residual<=1,'plate gain or identity')
    assert(trim>20&&minTrim>.45&&maxTrim<.611,'high-frequency cast return')
  `)
})
