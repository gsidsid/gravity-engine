// Hosted Node 24 + Playwright. Run with optional output JPEG argument.
// Exercise the actual displayWindow fragment and count visible product
// pixels after shelf clipping and occlusion by the counter and returns.
import {writeFileSync} from 'node:fs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {library} from '../terrace/load.mjs'
const {glassGLSL,paneHash,roomLights}=await library('../light/rooms.ts')
const {shopPitch}=await library('fitout/openings.ts')
const scenes=(process.env.THEMES||'alpine,ice,badlands').split(',')
const tags=scenes.map(v=>['alpine','ice','badlands'].indexOf(v))
const seats=[]
for(let seed=1;seed<300;seed++){
  const at=seed*7%97
  const on=roomLights({corner:[0,0,0],across:[2*shopPitch,0,0],up:[0,3.701,0],shop:true,seed,id:3}).length
  const rank=v=>paneHash(seed+Math.fround(v),at+Math.fround(v))
  if(on&&rank(29.1)<.544&&rank(23)>.5)seats.push({seed,style:rank(55.2)})
}
const seeds=seats.sort((a,b)=>a.style-b.style)
const selected=Array.from({length:12},(_,i)=>seeds[Math.floor((i+.5)*seeds.length/12)].seed)
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  const {jpg,records}=await page.evaluate(({source,pitch,seeds,tags})=>{
    const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
    const w=478,h=271,probe=canvas(w,h),proof=canvas(2*w+40,(h+39)*tags.length*3+11)
    const pen=proof.getContext('2d')
    pen.fillStyle='#171919'
    pen.fillRect(0,0,proof.width,proof.height)
    pen.font='13px monospace'
    pen.fillStyle='#dfd9cc'
    const gl=probe.getContext('webgl2',{preserveDrawingBuffer:true,alpha:false,antialias:false})
    if(!gl)throw Error('WebGL2 unavailable')
    const program=gl.createProgram()
    function stage(type,src){
      const object=gl.createShader(type)
      gl.shaderSource(object,'#version 300 es\nprecision highp float;precision highp int;\n'+src)
      gl.compileShader(object)
      if(!gl.getShaderParameter(object,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(object))
      gl.attachShader(program,object)
    }
    stage(gl.VERTEX_SHADER,'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}')
    // The diagnostic tap is appended only in the temporary WebGL programme.
    const point='vec3 at=origin+h.t*view;'
    if(!source.includes(point))throw Error('No shop stock branch')
    const inspected=source.replace(point,point+' seen=vec4(float(kind+2)/255.,at.z,h.shine==1.?1.:0.,1.);')
    stage(gl.FRAGMENT_SHADER,'#define PORT_FACE\n#define DIFFUSE\n#define PANES\nvec4 seen;\n'+inspected+`
      uniform vec4 setup,ray;
      uniform int pass;
      out vec4 pixel;
      void main(){
        seen=vec4(0.);
        vec2 span=vec2(setup.x,3.701);
        vec2 grid=gl_FragCoord.xy/vec2(239.,271.);
        vec3 d=normalize(vec3(grid*span+vec2(-span.x+ray.x,.63-ray.y),ray.z));
        Pane p=displayWindow(fract(grid)*span,span,floor(grid),vec2(2.,1.),setup.y,int(setup.z),
          .63,d,vec4(.62,.54,.41,.52*setup.w),vec2(ray.w),1.-setup.w,setup.w*.5);
        bool bad=any(isnan(p.glow))||any(isinf(p.glow));
        bool below=any(lessThan(p.glow,vec3(-.001)));
        bool coating=abs(length(p.normal)-1.)>.0001||p.rough<.04||p.rough>1.;
        if(bad||below||coating){pixel=vec4(1.,bad?0.:below?.1:.2,1.,1.);return;}
        vec3 light=max(vec3(0.),p.glow)*2.63;
        pixel=pass==0?vec4(sqrt(light/(1.+light)),1.):seen;
      }`)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    gl.disable(gl.DITHER)
    const loc=k=>gl.getUniformLocation(program,k)
    const record=[],labels=['RANGE','FROST','COPPER']
    const names=['chart rolls','optics','axial drives','windings','flasks','cartridges','crocks','road cases','boxes']
    for(const [page,climate] of tags.entries()){
      const tally=Object.fromEntries(names.map(n=>[n,0]))
      let views=0,near=0,cells=0,depth=0,minimum=1,maximum=0,offset=0
      function shot(seed,side,diagnostic,foot=.014) {
        gl.uniform4f(loc('setup'),pitch,seed,climate,side?0:1)
        gl.uniform4f(loc('ray'),side?-3.016:.54,1.65,side?4.93:7.83,foot)
        gl.uniform1i(loc('pass'),+diagnostic)
        gl.drawArrays(gl.TRIANGLES,0,3)
        const rgb=new Uint8Array(w*h*4)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgb)
        if(gl.getError()!==gl.NO_ERROR)throw Error('Readback failed')
        let visible=0
        for(let i=0;i<rgb.length;i+=4){
          if(rgb[i]===255&&rgb[i+2]===255&&rgb[i+1]<=52)
            throw Error((rgb[i+1]===0?'nonfinite':rgb[i+1]<40?'negative light':'coating')+' '+[climate,seed,side,foot,i])
          if(!diagnostic||!rgb[i])continue
          if(foot>=.047)throw Error('Close shelf shading at distance')
          cells++
          if(rgb[i+2]!==255)continue
          const name=names[rgb[i]-2]
          if(!name)throw Error('Unknown product class '+rgb[i])
          tally[name]++
          const value=rgb[i+1]/255
          minimum=Math.min(value,minimum)
          maximum=Math.max(value,maximum)
          near++;depth+=value
          visible++
        }
        views++
        return {visible,rgb}
      }
      for(const [i,seed] of seeds.entries()){
        for(const side of [0,1]){
          const {visible}=shot(seed,side,true)
          if(i%5)continue
          const top=(page*3+i/5)*(h+39)
          const x=side?w+25:15
          const {rgb}=shot(seed,side,false)
          pen.fillText(labels[climate]+'   '+seed+'    '+(side?'RAIN / NIGHT':'DAY')+'    '+visible+' px',x,top+24)
          pen.drawImage(probe,x,top+32)
          if(side===1){
            const base=shot(seed,0,false).rgb
            for(let k=0;k<base.length;k+=4)offset+=Math.abs(base[k]-rgb[k])
          }
        }
      }
      shot(seeds[0],0,true,.057)
      const used=Object.values(tally).filter(v=>v>40).length
      if(used<4||near<400||maximum-minimum<.09||offset<1200)throw Error('Insufficient range '+JSON.stringify(tally))
      record.push({climate:labels[climate],views,used,cells,near,meanDepthMM:Math.round(1000*depth/near),
        rangeMM:[minimum,maximum].map(v=>Math.round(1000*v)),visiblePixels:tally})
    }
    return {jpg:proof.toDataURL('image/jpeg',.94).split(',')[1],records:record}
  },{source:glassGLSL,pitch:shopPitch,seeds:selected,tags})
  for(const record of records)console.log(record)
  if(process.argv[2])writeFileSync(process.argv[2],Buffer.from(jpg,'base64'))
}finally{await browser.close()}
