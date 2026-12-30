// Hosted WebGL 2. Use the actual sales and road uploads, finish atlas and
// the deferred specular math from the build. The neutral sky and asphalt
// provide a controlled horizon, not a capture of city lighting.
// Requires salon.mjs alongside. SHEET=1 THEMES=alpine node .../clearShell.mjs
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs'
import {root} from '../terrace/load.mjs'
let text=readFileSync(new URL('./salon.mjs',import.meta.url),'utf8')
function change(a,b){
  assert.equal(text.split(a).length,2,'fixture seam '+a.slice(0,60))
  text=text.replace(a,()=>b)
}
function section(s,a,b){
  const i=s.indexOf(a),j=s.indexOf(b,i+a.length)
  assert(i>=0&&j>i,'missing '+a)
  return s.slice(i,j)
}
const code=k=>readFileSync(new URL('light/'+k+'.ts',root),'utf8')
const light=code('passes'),port=code('port')
const lobe=section(light,'vec3 lobe(vec3 f0','\n}')
const ggx=section(light,'vec3 H=(V+sunward)','// Hardly anything shines')
const width=section(port,'vec3 nx=dFdx(N)','\n  $'+'{kind ===')
const mirror=section(light,'vec3 mirrored=min(lobe(',');\n')+');'
// Replace just salon's diagnostic illumination. The shader reads the same
// textured panels in each programme. Leave the app and gallery file intact.
const look=[
  'vec3 V=toView,sunward=normalize(vec3(-.718,.563,-.415));',
  'vec3 f0=mix(vec3(.04),albedo,metal),body=albedo*(1.-metal);',
  'vec3 R=reflect(-V,n);',
  'float nv=clamp(dot(n,V),.02,1.),nl=clamp(dot(n,sunward),0.,1.);',
  width.replaceAll('dFdx(N)','dFdx(n)').replaceAll('dFdy(N)','dFdy(n)'),
  ggx.replace('dot(N,H)','dot(n,H)'),mirror,
  'bool door=abs(N.x)>.745&&abs(P.z)<.746&&P.y>.428&&P.y<.746;',
  'bool sill=abs(N.x)>.745&&abs(P.z)<1.43&&P.y>.167&&P.y<=.31;',
  'float sky=smoothstep(-.012-.51*rough*rough,.021+.51*rough*rough,R.y);',
  'if(surface==5){',
  '  if(stock!=69||fitted.x!=17.||(!door&&!sill)){result=vec4(0.);return;}',
  '  result=vec4(rough,.5+.5*R.y,sky*max(mirrored.x,max(mirrored.y,mirrored.z)),door?1.:.5);return;',
  '}',
  'vec3 incoming=mix(vec3(.084,.083,.076),vec3(.915,1.243,1.705),sky);',
  'float coarse=smoothstep(.215,.497,rough);',
  'incoming=mix(incoming,vec3(.442,.538,.6),coarse*(1.-.48*metal));',
  'float occluded=clamp(pow(nv+ao,exp2(-16.*rough-1.))-1.+ao,0.,1.);',
  'vec3 solar=vec3(2.12,1.94,1.69)*nl*(body*(1.-F)*.3183+min(D*G,60.)*F);',
  'vec3 c=body*(.393+.233*n.y)*ao+solar+incoming*mirrored*mix(1.,occluded,.8);',
  'if(stock==70||vDiffuseUV.y< -12.&&vDiffuseUV.y> -23.5)glow*=.018;',
  'c+=glow;',
].join('\n')
change('skin,fleetGLSL,trafficPaint,','skin,fleetGLSL,trafficPaint,'+JSON.stringify(lobe+'\n}')+',')
change(section(text,"  'vec3 L=normalize(vec3(-.715","  'result=vec4(pow(clamp(c"),'  '+JSON.stringify(look)+',\n')
change(section(text,'const views=[','for(const theme of'),[
  'const views=[',
  '  {id:17,dye:2,eye:[-4.162,1.421,5.036],aim:[0,.646,.21],zoom:2.36},',
  '  {id:17,dye:2,eye:[-3.186,.969,1.523],aim:[-.871,.597,.107],zoom:1.943},',
  '  {id:17,dye:0,eye:[-2.69,1.221,4.216],aim:[-.445,.665,1.047],zoom:2.136},',
  '  {id:13,dye:0,eye:[-6.97,1.246,-3.28],aim:[0,.755,-.031],zoom:2.11},',
  '  {id:11,dye:3,eye:[-5.883,.855,2.849],aim:[0,.865,.046],zoom:2.062},',
  ']',''
].join('\n'))
// The only difference in the old programme is the new road block.
// Both programmes retain LUMEN, calibrated gallery returns and real tags.
change("(update?'#define LUMEN\\n':'')","'#define LUMEN\\n#define PORT_FINISH 3\\nuniform vec4 citySun;\\n'")
change("const p=shader(h+vertex,h+fragment)",[
  "const branch=fragment.indexOf('// Road varnish.')",
  "const end=fragment.indexOf('#endif',branch)",
  "if(branch<0||end<branch)throw Error('missing road block')",
  "const p=shader(h+vertex,h+(update?fragment:fragment.slice(0,branch)+"+JSON.stringify("// Road varnish. A dyed panel shares the port's chipped enamel atlas,\n    // but the texture lies below a continuous clear layer. Resolve the\n    // registered pigment with its baked shading through the clean areas.\n    // Leave the charted exhibition finish and both work bodies alone.\n    if(lot<0.&&motorLights.x<=3.5&&read>0.&&(lacquer.x<14.5||lacquer.x>16.5)){\n      float haze=smoothstep(.012,.178,film);\n      float spray=clamp(.76*film+.21*haze,0.,.8);\n      float seal=read*(1.-.76*spray);\n      vec3 base=pow(max(vColor.rgb,vec3(0.)),vec3(2.2));\n      float face=smoothstep(-.29,.83,n.y);\n      vec3 flake=mix(vec3(.696,.706,.738),vec3(.986,1.,1.01),face);\n      vec3 dye=base*flake*(1.+.021*wash-.12*low);\n      // Retain the broad salt, ochre and wet wheel fans from cityCoat.\n      // Only the segregated particles widen the air interface appreciably.\n      colour=mix(colour,dye,seal*(.918-.64*haze));\n      slope*=1.-seal*(.957-.273*haze);\n      float spread=.637*lacquer.y+.012+.012*variation+.01*wash-.064*damp;\n      if(lacquer.x>12.5&&lacquer.x<14.5)spread+=.026;\n      rough=mix(rough,clamp(spread+spray*(yard==0?.407:.589),.147,.695),read);\n      // Dark finishes keep an almost dielectric surface. Orient the\n      // bright flake in a lighter base without tinting the clear highlight\n      // entirely. The light pass supplies both Fresnel and the sun lobe.\n      float value=dot(base,vec3(.235,.692,.073));\n      float fleck=smoothstep(.026,.188,value);\n      metal=mix(metal,(.084+(.221+.042*face)*fleck)*(1.-spray),seal);\n      // Taller bodies and the short sport door leave the tool at\n      // different heights. Blend each reveal into the physical shoulder\n      // and wheel wings. A moving roofline should track along the die.\n      bool coupe=lacquer.x>16.5;\n      float rail=coupe?.721:lacquer.x<10.5?.727:lacquer.x<12.5?.79:.91;\n      float hip=smoothstep(rail-.298,rail-.044,p.y)*(1.-smoothstep(rail+.025,rail+.175,p.y));\n      float door=smoothstep(.75,.947,w.x)*(1.-smoothstep(.81,1.721,abs(p.z)));\n      slope.y+=door*hip*seal*(coupe?.176:saloon?.096:.118);\n    }\n    ")+"+fragment.slice(end)))",
].join('\n'))
change("number(p,'grainMap',0);","gl.uniform4f(loc(p,'citySun'),0.,0.,0.,1.);number(p,'grainMap',0);")
change("writeFileSync('salon-'","writeFileSync('flakeRead-'")
change('Existing display   /','Current enamel   /')
change('Dry finish   /   same neutral light','Clear coat   /   fixed sky and sun')
change("scalar(p,'signal',4);scalar(p,'dye',0)","scalar(p,'signal',0);scalar(p,'dye',v.dye)")
// These two functions are inserted in the browser scope of the fixture.
function compare(){
  const target=[10,11,12,13,14,17]
  const measure={drift:0,glow:0,controls:0,covered:0,invalid:0,models:{},views:[]}
  for(const [signal,yaw,dye] of [[-1,.75,2],[0,-.117,0],[1,1.314,3],[3,2.35,4],[4,.713,0],[6,-2.04,0]]){
    const [old,now]=programs.map(p=>get(p,signal,yaw,dye))
    for(const [i,v] of samples.entries()){
      const idx=i*4
      if(old[2][idx+3]!==255||now[2][idx+3]!==255)measure.invalid++
      const delta=difference(old,now,i)
      for(let j=0;j<3;j++)measure.glow=Math.max(measure.glow,Math.abs(old[2][idx+j]-now[2][idx+j]))
      const paint=v.face[2]===69&&target.includes(v.face[0])&&v.face[0]===v.id
      if(signal>3.5||!paint){
        measure.controls++
        measure.drift=Math.max(measure.drift,delta)
        continue
      }
      measure.covered++
      const m=measure.models[v.id]??={n:0,changed:0,low:1,high:0,before:0,after:0}
      m.n++
      m.changed+=delta>1?1:0
      m.low=Math.min(m.low,now[0][idx+3]/255)
      m.high=Math.max(m.high,now[0][idx+3]/255)
      m.before+=old[0][idx+3]/255
      m.after+=now[0][idx+3]/255
    }
  }
  return measure
}
function readDoor(){
  number(p,'surface',5)
  gl.clearColor(0.,0.,0.,0.);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.drawElements(gl.TRIANGLES,model.count,gl.UNSIGNED_INT,0)
  const pixels=new Uint8Array(W*H*4)
  gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  requireClean('door')
  const entry={n:0,clear:0,rough:0,sky:0,peak:0,mean:0,grain:0,pairs:0,sill:0,mud:0}
  for(let i=0;i<pixels.length;i+=4){
    const alpha=pixels[i+3]
    if(alpha===128||alpha===127){
      entry.mud+=pixels[i]/255
      entry.sill++
      continue
    }
    if(alpha!==255)continue
    entry.n++
    if(pixels[i]<.2*255)entry.clear++
    entry.rough+=pixels[i]/255
    entry.sky+=pixels[i+1]>=128?1:0
    entry.mean+=pixels[i+2]/255
    entry.peak=Math.max(entry.peak,pixels[i+2]/255)
    if(i%(W*4)&&pixels[i-1]===255){
      entry.grain+=Math.abs(pixels[i+1]-pixels[i-3])/127.5
      entry.pairs++
    }
  }
  for(const key of ['rough','clear','sky','mean','grain','mud']){
    const n=key==='mud'?entry.sill:key==='grain'?entry.pairs:entry.n
    entry[key]=+(entry[key]/Math.max(1,n)).toFixed(5)
  }
  if(!measure.views[r])measure.views[r]=[]
  measure.views[r][k]=entry
}
const body=f=>f.toString().slice(f.toString().indexOf('{')+1,f.toString().lastIndexOf('}'))
change(section(text,"      const controls=[]","      if(models.length===0)"),body(compare).replace('  return measure','')+'\n')
change('ink.drawImage(canvas,0,canvas.height-H,W,H,k*W,r*H+48,W,H)',[
  'ink.drawImage(canvas,0,canvas.height-H,W,H,k*W,r*H+48,W,H)',
  'if(v.id===17){',body(readDoor),'}'
].join('\n'))
function verify(){
  const {drift,glow,invalid,covered,controls}=measure
  console.log(theme,{drift,glow,invalid,covered,controls})
  console.table(Object.fromEntries(Object.entries(measure.models).map(([id,v])=>[id,{
    ...v,before:+(v.before/v.n).toFixed(4),after:+(v.after/v.n).toFixed(4)
  }])))
  for(const [i,pair] of measure.views.entries())console.log(theme,'Sumi',i,'door before / after',pair)
  assert.equal(invalid,0)
  assert.equal(glow,0,'paint cannot emit light')
  assert.equal(drift,0,'change to display, non-passenger vehicle, badge or trim')
  assert(covered>200&&controls>covered)
  for(const id of [10,11,12,13,14,17]){
    const m=measure.models[id]
    assert(m?.n>0&&m.changed>.75*m.n&&m.low>.134&&m.high<.71,'missing or extreme varnish '+id)
  }
  if(measure.views.length){
    assert.equal(measure.views.length,3,'expected bronze, close bronze and blue')
    const total=(key,k)=>measure.views.reduce((s,v)=>s+v[k][key],0)
    for(const [a,b] of measure.views)assert(a.n>128&&b.n===a.n,'changed door coverage')
    console.log('change in open sky',total('sky',1)-total('sky',0))
    console.log('change in oblique return',total('mean',1)-total('mean',0))
    assert(total('rough',1)<total('rough',0),'scatter not reduced')
    assert(total('mud',1)>total('rough',1),'missing deposited film')
  }
}
change(section(text,'    const mean=a=>','\n  }\n} finally {await browser.close()}'),body(verify))
const test=new URL('./.flakeRead-'+process.pid+'.mjs',import.meta.url)
writeFileSync(test,text,{flag:'wx'})
try{await import(test.href)}finally{unlinkSync(test)}
