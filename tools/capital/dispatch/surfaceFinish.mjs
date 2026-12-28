// Hosted Node 24, PAINT_GL=1. The game need not start. Run trafficpaint
// and surfaceAirwise as well for axle, silhouette and sight-line contracts.
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {library,root,Works} from '../terrace/load.mjs'
const read=name=>readFileSync(new URL(name,root),'utf8')
const {fleet}=await library('../urban/fleet.ts')
const {trafficPaint}=await library('mobility/trafficPaint.ts')
const {flightDeck,flightOptics}=await library('glazing/flightDeck.ts')
const {fleetGLSL}=await library('../light/vehicles.ts')
const port=read('light/port.ts'),craft=read('light/craft.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const coverage=new Map()
for(const theme of themes)for(let i=0;i<6;i++)for(let lod=0;lod<3;lod++){
  const w=new Works()
  fleet(w,theme,i,lod)
  let primary=0
  for(let j=0;j<w.g.pos.length/3;j++){
    const v=w.g.uv[j*2+1],stock=w.g.finish[2*j+1]
    if(v>=0||v< -23.5||stock<64||stock>=80)continue
    coverage.set(stock,1+(coverage.get(stock)??0))
    if(stock===64||stock===72)primary++
  }
  assert.ok(primary,'missing paint on '+theme+'/'+i+'/'+lod)
}
for(const stock of [65,66,67,68,72])assert.ok(coverage.has(stock),'no stock '+stock)
console.log('Actual non-wheel stock vertices',Object.fromEntries(coverage))
const take=(s,a,b)=>{
  const start=s.indexOf(a),end=s.indexOf(b,start+a.length)
  assert.ok(start>=0&&end>start,'missing shader seam '+a+' to '+b)
  return s.slice(start,end)
}
const drawParts=s=>s.replaceAll('$'+'{layers.steel}','2').replaceAll('$'+'{layers.rubber}','5').replaceAll('$'+'{layers.enamel}','1')
const handoff=drawParts(take(port,'// Negative lots are','else fleetWear(')+
  take(port,'else fleetWear(',';')+';')
const frame=take(port,'void lumenFrame(','\n}')+'\n}'
const noise=take(port,'float lumenHash(','void lumenTap(')
const black=take(port,'float minimumPaint=','// Keep the ordinary opaque finish')
const aperture=take(port,'if(roadWindow.a>=0.)','if(seal>.5)')
const air=drawParts(take(craft,'struct Sheet{','\n}\x60')+'\n}')
  .replace('$'+'{flightDeck}',()=>flightDeck)
  .replace('void main(){','void paintAir(){')
  .replaceAll('gl_FragColor','lampOut')
for(const part of [handoff,frame,noise,black,aperture,air])assert.ok(!part.includes('$'+'{'),'unexpanded shader input')
assert.match(air,/smoothstep\(5\.6,9\.4,-lumenP\.x\)/)
assert.match(craft,/uniform mat4 world;\s*uniform float seconds/)
assert.match(handoff,/roadPress\(/)
assert.match(aperture,/rough=\.069;/)
assert.match(read('light/rain.ts'),/abs\(rough-\.069\)/)
const body=[noise,frame,fleetGLSL].join('\n')

// Each row is one stock on one of the 24 lot classes. Replace the light
// stage with independent normal, albedo and BSDF readback. The lens uses
// unit transmission here; the parallax probe supplies the real interiors.
const roadSource=[
  '#define PORT_FACE','#define DIFFUSE','#define MOTOR_TRACTION','#define THIN_INSTANCES',
  body,trafficPaint,
  'void main(){',
  'int row=int(gl_FragCoord.y/12.),id=row/10,category=row%10;',
  'const int stocks[10]=int[10](72,64,65,66,67,68,69,73,0,0);int stock=stocks[category];',
  'vec4 fitted=vec4(0.,0.,float(stock),.4);',
  'float lotId=-1.-64.*float(id/3)-21.*float(id%3);',
  'vec2 motorLights=vec2(0.,lotId*2.);',
  'vec2 xy=fract(gl_FragCoord.xy/vec2(64.,12.));',
  'vec3 lumenP=vec3((xy.x-.5)*1.41,.693+xy.y*.061,1.93);',
  'vec3 vPositionW=lumenP+world[3].xyz,n=vec3(0,0,1),dpx=vec3(.004,0,0),dpy=vec3(0,.004,0);',
  'vec2 vDiffuseUV=vec2(-1.,-1.);',
  'vec3 albedo=vec3(.23,.204,.169),bump=vec3(0.),glow=vec3(0.);',
  'if(stock==67||stock==68||stock==73)albedo=vec3(.007,.01,.012);',
  'int layer=(stock==65||stock==66)?2:(stock==67||stock==73)?5:1;',
  'float rough=.364,metal=layer==2?.85:0.,ao=1.,kindOut=1.;',
  'if(category<8){',handoff,'}else{',
  '  bool side=category==9;',
  '  vDiffuseUV=vec2((side?-1.:1.)*(.25+(float(id/3)+.0625+.875*xy.x)/32.),-10.-xy.y);',
  '  vec2 duv=vec2((side?-1.:1.)*.875/32./128.,0.),duw=vec2(0.,-.006);',
  '  vec4 roadWindow=vec4(.019,.021,.022,1.);',
  '  float seal=0.,coatId=3.;vec2 q=xy;kindOut=2.;',
  aperture,'}',black,
  'lumenSurface(normalize(n+bump),albedo,rough,metal,1.,ao,kindOut,1.);',
  '}'
].join('\n')

// The actual complete liftcraft surface routine. Supply a neutral finish
// tile and no registration beneath the probes. No weather or sky bake.
const airSource=[
  body,
  'vec3 vNormalW,vPositionW,lumenP,lumenN,flightRay; vec4 base,finish,lampOut;',
  'const float size=1.45,serial=7.,seconds=1.,body=3.,rows=13.;',
  'const vec4 wear=vec4(.44,.53,.37,.438);',flightOptics,
  'vec3 coats[4]=vec3[4](vec3(.32,.22,.069),vec3(.11,.13,.14),vec3(.061),vec3(.14));',
  'vec3 fans[2]=vec3[2](vec3(4.844,4.367,1.61),vec3(-4.327,5.521,2.214));',
  'vec3 plate=vec3(2.35,.68,.56);',
  'struct Skin{vec3 tint;float height;vec3 bump;float rough;float metal;};',
  'Skin lumenSkin(int layer,vec3 p,vec3 n,vec3 dx,vec3 dy,float k){',
  ' return Skin(vec3(.997),.43,vec3(.003,.002,0.),.43,0.);}',
  'vec4 inkPaint(vec2 q,vec2 r){return vec4(0.);}',
  'vec3 pack(vec3 c){return pow(max(vec3(0.),c),vec3(1./2.2));}',air,
  'void main(){',
  'int row=int(gl_FragCoord.y/12.);',
  'const float kinds[15]=float[15](.166,.25,.086,.174,.7,.88,.068,.26,3.1,3.2,3.3,3.4,3.5,3.,7.);float kind=kinds[row];',
  'vec2 uv=fract(gl_FragCoord.xy/vec2(64.,12.));',
  'float r=row==4?.42:row==5?.23:row==6?.78:row==7?.69:.4;',
  'finish=vec4(-2.-uv.x,uv.y,r,kind);',
  'base=vec4(row==6||row==7?vec3(.067):vec3(.591),.85);',
  'lumenP=vec3((uv.x-.5)*.81,.69+uv.y*.17,2.15);',
  'vPositionW=(world*vec4(lumenP,1.)).xyz;',
  'lumenN=vec3(0,0,1);vNormalW=lumenN;flightRay=vec3(.26,.045,-1.);',
  'paintAir();',
  '}'
].join('\n')


if(process.env.PAINT_GL==='1'){
  const {chromium}=await import('../../../apps/web/node_modules/playwright/index.mjs')
  const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  try{
    const page=await browser.newPage()
    const report=await page.evaluate(({roadSource,airSource})=>{
      const canvas=document.createElement('canvas')
      canvas.width=64;canvas.height=240*12
      const gl=canvas.getContext('webgl2',{antialias:false,alpha:true,premultipliedAlpha:false})
      if(!gl)throw Error('missing WebGL2')
      gl.disable(gl.DITHER)
      function draw(name,source,rows,size){
        const program=gl.createProgram()
        const compile=(stage,s)=>{
          const shader=gl.createShader(stage)
          gl.shaderSource(shader,'#version 300 es\nprecision highp float;precision highp int;\n'+s)
          gl.compileShader(shader)
          if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(name+' '+gl.getShaderInfoLog(shader))
          gl.attachShader(program,shader)
        }
        compile(gl.VERTEX_SHADER,'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}')
        compile(gl.FRAGMENT_SHADER,[
          'uniform mat4 world;uniform int mode;out vec4 result;',
          'void lumenSurface(vec3 n,vec3 a,float r,float m,float s,float o,float k,float b){',
          'if(any(isnan(n))||any(isinf(n))||any(isnan(a))||any(isinf(a))||isnan(r)||isnan(m)||',
          '  isnan(o)||abs(length(n)-1.)>.001||min(r,o)<0.||max(r,m)>1.001||min(m,k)<0.)result=vec4(0.);',
          'else result=mode==0?vec4(r,m,o,.24*k):vec4(.5+6.*n.xy,sqrt(max(0.,a.g)),1.);}',
          source
        ].join('\n'))
        gl.linkProgram(program)
        if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
        gl.useProgram(program);gl.viewport(0,0,64,12*rows)
        const raster=(mode,origin)=>{
          gl.uniform1i(gl.getUniformLocation(program,'mode'),mode)
          gl.uniformMatrix4fv(gl.getUniformLocation(program,'world'),false,
            [size,0,0,0,0,size,0,0,0,0,size,0,origin,origin*.11,-origin*.87,1])
          gl.drawArrays(gl.TRIANGLES,0,3)
          const bytes=new Uint8Array(4*64*12*rows)
          gl.readPixels(0,0,64,12*rows,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
          if(gl.getError()!==gl.NO_ERROR)throw Error('readPixels '+name)
          return bytes
        }
        const bsdf=raster(0,0),normal=raster(1,0),moved=raster(1,30000)
        let highest=0
        for(let i=0;i<normal.length;i++){
          if(i%4===3&&!(bsdf[i]&&normal[i]))throw Error('nonfinite '+name+' '+Math.floor(i/(4*64*12)))
          highest=Math.max(highest,Math.abs(normal[i]-moved[i]))
        }
        if(highest>1)throw Error(name+' material moved with world origin '+highest)
        const result=[]
        for(let tile=0;tile<rows;tile++){
          let r=0,m=0,ao=0,k=0,c=0,n=0,lo=1,hi=0
          for(let y=2;y<10;y++)for(let x=6;x<58;x++){
            const i=4*((tile*12+y)*64+x)
            r+=bsdf[i]/255;m+=bsdf[i+1]/255;ao+=bsdf[i+2]/255;k+=bsdf[i+3]/(.24*255)
            c+=(normal[i+2]/255)**2;lo=Math.min(lo,normal[i]/255);hi=Math.max(hi,normal[i]/255);n++
          }
          result.push({r:r/n,m:m/n,ao:ao/n,k:k/n,g:c/n,span:(hi-lo)/6})
        }
        gl.deleteProgram(program)
        return result
      }
      return {road:draw('road',roadSource,240,1),air:draw('air',airSource,15,1.45)}
    },{roadSource,airSource})
    const {road,air}=report
    const describe=(rows,k)=>rows.map(a=>+a[k].toFixed(3)).join('/')
    console.log('airframe R',describe(air,'r'),'M',describe(air,'m'),'blue-to-red pressed span',describe(air,'span'))
    const cars=road.filter((a,i)=>i%10===0)
    console.log('road enamel R',describe(cars,'r'),'pressed span',describe(cars,'span'))
    console.log('first suite R',describe(road.slice(0,10),'r'),'M',describe(road.slice(0,10),'m'),'G',describe(road.slice(0,10),'g'))
    for(let i=0;i<road.length;i+=10){
      const [enamel,ceramic,satin,turned,rubber,grille,amber,hose,screen,side]=road.slice(i,i+10)
      assert.ok(enamel.r<.45&&enamel.r>.17&&enamel.m<.15&&enamel.span>.009,'paint response '+i)
      assert.ok(ceramic.r>.263&&ceramic.r<.498&&amber.r>.26,'non-clearcoated '+i)
      assert.ok(satin.m>.675&&turned.m>.72&&turned.r<satin.r&&satin.r<.375,'polished metal '+i)
      assert.ok(rubber.g<.025&&grille.g<.031&&rubber.m<.007&&rubber.r>.65&&hose.r>.58,'deep elastomer '+i)
      assert.ok(Math.abs(screen.r-.069)<.004&&side.r>.098&&screen.span>.009&&side.span>.003,'laminate '+i)
      assert.ok(screen.k>1.98&&side.k>1.98,'glass channel '+i)
    }
    for(let j=0;j<4;j++)assert.ok(air[j].r>.154&&air[j].r<.45&&air[j].m<.23,'air coating '+j)
    assert.ok(air[5].m>.67&&air[5].r<.327&&air[4].m>.6,'air alloy')
    assert.ok(air[6].m<.015&&air[6].r>.57,'inlet depth')
    for(let j=8;j<=12;j++)assert.ok(air[j].k>1.98&&air[j].r>.079&&air[j].r<.257&&air[j].span>.004,'air laminate '+j)
    assert.ok(air[14].k<1.03&&Math.abs(air[14].r-.25)<.01,'strobe')
    console.log('255 finish grids passed; stationary and 30 km offset agree to one UNORM8 step.')
  }finally{await browser.close()}
}
