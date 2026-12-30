// Hosted only. Node 24 + Playwright. No game, worker or planet build.
// Optional output argument is a JPEG proof of the live cabinet shader.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'
import { library, root, Works } from '../terrace/load.mjs'

const { streetPosters }=await library('tenants/streets.ts')
const { appendSignLights, clients }=await library('companies/spectrum.ts')
const {counterGLSL}=await library('letterpress/reader.ts')
const { transmission,exhibit,switchPlate }=await library('companies/transmission.ts')
const { prepareWorks }=await library('../port/prepared.ts')
const { posterWidth,posterHeight,campaignRows }=await library('companies/aperture.ts')
const { posters }=await library('products/survey.ts')
const { panelDepth }=await library('products/housing.ts')
const { screenFragment }=await library('../urban/media/screens.ts')
const { monumentVertex,monumentFragment,monumentLineVertex,monumentLineFragment }=await library('../urban/media/monuments.ts')
const { EMBER }=await library('../light/embers.ts')
const finish=g=>{let r;do{r=g.next()}while(!r.done);return r.value}
assert.equal(campaignRows,12)
assert.equal(new Set(clients).size,8)
const models=['shelter 0','shelter 1','shelter 2','shelter 3',
  'pavilion BROTH','pavilion BATHS','pavilion STEAM PRESS',
  ...['leaf-press','ember-flatbread','grain-mill','stitch-loft','survey-yard','shard-kiln'].map(m=>'shopfront-'+m)]
// Shop counters and service heads are physical tenant signs. Only the two side-wall cabinets serve purchased ads.
const multi=new Set(['shelter 2'])
for(const theme of ['alpine','ice','badlands']){
  let lamps=0,lo=Infinity,hi=0
  for(const name of models){
    let reference
    for(let lod=0;lod<3;lod++){
      const g=new Works()
      streetPosters(g,theme,name,lod)
      const {data}=finish(prepareWorks(g))
      const mesh={name:'Urban • fixture '+name,getVerticesData:key=>data[key]}
      const mounts=[]
      appendSignLights(mounts,mesh)
      const count=mounts.length/EMBER
      assert.equal(count,name==='pavilion BROTH'?0:multi.has(name)?2:1,theme+' '+name+' '+lod)
      if(reference)assert(mounts.every((v,i)=>Math.abs(v-reference[i])<1.e-5*(1+Math.abs(v))),name+' changed light locations')
      reference=mounts
      for(let i=0;i<mounts.length;i+=EMBER){
        const [x,y,z,p,r,g,b,size,u,v,w]=mounts.slice(i,i+EMBER)
        assert(Number.isFinite(x+y+z+p+size+r+g+b+u+v+w))
        assert(Math.abs(Math.hypot(u,v,w)-1)<1e-5 && v===0 && size>0)
        assert(Math.abs(.2126*r+.7152*g+.0722*b-1)<1.e-5)
        assert(p>0&&p<4800)
        lo=Math.min(lo,p);hi=Math.max(hi,p);lamps++
      }
    }
  }
  console.log(theme,models.length*3,'fixtures,',lamps,'optical sources, candela',lo.toFixed(1),hi.toFixed(1))
}
for(let row=0;row<campaignRows;row++){
  let left=0,right=0
  const period=2*Math.PI*1000/(318+row*17%65)
  for(let j=0;j<128;j++){
    const t=period*j/128,f=switchPlate(row,t,0)
    if(f===0)left+=period/128
    if(f===1)right+=period/128
    assert(Math.abs(f-switchPlate(row,t+2000*Math.PI,0))<.00001)
    if(row<3)assert(Math.abs(exhibit(row,t)-exhibit(row,t+2000*Math.PI))<.00001)
  }
  assert(left>6.5&&right>6.3,'short dwell '+row)
}

// Load just the printer and its literal artwork as browser ES modules.
// Both type systems and every second exposure are production code.
const modules=new Map()
modules.set('/citykit/companies/aperture',
  `export const posterWidth=${posterWidth},posterHeight=${posterHeight},campaignRows=${campaignRows}`)
modules.set('/light/pipeline','export const pipelineOf=scene=>scene')
modules.set('/light/embers','export const EMBER='+EMBER)
modules.set('/citykit/products/survey','export const posters='+JSON.stringify(posters))
modules.set('/citykit/products/housing','export const panelDepth='+panelDepth)
for(const key of ['urban/media/press','urban/media/screens','light/ink',...['alpine','ice','badlands','flight','transfer','measure','counterRoll'].map(k=>'citykit/letterpress/'+k),...['cycles','spectrum','phosphor','houses','illustrations','caps','afterglow','transmission',
  'serif','layout','wordmarks'].map(k=>'citykit/companies/'+k)]){
  modules.set('/'+key,stripTypeScriptTypes(readFileSync(new URL(key+'.ts',root),'utf8')))
}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  await page.route('**/*',route=>{
    const key=new URL(route.request().url()).pathname.replace(/\.ts$/,'')
    if(key==='/')return route.fulfill({body:'<!doctype html>',contentType:'text/html'})
    const body=modules.get(key)
    if(!body)return route.fulfill({status:404,body:key})
    return route.fulfill({body,contentType:'text/javascript'})
  })
  await page.goto('https://edition.invalid/')
  const result=await page.evaluate(async({ad,films,theme,reader})=>{
    const {printPosters}=await import('/urban/media/press')
    const plates=printPosters(theme)
    let phase
    do{phase=plates.next()}while(!phase.done)
    const {width,height,data}=phase.value
    // Inspect only the calibration-band additions. The beacon chip
    // at x1640 and all poster crops remain outside the metered area.
    const cases={alpine:[1,7,10],ice:[4,6,11],badlands:[2,9,0]}
    const watch=document.createElement('canvas')
    watch.width=1152;watch.height=626
    const desk=watch.getContext('2d')
    desk.fillStyle='#0f1419';desk.fillRect(0,0,watch.width,watch.height)
    const fill=(m,x,y,w,h)=>{desk.fillStyle=m;desk.fillRect(x,y,w,h)}
    const info=(words,x,y,stock,size)=>{
      desk.font='600 '+size+'px system-ui';desk.fillStyle=stock;desk.fillText(words,x,y)
    }
    info(({alpine:'RANGE    /    Barlow Semi Condensed',ice:'FROST    /    IBM Plex Sans',badlands:'COPPER    /    Archivo Narrow'})[theme],26,35,'#d6dedf',19)
    info('RETURN WINDOWS     /     PRINT PROOF',796,35,'#8498a2',15)
    let total=0
    for(const [i,r] of cases[theme].entries())for(let alt=0;alt<2;alt++){
      const sw=[356,158,147][i],sl=i?Math.round(1954-sw/2):1681
      const paint=document.createElement('canvas');paint.width=sw;paint.height=34
      const q=paint.getContext('2d'),box=q.createImageData(sw,34)
      let lit=0
      for(let y=0;y<34;y++)for(let x=0;x<sw;x++){
        const offset=4*(x+sw*y),ptr=4*(sl+x+width*(r*256+213+y))
        for(let ch=0;ch<3;ch++)box.data[offset+ch]=alt?data[ptr+3]:data[ptr+ch]
        box.data[offset+3]=255
        if(box.data[offset]>112)lit++
      }
      if(lit<138||lit>sw*20)throw Error('ink area '+[i,r,alt,lit])
      total+=lit;q.putImageData(box,0,0)
      const left=i===2?606:26,top=(i===0?86:368)+126*alt
      if(!alt)info(['STEAM PRESS','BROTH','BATHS'][i],left,top-11,'#a9b6bc',14)
      fill('#25333c',left-1,top-1,sw*3+2,104)
      desk.drawImage(paint,left,top,sw*3,102)
    }
    const inkStrip=watch.toDataURL('image/png').split(',')[1]
    // Integrate both actual atlas plates with the production finite-area
    // source. Only the scene's local-light set is provided by this fixture.
    const {afterglow}=await import('/citykit/companies/afterglow')
    const {EMBER}=await import('/light/embers')
    const {display}=await import('/urban/media/screens')
    const {exhibit,switchPlate}=await import('/citykit/companies/transmission')
    const scene={haze:{local:new Set()}}
    const root={getScene:()=>scene,onDisposeObservable:{addOnce(){}},
      computeWorldMatrix:()=>({m:[.6,0,.8,0,0,1,0,0,-.8,0,.6,0,140,0,20,1]})}
    let clear=0,low=Infinity,high=0
    const eye={x:0,z:0,y:120}
    const media=({p:[],spec:[],index:[],uv:[],axis:[]})
    for(let row=0;row<12;row++){
      const angle=(row+1)*2.39996
      const phase=(row+.039)/12
      display(media,{phase,scale:0,row,lot:[43*row,34,127,141,88,517,Math.cos(angle),Math.sin(angle),row%2?49:5]},true)
    }
    const sites=['serevin','tenrib','vaulsh'].map((id,i)=>({id,x:i*600,y:110,z:0,height:485,width:289}))
    const glow=afterglow(root,media,sites,phase.value,theme)
    const source=[...scene.haze.local][0]
    if(!glow||!source)throw Error('Missing commercial area lights')
    const frames=[]
    for(const t of [0,.337,2.56,5.37,8.475,12.1,16.08,19.38]){
      glow.update(eye,1,t,1/1.7e6)
      const {count,data}=source
      if(count<=15)throw Error('Missing metered displays')
      const frame=[]
      for(let i=0;i<count;i++){
        const k=i*EMBER
        const [x,y,z,p,r,g,b,size,u,v,w]=data.subarray(k,k+11)
        if(!Number.isFinite(x+y+z+p+r+g+b+size+u+v+w)||p<=0||size<=0)throw Error('Non-finite lamp')
        if(Math.abs(.2126*r+.7152*g+.0722*b-1)>.00005)throw Error('Energy lost through colour change')
        if(i>=15&&Math.abs(Math.hypot(u,v,w)-1)>.00005)throw Error('Lost display normal')
        frame.push(p);low=Math.min(low,p);high=Math.max(high,p)
      }
      frames.push(frame)
    }
    if(frames.some(q=>q.length!==frames[0].length))throw Error('Light added mid-cycle')
    for(let i=0;i<frames[0].length;i++){
      const p=frames.map(q=>q[i])
      if(Math.max(...p)/Math.min(...p)>1.003)clear++
    }
    if(clear<.7*frames[0].length)throw Error('Unaffected light field '+clear+'/'+frames[0].length)
    const input=source.data
    glow.update(eye,1,0,0)
    const centreY=source.data[1]
    glow.update(eye,1,0,1/1.7e6)
    if(Math.abs(centreY-source.data[1]-(140*140+20*20)/1.7e6)>.0001)throw Error('Uncorrected source elevation')
    if(input!==source.data||switchPlate(1,0,0)!==0||exhibit(2,0)!==0)throw Error('Unstable light path')
    glow.update({x:9800,z:9800,y:600},1,0)
    if(source.count)throw Error('Out-of-range lamps active')
    glow.dispose()
    if(scene.haze.local.size)throw Error('Disposed lamps active')
    const meter={clear,total:frames[0].length,low,high}
    const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
    const canvas=make(560,944)
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true})
    if(!gl)throw Error('WebGL 2 unavailable')
    const head='#version 300 es\n#define WEBGL2\nprecision highp float;\n'
    function link(vertex,fragment){
      const program=gl.createProgram()
      const add=(kind,src)=>{
        const shader=gl.createShader(kind)
        gl.shaderSource(shader,head+src)
        gl.compileShader(shader)
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
        gl.attachShader(program,shader)
      }
      add(gl.VERTEX_SHADER,vertex.replaceAll('attribute ','in ').replaceAll('varying ','out '))
      add(gl.FRAGMENT_SHADER,'out vec4 outputColour;\n'+fragment.replaceAll('varying ','in ').replaceAll('gl_FragColor','outputColour'))
      gl.linkProgram(program)
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
      return program
    }
    for(const [vertex,fragment] of films)
      link('uniform vec4 air;uniform vec3 eye;uniform mat4 worldView,projection;vec4 inView(vec3 p){return worldView*vec4(p,1.);}\n'+vertex,fragment)
    const p=link(`uniform vec4 area; out vec4 printSpec; out vec3 film; out float gain;
      void main(){
        vec2 q=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
        gl_Position=vec4(q*2.-1.,0.,1.);
        film=vec3(q.x,1.-q.y,0.);printSpec=area;gain=.96;
      }`,ad)
    gl.useProgram(p)
    gl.disable(gl.DITHER)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,data)
    gl.generateMipmap(gl.TEXTURE_2D)

    const shader=link(`out vec2 clipAt;
      void main(){
        vec2 q=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
        gl_Position=vec4(q*2.-1.,0.,1.);
        clipAt=vec2(q.x,1.-q.y);
      }`,
      'uniform highp sampler2D cityPosters;uniform vec4 dims;uniform vec4 clock;in vec2 clipAt;\n'+reader+
      `void main(){
        vec2 sheet=dims.xy+dims.zw*clipAt;
        vec2 at=(sheet+vec2(0.,clock.x*256.))/vec2(2048.,3072.);
        vec4 plate=texture(cityPosters,at);
        vec3 outInk=counterPrint(sheet,plate,clock.x,clock.y,0.,clock.z,clock.w);
        gl_FragColor=vec4(pow(clamp(outInk,0.,1.),vec3(.51)),1.);
      }`)
    gl.useProgram(shader)
    const closePage=make(1182,689),closeQ=closePage.getContext('2d')
    closeQ.fillStyle='#101418';closeQ.fillRect(0,0,1182,689)
    closeQ.font='bold 18px system-ui';closeQ.fillStyle='#d5dddf'
    closeQ.fillText(({ice:'FROST     /     IBM Plex Sans',alpine:'RANGE     /     Barlow Semi Condensed',badlands:'COPPER     /     Archivo Narrow'})[theme],28,37)
    closeQ.font='bold 13px system-ui';closeQ.fillStyle='#8299a4'
    closeQ.fillText('SERVICE WINDOWS       /       NEAR DETAIL',860,36)
    let closeFrames=0,inkMin=Infinity,inkMax=0
    const ticks=[.17,.448,.451,.456,.46,.4624,.4625,.4626,.468,.476,.53,.65,.935,.949,.9495,.95,.963,.989]
    for(const [i,row] of cases[theme].entries()){
      for(const col of i?[1]:[0,1]){
        const n=col===0?1764:1954
        let back=null,changed=0
        const W=460,H=96
        gl.viewport(0,0,W,H)
        for(const [j,t] of ticks.entries()){
          gl.uniform4f(gl.getUniformLocation(shader,'dims'),n-81,213,162,34)
          gl.uniform4f(gl.getUniformLocation(shader,'clock'),row,t,162/W,1)
          gl.drawArrays(gl.TRIANGLES,0,3)
          const inky=new Uint8Array(W*H*4)
          gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,inky)
          const count=inky.filter((x,i)=>i%4===0&&x>107).length
          inkMin=Math.min(inkMin,count)
          inkMax=Math.max(inkMax,count)
          if(count<1200||count>22700)throw Error('blank or flooded '+[row,col,t,count])
          if(back&&inky.some((x,k)=>x!==back[k]))changed++
          back=inky;closeFrames++
          if(t===.17||t===.65){
            const l=(i===0?col:i-1)*563+28,top=(i?390:76)+(t===.17?0:135)
            closeQ.drawImage(canvas,0,944-H,W,H,l,top,560,118)
          }
        }
        if(col===0&&changed!==0)throw Error('brand blinked')
        // Copper's steam vent has three fixed louvres. An edit here would
        // mean stray text or another light leaked into the service strip.
        const expected=theme==='badlands'&&row===9 ? 0:2
        if(col===1&&changed!==expected)throw Error('counter edit count '+[row,changed,expected])
      }
    }
    // Guard the fold against mismatched source rows even at half texels.
    for(const row of cases[theme]){
      for(let i=-3;i<=3;i++)for(let x=1694;x<2026;x++)for(let k=0;k<4;k++){
        const a=data[4*(x+width*(((row+4)%12)*256+249+i))+k]
        const b=data[4*(x+width*(((row+8)%12)*256+214+i))+k]
        if(a!==b)throw Error('discontinuous fold '+[theme,row,x,i,k,a,b])
      }
    }
    if(gl.getError())throw Error('readout GL failure')
    const closeInk=closePage.toDataURL('image/png').split(',')[1]
    gl.useProgram(p)
    const area=gl.getUniformLocation(p,'area'),air=gl.getUniformLocation(p,'air')
    const page=make(1412,1904),proof=page.getContext('2d')
    proof.fillStyle='#141719';proof.fillRect(0,0,page.width,page.height)
    proof.font='12px monospace';proof.fillStyle='#c1c6cb'
    for(const [x,label] of [[12,'BILLBOARD    /    FIRST EXPOSURE'],[397,'SECOND EXPOSURE'],
      [786,'TRANSIT'],[1009,'FASCIA  +  RETURN']])proof.fillText(label,x,19)
    const report=[],apertures=[]
    for(let row=0;row<12;row++){
      const paint=(w,h,a,b,t,x,y,u,v,clip=h,night=1)=>{
        gl.viewport(0,0,w,h)
        gl.uniform4f(area,a,b,row,0)
        gl.uniform4f(air,6283.185307*t/(318+row*17%65),night,0,1)
        gl.drawArrays(gl.TRIANGLES,0,3)
        if(u)proof.drawImage(canvas,0,944-h,w,clip,x,y,u,v)
        const bytes=new Uint8Array(w*clip*4)
        gl.readPixels(0,h-clip,w,clip,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
        if(gl.getError()!==gl.NO_ERROR)throw Error('GL error row '+row)
        return bytes
      }
      const y=30+156*row
      const front=paint(560,240,42,18,.12,12,y,373,149)
      const alt=paint(560,240,42,18,.67,397,y,373,149)
      const move=paint(560,240,42,18,.27)
      const portrait=paint(240,944,24,94.4,.12,782,y,106,149,336)
      const vertical=paint(240,944,24,94.4,.67,894,y,106,149,336)
      const neon=paint(560,64,29,2.14,.12,1014,y+4,385,54)
      const strip=paint(560,64,29,2.14,.67,1014,y+79,385,54)
      const light=(arr,k)=>arr[k]*.2126+arr[k+1]*.7152+arr[k+2]*.0722
      if(row===3){
        // The wide stock is visible at roughly this footprint in Copper.
        const probes=[]
        for(let z of [1,2,4]){
          const exposure=paint(560/z,240/z,42,18,.12)
          const sample=(x0,x1,y0,y1)=>{
            let values=[]
            for(let x=Math.ceil(x0/z);x<Math.floor(x1/z);x++)
              for(let y=Math.ceil(y0/z);y<Math.floor(y1/z);y++){
                const k=((240/z-1-y)*560/z+x)*4
                values.push(light(exposure,k))
              }
            values.sort((a,b)=>a-b)
            return [.02,.10,.5,.90,.985].map(p=>+values[Math.floor(p*values.length)].toFixed(1))
          }
          const lines=[sample(29,260,46,89),sample(63,300,102,146)]
          const engraving=sample(337,514,14,226)
          probes.push({z,lines,engraving})
        }
        apertures.push({Marlowe:JSON.stringify(probes)})
      }
      if(row===1||row===4){
        // Find the real ink of each phrase absent from the other. A
        // wipe across even half a word used to read ORBITAEXCHANGE.
        const left=[],right=[]
        for(let x=295;x<=472;x++)for(let yy=16;yy<48;yy++){
          const i=(yy*560+x)*4
          const a=light(neon,i),b=light(strip,i)
          if(a>94&&b<17)left.push(i)
          if(b>94&&a<17)right.push(i)
        }
        const fraction=(frame,indices)=>{
          let n=0
          for(const i of indices)if(light(frame,i)>31)n++
          return n/indices.length
        }
        if(Math.min(left.length,right.length)<50)throw Error('Unregistered fascia '+row)
        for(const night of [0,1]){
          let both=0,closed=0
          for(const centre of [.4625,.9495])for(let j=-10;j<=10;j++){
            const frame=paint(560,64,29,2.14,centre+j*.0031,0,0,0,0,64,night)
            const a=fraction(frame,left),b=fraction(frame,right)
            both=Math.max(both,Math.min(a,b))
            if(Math.max(a,b)<.02)closed++
          }
          if(both>.048||closed<2)throw Error('Ghost lettering '+[row,night,both,closed])
          apertures.push({row,night,left:left.length,right:right.length,both,closed})
        }
      }
      if(row===3){
        // Downlit Marlowe concession. Contrast and surviving weight are
        // measured separately on each line of the short title.
        for(const [y0,y1] of [[232,264],[273,309]]){
          let ink=0,stock=0,black=255,paper=0
          for(let x=22;x<219;x++)for(let j=y0;j<=y1;j++){
            const l=light(portrait,(x+(335-j)*240)*4)
            if(l<25)ink++
            if(l>70)stock++
            black=Math.min(black,l);paper=Math.max(paper,l)
          }
          if(ink<120||stock<230||paper-black<65)throw Error('Faint title '+[y0,ink,stock,black,paper])
          apertures.push({row,y0,ink,stock,black,paper})
        }
      }
      const mean=(a,b)=>{
        let n=0
        for(let j=0;j<a.length;j+=4)
          n+=Math.abs(a[j]-(b?.[j]??0))+Math.abs(a[j+1]-(b?.[j+1]??0))+Math.abs(a[j+2]-(b?.[j+2]??0))
        return n*4/(3*a.length)
      }
      report.push([mean(front),mean(alt),mean(front,alt),mean(front,move),mean(vertical,portrait),mean(neon,strip)])
    }
    return {closeInk,closeFrames,inkMin,inkMax,proof:inkStrip,total,meter,report,apertures,image:page.toDataURL('image/jpeg',.94).split(',')[1]}
  },{reader:transmission+counterGLSL,ad:screenFragment,films:[[monumentVertex,monumentFragment],[monumentLineVertex,monumentLineFragment]],theme:process.env.THEME??'alpine'})
  if(process.argv[2])writeFileSync(process.argv[2],Buffer.from(result.image,'base64'))
  writeFileSync('print-'+process.env.THEME+'.png',Buffer.from(result.proof,'base64'))
  writeFileSync('contact-'+process.env.THEME+'.png',Buffer.from(result.closeInk,'base64'))
  console.log('contact',result.closeFrames,result.inkMin,result.inkMax)
  console.log('Measured finite lamps',result.meter)
  console.log('Fascia shutter and lettering',result.apertures)
  console.log('mean RGB, A, B, A to B, motion while reading, transit change, fascia change')
  for(const [row,metrics] of result.report.entries())console.log(row,metrics.map(x=>+x.toFixed(3)))
  for(const [row,[a,b,change,motion,portrait,neon]] of result.report.entries()){
    assert(a>1&&b>1&&change>1&&motion>.01&&portrait>1&&neon>.01,'failed impression '+row)
  }
}finally{await browser.close()}
