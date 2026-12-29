// Hosted only. Exercise production Vesper body 10 across the actual
// thin-instance finish and transmission path. Keep physical shell and
// cabin diagnostics separate, with an otherwise identical fallback.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {Works,root,library} from '../terrace/load.mjs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'

const {fleet}=await library('../urban/fleet.ts')
const {registerDye}=await library('mobility/workshop/dyes.ts')
const {roadLot,roadDemand}=await library('mobility/trafficPaint.ts')
const {cutLights,throughVertex,throughFragment}=await library('mobility/motor/transmission.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {roadGlass,roadFrame}=await library('mobility/motor/roadGlass.ts')
const {expressPane,expressView}=await library('rail/expressGlassShader.ts')
const {intercityPane,intercityView}=await library('fabric/railGlass.ts')
const {apronPane,apronView}=await library('mobility/motor/apronGlass.ts')
const body=readFileSync(new URL('motorpool/finish.ts',root),'utf8')
const from=body.indexOf('#ifdef DIFFUSE',body.indexOf('export const finish = String.raw'))
const to=body.indexOf(String.fromCharCode(96),from)
assert(from>0&&to>from)
let shader=body.slice(from,to)
for(const [key,value] of Object.entries({roadGlass,expressPane,expressView,intercityPane,intercityView,apronPane,apronView}))
  shader=shader.replace('$'+'{'+key+'}',()=>value)
assert(!shader.includes('$'+'{'))
function mark(src,action){
  assert(shader.includes(src),src+' moved')
  shader=shader.replace(src,src+action)
}
// Record the material actually visible after first-hit selection. Keep
// discard active. A nearer surface invalidates a previously logged hit.
mark('cabin=upholstery*fill+stripTint*(.014+.06*float(coach))*night;',
  ' label=second?(rest?2.:3.):show>1.5?(x>0.?61.:62.):r.y+size.y>.406?9.:10.; witness=t;')
mark('if(tab<.0)web=mix(web,vec3(.481,.388,.255),smoothstep(.003,.009,abs(z-.026)));',
  ' if(cut<0.){label=guide<.0||tab<.0?5.:4.; witness=t;}')
mark('cabin=mix(cabin,felt*fill,1.-smoothstep(-aa,aa,end));',
  ' label=speaker>.3?11.:6.; witness=t;')
mark('cabin=mix(cabin,wheel*fill,1.-smoothstep(-aa,aa,contour));',
  ' label=8.; witness=wT;')
mark('cabin=panel*fill;',
  ' label=12.; witness=t;')
mark('transmitted=mix(transmitted,clamp(cabin,vec3(.023),vec3(.917)),reach);',
  ' if(closest<witness-.00001)label=1.;')
const gate='bool rotTrim=cabinID==10&&aa<.029;'
assert(shader.includes(gate))
shader=shader.replace(gate,'bool rotTrim=cabinID==10&&aa<.029&&option>.5;')

// Change the press tool in one compiled shader. This diagnostic never
// feeds the city. Keep stock as mode zero and measure exactly the same
// pixels and visible aperture in every variant.
const lower='bool sideHit=!second&&abs(chairD.x)>.5;'
assert.equal(shader.split(lower).length,3)
shader=shader.replaceAll(lower,lower+`
                    float press=grade.x;
                    float rake=grade.y;
`)
.replaceAll('r.z>depth-.026','r.z>depth-press')
.replaceAll('r.z-depth+.026','r.z-depth+press')
.replaceAll('r.z-depth+.311*','r.z-depth+rake*')
.replaceAll('-chairD.z+.311*','-chairD.z+rake*')
.replaceAll('float lip=.311*','float lip=(second?.311:rake)*')
.replaceAll('min(.026,lip)','min(press,lip)')
.replaceAll('lip<.026','lip<press')
.replaceAll('if(cheek)n.x-=.311','if(cheek)n.x-=rake')
.replaceAll('float reach=max(abs(n.x),max(abs(n.y),abs(n.z)));','float reach=grade.z>.5?length(n):max(abs(n.x),max(abs(n.y),abs(n.z)));')
.replaceAll('if(cheek&&r.x*chairD.x<0.){','if(cheek&&r.x*chairD.x<0.){')
.replaceAll('if(cheek)n.x-=rake*sign(r.x)*abs(n.z);',`
                      if(cheek)n.x-=rake*sign(r.x)*abs(n.z);
                      if(grade.w>.5&&r.z>.0&&r.x*chairD.x<0.&&abs(r.x)<.147){
                        // A direction change at the flange can turn a
                        // retreating tangent toward the opposing bolster.
                        float predicted=abs(r.x)/abs(chairD.x);
                        vec3 mid=r+predicted*chairD;
                        float dy=clamp(mid.y-.002,0.,.163);
                        if(mid.z<size.z-.119*dy-press&&abs(mid.y)<.211){
                          t+=predicted;
                          r=mid;
                          boxCore.xz=size.xz-radius-vec2(.579,.119)*dy-vec2(0.,press);
                        }
                      }
`)

const finish=it=>{for(;;){const step=it.next();if(step.done)return step.value}}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const groups=[]
  for(const lod of [2]){
    const w=new Works()
    fleet(w,theme,10,lod)
    registerDye(w,10)
    const light=cutLights(w,10,lod)
    assert.equal(!!light,lod===2)
    const {panel,data}=finish(prepareWorks(w,false,true))
    const {position,normal,color,uv,indices}=data
    const list=new Float32Array(position.length/3*12)
    let panes=0,flank=0
    for(let i=0;i<position.length/3;i++){
      const u=uv[2*i],v=uv[2*i+1]
      if(v< -9.95&&v> -11.95&&Math.abs(u)>.25&&Math.abs(u)<.5){
        assert.equal(panel[4*i+1],10,'unregistered cabin')
        if(u<0)flank++
        panes++
      }
      list.set(position.subarray(i*3,i*3+3),12*i)
      list.set(normal.subarray(i*3,i*3+3),12*i+3)
      list.set(color.subarray(i*4,i*4+3),12*i+6)
      list.set([u,v,panel[4*i+1]],12*i+9)
    }
    // Two fixed rear sails are opaque. Each side has two lights, the
    // front and rear screens have 2/4/8 chords. Count both signs of U
    // separately so a glazed rear sail cannot replace a missing door.
    assert.equal(flank,4*4*[1,2,3][lod],theme+' '+lod+' door or quarter')
    assert.equal(panes-flank,4*2*[2,4,8][lod],theme+' '+lod+' end screens')
    groups.push({list:Array.from(list),indices:Array.from(indices),laminate:Array.from(light||[]),lod})
  }
  const code=roadDemand(roadLot(theme,0),5,0)
  const {rows,labels}=await page.evaluate(run,{shader,roadFrame,groups,code,throughVertex,throughFragment})
  writeFileSync('tuckPane-'+theme+'.json',JSON.stringify(rows,null,2))
  writeFileSync('tuckReveal-'+theme+'.jpg',Buffer.from(labels,'base64'))
  console.table(rows.map(({view,mode,front,hardware,tears,gaps,missing,days})=>({view,mode,front,hardware,tears,gaps,missing,days})))
  for(const r of rows){
    assert(r.front>3500,'lost seat '+r.view)
  }
  const good=rows.filter(r=>r.view==='profile'&&!r.tears&&!r.missing).some(r=>rows.some(s=>s.view==='close'&&s.mode===r.mode&&!s.tears&&!s.missing))
  assert(good,'no continuous upholstery across profiles')
 }
}finally{await browser.close()}

function run({shader,roadFrame,groups,code,throughVertex,throughFragment}){
  const W=1032,H=441
  const base=document.createElement('canvas')
  base.width=W;base.height=H
  const gl=base.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,
    alpha:true,premultipliedAlpha:false,depth:true})
  if(!gl)throw Error('WebGL2')
  gl.disable(gl.DITHER)
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.CULL_FACE)
  gl.frontFace(gl.CW)
  const header=`#version 300 es
    precision highp float;precision highp int;
    #define LUMEN
    #define PORT_FACE
    #define THIN_INSTANCES
    #define MOTOR_TRACTION
    #define DIFFUSE
    #define UV1
    uniform mat3 camera;
    uniform vec4 grade;
    uniform vec3 eyeP,origin;
    uniform vec2 lens;
    uniform float demand,dark,option,show,transmits;
  `
  const vert=header+`
    layout(location=0)in vec3 vertex;
    layout(location=1)in vec3 normal;
    layout(location=2)in vec3 rgb;
    layout(location=3)in vec2 chart;
    layout(location=4)in float mark;
    out vec3 N,paint,site,world,offset;
    out vec2 address;
    out float badge;
    void main(){
      vec3 position=vertex;
      vec3 componentP=vertex;
      vec2 uv=chart;
      mat4 finalWorld=mat4(1.);
      finalWorld[3].xyz=origin;
      ${roadFrame}
      site=vertex;offset=componentP;world=origin+vertex;
      address=chart;badge=mark;N=normal;paint=rgb;
      vec3 local=transpose(camera)*(vertex-eyeP);
      float d=-local.z;
      gl_Position=vec4(local.xy/lens,d*1.00013-.066,d);
    }
  `
  const frag=header+`
    in vec3 N,paint,site,world,offset;
    in vec2 address;
    in float badge;
    out vec4 result;
    float siteHash(vec2 p){return fract(dot(p,vec2(.87,.43)));}
    float siteNoise(vec2 p){return siteHash(p);}
    void main(){
      vec3 normalW=normalize(N),viewDirectionW=normalize(eyeP-site);
      vec3 lumenP=site,componentP=offset,vPositionW=world;
      vec2 vDiffuseUV=address,motorLights=vec2(0.,demand);
      vec4 fitted=vec4(transmits>.5?319.:0.,badge,0.,0.);
      vec4 paneSun=vec4(0.,dark>.5?-.4:.67,0.,1.);
      float portTime=.71,witness=1.e9,label=1.;
      vec3 finalSpecular=vec3(.035);
      vec4 color=vec4(.119,.135,.153,1.);
      if(badge<9.5||badge>10.5){
        if(show<.5)discard;
        if(show>1.5){
          float surfaceId=254.;
          // Physical shell, upper insert, raised welt, or tubular guide.
          float r=abs(abs(site.x)-.337);
          if(r<.231&&site.y>.772&&site.y<1.239&&abs(site.z+.08)<.185){
            surfaceId=site.y>1.09?122.:(r>.124&&site.z>-.05)?123.:121.;
          }
          result=vec4(site.y,site.z,0.,surfaceId/255.);
          return;
        }
        vec3 top=vec3(.56,.78,.27);
        float n=.538+.42*dot(normalW,normalize(top));
        float rim=.096*pow(1.-abs(dot(normalW,viewDirectionW)),3.);
        float gloss=pow(max(.0,dot(normalW,normalize(top+viewDirectionW))),38.);
        vec3 trim=paint*n+.141*gloss+rim;
        result=vec4(trim*(1.-dark*.56),254./255.);
        return;
      }
      ${shader}
      vec3 linear=roadWindow.rgb;
      if(roadWindow.a<-.5||any(isnan(linear))||any(isinf(linear))){
        result=vec4(1.,0.,1.,1.);return;
      }
      result=vec4(sqrt(max(vec3(.0),linear))*1.37,label/255.);
    }
  `
  const p=gl.createProgram()
  for(const [type,code] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
    const sh=gl.createShader(type)
    gl.shaderSource(sh,code);gl.compileShader(sh)
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
    gl.attachShader(p,sh)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p)
  gl.viewport(0,0,W,H)
  // Keep the full raster and production derivatives but shade the two
  // side windows only. One labelled draw per camera. Use the full
  // bellowsTrack sweep including laminate and rebase for confirmation.
  gl.enable(gl.SCISSOR_TEST)
  gl.scissor(367,28,328,340)
  const models=groups.map(({list,indices})=>{
    const vao=gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(list),gl.STATIC_DRAW)
    for(const [location,size,offset] of [[0,3,0],[1,3,3],[2,3,6],[3,2,9],[4,1,11]]){
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location,size,gl.FLOAT,false,48,4*offset)
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(indices),gl.STATIC_DRAW)
    return {vao,n:indices.length}
  })
  const views=[
    ['profile',[4.312,1.258,.513],[0,1.04,-.268],.421,2,0],
    ['close',[-2.808,1.308,.398],[0,1.035,-.231],.414,2,0],
  ]
  const unit=a=>a.map(x=>x/Math.hypot(...a))
  const sub=(a,b)=>a.map((x,i)=>x-b[i])
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const loc=name=>gl.getUniformLocation(p,name)
  const labels=document.createElement('canvas')
  const settings=[
    [.026,.311,0,0],  // baseline hollow
    [.026,.311,1,0],  // exact tangent
    [.026,.311,1,1],  // anchor
    [.018,.224,1,0],  // shallower liner
    [.013,.137,1,0],  // broad bolster
    [.008,.093,1,0],  // flatter
    [.0,.0,1,0],      // plain convex carrier
  ]
  labels.width=settings.length*246;labels.height=2*232
  const debug=labels.getContext('2d')
  const rows=[]
  for(const [j,[view,eye,aim,angle,lod,dark]] of views.entries()){
    const forward=unit(sub(aim,eye)),right=unit(cross(forward,[0,1,0])),up=unit(cross(right,forward))
    const matrix=[...right,...up,...forward.map(v=>-v)]
    const ly=Math.tan(angle*.5)
    const {vao,n}=models[0]
    gl.bindVertexArray(vao)
    gl.uniformMatrix3fv(loc('camera'),false,matrix)
    gl.uniform3fv(loc('eyeP'),eye)
    gl.uniform2f(loc('lens'),ly*W/H,ly)
    gl.uniform1f(loc('demand'),code)
    gl.uniform1f(loc('dark'),dark)
    function draw(show,enabled,rebase,transmits){
      gl.uniform1f(loc('show'),show)
      gl.uniform1f(loc('option'),enabled)
      gl.uniform1f(loc('transmits'),transmits)
      gl.uniform3f(loc('origin'),rebase,-.681*rebase,.342*rebase)
      gl.clearColor(.128,.156,.176,0.)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,0)
      const r=new Uint8Array(W*H*4)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,r)
      if(gl.getError()!==0)throw Error('readback')
      return r
    }
    for(const [mode,grade] of settings.entries()){
    gl.uniform4fv(loc('grade'),grade)
    const witness=draw(2,1,0,1)
    const tally={view,mode,front:0,gaps:0,missing:0,days:0}
    for(let y=106;y<310;y++){
      let previous=-1,other=-1
      for(let x=393;x<684;x++){
        const id=witness[4*(y*W+x)+3]
        if(id===254){previous=-1;other=-1;continue}
        if(id!==61&&id!==62)continue
        if(other>=0&&x>other+1)tally.days+=x-other-1
        other=x
        if(id!==(eye[0]>0?61:62))continue
        if(previous>=0&&x>previous+1){
          tally.gaps++
          tally.missing+=x-previous-1
        }
        previous=x
      }
    }
    {
      const atlas=debug.createImageData(W,H)
      // Cyan and mint are traced sport shells. Amber and red are the
      // physical carrier and lower side welt. Luggage trays and belts
      // stay dark. Separate pixels into 8-connected runs per surface.
      const ink={61:[95,209,232],62:[80,191,151],121:[255,175,40],122:[253,91,38],123:[255,22,86]}
      const visits=new Uint8Array(W*H),queue=new Uint32Array(W*H)
      let hardware=0,orphan=0,tears=0
      const groups=[]
      for(let i=0;i<W*H;i++){
        const k=i*4,t=witness[k+3],dst=4*((H-1-Math.floor(i/W))*W+i%W)
        atlas.data[dst+3]=255
        if(!ink[t]){
          for(let n=0;n<3;n++)atlas.data[dst+n]=t?25:0
          continue
        }
        for(let n=0;n<3;n++)atlas.data[dst+n]=ink[t][n]
        if(t>=121)hardware++;else tally.front++
        if(visits[i])continue
        visits[i]=1;queue[0]=i
        let count=1,lo=W,hi=0,top=H,base=0
        for(let j=0;j<count;j++){
          const p=queue[j],x=p%W,y=H-1-Math.floor(p/W)
          lo=Math.min(x,lo);hi=Math.max(x,hi);top=Math.min(top,y);base=Math.max(y,base)
          for(const a of [-W,0,W])for(const b of [-1,0,1]){
            const q=p+a+b
            if(q<0||q>=W*H||x+b<0||x+b>=W||visits[q]||witness[4*q+3]!==t)continue
            visits[q]=1;queue[count++]=q
          }
        }
        if(count>8)groups.push({t,count,lo,hi,top,base})
        if(count>17&&base-top>14&&hi-lo<18)orphan+=count
        // Skin islands in an unobstructed side view. A diagonal sliver
        // can span dozens of X coordinates while being only a handful
        // of pixels across. Include both yokes, exclude physical tags.
        if(t<=62&&count>17&&base-top>14&&count<7*(base-top+1))tears+=count
      }
      tally.hardware=hardware;tally.narrowPixels=orphan;tally.tears=tears
      tally.components=groups.sort((a,b)=>b.count-a.count).slice(0,10)
      const at=j?454:349
      debug.putImageData(atlas,mode*246-at,j*232-126,at,126,245,231)
    }
    rows.push(tally)
    }
  }
  return {rows,
    labels:labels.toDataURL('image/jpeg',.98).split(',')[1]}
}
