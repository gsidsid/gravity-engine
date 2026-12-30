import { Constants } from '@babylonjs/core/Engines/constants'
import type { Engine } from '@babylonjs/core/Engines/engine'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper'
import type { Effect } from '@babylonjs/core/Materials/effect'
import { EffectRenderer, EffectWrapper } from '@babylonjs/core/Materials/effectRenderer'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { pipelineOf } from '../light/pipeline'
import { airflowGLSL, airUniforms, type Airflow, type Triple } from './airflow'
import { water, type Ground } from './ground'
import { prepareIgnition, requestIgnition } from './ignition'
import { blend, inkGLSL } from './ink'
import { turbulenceOf } from './noise'
import type { Flame } from './puffs'

// Dust and snow that exhaust tears off the ground, as one continuous layer over
// the drawn terrain. Every cell of a map around the ship holds how much hangs
// above it, how thick that layer is, how it moves, its colour, and how much of
// the loose bed is already gone. The shared airflow drives it, so exhaust rules
// close to the ship and the wind takes over as the exhaust lets go. The map
// wraps around: a place on the site always falls in the same cell.

const cells = 160, cell = 2, span = cells * cell
const plots = 80, plot = span / plots
/** Seconds a cloud may outlast the last push. */
const lingers = 45
/** Stands for ground that is not there. */
const heightless = -1e4

const place = String.raw`
const float SPAN=${span.toFixed(1)},CELL=${cell.toFixed(1)},CELLS=${cells.toFixed(1)};
uniform vec4 middle; // middle of the map on the site, and from the scene origin
`

const stepShader =
  String.raw`
precision highp float;
precision highp sampler3D;
layout(location=0) out vec4 outBody; // amount as optical depth seen from above, thickness, velocity
layout(location=1) out vec4 outWay;  // how far the air here has come, twice
layout(location=2) out vec4 outBed;  // colour in the air, share of the bed that is gone
uniform sampler2D bodyMap,wayMap,bedMap,landMap,toneMap;
uniform sampler3D eddies;
uniform vec4 before; // the middle one step ago, seconds, height of the scene origin
uniform vec4 turn;   // which of the two ways starts again, clock, share of steam
uniform vec4 ride;   // progress of the two ways, seeds of their patterns
` +
  place +
  airflowGLSL +
  String.raw`
void main(){
  vec2 ij=floor(gl_FragCoord.xy);
  vec2 off=(mod(ij-floor(middle.xy/CELL+.5)+CELLS*.5,CELLS)-CELLS*.5+.5)*CELL;
  vec2 site=middle.xy+off,here=middle.zw+off;
  float dt=before.z;
  ivec2 at=ivec2(ij);
  vec2 known=abs(site-before.xy);
  bool fresh=max(known.x,known.y)>SPAN*.5;
  vec4 mine=fresh?vec4(0.):texelFetch(bodyMap,at,0);
  float gone=fresh?0.:texelFetch(bedMap,at,0).a;
  vec4 land=textureLod(landMap,site/SPAN,0.),cover=textureLod(toneMap,site/SPAN,0.);

  // What hangs here now came from upwind.
  vec2 from=site-mine.zw*dt;
  vec2 far=abs(from-before.xy);
  bool outside=max(far.x,far.y)>SPAN*.5-CELL;
  vec4 body=outside?vec4(0.):textureLod(bodyMap,from/SPAN,0.);
  vec4 way=outside?vec4(0.):textureLod(wayMap,from/SPAN,0.);
  vec3 tone=outside?cover.rgb:textureLod(bedMap,from/SPAN,0.).rgb;
  float amount=body.x,thick=max(.3,body.y);

  // The air it hangs in, averaged over its thickness.
  float ground=land.x-before.w;
  vec4 low=airAt(vec3(here.x,ground+.2+.2*thick,here.y));
  vec4 high=airAt(vec3(here.x,ground+.4+.8*thick,here.y));
  // Wind is slower near the ground, so what rises runs ahead.
  vec2 push=.5*(low.xz*mix(.5+.5*smoothstep(0.,7.,thick),1.,low.w)+high.xz*mix(.6+.4*smoothstep(0.,9.,thick),1.,high.w));
  float ruled=max(low.w,high.w);
  // Exhaust is never even. It comes in surges, tens of metres across, that run
  // outward with it and swing to the side, so nothing stands still under it.
  // The wind does the same more gently, so the front between them wanders.
  vec2 fade=1.-abs(2.*ride.xy-1.);
  vec3 surge=(textureLod(eddies,vec3((site-way.xy+ride.z*37.)*.019,turn.z*.09),0.).rgb*fade.x
    +textureLod(eddies,vec3((site-way.zw+ride.w*53.)*.019,turn.z*.09+.37),0.).rgb*fade.y)/(fade.x+fade.y);
  float beat=smoothstep(.3,.7,surge.g);
  push=mix(push,push*(.5+beat)+vec2(-push.y,push.x)*(surge.r-.5)*1.3,mix(.4,1.,ruled));
  vec2 v=mix(body.zw,push,1.-exp(-dt*mix(.9,3.,ruled)));
  if(amount<1e-4)v=push;

  // Where the flow spreads the layer thins, and where it slows it piles up
  // and rolls over itself.
  vec2 e=vec2(CELL,0.);
  float spread=0.;
  vec2 near=abs(site-before.xy);
  if(max(near.x,near.y)<SPAN*.5-2.*CELL){
    vec4 E=textureLod(bodyMap,(site+e)/SPAN,0.),W=textureLod(bodyMap,(site-e)/SPAN,0.);
    vec4 S=textureLod(bodyMap,(site+e.yx)/SPAN,0.),N=textureLod(bodyMap,(site-e.yx)/SPAN,0.);
    spread=(E.z-W.z+S.w-N.w)/(2.*CELL);
    // Eddies as large as the layer is thick mix it sideways, most of all where
    // two winds meet, so nothing stands there like a wall.
    float mixing=min(.6,dt*(.5+.12*length(v)+1.5*max(0.,-spread)*CELL)*clamp(thick,2.5,8.)*4./(CELL*CELL));
    vec4 around=.25*(E+W+S+N);
    amount=mix(amount,around.x,mixing);
    thick=mix(thick,max(.3,around.y),mixing*step(1e-3,around.x));
    v=mix(v,around.zw,mixing*.5);
    // Where fast air runs into slow air the pattern would be squeezed into
    // upright rows. It gives way sideways instead.
    vec4 beside=.25*(textureLod(wayMap,(from+e)/SPAN,0.)+textureLod(wayMap,(from-e)/SPAN,0.)
      +textureLod(wayMap,(from+e.yx)/SPAN,0.)+textureLod(wayMap,(from-e.yx)/SPAN,0.));
    way=mix(way,beside,min(.6,dt*9.));
  }
  // A tall pile rolls over and falls back instead of growing on.
  float squeeze=exp(-dt*clamp(spread,-1.1,2.5)*(spread<0.?1.-smoothstep(4.,13.,thick):1.));
  amount*=squeeze;
  float speed=length(v);
  thick=thick*squeeze+dt*(.075*speed+.25+1.6*ruled*(1.-ruled))*(1.-smoothstep(8.,18.,thick));

  // It settles, faster from a thin slow layer, and mixes into the clear air.
  amount*=exp(-dt*(.035+.16/max(1.,thick)*(1.-smoothstep(3.,12.,speed))+.06*smoothstep(7.,18.,thick)));

  // What the exhaust tears off here, as long as something lies here.
  vec4 foot=airAt(vec3(here.x,ground+.3,here.y));
  vec3 slip=foot.xyz-airWind.xyz;
  float rush=length(slip.xz);
  float over=clamp((rush*rush)/(land.z*land.z)-1.,0.,7.)*step(.2,foot.w);
  // Where it tears hardest runs along with the air as well. Fixed to the
  // ground, the sheet would show the same blobs in the same places.
  float patches=dot(vec2(textureLod(eddies,vec3((site-way.xy+ride.z*37.)*.047,turn.z*.13),0.).r,
    textureLod(eddies,vec3((site-way.zw+ride.w*53.)*.047,turn.z*.13+.5),0.).r),fade)/(fade.x+fade.y)*1.25;
  float torn=dt*.022*over*land.y*max(0.,1.-gone)*(.25+1.4*patches*patches)*(.15+1.7*beat*beat);
  if(land.w>0.)gone=min(1.,gone+torn/land.w);
  torn*=cover.a;
  // Exhaust is water vapour. Over cold ground it turns white.
  float mist=dt*turn.w*foot.w*foot.w*.05*smoothstep(2.,9.,rush);
  float more=torn+mist;
  if(more>0.){
    vec3 raised=(cover.rgb*torn+vec3(.86,.88,.9)*mist)/more;
    float share=more/(amount+more);
    tone=mix(tone,raised,share);
    thick=mix(thick,.45,share);
    amount+=more;
  }
  if(amount<2e-4){amount=0.;thick=.45;tone=cover.rgb;}

  // The pattern goes with the air. Only the fastest is held back a little, or
  // it would be drawn out into rows.
  way+=vec4(v,v)*dt/(1.+pow(length(v)/60.,2.));
  way*=1.-turn.xxyy;
  outBody=vec4(min(amount,30.),clamp(thick,.3,18.),v);
  outWay=clamp(way,-400.,400.);
  outBed=vec4(tone,gone);
}`

const seeShader =
  String.raw`
precision highp float;
precision highp sampler3D;
layout(location=0) out vec4 outColor;
uniform sampler2D bodyMap,wayMap,bedMap,landMap;
uniform highp sampler2D surfaceGuide;
uniform sampler3D eddies;
uniform mat4 observer;
uniform vec4 lens,bounds; // projection | height of the scene origin, lowest and highest ground, frame
uniform vec4 turn;        // progress of the two ways, seeds of their patterns
uniform vec3 sunward,sunLight,skyLight,flameAt,flameLight,airTint;
uniform float fog,churn;  // churn: how far the billows have rolled upward, m
` +
  place +
  String.raw`
vec2 mapAt(vec2 p){return (p-middle.zw+middle.xy)/SPAN;}
// Billows that ride with the air. Each pattern is stretched only for a while,
// and the two take turns.
float billow(vec3 p,vec2 q,float up,vec4 way,bool fine){
  vec2 w=1.-abs(2.*turn.xy-1.);
  vec2 a=q-way.xy+turn.z*37.,b=q-way.zw+turn.w*53.;
  float rise=up*1.5-churn;
  vec4 A=textureLod(eddies,vec3(a.x,rise,a.y)*.034,0.),B=textureLod(eddies,vec3(b.x,rise,b.y)*.034,0.);
  float n=(A.g*w.x+B.g*w.y);
  if(!fine)return smoothstep(.2,.8,n);
  vec4 C=textureLod(eddies,vec3(a.x,rise*1.3,a.y)*.121+A.r*.16,0.),D=textureLod(eddies,vec3(b.x,rise*1.3,b.y)*.121+B.r*.16,0.);
  // Squeezed together, fine detail would turn into rows of specks. There it
  // gives way to its own mean.
  vec2 m=mapAt(p.xz);
  vec4 s=way-textureLod(wayMap,m-vec2(CELL/SPAN,0.),0.),t=way-textureLod(wayMap,m-vec2(0.,CELL/SPAN),0.);
  vec2 tight=sqrt(vec2(dot(s.xy,s.xy)+dot(t.xy,t.xy),dot(s.zw,s.zw)+dot(t.zw,t.zw)))/CELL;
  vec2 k=w*(1.-smoothstep(.35,1.2,tight));
  float rest=.5*(1.-k.x-k.y);
  return smoothstep(.22,.78,n*.62+(C.g*k.x+D.g*k.y+rest)*.26+(C.b*k.x+D.b*k.y+rest)*.12);
}
// Share of the layer at a height, and the share above it.
float profile(float h){return exp(-h*h*1.1)*1.18;}
void main(){
  vec2 size=vec2(textureSize(surfaceGuide,0));
  vec2 ndc=gl_FragCoord.xy/size*2.-1.;
  vec3 eye=observer[3].xyz,d=mat3(observer)*vec3((ndc+lens.zw)/lens.xy,-1.);
  float unit=length(d);
  float behind=abs(texelFetch(surfaceGuide,ivec2(gl_FragCoord.xy),0).z);
  float t0=.5,t1=behind>0.?behind:1e4;
  // Inside the map, and between the lowest ground and the highest dust.
  vec3 low=vec3(middle.z-SPAN*.5+4.,bounds.y,middle.w-SPAN*.5+4.),high=vec3(middle.z+SPAN*.5-4.,bounds.z+50.,middle.w+SPAN*.5-4.);
  vec3 inv=1./(d+vec3(lessThan(abs(d),vec3(1e-6)))*1e-6),n=min((low-eye)*inv,(high-eye)*inv),m=max((low-eye)*inv,(high-eye)*inv);
  t0=max(t0,max(n.x,max(n.y,n.z)));t1=min(t1,min(m.x,min(m.y,m.z)));
  outColor=vec4(0.);
  if(t1<=t0)return;
  float jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*mod(bounds.w,64.),vec2(.06711056,.00583715))));
  vec3 sum=vec3(0.);float clear=1.,t=t0,span=0.;
  float g=dot(normalize(d),sunward);
  // Fine dust sends most light onward, so it glows against the sun.
  float forward=.8+1.5*pow(max(0.,g),6.);
  t+=jitter*(1.2+.03*t0)/unit;
  for(int i=0;i<52;i++){
    if(t>=t1||clear<.02)break;
    vec3 p=eye+d*t;
    vec2 uv=mapAt(p.xz);
    float up=p.y+bounds.x-textureLod(landMap,uv,0.).x;
    // Eddies fold the edge of a cloud in and out. On the map it is a smooth
    // line, which would look cut off where the eye looks along it.
    if(up<30.){
      vec2 q=uv*SPAN;
      vec3 fold=textureLod(eddies,vec3(q.x,up-churn,q.y)*.045,0.).rgb-.5;
      uv+=fold.xz*(4.+7.*smoothstep(0.,6.,up))/SPAN;
    }
    vec4 body=textureLod(bodyMap,uv,0.);
    float thick=max(.45,body.y),top=thick*2.8,stride=1.4+.035*t*unit;
    if(body.x<.0015||up>top){
      // Nothing here. Go on, faster the further the layer is below.
      t+=max(stride,(up-top)*.6)/unit;
      continue;
    }
    stride=min(stride,max(.3+.006*t*unit,.38*thick));
    vec4 way=textureLod(wayMap,uv,0.);
    float h=max(0.,up)/thick;
    float puff=billow(p,uv*SPAN,up,way,true);
    // Lumps push the top up and down, and holes open in what is thin.
    float lump=.45+1.15*puff;
    float dense=profile(h/lump);
    float eaten=smoothstep(0.,.5,dense-(1.-puff)*(.3+.6*min(1.,h)));
    float rho=body.x/thick*eaten*2.6;
    if(rho>1e-4){
      float gap=min(stride/unit,t1-t)*unit;
      float hold=1.-exp(-rho*gap);
      // Light that gets here has crossed what lies above it toward the sun.
      float above=body.x*exp(-1.6*h*h)*(1.-.55*min(1.,h));
      float relief=billow(p+sunward*thick*.5,uv*SPAN+sunward.xz*thick*.5,up+sunward.y*thick*.5,way,false);
      float tau=(above/max(.16,sunward.y)*.55+rho*thick*.5)*(.35+1.3*relief);
      float direct=.62*exp(-tau)+.38/(1.+.4*tau);
      vec3 tone=textureLod(bedMap,uv,0.).rgb;
      vec3 light=sunLight*.3183*direct*forward+skyLight*(.55+.45*exp(-above*.6))*(.75+.4*puff);
      // Snow absorbs next to nothing, so light bounces on inside the cloud.
      light+=skyLight*.35*tone*tone*tone*tone;
      vec3 f=flameAt-p;
      light+=flameLight/(dot(f,f)+4.)*.3183*exp(-rho*2.);
      vec3 seen=mix(airTint,tone*light,exp(-pow(fog*t,2.)));
      sum+=clear*hold*seen;
      clear*=1.-hold;
    }
    t+=stride/unit;
  }
  outColor=vec4(sum,1.-clear);
}`

const overShader = String.raw`
precision highp float;
uniform sampler2D cloud;
` + inkGLSL + String.raw`
void main(){
  vec2 uv=gl_FragCoord.xy*.5/vec2(textureSize(cloud,0));
  vec4 c=textureLod(cloud,uv,0.);
  if(c.a<.003)discard;
  gl_FragColor=body(c.rgb/c.a,c.a);
}`

export const layerShaders = { stepShader, seeShader, overShader }
export type Lighting = { sky: Vector3; tint: Vector3 }

export function createLayer(scene: Scene) {
  const pipeline = pipelineOf(scene), engine = scene.getEngine() as Engine
  // Exhaust still has its ordinary particles on engines without the
  // three simultaneous half-float maps (including the headless engine).
  if (!pipeline || typeof engine.createMultipleRenderTarget !== 'function' ||
      !engine.getCaps().textureHalfFloatRender || !engine.getCaps().textureHalfFloatLinearFiltering) return
  const half = Constants.TEXTURETYPE_HALF_FLOAT
  const quad = new EffectRenderer(engine)
  const wrap = (name: string, fragmentShader: string, uniformNames: string[], samplerNames: string[]) =>
    new EffectWrapper({ engine, name, fragmentShader, uniformNames, samplerNames })
  const stepping = wrap('Dust layer • step', stepShader, ['middle', 'before', 'turn', 'ride', ...airUniforms],
    ['bodyMap', 'wayMap', 'bedMap', 'landMap', 'toneMap', 'eddies'])
  const seeing = wrap('Dust layer • view', seeShader,
    ['middle', 'lens', 'bounds', 'turn', 'observer', 'sunward', 'sunLight', 'skyLight', 'flameAt', 'flameLight', 'airTint', 'fog', 'churn'],
    ['bodyMap', 'wayMap', 'bedMap', 'landMap', 'surfaceGuide', 'eddies'])

  let maps: RenderTargetWrapper[] | undefined, cloud: RenderTargetWrapper | undefined, now = 0
  const land = new Float32Array(plots * plots * 4), tone = new Float32Array(plots * plots * 4)
  /** Which place on the site each plot was last read for. */
  const known = new Int32Array(plots * plots * 2).fill(1 << 30)
  const sheet = (data: Float32Array) => {
    const t = new RawTexture(data, plots, plots, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
    t.wrapU = t.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE
    return t
  }
  const landMap = sheet(land), toneMap = sheet(tone), eddies = turbulenceOf(scene)
  const middle: [number, number] = [0, 0], before: [number, number] = [1e9, 1e9]
  let origin: Triple = [0, 0, 0], due = 0, clock = 0, frame = 0, row = 0, low = 0, high = 0
  const period = 2, phase = [0, 0.5], seeds = [0, 1]
  let look: (() => void) | undefined

  function run(effect: EffectWrapper, target: RenderTargetWrapper, bind: (e: Effect) => void, screen = quad) {
    engine.bindFramebuffer(target)
    if (target.isMulti) {
      const gl = engine._gl as WebGL2RenderingContext
      gl.drawBuffers(target.textures!.map((_, i) => gl.COLOR_ATTACHMENT0 + i))
    }
    screen.setViewport()
    engine.setAlphaMode(Constants.ALPHA_DISABLE)
    engine.depthCullingState.depthTest = false
    screen.applyEffectWrapper(effect)
    engine.setDepthWrite(false)
    bind(effect.effect)
    screen.draw()
  }
  function readMaps(e: Effect) {
    const t = maps![now].textures!
    e._bindTexture('bodyMap', t[0])
    e._bindTexture('wayMap', t[1])
    e._bindTexture('bedMap', t[2])
    e.setTexture('landMap', landMap)
    e.setTexture('eddies', eddies)
    e.setFloat4('middle', middle[0], middle[1], middle[0] - origin[0], middle[1] - origin[2])
  }

  /** Read the ground: what is new to the map at once, the rest in turns. */
  function survey(heightAt: (e: number, s: number) => number, groundAt: (e: number, s: number) => Ground) {
    const ci = Math.round(middle[0] / plot), cj = Math.round(middle[1] / plot), n = plots / 2
    row = (row + 5) % plots
    let changed = false
    for (let b = -n; b < n; b++)
      for (let a = -n; a < n; a++) {
        const i = ci + a, j = cj + b
        const u = ((i % plots) + plots) % plots, v = ((j % plots) + plots) % plots, k = v * plots + u
        const turnOf = (v - row + plots) % plots < 5
        if (known[k * 2] === i && known[k * 2 + 1] === j && !turnOf) continue
        known[k * 2] = i
        known[k * 2 + 1] = j
        changed = true
        const e = (i + 0.5) * plot, s = (j + 0.5) * plot, y = heightAt(e, s), g = groundAt(e, s), o = k * 4
        const solid = Number.isFinite(y)
        land[o] = solid ? y : heightless
        // The sea throws up its own spray.
        land[o + 1] = solid && g !== water ? g.dust : 0
        land[o + 2] = g.lifts_m_s
        land[o + 3] = g.stock === undefined ? 0 : g.stock * 2.8
        tone[o] = g.tone[0]
        tone[o + 1] = g.tone[1]
        tone[o + 2] = g.tone[2]
        // Snow is so light that all of a drift goes up at once.
        tone[o + 3] = g.thick * (g.stock === undefined ? 3 : 1)
      }
    if (!changed) return
    landMap.update(land)
    toneMap.update(tone)
    low = Infinity
    high = -Infinity
    for (let o = 0; o < land.length; o += 4) {
      if (land[o] === heightless) continue
      low = Math.min(low, land[o])
      high = Math.max(high, land[o])
    }
  }

  const material = new ShaderMaterial('Dust layer', scene, {
    vertexSource: 'precision highp float;attribute vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentSource: overShader,
  }, { attributes: ['position'], uniforms: [], samplers: ['cloud'], needAlphaBlending: true })
  blend(material)
  material.depthFunction = Constants.ALWAYS
  const mesh = new Mesh('Dust layer', scene)
  mesh.setVerticesData('position', new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]))
  mesh.setIndices([0, 1, 2])
  mesh.material = material
  mesh.isPickable = false
  mesh.alwaysSelectAsActiveMesh = true
  // Over the ground and its halos, under flames, sparks and smoke.
  mesh.alphaIndex = 1e6
  mesh.setEnabled(false)
  prepareIgnition(mesh, material)
  const bound = material.onBindObservable.add(() => {
    material.getEffect()?._bindTexture('cloud', cloud?.texture ?? engine.emptyTexture)
  })
  // Surfaces are shaded by now, so their depth is known. Trace the layer at half
  // the size, then go on with the picture.
  let guide: { width: number; height: number } | undefined
  const early = mesh.onBeforeRenderObservable.add(() => look?.())

  function clear() {
    due = clock = row = frame = 0
    phase[0] = seeds[0] = 0
    phase[1] = 0.5
    seeds[1] = 1
    // A chart can keep its coordinates but change from snow to bare soil.
    // Read all plots at the next ignition, then resume the five-row refresh.
    known.fill(1 << 30)
    before[0] = before[1] = 1e9
    mesh.setEnabled(false)
  }

  function grid(size: number, label: string) {
    return engine.createMultipleRenderTarget({ width: size, height: size }, {
      label, textureCount: 3, types: [half, half, half], samplingModes: [2, 2, 2],
      formats: [5, 5, 5], generateDepthBuffer: false, generateDepthTexture: false, generateMipMaps: false,
    }, false)
  }

  // Link alone does not create the Metal pipelines for these two formats.
  // Use one zero-area triangle in throwaway targets. No maps, clock,
  // terrain samples or dust history from this trial can reach the flight.
  let prepared = false
  function prepare() {
    if (maps || engine.getRenderingCanvas()?.dataset.launch !== 'preparing') return
    requestIgnition(scene)
    if (prepared || !stepping.effect.isReady() || !seeing.effect.isReady() || engine._currentRenderTarget) return
    const trial = new EffectRenderer(engine, { indices: [0, 0, 0] })
    const alpha = engine.getAlphaMode(), depth = engine.getDepthWrite()
    const bind = (e: Effect) => {
      for (const name of e.getSamplers()) e.setTexture(name, name === 'eddies' ? eddies : landMap)
    }
    let step: RenderTargetWrapper | undefined, view: RenderTargetWrapper | undefined
    trial.saveStates()
    try {
      step = grid(1, 'dust preparation')
      view = engine.createRenderTargetTexture(1, {
        type: half, format: Constants.TEXTUREFORMAT_RGBA, samplingMode: 2, generateDepthBuffer: false, generateMipMaps: false,
      })
      run(stepping, step, bind, trial)
      run(seeing, view, bind, trial)
      prepared = true
    } finally {
      engine.restoreDefaultFramebuffer()
      trial.restoreStates()
      engine.setAlphaMode(alpha)
      engine.setDepthWrite(depth)
      scene.resetCachedMaterial()
      step?.dispose()
      view?.dispose()
      trial.dispose()
    }
  }

  return {
    prepare,
    clear,
    get live() {
      return due > 0
    },
    /** The maps, for whoever marks the swept ground. */
    get marks() {
      return maps && due > 0 ? { bed: maps[now].textures![2], land: landMap, middle, origin, span } : undefined
    },
    /** `stirs` is true while something may tear dust loose, `steam` how much of
     * the exhaust turns to mist, 0 to 1. */
    step(dt: number, air: Airflow, stirs: boolean, steam: number, heightAt: (e: number, s: number) => number, groundAt: (e: number, s: number) => Ground) {
      if (stirs) due = lingers
      else due = Math.max(0, due - dt)
      if (!(due > 0) || air.thin) return
      if (!stepping.effect.isReady() || !seeing.effect.isReady()) return
      maps ??= [0, 1].map((i) => {
        const t = grid(cells, 'dust layer ' + i)
        for (const x of t.textures!) engine.updateTextureWrappingMode(x, Constants.TEXTURE_WRAP_ADDRESSMODE, Constants.TEXTURE_WRAP_ADDRESSMODE)
        return t
      })
      origin = air.origin
      // The map moves with the ship by whole plots.
      middle[0] = Math.round(origin[0] / plot) * plot
      middle[1] = Math.round(origin[2] / plot) * plot
      survey(heightAt, groundAt)
      clock += dt
      const restart = [0, 0]
      for (const i of [0, 1]) {
        phase[i] += dt / period
        if (phase[i] >= 1) {
          phase[i] %= 1
          restart[i] = 1
          seeds[i] = (seeds[i] + 2) % 31
        }
      }
      run(stepping, maps[1 - now], (e) => {
        readMaps(e)
        e.setTexture('toneMap', toneMap)
        e.setFloat4('before', before[0], before[1], dt, origin[1])
        e.setFloat4('turn', restart[0], restart[1], clock % 600, steam)
        e.setFloat4('ride', phase[0], phase[1], seeds[0], seeds[1])
        air.bind(e)
      })
      now = 1 - now
      before[0] = middle[0]
      before[1] = middle[1]
      engine.restoreDefaultFramebuffer()
      engine.depthCullingState.depthTest = true
      engine.setDepthWrite(true)
      scene.resetCachedMaterial()
    },
    draw(air: Airflow, light: Lighting, flame?: Flame) {
      const camera = scene.activeCamera
      if (!(due > 0) || !maps || !camera || before[0] > 1e8) return mesh.setEnabled(false)
      origin = air.origin
      frame++
      mesh.setEnabled(true)
      look = () => {
        const depth = pipeline.guide, back = engine._currentRenderTarget
        if (!depth || !maps) return
        if (!cloud || guide?.width !== depth.width || guide.height !== depth.height) {
          cloud?.dispose()
          guide = { width: depth.width, height: depth.height }
          cloud = engine.createRenderTargetTexture(guide, {
            label: 'dust', type: half, format: Constants.TEXTUREFORMAT_RGBA, samplingMode: 2, generateDepthBuffer: false, generateMipMaps: false,
          })
        }
        const lens = scene.getProjectionMatrix().m, f = pipeline.frame
        run(seeing, cloud, (e) => {
          readMaps(e)
          e._bindTexture('surfaceGuide', depth)
          e.setMatrix('observer', camera.getWorldMatrix())
          e.setFloat4('lens', lens[0], lens[5], lens[8], lens[9])
          e.setFloat4('bounds', origin[1], low - origin[1], high - origin[1], frame % 4096)
          e.setFloat4('turn', phase[0], phase[1], seeds[0], seeds[1])
          e.setVector3('sunward', f.sunward)
          e.setColor3('sunLight', f.sun)
          e.setVector3('skyLight', light.sky)
          e.setVector3('airTint', light.tint)
          e.setFloat('fog', scene.fogMode ? scene.fogDensity : 0)
          e.setFloat('churn', (clock % 3600) * 2.2)
          e.setFloat3('flameAt', flame?.at.x ?? 0, flame?.at.y ?? 0, flame?.at.z ?? 0)
          e.setFloat3('flameLight', flame?.light.x ?? 0, flame?.light.y ?? 0, flame?.light.z ?? 0)
        })
        if (back) engine.bindFramebuffer(back)
        else engine.restoreDefaultFramebuffer()
        engine.depthCullingState.depthTest = true
        scene.resetCachedMaterial()
      }
    },
    hide: () => mesh.setEnabled(false),
    dispose() {
      material.onBindObservable.remove(bound)
      mesh.onBeforeRenderObservable.remove(early)
      mesh.dispose()
      material.dispose()
      for (const t of [...(maps ?? []), cloud]) t?.dispose()
      landMap.dispose()
      toneMap.dispose()
      stepping.dispose()
      seeing.dispose()
      quad.dispose()
    },
  }
}
