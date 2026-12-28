// Hosted Node 24, Playwright Chromium/SwiftShader. This is an optical
// instrument, independent of planet startup or a specific street camera.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'
import { library, root, Works } from '../terrace/load.mjs'

const { insulate,curtainVertex,curtainFragment }=await library('fitout/rigCurtain.ts')
const { rigFilm }=await library('fitout/rigPane.ts')
const { displaySurface }=await library('fitout/display.ts')
const { windows }=await library('showrooms/glass.ts')
const { sounding,baseline,eclipse }=await library('showrooms/survey.ts')
const { prepareWorks }=await library('../port/prepared.ts')
const { galleryFit }=await library('fitout/gallery.ts')
const { inscription }=await library('../urban/estates/front.ts')
const { clients }=await library('../urban/estates/ledger.ts')
const { stock }=await library('../urban/terminal/profiles.ts')
const port=readFileSync(new URL('light/port.ts',root),'utf8')
const noise=port.slice(port.indexOf('float lumenHash'),port.indexOf('void lumenTap'))
assert(displaySurface.includes(rigFilm))
assert(noise.includes('float lumenPick('))
assert(readFileSync(new URL('urban/media.ts',root),'utf8').includes('galleryWindows(root,showrooms,theme)'))
const themes=['alpine','ice','badlands']
const halls=[sounding,baseline,eclipse]
const batch=()=>({p:[],axis:[],spec:[],uv:[],index:[]})
const finish=g=>{let step;do{step=g.next()}while(!step.done);return step.value}
for(const [k,theme] of themes.entries()){
  const a=batch(),b=batch()
  for(const hall of halls){
    const yaw=hall.id*1.137+k*.613
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const site={hall,lot:[442.87,-1621.92,hall.u,hall.v,167,hall.height,c,s]}
    const first=b.p.length/3
    windows(a,site)
    insulate(b,site,theme)
    assert.deepEqual(a.index,b.index)
    assert.deepEqual(a.p,b.p)
    for(let j=first;j<b.p.length/3;j++){
      const i=j*3,m=j*4
      const x=b.spec[m+3],z=b.uv[i+2],bearing=b.axis[i+1]
      const code=b.spec[m+2]
      assert(Math.abs(Math.sin(bearing)-s)<1e-7)
      assert(Math.abs(Math.cos(bearing)-c)<1e-7)
      assert.equal(Math.floor(code),hall.id)
      assert.equal(Math.floor(4*(code-hall.id)),k)
      assert(Math.abs(b.p[i]-site.lot[0]-c*x-s*z)<1e-6)
      assert(Math.abs(b.p[i+2]-site.lot[1]+s*x-c*z)<1e-6)
      assert.equal(b.axis[i],a.axis[i])
      assert.equal(b.axis[i+2],a.axis[i+2])
      assert.equal(b.spec[m],a.spec[m])
      assert.equal(b.spec[m+1],a.spec[m+1])
      assert.equal(b.uv[i],a.uv[i])
      assert.equal(b.uv[i+1],a.uv[i+1])
      if(j%4===0){
        const n=a.spec[m+3],spacing=hall.id===5?4:3
        const flags=Math.round(16*(code-hall.id))%4
        assert.equal(!!(flags&1),n%spacing===0)
        assert.equal(!!(flags&2),(n+1)%spacing===0||!a.spec[m+19])
      }
    }
  }
  let vertices=0,coatings=new Set()
  const lease=clients[29],face=lease.size[1]-2.85
  const start=4.07+.272+13.972+.166,end=lease.size[0]-.6-3.035
  const width=end-start,n=Math.max(2,Math.round(width/4.129))
  for(const side of [-1,1])for(const near of [false,true]){
    const w=new Works(),g=w.g,paint=stock[theme]
    const member=(m,x,y,z,a,b,c)=>g.box(m,[x,y,face+z],[a,b,c])
    const f={...paint,member,lease,face,g:w,works:true,lining:paint.shell,lamp:paint.light,
      hot:theme==='badlands',cold:theme==='ice'}
    galleryFit(f,side,start,width,n,near,inscription)
    const pos=g.pos.slice(),centre=side*(start+(Math.floor(n/2)+.5)*width/n)
    const {data:{uv},panel,optical}=finish(prepareWorks(w))
    assert.equal(optical,0)
    let tagged=0,band=-1
    for(let j=0;j<uv.length/2;j++){
      const u=uv[2*j],v=uv[2*j+1]
      if(v<=21||v>=22)continue
      const code=panel[4*j+2]
      assert(code>=64&&code<75)
      assert(Math.abs(u+13)<.23)
      const b=(v-21)*16
      if(band<0)band=Math.floor(b)
      assert.equal(Math.floor(b),band)
      assert(Math.abs((u+13)*8-(pos[3*j]-centre))<.00001)
      const depth=Math.max(.001,Math.min(.99,face+1.122-pos[3*j+2]))
      assert(Math.abs((b-band)/.94-depth)<.00003)
      coatings.add(code)
      tagged++
    }
    assert(tagged>800,theme+' empty solar film')
    vertices+=tagged
  }
  console.log(theme,halls.length+' halls',b.p.length/12+' panes',vertices+' prepared rig vertices',coatings.size+' coatings')
}

const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const tab=await browser.newPage()
  const samples=await tab.evaluate(({curtainVertex,curtainFragment,rigFilm,halls,noise})=>{
    const surface=document.createElement('canvas')
    surface.width=surface.height=5
    const gl=surface.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:false})
    if(!gl)throw Error('WebGL2 unavailable')
    gl.disable(gl.DITHER)
    const header='#version 300 es\nprecision highp float;\n'
    const check=(flag,hint)=>{if(!flag)throw Error(hint)}
    function link(v,f){
      const program=gl.createProgram()
      for(const [kind,source] of [[gl.VERTEX_SHADER,v.replaceAll('attribute ','in ').replaceAll('varying ','out ')],
        [gl.FRAGMENT_SHADER,'out vec4 pixel;\n'+f.replaceAll('varying ','in ').replaceAll('gl_FragColor','pixel')]]){
        const shader=gl.createShader(kind)
        gl.shaderSource(shader,header+source)
        gl.compileShader(shader)
        check(gl.getShaderParameter(shader,gl.COMPILE_STATUS),gl.getShaderInfoLog(shader))
        gl.attachShader(program,shader)
      }
      gl.linkProgram(program)
      check(gl.getProgramParameter(program,gl.LINK_STATUS),gl.getProgramInfoLog(program))
      gl.useProgram(program)
      return program
    }
    const read=()=>{
      gl.clearColor(0,0,0,0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES,0,3)
      const out=new Uint8Array(4)
      gl.readPixels(2,2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,out)
      check(gl.getError()===gl.NO_ERROR,'bad GL read')
      return Array.from(out)
    }
    // The same prescribed ray across one footprint isolates the optical
    // response. No planet bending or haze in the measuring instrument.
    const pose=`vec4 inView(vec3 p){
      return vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
    }`
    const program=link(`uniform vec3 eye; uniform mat4 projection;
      float visibilityAt(vec3 p){return 1.;}`+pose+curtainVertex,curtainFragment)
    gl.uniformMatrix4fv(gl.getUniformLocation(program,'projection'),false,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
    const set3=(s,x,y,z)=>gl.vertexAttrib3f(gl.getAttribLocation(program,s),x,y,z)
    const readings=[]
    const sum=a=>a[0]+a[1]+a[2]
    for(const h of halls)for(let k=0;k<3;k++){
      const pg=h.id===3,arc=h.id===5
      const x=pg?17.68:0,z=h.z,y=5.73,H=h.soffit-h.floor
      const Y=H-(pg?7.17:arc?10.91:6.59)-.301
      const Z=pg?0:arc?17.23:16.67
      function view(dx,dy,dz,night=0,s=4.5){
        set3('position',x,y,z)
        set3('axis',0,0,1)
        set3('uv',s,y,z)
        gl.vertexAttrib4f(gl.getAttribLocation(program,'spec'),9,H,h.id+k/4,x)
        gl.uniform3f(gl.getUniformLocation(program,'eye'),x+dx,y+dy,z+dz)
        gl.uniform4f(gl.getUniformLocation(program,'air'),0,night,0,1)
        return read()
      }
      const day=view(0,0,4),night=view(0,0,4,1),grazing=view(6,0,.5)
      const edge=view(0,0,4,0,.147)
      const lamp=view(0,y-Y,Z-z,1),miss=view(0,0,-6,1)
      check(day[3]>=12&&day[3]<40,'clear view '+day)
      check(sum(day)>sum(night)+55,'night sky too bright '+night)
      check(grazing[3]>day[3]+90,'missing angular return '+grazing)
      check(edge[3]>day[3]+85,'missing gasket '+edge)
      check(sum(lamp)>sum(miss)+180,'lamp alignment '+h.id+' '+lamp+' '+miss)
      readings.push({id:h.id,climate:k,day,night,grazing,edge,lamp,miss})
    }

    const film=link(pose+'void main(){gl_Position=inView(vec3(0.));}',`
      #define PORT_FACE
      uniform vec4 tag;
      uniform float portClimate;
      `+noise+`
      void main(){
        vec3 vNormalW=vec3(0.,0.,1.);
        vec3 viewDirectionW=normalize(vec3(tag.w,0.,1.));
        vec3 vPositionW=vec3(gl_FragCoord.xy*.003,1.);
        vec3 n=vNormalW,lumenP=vec3(0.,tag.z,0.);
        vec3 dpx=vec3(.003,0.,0.),dpy=vec3(0.,.003,0.);
        vec2 vDiffuseUV=tag.xy;
        vec3 citySun=vec3(0.,1.,0.);
        int stock=65;
        float stockRough=.273,metal=.85,sunlit=1.;
        vec3 albedo=vec3(.26),glow=vec3(0.);
        `+rigFilm+`
        pixel=vec4(glow*3.,stockRough);
      }`)
    function aim(x,y,angle=0,climate=0,u=-13){
      gl.uniform4f(gl.getUniformLocation(film,'tag'),u+x*.125,21+(9+.94*.52)/16,y,angle)
      gl.uniform1f(gl.getUniformLocation(film,'portClimate'),climate)
      return read()
    }
    const clear=aim(0,2.12),clamp=aim(1.436,1.299),free=aim(1.436,2.26)
    const reserve=aim(0,2.12,0,0,-9),old=aim(0,2.12,0,0,-7)
    check(sum(clear)>20&&sum(clear)<520,'rig exposure '+clear)
    check(clamp[3]>free[3]+3,'absent torque response '+clamp+' '+free)
    check(sum(reserve)===0&&sum(old)===0,'UV reservation conflict')
    return {readings,clear,clamp,free,reserve,old}
  },{curtainVertex,curtainFragment,rigFilm,halls,noise})
  console.log('9 curtain and 5 cabinet optical samples',JSON.stringify(samples))
}finally{await browser.close()}
