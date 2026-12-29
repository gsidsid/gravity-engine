// MISSION=snowport node tools/capital/dispatch/rimeBanks.mjs seatplan/live.json
// Compare both sides of the photographed street with other actual doors.
// Every input triangle retains its terrace position, heat bit and drain tag.
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {address,building}=await library('../urban/chart.ts')
const {sills,paving}=await library('../urban/terraces.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {accessLots}=await library('access/routes.ts')
const {winterLots,registerWinterSeats}=await library('access/frostSites.ts')
const {setback}=await library('../urban/pavement/survey.ts')
const {curbWalk,walkWidth}=await library('access/frostWalks.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {RainShadow,cityWeatherShader}=await library('glazing/rainShadow.ts')
const {snowNoise}=await library('../light/snow.ts')
const {soakShader}=await library('../light/rain.ts')
const {streetRime}=await library('../urban/pavement/rime.ts')
const raw=JSON.parse(readFileSync(process.argv[2],'utf8')),city=raw.capital??raw.site?.capital
assert.equal(city.gate[6],2)
assert.ok(soakShader.includes(streetRime))
const home=298,first=city.wards[home]
const service=streetPlan(city),kit=inventory('ice'),masks=sills(city),fixtures={},lots=new Map()
registerWinterSeats(fixtures,i=>furnish(city.wards[i],service,kit))
const nearest=city.wards.map((w,i)=>[i,Math.hypot(w[0]-first[0],w[1]-first[1])]).sort((a,b)=>a[1]-b[1])
const sites=[]
for(const [i] of nearest){
  const w=city.wards[i],[,,, ,,, , ,start,count,use]=w
  if(use<4||use>=12||count<1)continue
  for(let j=start;j<start+count;j++){
    const q=address(city,j),[x,z,u,v,,f,,t]=q
    if(t%2||f<90||f>98||Math.sign(z)!==(t===2?1:-1)||u<18||Math.abs(x)<19)continue
    if(i===home&&![3306,3296,3297].includes(j))continue
    const footprint=accessLots(city,w),{street:line,cross}=setback(footprint)
    if(Math.abs(Math.abs(z)-v-line)>.055||line<12.61||line>16.6)continue
    const span=Math.min(u-3.1,20),dx=Math.sign(x)*(Math.abs(x)-span-3>cross+1?-1:1)
    const x0=x+dx*2.8
    if(Math.abs(x0+dx*span)+.8>w[2])continue
    const dz=Math.sign(z),chase=6.199+.57*(line-6.199)
    if(!lots.has(i)){
      const work=new Works(),plots=winterLots(fixtures,city,i,footprint)
      paving(work,...structuredClone(['ice',w[2],w[3],masks[i],false,use-4,plots,w[11]]))
      const task=prepareWorks(work,false,true)
      let r=task.next()
      while(!r.done)r=task.next()
      lots.set(i,r.value)
    }
    const {data:{position:p,normal:n,indices:idx},panel}=lots.get(i)
    const low=curbWalk-.15,high=line-walkWidth+.15
    const faces=[]
    let drain=0
    for(let k=0;k<idx.length;k+=3){
      const ix=[idx[k],idx[k+1],idx[k+2]]
      if(ix.some(a=>Math.abs(p[a*3+1])>.0001||n[a*3+1]<.95))continue
      if(ix.every(a=>dx*(p[a*3]-x0)<0)||ix.every(a=>dx*(p[a*3]-x0)>span)||
         ix.every(a=>dz*p[a*3+2]<low)||ix.every(a=>dz*p[a*3+2]>high))continue
      const hot=panel[ix[0]*4]<-.5
      const grate=ix.every(a=>panel[a*4+2]===79&&panel[a*4+3]<.49&&Math.abs(dz*p[a*3+2]-chase)<.0286)
      if(!hot&&grate)drain++
      for(const a of ix)faces.push(p[a*3],p[a*3+2],hot?1:0,grate?1:0)
    }
    if(!drain)continue
    const map=new RainShadow(),lot=building(w,q)
    map.begin({x:w[0],y:w[4]+1.65,z:w[1]})
    map.pavement(0,w[0],w[4],w[1],w[6],w[7],w[2],w[3],line)
    map.address(0,f*4,lot[0],lot[4],lot[1],lot[6],lot[7],u,v)
    sites.push({i,j,f,x,z,line,origin:[x0,dz*low,dx*span,dz*(high-low)],rows:Array.from(map.rows),faces,drain})
    if(i!==home)break
  }
  if(sites.length>=8)break
}
assert.ok(sites.length>=5)
for(const j of [3306,3296,3297])assert.ok(sites.some(site=>site.j===j),'missing photographed frontage '+j)
console.log('strips',sites.map(s=>[s.i,s.j,s.f,s.line,s.drain]))
const code=cityWeatherShader+snowNoise+soakShader.match(/struct Snow\{[^}]+\};/)[0]+'\n'+
  soakShader.slice(soakShader.indexOf('vec3 bankSlope('),soakShader.indexOf('vec3 windRelief('))+streetRime
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
const page=await browser.newPage()
const {art,records,correlations}=await page.evaluate(({sites,code})=>{
  const W=1200,H=166
  const screen=document.createElement('canvas');screen.width=W;screen.height=H
  const gl=screen.getContext('webgl2',{preserveDrawingBuffer:true,antialias:false,premultipliedAlpha:false})
  const sheet=document.createElement('canvas');sheet.width=W;sheet.height=(H+25)*sites.length
  const ctx=sheet.getContext('2d');ctx.fillStyle='#12191c';ctx.fillRect(0,0,W,sheet.height)
  const head='#version 300 es\nprecision highp float;precision highp int;\n'
  const prog=gl.createProgram()
  const vs=`layout(location=0)in vec4 corner;uniform vec4 frame_;out vec2 marks;
    void main(){gl_Position=vec4((corner.xy-frame_.xy)/frame_.zw*2.-1.,0.,1.);marks=corner.zw;}`
  const fs=code+`
    uniform vec4 frame_;uniform vec2 size_;in vec2 marks;out vec4 result;
    void main(){
      vec2 t=frame_.xy+(gl_FragCoord.xy/size_)*frame_.zw;
      vec4 pose=localSection[16];
      vec2 site=pose.xy+mat2(pose.z,-pose.w,pose.w,pose.z)*t;
      vec4 walk;float heat=marks.r;
      vec2 ward=streetWeather(vec3(site.x,localSection[17].z,site.y),true,walk);
      Snow o=Snow(ward.x*(1.-marks.x),.11,0.,vec3(0,1,0),1.,1.,site);
      if(o.cover>0.)trackedSnow(o,heat,walk,ward.y,site,7.,.006);
      result=vec4(o.cover,o.ao,o.crust,marks.x>.5?.25:marks.y>.5?.5:1.);
    }`
  for(const [k,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const sh=gl.createShader(k);gl.shaderSource(sh,head+s);gl.compileShader(sh)
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
    gl.attachShader(prog,sh)
  }
  gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
  gl.useProgram(prog)
  const at=n=>gl.getUniformLocation(prog,n)
  gl.uniformMatrix4fv(at('localMap'),false,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
  gl.uniform4f(at('localCeiling'),1,1,0,1);gl.uniform2f(at('size_'),W,H)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0)
  const records=[],profiles=[]
  for(const [k,{i,j,f,x,z,line,origin,rows,faces}] of sites.entries()){
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform4fv(at('localSection[0]'),rows);gl.uniform4fv(at('frame_'),origin)
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(faces),gl.STREAM_DRAW)
    gl.drawArrays(gl.TRIANGLES,0,faces.length/4)
    const raw=new Uint8Array(W*H*4),preview=ctx.createImageData(W,H)
    gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,raw)
    if(gl.getError())throw Error('webgl '+j)
    let slots=0,clean=0,powder=0,cold=0,miss=0,net=0
    const widths=[]
    for(let col=0;col<W;col++){
      let mass=0,dry=0
      for(let row=0;row<H;row++){
        const p=(row*W+col)*4,q=((H-1-row)*W+col)*4,c=raw[p]/255,h=raw[p+3]
        if(!h)miss++
        const grate=h>=124&&h<=130,warm=h<70
        if(grate){slots++;if(c<.58)clean++;if(c>.82)powder++}
        if(!warm){mass+=c;net+=c;cold++}else dry++
        const level=(grate?32:52)+(grate?186:166)*Math.sqrt(c)*(1.-raw[p+2]*.0007)*(.43+.57*raw[p+1]/255)
        preview.data.set([level,level*1.025,level*1.05,255],q)
      }
      widths.push(dry>H*.47?null:mass/H)
    }
    const sums=[]
    for(let c=0;c<W;c+=10){
      const v=widths.slice(c,c+10).filter(e=>e!==null)
      sums.push(v.length>6?v.reduce((a,b)=>a+b,0)/v.length:null)
    }
    const src=sums.filter(q=>q!==null),mean=src.reduce((a,b)=>a+b,0)/src.length
    const sigma=Math.sqrt(src.reduce((a,b)=>a+(mean-b)**2,0)/src.length)
    records.push({i,j,f,x,z,line,cold,miss,slots,clean,powder,ratio:net/cold,sigma})
    profiles.push(sums)
    ctx.font='14px sans-serif';ctx.fillStyle='#e7e7df'
    ctx.fillText('FROST   /   '+i+'    ·    '+j+'   /   f'+f+'   ·   '+Math.abs(origin[2]).toFixed(2)+' m beside the arcade   /   uncovered drain '+Math.round(100*clean/slots)+'%',10,k*(H+25)+18)
    ctx.putImageData(preview,0,k*(H+25)+25)
  }
  const correlations=[]
  for(let i=0;i<profiles.length;i++)for(let j=0;j<i;j++){
    let high=-2
    for(const dir of [1,-1])for(let lag=-5;lag<=5;lag++){
      let n=0,S=0,T=0,U=0,V=0,Q=0
      for(let x=0;x<profiles[i].length;x++){
        const a=profiles[i][x],b=profiles[j][(dir<0?profiles[i].length-1-x:x)+lag]
        if(a==null||b==null)continue
        n++;S+=a;T+=b;U+=a*a;V+=b*b;Q+=a*b
      }
      if(n>50)high=Math.max(high,(n*Q-S*T)/Math.sqrt((n*U-S*S)*(n*V-T*T)))
    }
    correlations.push([sites[i].j,sites[j].j,+high.toFixed(4)])
  }
  return {records,correlations,art:sheet.toDataURL('image/jpeg',.961).split(',')[1]}
},{sites,code})
writeFileSync('rime-banks.jpg',Buffer.from(art,'base64'))
writeFileSync('rime-banks.json',JSON.stringify({records,correlations},null,2))
console.log(records,correlations)
for(const r of records){
  assert.ok(r.miss<600&&r.cold>70000&&r.slots>400,'cell coverage '+r.j)
  assert.ok(r.ratio>.19&&r.ratio<.87&&r.sigma>.051,'undifferentiated bank '+r.j)
}
for(const [a,b,c] of correlations)assert.ok(c> -1&&c<.81,'repeated profile '+[a,b,c])
const sum=key=>records.reduce((n,row)=>n+row[key],0)
assert.ok(sum('clean')>sum('slots')*.10&&sum('powder')>sum('slots')*.12)
console.log('Drain openings, bank profiles and reflected/shifted comparisons clear')
}finally{await browser.close()}
