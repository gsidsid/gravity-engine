// Perspective vehicle stock check on the hosted WebGL2 runner.
// Keep the established upload, generated texture and camera path. Add the
// actual late paint correction that was missing from the coupon test.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs'
let body=readFileSync(new URL('salon.mjs',import.meta.url),'utf8')
const change=(a,b)=>{
  assert.equal(body.split(a).length,2,'seam '+a)
  body=body.replace(a,()=>b)
}
change('const views=[','const views=['+[
  {id:17,eye:[3.31,1.86,-5.21],aim:[.05,.63,-.2],zoom:2.02},
  {id:17,eye:[1.65,.81,-3.63],aim:[.31,.432,-2.052],zoom:2.37},
  {id:13,eye:[1.94,.69,-4.1],aim:[.02,.54,-2.54],zoom:2.16}
].map(x=>JSON.stringify(x)+',').join(''))
change('const fragment=[',`const floorPolicy=section(port,'float minimumPaint=','// Keep the ordinary opaque').replace('$'+'{layers.rubber}','5')
const baseline=floorPolicy.replace('stock==67||stock==68||stock==73','fitted.z==67.||fitted.z==68.||fitted.z==73.')
assert.notEqual(floorPolicy,baseline)
const fragment=[`)
change('  handoff,',`  handoff,
  '#ifdef NEW_STOCK',floorPolicy,'#else',baseline,'#endif',
  'if(surface==5){',
  ' bool trim=(stock==67||stock==68||stock==73)&&vDiffuseUV.y> -23.5&&vDiffuseUV.y<0.;',
  ' result=vec4(trim?1.:0.,trim&&minimumPaint>.01?1.:0.,clamp(dot(albedo,vec3(.3,.6,.1))*17.,0.,1.),1.);return;',
  '}',`)
change("(update?'#define LUMEN\\n':'')","'#define LUMEN\\n'+(update?'#define NEW_STOCK\\n':'')")
change("ink.fillText('Existing display","ink.fillText('Exact float test")
change('Dry finish   /   same neutral light','Decoded stock   /   same neutral light')
change("for(const [r,v] of views.entries())",`measure.uvTest=[]
      for(const [r,v] of views.entries())`)
change("        requireClean('sheet')",`        requireClean('sheet')
        {
          number(p,'surface',5)
          gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
          gl.drawElements(gl.TRIANGLES,model.count,gl.UNSIGNED_INT,0)
          const u=new Uint8Array(W*H*4)
          gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,u)
          let total=0,misses=0,steps=0,pairs=0
          for(let i=0;i<u.length;i+=4)if(u[i]===255){
            total++
            if(u[i+1]===255)misses++
            if(i>=4&&u[i-4]===255){
              ++pairs
              steps+=(u[i-2]-u[i+2])**2
            }
          }
          measure.uvTest.push({id:v.id,run:k,total,misses,rms:Math.sqrt(steps/Math.max(1,pairs))/255})
          number(p,'surface',0)
          gl.clearColor(.58,.603,.604,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
          gl.drawElements(gl.TRIANGLES,model.count,gl.UNSIGNED_INT,0)
        }`)
change("if(capture)writeFileSync('salon-","if(capture)writeFileSync('pigments-")
body=body.slice(0,body.indexOf('    const mean=a=>a.reduce',body.indexOf('if(capture)writeFileSync')))+`
    console.log('Pigment limits',theme,JSON.stringify(measure.uvTest))
    assert.equal(measure.invalid,0)
    assert.equal(measure.uvTest.length,2*views.length)
    for(let k=0;k<views.length;k++){
      const original=measure.uvTest[2*k],fixed=measure.uvTest[2*k+1]
      assert.equal(original.total,fixed.total)
      assert(fixed.total>60)
      assert.equal(fixed.misses,0)
      assert(fixed.rms<original.rms+.001)
    }
  }
}finally{await browser.close()}\n`
const dest=new URL('.stamped-'+process.pid+'.mjs',import.meta.url)
writeFileSync(dest,body,{flag:'wx'})
try{await import(dest.href)}finally{unlinkSync(dest)}
