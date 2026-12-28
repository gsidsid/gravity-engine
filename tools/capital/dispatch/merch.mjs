// Hosted Node 24 + Playwright. Run with optional output JPEG argument.
// Exercise the actual displayWindow fragment and count visible product
// pixels after shelf clipping and occlusion by the counter and returns.
import {writeFileSync} from 'node:fs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {glassGLSL,paneHash,roomLights}=await library('../light/rooms.ts')
const {shopPitch}=await library('fitout/openings.ts')
const scenes=(process.env.THEMES||'alpine,ice,badlands').split(',')
const tags=scenes.map(v=>['alpine','ice','badlands'].indexOf(v))
async function physical(){
  const {address}=await library('../urban/fronts/site.ts')
  const {buildingWorks}=await library('fabric/surfaces.ts')
  const {display}=await library('../urban/fronts/fittings.ts')
  const {cross,dot,sub}=await library('../vessel/geometry.ts')
  const at=(a,i)=>a.slice(3*i,3*i+3)
  const fmt=a=>a.map(v=>+v.toFixed(4)).join(',')
  const ref=p=>p.method+'('+fmt(p.low.map((v,i)=>(v+p.high[i])*.5))+')'
  const flags=new Set(),counts=new Map()
  let windows=0,triangles=0,drawings=0
  for(const theme of scenes)for(let id=0;id<12;id++)for(const hall of [false,true])for(const s of [-1,1]){
    const kit=new Works(),record=capture(kit),b=address(buildingWorks(kit,theme),theme,id,2)
    const [name,trade]=(hall?b.plan.hall:b.plan.street)[s<0?0:1]
    const span=hall?b.front-b.back:b.edge-b.side,wide=Math.min(11.81,span*.396)
    const x=-s*span*.174,y=trade==='ticket'?.973:trade==='cafe'?.769:.573
    display(b,trade,x,wide,y)
    const tag=theme+'/'+(90+id)+'/'+name,g=kit.g,parts=record()
    const list=counts.get(trade)??[]
    list.push(g.idx.length/3)
    counts.set(trade,list)
    windows++;triangles+=g.idx.length/3;drawings+=parts.length
    if(!g.idx.length||![g.pos,g.norm,g.uv,g.finish,g.tint].every(v=>v.every(Number.isFinite)))flags.add(tag+' buffer')
    for(const p of parts){
      if(Math.max(x-p.low[0],p.high[0]-x)>wide/2||p.low[1]<y-.175||p.high[1]>3.384||
        p.low[2]<-1.672||p.high[2]>.078)flags.add(tag+' outside '+ref(p)+' '+fmt(p.low)+' '+fmt(p.high))
      if(p.high[1]>3.14&&p.high[2]>-.667)flags.add(tag+' header '+ref(p))
    }
    for(const hit of skins(g,parts))flags.add(tag+' overlap '+hit)
    for(const group of islands(g,parts))flags.add(tag+' loose '+group.length+' '+group.slice(0,4).map(ref).join(' '))
    for(let j=0;j<g.idx.length;j+=3){
      const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>at(g.pos,i))
      const n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n)
      if(!(area>1e-10)||ids.some(i=>dot(n,at(g.norm,i))>-.63*area))flags.add(tag+' winding '+fmt(a))
    }
  }
  for(const [trade,n] of counts)console.log(trade,n.length,'triangles',Math.min(...n),Math.max(...n))
  console.log({windows,triangles,drawings,flags:flags.size})
  for(const item of [...flags].slice(0,+(process.env.LIMIT??150)))console.log(item)
  if((flags.size||windows!==48*scenes.length)&&process.env.STRICT!=='0')process.exitCode=1
}
if(process.env.PHYSICAL!=='0')await physical()
if(process.env.PHYSICAL==='only')process.exit(process.exitCode??0)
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
      .replace(/void paneBox\([^{}]*\)\s*\{/,v=>v+'calls.x+=1.;')
      .replace(/bool goodsRound\([^{}]*\)\s*\{/,v=>v+'calls.y+=1.;')
      .replace(/void stockUnit\([^{}]*\)\s*\{/,v=>v+'calls.z+=1.;')
      .replace('int bank=(lease+trade)%3;','int bank=(lease+trade)%3;calls.w=1.+float(lease);')
      .replace(/displayFit\(o,d,[^;]*;\s*vec3 q=o\+d\*h\.t;/,v=>v+
        'sampled=vec2(h.shine,(h.t<reach&&q.z<2.832&&q.y<2.076&&(h.shine<12.||h.shine>=25.))?1.:0.);')
    if(!inspected.includes('sampled=vec2'))throw Error('Missing counter tap')
    if(['x','y','z','w'].some(a=>!inspected.includes('calls.'+a)))throw Error('Missing diagnostic tap')
    stage(gl.FRAGMENT_SHADER,'#define PORT_FACE\n#define DIFFUSE\n#define PANES\nvec4 seen,calls;vec2 sampled;\n'+inspected+`
      uniform vec4 setup,ray;
      uniform int pass;
      out vec4 pixel;
      void main(){
        seen=vec4(0.);calls=vec4(0.);sampled=vec2(0.);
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
        pixel=pass==2?vec4(calls.xyz/255.,1.):pass==3?vec4(calls.w/255.,sampled.x/255.,sampled.y,1.):
          pass==0?vec4(sqrt(light/(1.+light)),1.):seen;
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
      const calls={},layouts=new Set(),profiles=[]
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
        const mask=diagnostic===3?new Uint8Array(w*h):null
        const pixels=[0,0,0]
        for(let i=0;i<rgb.length;i+=4){
          if(rgb[i]===255&&rgb[i+2]===255&&rgb[i+1]<=52)
            throw Error((rgb[i+1]===0?'nonfinite':rgb[i+1]<40?'negative light':'coating')+' '+[climate,seed,side,foot,i])
          if(diagnostic===3){
            if(rgb[i])layouts.add(rgb[i])
            const code=rgb[i+1]
            const kind=rgb[i+2]?1:code>=12&&code<=20?2:code>=22&&code<=24?3:0
            if(kind){pixels[kind-1]++;mask[i>>2]=kind}
            continue
          }
          if(diagnostic===2){
            const metric=calls[foot]??={pixels:0,total:[0,0,0],peak:[0,0,0]}
            metric.pixels++
            for(let k=0;k<3;k++){
              metric.total[k]+=rgb[i+k];metric.peak[k]=Math.max(metric.peak[k],rgb[i+k])
            }
            if(rgb[i+2]>1||foot>.047&&rgb[i+2]||foot>.135&&(rgb[i]||rgb[i+1]))
              throw Error('Unbounded fragment '+[climate,seed,foot,i,...rgb.slice(i,i+3)])
            continue
          }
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
        if(mask)profiles.push({seed,pixels,mask})
        views++
        return {visible,rgb}
      }
      for(const [i,seed] of seeds.entries()){
        for(const side of [0,1]){
          const {visible}=shot(seed,side,true)
          if(i%5)continue
          if(!side){
            for(const foot of [.014,.057,.145])shot(seed,side,2,foot)
            shot(seed,side,3)
          }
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
      const metrics=Object.fromEntries(Object.entries(calls).map(([f,c])=>[f,
        {mean:c.total.map(v=>+(v/c.pixels).toFixed(3)),peak:c.peak}]))
      const diffs=[]
      for(const [j,s] of profiles.entries()){
        if(s.pixels.some(count=>count<24))throw Error('Invisible tenant part '+[s.seed,...s.pixels])
        for(const p of profiles.slice(0,j)){
          const changed=[0,0,0]
          for(let i=0;i<p.mask.length;i++){
            const a=p.mask[i],b=s.mask[i]
            if(a===b)continue
            if(a)changed[a-1]++
            if(b)changed[b-1]++
          }
          const ratios=changed.map((v,k)=>+(v/(p.pixels[k]+s.pixels[k])).toFixed(3))
          if(ratios.some(v=>v<.04))throw Error('Near-identical tenant silhouettes '+[p.seed,s.seed,...ratios])
          diffs.push([p.seed,s.seed,...ratios])
        }
      }
      if(layouts.size!==3||calls[.014].peak.some(k=>k===0))throw Error('Coverage '+JSON.stringify([Array.from(layouts),metrics]))
      const used=Object.values(tally).filter(v=>v>40).length
      if(used<4||near<400||maximum-minimum<.09||offset<1200)throw Error('Insufficient range '+JSON.stringify(tally))
      record.push({climate:labels[climate],views,used,cells,near,meanDepthMM:Math.round(1000*depth/near),
        tenants:layouts.size,boxCylinderAndStockCalls:JSON.stringify(metrics),
        counterShelfAndLightPx:profiles.map(s=>[s.seed,...s.pixels]),silhouetteDelta:diffs,
        rangeMM:[minimum,maximum].map(v=>Math.round(1000*v)),visiblePixels:tally})
    }
    return {jpg:proof.toDataURL('image/jpeg',.94).split(',')[1],records:record}
  },{source:glassGLSL,pitch:shopPitch,seeds:selected,tags})
  for(const record of records)console.log(record)
  if(process.argv[2])writeFileSync(process.argv[2],Buffer.from(jpg,'base64'))
}finally{await browser.close()}
