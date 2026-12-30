// Hosted, headless WebGL2. THEMES=alpine PLATES=1 node tools/capital/dispatch/masticFilm.mjs
// Paired materials in a raking-light inspection rig. This is not game
// photography. Use fixed illumination so frame jitter, column shadow,
// vehicle motion and exposure cannot hide the contact response.
import { readFileSync,writeFileSync } from 'node:fs'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'
import { library,root } from '../terrace/load.mjs'
import assert from 'node:assert/strict'
const { streetWear }=await library('../urban/pavement/wear.ts')
const { siteNoise }=await library('../port/weathering.ts')
const { wetFinish }=await library('roadlights/streetReturn.ts')
const text=file=>readFileSync(new URL(file,root),'utf8')
const snow=text('light/snow.ts').split('export const snowNoise = String.raw'+String.fromCharCode(96))[1].split(String.fromCharCode(96))[0]
const dust=[...text('port/finish.ts').matchAll(/updateFloat4\('portDust',([^)]*)\)/g)].map(m=>m[1].split(',').map(Number))
assert.equal(dust.length,3)
const climate={ice:dust[0],badlands:dust[1],alpine:dust[2]}
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
assert(text('light/rain.ts').includes('${wetFinish}'))
const basis=before()
const program=wear=>`#version 300 es
precision highp float;
precision highp int;
uniform vec4 portDust;
uniform vec2 focus, screen, displacement, origin;
uniform float chord, pitch;
uniform int model, show, scene;
out vec4 outPixel;
${siteNoise}
${snow}
// Reuse the city roughness, water film, slope and pool response. The
// coupon receives no glass mask, road props, unlit rain streaks or sky
// reconstruction. A steady lamp gives a measurable reflected highlight.
void dampen(vec3 at,vec3 V,float px,inout vec3 N,inout float rough,inout vec3 albedo){
  vec4 localCeiling=vec4(1.),fall=vec4(0.,0.,.004,0.);
  vec3 n=N,walk=vec3(0.),ward=vec3(0.),seams=vec3(0.);
  mat3 turn=mat3(1.);
  int body=0;
  bool deiced=true;
  float distanceM=7.,level=1.,yard=0.,rainAccess=1.,wetness=.748,damp=.78;
  float fine=smoothed(at.xz*3.6);
  float low=1.-(smoothed(at.xz*.083)*.5+smoothed(at.xz*.31+5.)*.3+smoothed(at.xz*1.3)*.13+fine*.07);
  float pool=0.;
  float porous=smoothstep(.4,.82,rough);
  albedo*=mix(vec3(1.),mix(vec3(.86),vec3(.4,.42,.44),porous),damp);
  ${wetFinish}
  N=normalize(mix(N,vec3(0.,1.,0.),pool));
  rough=mix(rough,.05,pool);
  albedo*=mix(1.,.62,pool);
}
void main(){
  vec2 st=gl_FragCoord.xy-screen*.5;
  vec2 offset=pitch*st+displacement;
  if(scene>0){
    float range=1.+(st.y/screen.y)*1.34;
    offset=vec2(offset.x,offset.y*1.89)/range;
  }
  vec2 p=focus+offset;
  vec2 at=p+vec2(chord,0.);
  vec3 siteP=vec3(origin.x+p.x,39.2,origin.y+p.y);
  float span=max(.00005,.5*(length(dFdx(offset))+length(dFdy(offset))));
  float z=abs(p.y);
  int coat=model<=4?76:model==5?77:model==6?78:79;
  bool express=model==0,street=model==1;
  float lane=express?abs(z-(2.42+3.76*clamp(floor((z-.54)/3.76),0.,2.))):abs(z-2.35);
  bool tread=express?abs(lane-.84)<.235:street&&abs(lane-.849)<.285;
  float coating=coat==76?(tread?.593:.801):coat==77?.487:coat==78?.753:.361;
  vec4 fitted=vec4(model==3?-2.:model==4?0.:-1.,express?-224.-z:street?-272.-p.y:0.,float(coat),coating);
  vec3 pavementTint=vec3(1.);
  vec2 slope=vec2(0.);
  float surface=coating,brightness=1.,depression=1.;
  ${wear}
  bool broken=any(isnan(slope))||any(isinf(slope))||any(isnan(pavementTint))||any(isinf(pavementTint))
    ||!(brightness>0.&&depression>0.&&surface>=.12&&surface<=.97);
  vec3 albedo=pow(vec3(56.,61.,64.)/255.,vec3(2.2))*pavementTint*brightness*depression;
  vec3 V=normalize(vec3(.4,.57,-1.));
  vec3 N=normalize(vec3(slope.x,1.,slope.y));
  if(scene==3)dampen(siteP,V,span,N,surface,albedo);
  float mean=dot(albedo,vec3(.21,.71,.08));
  if(show==0){
    outPixel=vec4(clamp(mean*8.,0.,1.),surface,length(N.xz),broken?0.:1.);
    return;
  }
  bool night=scene>=2;
  vec3 L=normalize(night?vec3(-.32,.49,1.):vec3(.61,.28,.415));
  vec3 H=normalize(V+L);
  float nv=max(dot(N,V),.003),nl=max(dot(N,L),0.),nh=clamp(dot(N,H),0.,1.);
  float alpha=max(.018,pow(surface,4.));
  float dn=nh*nh*(alpha-1.)+1.;
  float vis=.5/max(.001,nl*sqrt(nv*nv*(1.-alpha)+alpha)+nv*sqrt(nl*nl*(1.-alpha)+alpha));
  float fresnel=.04+.96*pow(1.-clamp(dot(V,H),0.,1.),5.);
  vec3 spec=vec3(vis*alpha*fresnel/(3.141593*dn*dn));
  vec3 shade=albedo*(night?.16:.58)+nl*(albedo*.31831+spec)*(night?vec3(1.35,1.15,.91):vec3(3.6,3.39,3.18));
  vec3 hdr=shade*1.42/(1.+shade);
  bool ok=!broken&&!any(isnan(hdr))&&!any(isinf(hdr));
  outPixel=vec4(pow(max(hdr,vec3(0.)),vec3(1./2.2)),ok?1.:0.);
}
`
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const failures=[]
try{
 const page=await browser.newPage()
 for(const theme of themes){
  const result=await page.evaluate(({sources,dust,pictures})=>{
    const canvas=document.createElement('canvas')
    canvas.width=480;canvas.height=172
    const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
    if(!gl)throw Error('WebGL2')
    gl.disable(gl.DITHER)
    const vs='#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}'
    function compile(fs){
      const p=gl.createProgram()
      for(const [kind,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
        const q=gl.createShader(kind)
        gl.shaderSource(q,source);gl.compileShader(q)
        if(!gl.getShaderParameter(q,gl.COMPILE_STATUS)){
          const log=gl.getShaderInfoLog(q),line=+(log.match(/0:(\d+)/)?.[1]??1)
          throw Error(log+'\n'+source.split('\n').slice(Math.max(0,line-7),line+6).join('\n'))
        }
        gl.attachShader(p,q)
      }
      gl.linkProgram(p)
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
      return p
    }
    const programs=sources.map(compile),flags=[]
    const seen=(ok,...args)=>{if(!ok)flags.push(args)}
    let calls=0
    function shot({version=1,w=242,h=92,model=0,centre=2.42,axis=1.13,
        origin=[8948.429,6267.321],scale=.004,chord=0,d=0,show=0,scene=0}={}){
      const p=programs[version],u=k=>gl.getUniformLocation(p,k)
      gl.useProgram(p);gl.viewport(0,0,w,h)
      gl.uniform2f(u('screen'),w,h)
      gl.uniform2f(u('focus'),axis,centre)
      gl.uniform2fv(u('origin'),origin)
      gl.uniform2f(u('displacement'),d,0)
      gl.uniform4fv(u('portDust'),dust)
      gl.uniform1f(u('chord'),chord)
      gl.uniform1f(u('pitch'),scale)
      gl.uniform1i(u('model'),model)
      gl.uniform1i(u('show'),show)
      gl.uniform1i(u('scene'),scene)
      gl.drawArrays(gl.TRIANGLES,0,3)
      const rgb=new Uint8Array(w*h*4)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgb)
      if(gl.getError()!==gl.NO_ERROR)throw Error('GL readback')
      for(let i=3;i<rgb.length;i+=4)if(!rgb[i])throw Error('invalid surface at '+i)
      ++calls
      return rgb
    }
    function mean(a,index){
      let sum=0
      for(let i=index;i<a.length;i+=4)sum+=a[i]
      return sum*4/a.length
    }
    function difference(a,b,c=0){
      let sum=0,top=0
      for(let i=c;i<a.length;i+=4){
        const d=Math.abs(a[i]-b[i])
        sum+=d;top=Math.max(top,d)
      }
      return [+(sum*4/a.length).toFixed(4),top]
    }
    function surface(a,w=242){
      let step=0,sq=0,n=0
      const avg=mean(a,0)
      for(let i=4;i<a.length;i+=4){
        if((i/4)%w===0)continue
        step+=Math.abs(a[i]-a[i-4]);sq+=(a[i]-avg)**2;n++
      }
      const q=a=>+a.toFixed(4)
      return {light:q(avg),contrast:q(Math.sqrt(sq/n)),step:q(step/n),rough:q(mean(a,1)),slope:q(mean(a,2))}
    }
    for(const type of [2,3,4,5,6,7])for(const scale of [.003,.17]){
      const a=shot({model:type,scale,version:0}),b=shot({model:type,scale})
      for(let channel=0;channel<3;channel++)seen(difference(a,b,channel)[1]<=1,'control',type,scale,channel)
    }
    const old=surface(shot({version:0})),near=surface(shot())
    const mid=surface(shot({scale:.013})),far=surface(shot({scale:.051}))
    seen(near.slope>old.slope*1.15&&near.slope>mid.slope&&mid.slope>far.slope,'grading',old,near,mid,far)
    seen(near.step>1.6&&near.step<21&&near.contrast>2.2,'legibility',near)
    seen(near.rough<230&&near.rough>94,'roughness',near)
    const shift=shot({chord:36})
    const datum=shot()
    for(let i=0;i<3;i++)seen(difference(shift,datum,i)[1]<=1,'reset',i)
    const lane=shot({centre:2.42,h:26})
    const contact=[.714,.783,.819,.857].map(t=>surface(shot({centre:2.42+t,h:26})))
    for(const c of contact)seen(c.rough<mean(lane,1)-8,'axle pressure',c,mean(lane,1))
    const wet=surface(shot({model:1,scene:3,centre:3.111}))
    const dry=surface(shot({model:1,scene:2,centre:3.111}))
    seen(wet.rough<dry.rough-24&&wet.slope>0,'street film',wet,dry)
    const travels=[]
    for(const origin of [[8948.429,6267.321],[-3392.531,1200.428],[992.0,1008.0]]){
      for(const scale of [.0025,.005,.012,.029,.076]){
        const options={scale,origin,show:1,w:180,h:44}
        const base=shot(options)
        const small=difference(base,shot({...options,d:scale*.17}))
        const full=difference(base,shot({...options,d:scale}))
        // Track a moving inspection lamp exactly one whole pixel.
        const pan=shot({...options,d:scale})
        let drift=0
        for(let i=0;i<base.length-4;i+=4)if((i/4)%180<179)drift+=Math.abs(base[i+4]-pan[i])
        const error=+(drift/(179*44)).toFixed(5)
        seen(small[0]<(full[0]*.82+.16)&&small[0]<5.7&&error<.19,'stability',origin,scale,small,full,error)
        travels.push([scale,small[0],full[0],error])
      }
    }
    // Deliberately span a repair-rich stretch. The masked control removes
    // only lapSeal, so a change must be earned beside the actual stripe.
    const control=shot({version:2,axis:0,centre:4.102,scale:.022,w:464,h:54})
    let changed=0,spread=0
    for(let i=0;i<12;i++){
      const pose={axis:i*10.208,centre:4.102,scale:.022,w:464,h:54}
      const a=i?shot({...pose,version:2}):control,b=shot(pose)
      for(let j=0;j<a.length;j+=4)if(Math.abs(a[j+1]-b[j+1])>=3){
        changed++
        const y=Math.abs(Math.floor(j/4/464)-26.5)
        spread=Math.max(spread,y*.022)
      }
    }
    seen(changed>=15&&spread<.17&&changed<12*464*3,'sparse repairs',changed,spread)
    const stats={old,near,mid,far,contact,wet,dry,changed,spread,travels}
    const sheet=document.createElement('canvas')
    if(pictures){
      sheet.width=960;sheet.height=4*172
      const ctx=sheet.getContext('2d')
      for(const [i,[model,scene,centre,scale]] of [[0,1,3.14,.0046],[0,2,2.419,.0075],[1,3,3.17,.0042],[0,1,4.107,.004]].entries()){
        for(const version of [0,1]){
          shot({version,model,scene,centre,scale,w:480,h:172,show:1})
          ctx.drawImage(canvas,480*version,172*i)
        }
      }
    }
    return {calls,flags,stats,jpg:pictures?sheet.toDataURL('image/jpeg',.955).split(',')[1]:''}
  },{sources:[program(basis),program(streetWear),program(streetWear.replace((await library('mobility/ordinary/aggregate.ts')).lapSeal,''))],dust:climate[theme],pictures:process.env.PLATES==='1'})
  console.log(theme,result.calls,JSON.stringify(result.stats),'issues',result.flags.length,JSON.stringify(result.flags.slice(0,10)))
  failures.push(...result.flags)
  if(result.jpg)writeFileSync('mastic-'+theme+'.jpg',Buffer.from(result.jpg,'base64'))
 }
}finally{await browser.close()}
console.log('material flags',failures.length)
if(failures.length)process.exitCode=1
// Frozen reference wear from kerbwalking0812, paired under identical
// light, chart and water-film inputs. No checkout, git or network needed.
function before(){return String.raw`
{
  float asphalt=float(coat==76);
  float marked=float(coat==77);
  float wheel=float(coat==76&&coating<.71);
  float closeRange=1.-smoothstep(.032,.162,span);
  float grainRange=1.-smoothstep(.004,.019,span);
  float roadRange=1.-smoothstep(.267,1.76,span);
  float outside=step(-1.5,fitted.x);
  float dry=float(portDust.w>.26&&portDust.w<.45);
  float polarWeight=step(.48,portDust.w);
  // The ordinary viaduct carries the undeformed offset on its hot
  // running faces. Keep the street, all other decks and indoor uses
  // on their original charts. Both shader paths use this same datum.
  float chain=-224.-fitted.y;
  bool viaduct=(coat==76||coat==77)&&abs(fitted.x+1.)<.001&&chain>.438&&chain<12.402;
  float shoulder=0.,sweep=0.,wash=0.;
  vec2 world=siteP.xz;
  float bank=.5,scuff=.5,bed=.5,stone=.5,fines=.5,pitting=0.,grit=0.;
  float damage=0.,rub=0.;
  if(coat!=79){
    bank=siteNoise(world*vec2(.132,.071));
    scuff=siteNoise(world*vec2(.327,.48)+bank*.62);
    if(roadRange>0.)bed=siteNoise(world*.0371+vec2(17.4,5.2));
    if(viaduct){
      // Follow first and pitch in motorways/timetable and the .84 m
      // tyre offsets in ordinary/wear. Ribbons in all three lanes meet
      // continuously even when a curved panel changes detail level.
      float lane=chain-(2.42+3.76*clamp(floor((chain-.54)/3.76),0.,2.));
      float wander=(bank-.5)*.109+(scuff-.5)*.063;
      float track=abs(abs(lane+wander)-.84);
      float blur=min(.194,span*.76);
      // Churn varies with broad patches of exposed aggregate, not with
      // the model origin. Confining that variation to the contact bell
      // keeps the nominal binder continuous at a lane change or joint.
      float grainLoad=smoothstep(.29,.741,.48*bed+.418*bank+.102*scuff);
      float pressure=.448+.513*grainLoad;
      float channel=1.-smoothstep(.033-blur,.219+.061*grainLoad+blur,track);
      wheel=asphalt*channel*roadRange*pressure;
      // Restore nominal binder roughness before applying pressure.
      // A close-in engraved band is already .208 smoother. Rebuild
      // the same continuous gradient from either side of that band.
      if(asphalt>.5&&coating<.71)surface=min(.984,surface+.208);
      surface-=.266*wheel;
      shoulder=max(1.-smoothstep(.628,1.312,chain),smoothstep(10.914,12.084,chain));
      // Wind along the guard and rubber over the wheel paths polish
      // narrow streaks. Longitudinal phase comes from the site, never
      // from the per-instance origin which resets every 36 metres.
      wash=bank*.46+scuff*.34+bed*.20;
      if(closeRange>0.){
        sweep=(siteNoise(vec2(chain*12.47+scuff*.62,bank*4.92+bed*.75))-.5)
          *(1.-smoothstep(.017,.114,span));
      }
    }
    if(closeRange>0.){
      // Exposed aggregate clumps in the binder. Chips span 5–18 mm
      // and their pale arris and occluded underside share one contour.
      stone=siteNoise(at*6.31+.581*scuff);
      if(span<.064)fines=mix(.5,siteNoise(at*24.8+stone*.56),1.-smoothstep(.013,.064,span));
      pitting=(1.-smoothstep(.159,.346,fines*.61+stone*.39))*closeRange;
      grit=closeRange*((stone-.5)*.277+(fines-.5)*.226)-.292*pitting;
      // The inserted roller strips are 570 mm wide, spanning all axle
      // paths plus braking allowance. The polished contact is narrower.
      // Roll off its tint AND roughness before the edge, so a light raking
      // across loose sand never reveals a pair of unbroken ruler lines.
      if(!viaduct&&wheel>.5&&outside>.5){
        float distanceToRoller=abs(abs(abs(at.y)-2.35)-.849);
        float offset=(bank-.5)*.065+(scuff-.5)*.092;
        float cuff=.119+offset+(stone-.5)*.085+(fines-.5)*.067;
        float width=max(.024,cuff);
        // Wide braking marks, lift platforms and off-axis wheels retain
        // their survey away from the two longitudinal wear corridors.
        float blend=(1.-smoothstep(.289,.492,distanceToRoller))*closeRange;
        float margin=smoothstep(width,min(width+.146,.281),distanceToRoller)*blend;
        wheel=1.-margin;
        surface+=margin*.208;
        // Original insert is 32% pale track stone. Match the adjoining
        // binder before windblown mineral and the final wet coat apply.
        brightness*=1.-margin*mix(.166,.145,dry);
      }
      if(grainRange>0.){
        vec2 lattice=mat2(38.24,-17.28,17.28,38.24)*at;
        float key=siteHash(floor(lattice));
        vec2 point=fract(lattice)-.5+.265*(fract(key*vec2(38.91,61.39))-.5);
        point.x+=point.y*(key-.5)*.84;
        vec2 cut=abs(point)*vec2(1.08,.93);
        float facet=max(max(cut.x,cut.y),.701*cut.x+.69*cut.y);
        float size=.154+.155*fract(key*176.34);
        float aa=max(.017,span*21.);
        float rock=1.-smoothstep(size-aa,size+aa,facet);
        float flaky=fract(73.15*key)-.416;
        float lip=1.-smoothstep(.001,aa+.042,abs(facet-size));
        float weight=grainRange*(.36+.53*stone)*(1.-.56*wheel-.39*marked);
        grit+=weight*(rock*flaky*1.54-.139*lip);
        slope+=weight*lip*(.18*point/(.081+facet));
        float fleck=siteHash(floor(lattice*4.617+key))-.5;
        grit+=weight*fleck*(1.-smoothstep(.001,.0063,span))*.44;
        surface-=.083*weight*flaky*rock;
      }
    }
  }
  if(coat==79){
    // Nonslip brass studs and drained channel covers have different
    // installed roughness. Preserve the height of the walking plane.
    bool grate=coating<.49;
    vec2 pitch=grate?vec2(.107,.036):vec2(.056);
    vec2 cell=(fract(at/pitch+.5)-.5)*pitch;
    vec2 d=abs(cell);
    float weight=1.-smoothstep(.005,.038,span);
    float w=max(.0006,span*.7);
    float radial=length(cell);
    float recess=grate ? 1.-smoothstep(-w,w,max(d.x-.041,d.y-.0075))
                       : 1.-smoothstep(.011-w,.014+w,radial);
    if(grate){
      float cut=mix(.32,recess,weight);
      brightness*=1.-.73*cut;
      surface+=.28*cut;
      depression*=1.-.49*cut;
      slope-=weight*vec2(0.,.32*sign(cell.y))*(1.-smoothstep(.0004,.003+w,abs(d.y-.0075)));
    }else{
      float shoulder=1.-smoothstep(.001,.004+w,abs(radial-.011));
      brightness*=1.+weight*(.117*recess-.18*shoulder);
      surface-=.17*weight*recess;
      slope+=.36*weight*shoulder*cell/max(.001,radial);
    }
  }else{
    float mottling=(bank-.5)*.176+(scuff-.5)*.298;
    // The pressure strips are surveyed geometry, shared with pedestrian
    // crossings and halt lines. A wheel closes the pores but allows some
    // churned gravel under braking, especially where two repairs meet.
    float glaze=smoothstep(.41,.758,.43*bank+.57*scuff-.11*pitting);
    if(viaduct){
      mottling*=.46;
      grit*=.81;
    }
    rub=wheel*glaze;
    float chip=marked*closeRange*clamp(1.37*pitting+.12-.25*scuff,0.,1.);
    if(viaduct)chip*=.49;
    brightness*=max(.31,1.+mottling*(.84-.42*marked)
       +grit*(.77+.31*asphalt-.26*wheel)-wheel*.041-.156*rub-.63*chip);
    surface+=wheel*.187-.102*rub+.12*(scuff-.5)+.073*(bank-.5)+.163*chip;
    depression*=1.-.183*pitting;
  }

  if(coat==76||coat==77){
    float press=asphalt*(1.-wheel*.61);
    float oil=smoothstep(.614,.891,.48*bank+.34*bed+.18*scuff);
    if(viaduct)oil*=.51;
    brightness*=1.+press*(bed-.5)*(viaduct?.146:.292)-oil*.237;
    surface-=oil*.116+wheel*.028;
    // Keep forecourt rubber under a roof. Outside, a sparse set of
    // utility trenches cuts through the compacted course. Use a different
    // extent, age and shoulder for each saw cut, never a repeated decal.
    if(viaduct){
      // Saw cuts at service trenches belong on city streets. Physical
      // joints and incident repairs are already laid into this deck.
      // Wheel drag and polishing run along traffic. Lane paint sheds
      // small flecks first at the edges of the thermoplastic.
      float polish=(.31+.69*wash)*wheel;
      float edge=chain<.94?abs(chain-.68):chain>11.36?abs(chain-11.84):min(abs(chain-4.3),abs(chain-8.06));
      float fringe=smoothstep(.026,.086+min(.085,span),edge);
      float paintLoss=marked*closeRange*(.049+.264*fringe)*smoothstep(.39,.82,wash+pitting*.22+sweep*.133);
      brightness*=1.+asphalt*sweep*(.043+.126*polish)-paintLoss-.042*polish;
      surface+=.118*paintLoss-.033*polish+.031*sweep*asphalt;
      damage=clamp(.372*pitting+.691*paintLoss,0.,1.);
    }else if(roadRange>0.&&outside>.5){
      vec2 pitch=vec2(6.32,5.57);
      vec2 bay=(world+vec2(8.14,-3.79))/pitch;
      bay.x+=.409*mod(floor(bay.y),2.);
      float job=siteHash(floor(bay)+vec2(6.87,41.24));
      float sealant=0.,repair=0.;
      float blur=max(.007,.83*span);
      if(job>.51&&span<.58){
        vec2 seedPair=fract(job*vec2(17.23,55.7));
        vec2 pos=(fract(bay)-.5)*pitch;
        pos+=(seedPair-.5)*vec2(1.03,.935);
        vec2 r=vec2(1.32+seedPair.y*.562,.431+seedPair.x*.563);
        if(job<.719)r=r.yx;
        // Approximately 20–45 mm of crumbling sealant around an
        // irregular rectangular repair, blended over the pixel width.
        vec2 q=abs(pos)-r;
        float chip=(stone-.5)*.071+(fines-.5)*.033;
        float boundary=max(max(q.x,q.y),.702*(q.x+q.y)+.056)+chip;
        float fade=1.-smoothstep(.27,.58,span);
        repair=fade*(1.-smoothstep(-blur,blur,boundary));
        sealant=fade*(1.-smoothstep(.015-blur,.033+blur,abs(boundary)))*min(1.,.041/blur);
        float lip=sealant*(.35+.65*stone);
        vec2 normal=sign(pos)*vec2(step(q.y,q.x),step(q.x,q.y));
        slope+=normal*press*sign(boundary)*lip*.124;
        brightness*=1.+asphalt*(repair*(seedPair.x*.356-.324)-.366*lip);
        depression*=1.-sealant*.176;
        surface-=asphalt*(.068*repair+.096*lip);
      }

      // Branches and a ragged fringe meet at the same stressed section.
      // A fresh repair interrupts the deep fracture. No repeating grid.
      float risk=smoothstep(.328,.697,.52*bank+.19*bed+.29*scuff);
      float crack=0.;
      if(risk>.005&&span<.442){
        float joint=siteNoise(world*.378+vec2(12.261,55.31))-.498;
        float split=siteNoise(world.yx*vec2(1.443,.991)+.171*scuff)-.481;
        float roughEdge=.122*(stone-.5)+.037*(fines-.5);
        float a=joint*2.48+.317*split+roughEdge;
        float vein=abs(a);
        float branch=abs(split*.826-.173*joint+.374*roughEdge);
        float width=.009+.018*scuff+.024*pitting;
        float reach=min(1.,(.031+width)/blur)*(1.-smoothstep(.128,.442,span));
        float mainCut=1.-smoothstep(width-blur,width+blur,vein);
        float splinter=(1.-smoothstep(.007-blur,.009+blur,branch))
          *(1.-smoothstep(.041,.317,vein))*.67;
        float land=1.-smoothstep(.005,.047+blur,abs(vein-width));
        float resolved=risk*reach*(1.-repair*.84);
        crack=resolved*max(mainCut,splinter);
        float ridge=land*resolved;
        brightness*=1.+asphalt*(ridge*.116-crack*.718);
        slope+=press*vec2(.11,-.137)*sign(a)*ridge;
        depression*=1.-crack*.241;
        surface-=asphalt*crack*.138;
      }
      damage=clamp(.58*sealant+1.069*crack+pitting*.44,0.,1.);
      float abrasion=smoothstep(.52,.837,.43*scuff+.41*bank+.18*stone+.119*pitting);
      float bare=clamp(abrasion*.59+.199*pitting+.424*damage,0.,.78);
      brightness*=1.-roadRange*(asphalt*.143*abrasion+marked*bare);
      surface+=roadRange*(marked*.153*bare-asphalt*.078*abrasion);
    }
  }
  // Jointed precast paving in the city. Phase the returns with the block,
  // even on a rotated terrace. Integrate the small grooves over the pixel
  // before the outdoor fog and snow passes. Neither the sun nor the camera
  // should cause a bright moving line at the far end of a row.
  if(coat==78 && coating>.74 && span<.54){
    bool polar=coating>.785;
    bool works=!polar && coating>.768;
    vec2 pitch=polar?vec2(1.44,3.24):works?vec2(3.84,2.16):vec2(2.16,1.08);
    vec2 lane=at/pitch+vec2(.186,.355);
    if(!polar)lane.x+=.5*mod(floor(lane.y),works?3.:2.);
    vec2 part=floor(lane);
    vec2 st=(fract(lane)-.5)*pitch;
    vec2 joint=pitch*.5-abs(st);
    float width=max(.001,span*.64);
    float keep=1.-smoothstep(.126,.54,span);
    float grain=siteHash(part+vec2(82.7,3.15));
    float weather=siteHash(part.yx+vec2(41.23,.63));
    float cut=polar?.015:works?.010:.008;
    float spall=smoothstep(.552,.853,(1.-fines)*.364+.329*weather+.36*stone);
    cut+=.007*max(0.,scuff-.33)+.016*pitting+.041*spall*closeRange;
    vec2 bite=1.-smoothstep(vec2(cut-width),vec2(cut+width),joint);
    vec2 arris=1.-smoothstep(vec2(cut),vec2(cut+.019+width),joint);
    float fade=keep*min(1.,.033/width);
    float groove=max(bite.x,bite.y);
    float land=min(joint.x,joint.y);
    float dirt=(1.-smoothstep(.011,.213,land))*(.19+.16*scuff)*keep;
    float damp=1.-smoothstep(.06,.35,land+.16*(.5-bank));
    brightness*=1.+keep*(.173*(grain-.5)+.098*(weather-.5))-.52*groove*fade-dirt;
    slope+=sign(st)*(.28*fade)*(arris-bite);
    depression*=1.-.49*fade*groove;
    surface+=.071*keep*(grain-.5)-.08*damp*keep;
    damage=clamp(dirt*1.823+groove*fade*.393+.341*pitting,0.,1.);
    // Broom marks cross at the joint. Isolated utility panels retain
    // their gasket and grip when grit fills the saw cuts on either side.
    if(closeRange>.01){
      vec2 across=grain>.5?at:at.yx;
      float rake=siteNoise(across*vec2(11.73,.981)+weather*3.)-.5;
      float streak=rake*closeRange;
      brightness*=1.+.157*streak-.177*spall*dirt;
      surface+=.053*streak;
      if(grain<.142){
        vec2 hood=abs(st)-min(pitch*vec2(.324,.356),vec2(.574,.628));
        float edge=max(max(hood.x,hood.y),.709*(hood.x+hood.y)+.053);
        float lip=1.-smoothstep(.006-width,.017+width,abs(edge));
        float gasket=1.-smoothstep(-width,width,edge);
        float grid=abs(fract(dot(st,vec2(8.91,8.91)))-.5);
        float grip=(1.-smoothstep(.035,.107+width*7.,grid))*(1.-smoothstep(.009,.052,span));
        brightness*=1.-closeRange*(.322*gasket+.306*lip-.154*gasket*grip);
        surface-=.094*gasket*closeRange;
        slope+=.178*sign(st)*lip*vec2(step(hood.y,hood.x),step(hood.x,hood.y))*closeRange;
      }else if(weather>.689&&st.x*(grain-.5)>0.&&st.y*(weather-.833)>0.){
        // Only the corner under load carries a shear crack. Keep the
        // other three arrises in the same slab intact.
        float cleave=dot(joint,vec2(.748,.553))-.456*grain+.111*(stone-.5)+.038*(fines-.5);
        float split=closeRange*min(1.,.018/width)*(1.-smoothstep(.003,.012+width,abs(cleave)));
        brightness*=1.-.462*split;
        depression*=1.-.26*split;
        slope+=split*sign(st)*vec2(.097,.085)*sign(cleave);
        damage+=.242*split;
      }
      // Anchor pockets behind the corner chamfers, plus a shallow saw
      // relief on the long sides of removable surface heating trays.
      vec2 bolt=joint-(works?.107:.078);
      float radius=length(bolt);
      float hole=polar?.024:.017;
      float inset=1.-smoothstep(hole-width,hole+width,radius);
      float lip=1.-smoothstep(.001,.005+width,abs(radius-hole-.005));
      float fit=closeRange*min(1.,.02/width)*float(polar||works||grain<.35);
      brightness*=1.+fit*(.18*lip-.48*inset);
      surface-=.34*inset*fit;
      slope+=.18*fit*sign(st)*bolt*lip/max(.001,radius);
      if(polar){
        float seal=1.-smoothstep(.005,.009+width,abs(joint.x-.151));
        brightness*=1.-.38*fit*seal;
      }
    }
  }

  // Wind sorts the mineral fines into the low points. Worn-through
  // thermoplastic and aggregate share the same deposit, a much thinner
  // film crosses actual wheelpaths. A sheltered room has neither.
  if(coat<79&&outside>.5&&roadRange>0.){
    float sidewalk=float(coat==78);
    float dustBed=clamp(.59*damage+.243*pitting+.132*scuff,0.,1.);
    float acrossPaint=1.-.77*marked;
    if(viaduct){
      // Fast traffic keeps the middle clear. Entrained sand and salt
      // settle at the actual .44 m divider and the outer slotted drain.
      // The porous asphalt takes a trace even between two wheel runs.
      float trough=smoothstep(.246,.796,wash+dustBed*.216+sweep*.089);
      float drift=clamp(.066+.174*trough+.643*shoulder*(.5+.66*trough)+sweep*.057,0.,1.);
      float film=drift*acrossPaint*roadRange*(1.-.843*wheel);
      vec3 mineral=dry>.5?vec3(1.103,.653,.231):mix(vec3(.158,.153,.126),vec3(.467,.505,.56),polarWeight);
      pavementTint+=film*mineral;
      surface=mix(surface,.871,film*.529);
      slope*=1.-film*.418;
    }else if(dry>.5){
      vec2 wind=vec2(dot(world,vec2(.917,.399)),dot(world,vec2(-.399,.917)));
      float wave=siteNoise(wind*vec2(.239,1.34)+vec2(scuff*.7,bank*1.83));
      // On a street section the longitudinal local axis begins at
      // the junction and the slot drain starts at 5.77 m from crown.
      float reach=abs(at.y);
      float verge=smoothstep(3.81,5.58,reach)*(1.-smoothstep(5.81,6.59,reach));
      float tail=.419*wave+.263*bank+.166*bed+.159*scuff+.226*dustBed
        +.162*verge*asphalt+.193*(stone-.5)+.15*(fines-.5);
      float banked=smoothstep(.561,.822,tail);
      float grains=smoothstep(.59,.844,tail+.184*(stone-.5)+.17*(fines-.5));
      float sand=clamp(.706*banked+.294*grains,0.,1.)*roadRange*acrossPaint*
        (1.-.79*wheel-.63*sidewalk);
      pavementTint+=sand*vec3(3.216,1.782,.697);
      surface=mix(surface,.887,sand);
      depression=mix(depression,.951,.76*sand);
      slope*=1.-sand*.647;
    }else{
      float salt=smoothstep(.515,.782,.338*scuff+.447*bank+.202*bed+.263*dustBed);
      float film=salt*acrossPaint*roadRange*(1.-.54*wheel-.53*sidewalk);
      pavementTint+=film*mix(vec3(.258,.226,.147),vec3(.672,.797,.912),polarWeight);
      surface+=.048*film;
    }
  }
  brightness=clamp(brightness,mix(.146,.351,marked),1.893);
  surface=clamp(surface,.12,.97);
}
`}
