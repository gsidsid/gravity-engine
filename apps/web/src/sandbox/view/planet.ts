import { atlasEdge as edge, horizonWeight, reachOf } from './handover'
import { orbitalRest } from '../aloft/dormant'
import { initialMaps } from '../aloft/first.ts'
import { createGlobe, globeSamplers, globeUniforms } from '../aloft/globe'
import { bankOnlyUniforms, banksOnly, planetOnly, planetOnlyUniforms, planetView } from '../aloft/shader'
import { createWay } from '../aloft/way'
import { createRinged } from '../aloft/ringed'
import { softNoise, starrySky } from '../aloft/stars'
import { createMoon, moonSamplers, moonUniforms, moonView } from '../aloft/moon'
import { createWanderers, wandererUniforms, wandererView } from '../aloft/wanderers'
import type { Loosened, Triple } from '../simulation/schema'
import type { WorldKey } from '../simulation/worlds'
import { turbulentClouds } from '../sky/turbulence'
import { response } from '../light/glsl'
import { approach, cloudBank, highIce } from '../sky/approach'
import {
  cloudOnto,
  clouds,
  cloudSamplers,
  cloudUniforms,
  createCloudPicture,
  paced,
  type CloudCover,
  createCloudscape,
  setCloudCover,
} from '../sky/cloudscape'
import { cloudForm, cloudSize, cloudStyle, type CloudAir } from '../sky/form'
import { RADIUS } from '../simulation/body'
import { arrival } from '../sky/handoff'
import { belowHorizon, shellVisible } from '../sky/charts'
import { cloudLayer, cloudOrigin, opticalColumn } from '../sky/column'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Effect } from '@babylonjs/core/Materials/effect'
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Matrix, Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Scene } from '@babylonjs/core/scene'

export type PlanetWeather = {
  cloud: number
  precipitation: number
  wind_m_s: readonly [number, number, number]
  visibility_m: number
  /** How far the wind has carried what drifts over the drawn chart. */
  transport_m?: readonly [number, number, number]
  /** The same for the clouds in the sky, which are laid out from the whole planet. */
  aloft_m?: readonly [number, number, number]
  seconds: number
  /** Where the climate and the land decide and not the theme. */
  local?: import('../simulation/weather').Local
  /** Colours of this air, from `airColours`. */
  colours?: ReturnType<typeof import('../simulation/weather').airColours>
  /** Heights of the cloud layer above the reference sphere, and its kind. */
  base_m?: number
  top_m?: number
  kind?: 'clear' | 'cumulus' | 'stratus' | 'storm'
  clouds?: CloudAir
  /** Height of the ship observing a selected weather level, independent of the camera. */
  selectedAt_m?: number
  theme: 'alpine' | 'dune' | 'ice' | 'ocean' | 'meadow' | 'badlands' | 'marsh'
}

// Ray / sphere intersection stays in radii of the planet, while the ship and port
// keep metre coordinates. Only the camera-relative sky dome enters the depth buffer.
const vertexSource = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 sight;
void main(){
  sight=position;
  gl_Position=worldViewProjection*vec4(position,1.);
  gl_Position.z=gl_Position.w;
}`
const fragmentSource = `
precision highp float;
varying vec3 sight;
uniform vec3 center, sun, cameraAxis;
uniform float mode, grain, height, site, theme, planetKm;
uniform vec3 climate, advection;
uniform sampler2D noiseMap;
uniform highp sampler3D cloudVolume;
${clouds}
const vec3 rayleigh=vec3(.005802,.013558,.0331);
const vec3 airHorizon=vec3(.73,.795,.832);
${starrySky}
${moonView}
${wandererView}
${cloudBank}
${highIce}
${approach}
// Reflections do without the snow of the season.
const float snowFade=0.;
float snowFrom(vec3 g){return 99.;}
${planetView}
${response}
${cloudOnto}
// Most frames find it all in a picture that was drawn before.
uniform float planetDrawn;
void main(){
  vec3 d=normalize(sight);
  float b=dot(center,d);
  float km=height*.001;
  float h=km/planetKm;
  float c=h*(2.+h);
  float pixel=max(.000001,length(dFdy(d)));
  float angular=length(d-sun);
  vec3 color;
  float visibility=1.;
  float orbit=mode<.5?smoothstep(.019,.05,h)*(1.-smoothstep(.13,.28,h)):0.;
  float weatherMix=(theme>.5&&mode<.5)?1.-smoothstep(3.8,10.6,km):0.;
  // In the handoff the low sky and the orbital composite see the same
  // ray at the same tick. Keep its original optical depth and solar gap.
  // Only the orbital copy may be cut short by a mountain.
  float low=lowShare();
  vec4 bank=vec4(0.,0.,0.,1.);
  if((weatherMix>0.&&!underHaze(d.y,km))||(weatherMix<1.&&low>0.))bank=lowClouds(d,angular);
  if(weatherMix>=1.){
    color=approach(d,angular,pixel,bank);
  } else if(mode>1.5){
    color=mix(vec3(.008,.015,.024),vec3(.064,.094,.126),sat(.4+.36*d.y));
    color+=vec3(.042,.061,.085)*pow(max(0.,dot(d,normalize(vec3(.12,.2,-1.)))),3.);
  } else {
    vec3 behind;
    bool ground;
    vec3 light;
    float land=0.;
    if(planetDrawn>.5){
      vec4 there=bankView*vec4(d,0.);
      vec2 seat=there.xy/there.w*.5+.5;
      vec4 rest=textureLod(bankPlace,seat,0.);
      vec4 lit=textureLod(bankLight,seat,0.);
      // lit.a can be the inverse range of the same cloud we are about
      // to composite. It must not cut its own front off like a mountain.
      light=lit.rgb;land=terrainLimit(planetKm/max(1e-5,lit.a),rest.a);
      behind=rest.rgb;ground=rest.a>.5;
    } else light=planetLight(d,b,c,h,pixel,behind,ground);
    color=film(light);
    if(low>0.){
      vec4 near=bank,at=cloudView*vec4(d,0.);
      vec3 both=sqrt(max(vec3(0.),near.rgb+color*color*near.a));
      if(ground&&land>0.&&cloudDrawn>.5&&at.w>0.){
        // Mountains of the planet hide what drifts behind them, and the two mix, as
        // over drawn ground. Or one frame would change it all where that ends.
        vec2 spot=at.xy/at.w*.5+.5,rim=.5/vec2(textureSize(wayMap,0)),side=rim*vec2(1.,-1.);
        vec3 far=.25*(textureLod(wayMap,spot+rim,0.).rgb+textureLod(wayMap,spot-rim,0.).rgb
          +textureLod(wayMap,spot+side,0.).rgb+textureLod(wayMap,spot-side,0.).rgb);
        near=cloudOnto(near,far,iceLight(sun.y),d.y,km,land);
        float body=1.-near.a;
        both=body<.004?color:pack(toneCurve(unpack(mix(adopt(color),adopt(sqrt(near.rgb/body)),body))));
      }
      color=betweenSkies(color,both,low,climate.y);
    }
    visibility=ground?0.:dot(behind,vec3(.2,.6,.2));
    vec4 moonlit=visibility>0.&&mode<.5?moonLook(d,sun,pixel):vec4(0.);
    color+=sqrt(moonlit.rgb)*behind;
    if(visibility>0.&&km>24.)color+=(1.-moonlit.a)*(cosmos(d,pixel)+wandererGlow(d,pixel))*behind*smoothstep(24.,69.,km)*(1.-.69*orbit*smoothstep(-.28,.118,sun.y));
    // Skip the disc and both glare lobes when the planet hides the sun.
    if(visibility>0.){
      // Project the sun in world space. The subtle streak follows camera roll.
      float enabled=mode<.5?1.:.12;
      float streak=abs(dot(d-sun,cameraAxis));
      vec3 fire=vec3(1.,.64,.365)*(.114*exp(-angular*5.9)+.51*exp(-angular*18.));
      fire+=vec3(1.,.79,.593)*(.99*exp(-angular*54.)+1.6*exp(-angular*100.));
      fire+=vec3(1.,.965,.893)*(1.-smoothstep(.0075,.0086,angular))*2.2;
      fire+=vec3(1.,.69,.447)*exp(-streak*550.)*exp(-angular*7.)*.26;
      // Match the solar disc seen through the air. The wider halo is light.
      float discLight=1.-smoothstep(.00465-pixel*.55,.00465+pixel*.55,angular);
      vec3 glow=vec3(1.,.93,.79)*(.058*exp(-angular*4.5)+.246*exp(-angular*25.)+.94*exp(-angular*90.));
      color+=enabled*mix(fire,glow+vec3(5.4*discLight),orbit)*visibility;
    }
    // The low sky knows no land. It only lies over that at the horizon.
    if(ground)weatherMix*=1.-smoothstep(0.,.14,sqrt(max(0.,b*b-c)))*smoothstep(3.8,5.4,km);
    if(weatherMix>0.)color=mix(color,approach(d,angular,pixel,bank),weatherMix);
  }
  color+=vec3((hash(gl_FragCoord.xy)-.5)*grain);
  gl_FragColor=vec4(color,1.);
}`
// The same clouds alone, over the whole view.
const cloudOnly = `
precision highp float;precision highp int;
layout(location=0) out vec4 light;
layout(location=1) out vec4 far;
varying vec2 vUV;
uniform mat4 fromScreen;
uniform vec3 sun,climate,advection;
uniform float height,planetKm,cloudReady;
const vec3 rayleigh=vec3(.005802,.013558,.0331);
float sat(float x){return clamp(x,0.,1.);}
${clouds}
${cloudBank}
uniform sampler2D noiseMap;
${softNoise}${highIce}
void main(){
  vec4 p=fromScreen*vec4(vUV*2.-1.,-1.,1.);
  vec3 d=normalize(p.xyz/p.w);
  float shift=cloudShift();
  float much;
  vec4 low=bankAt(d,shift);
  light=withIce(low,d,shift,much);
  // Ice below the lens dims the clouds under it, and their distances with them.
  far=vec4(bankAway,0.,min(cloudFront,bankAway),0.)*(1.-low.a)*(d.y>0.?1.:1.-much);far.g=much;
  // The foreground and sky consume the same premultiplied picture.
  far*=cloudReady;
  light=mix(vec4(0.,0.,0.,1.),light,cloudReady);
}`
const bankUniforms = ['cloudReady', 'sun', 'climate', 'advection', 'height', 'opticalColumn', 'cloudDeck', 'cloudOrigin', 'groundHaze']
// A periodic density volume built once from overlapping, seeded puffs.
// Rendering can sample a full cloud bank with a single trilinear lookup.
function cumulus(scene: Scene) {
  const size = 96
  const density = new Uint8Array(size ** 3)
  let state = 74707
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647
  function puff(x: number, y: number, z: number, radius: number) {
    const scale = 54 / Math.max(1.4, radius)
    // Solve field > 0 for the radius, then rasterize only the chord
    // inside that sphere. Outside it the unsigned density cannot increase.
    const falloff = 124 / scale
    const halo = Math.sqrt(radius * radius + falloff)
    for (let k = Math.ceil(z - halo); k <= z + halo; k++) {
      const slab = ((k + size) % size) * size * size
      for (let j = Math.ceil(y - halo); j <= y + halo; j++) {
        const d = radius * radius - (j - y) ** 2 - (k - z) ** 2
        if (d + falloff <= 0) continue
        const width = Math.sqrt(d + falloff)
        const row = slab + ((j + size) % size) * size
        for (let i = Math.ceil(x - width); i <= x + width; i++) {
          const at = row + ((i + size) % size)
          const field = 124 + scale * (d - (i - x) ** 2)
          if (field > density[at]) density[at] = Math.min(255, field)
        }
      }
    }
  }
  for (let i = 0; i < 290; i++) {
    const x = random() * size,
      y = random() * size,
      z = random() * size
    const radius = 3 + random() * 4.65
    puff(x, y, z, radius * 0.67)
    for (let j = 0; j < 21; j++) {
      const turn = random() * Math.PI * 2
      const rise = random() * 2 - 1
      const reach = radius * Math.sqrt(1 - rise * rise) * (0.71 + 0.6 * random())
      puff(
        x + reach * Math.cos(turn),
        y + reach * Math.sin(turn),
        z + radius * rise,
        radius * (0.173 + random() * 0.422),
      )
    }
  }
  const volume = new RawTexture3D(
    turbulentClouds(density, size),
    size,
    size,
    size,
    Constants.TEXTUREFORMAT_RG,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  volume.wrapU = volume.wrapV = volume.wrapR = Texture.WRAP_ADDRESSMODE
  volume.name = 'Drifting vapour'
  return volume
}
const steps = 72
/** Height in metres from which the planet as a whole is drawn. */
export function createPlanet(scene: Scene, onFault: (s: string) => void) {
  const sky = CreateSphere('sky', { diameter: 1200, segments: 24 }, scene)
  sky.isPickable = false
  sky.alwaysSelectAsActiveMesh = true
  const shader = new ShaderMaterial(
    'Horizon',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position'],
      uniforms: [
        'worldViewProjection',
        'center',
        'sun',
        'mode',
        'grain',
        'cameraAxis',
        'height',
        'site',
        ...globeUniforms,
        ...moonUniforms,
        ...wandererUniforms,
        'theme',
        'climate',
        'advection',
        'groundHaze',
        'cloudOrigin',
        'opticalColumn',
        'cloudDeck',
        ...cloudUniforms,
        'cloudView',
        'cloudDrawn',
        'cloudReady',
        'cloudHigh',
        'wayView',
        'wayDrawn',
        'planetDrawn',
      ],
      // All 16 textures that most graphics cards allow at once are taken.
      samplers: [...globeSamplers, ...moonSamplers, 'noiseMap', 'cloudVolume', 'cloudPicture', 'wayMap', ...cloudSamplers],
    },
  )
  shader.backFaceCulling = false
  shader.disableDepthWrite = true
  shader.onError = (_e, why) => {
    console.error(why)
    onFault('The horizon shader did not compile.')
  }
  // Share the same map instances with the vessel and station reflections.
  const maps: { land?: BaseTexture; sky?: BaseTexture; globe?: ReturnType<typeof createGlobe> } = {}
  shader.metadata = maps
  const globe = createGlobe(
    scene,
    shader,
    (land, sky) => {
      maps.land = land
      maps.sky = sky
    },
  )
  maps.globe = globe
  const moon = createMoon(scene, shader, () => globe.settled)
  const wanderers = createWanderers(shader)
  scene.onDisposeObservable.addOnce(() => globe.dispose())
  let seed = 19331
  const pixels = Uint8Array.from({ length: 256 * 256 }, () => {
    seed = (seed * 16807) % 2147483647
    return seed & 255
  })
  const noise = new RawTexture(
    pixels,
    256,
    256,
    Constants.TEXTUREFORMAT_R,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  noise.wrapU = noise.wrapV = Texture.WRAP_ADDRESSMODE
  shader.setTexture('noiseMap', noise)
  // Valley mist and clouds seen from orbit are made of this one.
  const vapour = cumulus(scene)
  shader.setTexture('cloudVolume', vapour)
  const body = new Vector4()
  const style = new Vector4()
  const look = new Vector4()
  const lean = new Vector2()
  const kind = new Vector4()
  const middle = new Vector4()
  const report = new Vector4()
  let cell = 1
  const lens = new Vector3()
  const toSun = new Vector3()
  const middleOf = new Vector3()
  const planet = new Vector4()
  let aloft = 0,
    low = false,
    themed = false,
    planetary = false,
    /** Share of high ice, or below zero where the weather doesn't say. */
    icy = 0
  let near = false
  let ground: number | undefined
  let reach: [number, number] = reachOf(0)
  shader.setTexture('wayMap', noise)
  // The planet as a whole, once the way and the clouds are known.
  const projection = new Matrix()
  const sees = (camera: Camera, metres: number) => {
    if (aloft <= metres) return true
    camera.getViewMatrix().getRotationMatrixToRef(projection)
    projection.multiplyToRef(camera.getProjectionMatrix(), projection)
    return shellVisible(projection.m, middleOf.x, middleOf.y, middleOf.z, 1 + metres / RADIUS)
  }
  let whole: Camera | undefined
  let opening = false, opened = false
  let drawWhole: ((camera: Camera, way?: Pick<ReturnType<typeof createWay>, 'texture' | 'toScreen'>) => Camera | undefined) | undefined
  {
    const way = createWay(scene, ['tileRelief', 'tileShare', 'baseRelief'])
    scene.onDisposeObservable.addOnce(() => way.dispose())
    let gone: Camera | undefined
    scene.onBeforeDrawPhaseObservable.add(() => {
      const camera = scene.activeCamera!
      gone = undefined
      if (opening || (near && sky.isEnabled() && sees(camera, 4200))) {
        const bind = (effect: Effect) => {
          effect.setVector3('center', middleOf).setFloat('planetKm', RADIUS / 1000)
          globe.lend(effect)
        }
        if (opening) opening = way.prepare(camera, bind)
        else if (way.draw(camera, bind)) gone = camera
      }
      whole = drawWhole?.(camera, gone ? way : undefined)
    }, undefined, true)
    shader.onBindObservable.add(() => {
      const effect = shader.getEffect()
      const here = !!gone && !scene.metadata?.portCapture && scene.activeCamera === gone
      effect?.setFloat('wayDrawn', here ? 1 : 0)
      if (!here) return
      effect?.setMatrix('wayView', way.toScreen)
      effect?.setTexture('wayMap', way.texture)
    })
  }
  const localWeather = arrival()
  const resting = orbitalRest()
  let cloudReady = 0
  const scape = createCloudscape(scene)
  const cover: CloudCover = { map: scape.map, body, style, kind, lens }
  setCloudCover(scene, cover)
  {
    // All bind group entries are mandatory, even when the current camera
    // skips a sky layer. Its draw flag selects the live texture on bind.
    shader.setTexture('cloudPicture', noise).setTexture('bankLight', noise).setTexture('bankPlace', noise)
    shader.setTexture('cloudBase', scape.base)
    shader.setTexture('cloudFine', scape.fine)
    shader.setTexture('cloudMap', scape.map)
    const over = cover
    const picture = createCloudPicture(
      scene,
      cloudOnly,
      [...bankUniforms, 'cloudHigh', ...cloudUniforms],
      [...cloudSamplers, 'noiseMap'],
      'local',
    )
    scene.onDisposeObservable.addOnce(() => picture.dispose())
    const below = (camera: Camera) => {
      if (planetary || scene.metadata?.portCapture) return false
      // The horizon shader checks the stationary base. The marching
      // shader checks the moving one, including the lowest standing wave.
      const km = aloft / 1000
      const bottom = Math.min(body.x, middle.x - 0.22)
      if (km + 0.002 >= body.x || km - advection.y + 0.002 >= bottom) return false
      camera.getViewMatrix().getRotationMatrixToRef(projection)
      projection.multiplyToRef(camera.getProjectionMatrix(), projection)
      return belowHorizon(projection.invert().m, km, RADIUS / 1000)
    }
    // From above they are another picture, of the clouds of the whole planet.
    const banks = createCloudPicture(
      scene,
      banksOnly,
      [...bankOnlyUniforms, ...cloudUniforms],
      [...cloudSamplers, 'skyMap'],
      'banks',
    )
    scene.onDisposeObservable.addOnce(() => banks.dispose())
    let drawn: Camera | undefined, above: Camera | undefined, clear: Camera | undefined
    const all = createCloudPicture(
      scene,
      planetOnly,
      planetOnlyUniforms,
      [...globeSamplers, 'wayMap', 'cloudVolume', 'skyMap', 'districts', 'closeDistrict', 'priorRelief', 'priorColour'],
      'planet',
    )
    scene.onDisposeObservable.addOnce(() => all.dispose())
    drawWhole = (camera, way) => {
      // Lower down the ground itself hides all of it but its edge.
      if (scene.metadata?.portCapture || (!opening && ((above !== camera && clear !== camera) || aloft < edge))) return
      const { axes, sky: chart, bankFade } = globe.weather
      if (!chart.isReady()) return
      const bind = (effect: Effect) => {
        effect.setVector3('center', middleOf).setVector3('sun', toSun)
        effect.setFloat('height', aloft).setFloat('planetKm', RADIUS / 1000)
        // A tenth is left, so that nothing comes into view undrawn on the way up.
        effect.setFloat('covered', ground === undefined ? 0 : (0.9 * Math.max(0, reach[0]) * 1000) / RADIUS)
        globe.lend(effect, true, !opening)
        effect.setTexture('skyMap', chart)
        effect.setFloat('snowFade', bankFade)
        effect.setFloat('wayDrawn', way ? 1 : 0).setTexture('wayMap', way?.texture ?? noise)
        if (way) effect.setMatrix('wayView', way.toScreen)
        effect.setFloat('banksDrawn', above === camera ? 1 : 0).setMatrix('bankView', banks.toScreen)
        effect.setTexture('bankLight', above === camera ? banks.texture : noise)
        effect.setTexture('bankPlace', above === camera ? banks.away : noise)
        effect.setTexture('cloudVolume', vapour)
      }
      if (opening) {
        opened = all.prepare(camera, bind)
        return
      }
      if (!all.draw(camera, placeOf(axes, bankFade), bind) || scene.activeCamera !== camera) return
      // Publish only the camera that generated the current frame. A second
      // view or a reflection must never see the first camera's ground.
      if (ground !== undefined) {
        // Weather arrives separately. A late weather chart must not hold
        // back a complete planet until the frame the local ground retires.
        const shown = ground > bankFade && globe.available ? ground : bankFade
        const amount = horizonWeight(aloft) * shown
        if (amount > 0) over.land = { camera, light: all.texture, toScreen: all.toScreen, reach, amount }
      }
      return camera
    }
    /** Where the eye is on the turning planet. */
    const placeOf = (axes: number[], bankFade: number) => {
      const rows = [0, 3, 6].map((i) => [axes[i], axes[i + 1], axes[i + 2]])
      const arriving = (bankFade > 0 && bankFade < 1) || (low && themed && cloudReady > 0 && cloudReady < 1)
      return { axes: rows, arriving, lens: rows.map((a) => -(a[0] * middleOf.x + a[1] * middleOf.y + a[2] * middleOf.z)) }
    }
    shader.setTexture('cloudPicture', noise).setTexture('bankLight', noise).setTexture('bankPlace', noise)
    scene.onBeforeDrawPhaseObservable.add(() => {
      const camera = scene.activeCamera!
      drawn = above = clear = over.view = over.land = undefined
      opening &&= scape.ready && sky.isEnabled() && !scene.metadata?.portCapture && globe.weather.sky.isReady()
      if (opening || (planetary && scape.ready && sky.isEnabled() && !scene.metadata?.portCapture && sees(camera, 75000))) {
        const { axes, sky: chart, bankFade } = globe.weather
        const km = aloft / 1000,
          k = Math.min(1, Math.max(0, (km - 28) / 16))
        // Even before the first weather map arrives, local clouds can
        // still shadow the ground. Keep that contribution near the ship.
        if (!opening && ((!bankFade && !(low && themed)) || !sees(camera, 9500))) clear = camera
        const bind = (effect: Effect) => {
          effect.setVector3('center', middleOf).setVector3('sun', toSun).setVector3('advection', advection)
          effect.setArray3('globeAxes', axes).setVector2('cloudOrigin', origin)
          effect.setFloat('height', aloft).setFloat('planetKm', RADIUS / 1000).setFloat('tick', paced(count))
          // A little finer than its own pixels, which the film adds up.
          effect.setFloat('finest', (1.6 * Math.tan(camera.fov / 2)) / Math.min(810, scene.getEngine().getRenderHeight(true)))
          effect.setFloat('bankFade', bankFade)
          effect.setFloat('closeBy', low && themed ? cloudReady * (1 - k * k * (3 - 2 * k)) : 0)
          effect.setVector4('cloudReport', report)
          effect.setVector4('cloudBody', body).setVector4('cloudStyle', style).setVector4('cloudKind', kind)
          effect.setVector4('cloudLook', look).setVector2('cloudLean', lean)
          effect.setVector4('cloudMiddle', middle).setFloat('cloudCell', cell)
          effect.setFloat('cloudBend', 500 / RADIUS).setFloat('cloudSteps', themed ? steps : 0)
          effect.setFloat('cloudReady', cloudReady).setVector4('cloudDeck', deck)
          effect.setVector3('climate', climate).setColor3('groundHaze', scene.fogColor)
          effect.setTexture('cloudBase', scape.base)
          effect.setTexture('cloudFine', scape.fine)
          effect.setTexture('cloudMap', scape.map)
          effect.setTexture('skyMap', chart)
        }
        if (opening) opening = banks.prepare(camera, bind)
        else if (!clear && banks.draw(camera, placeOf(axes, bankFade), bind)) above = camera
      }
      if (!((Math.max(body.z, middle.z, kind.w) > 0.01 || icy !== 0) && low && scape.ready && sky.isEnabled())) return
      const ready = picture.draw(camera, { lens: lens.asArray(), arriving: cloudReady < 1, clear: below(camera) }, (effect) => {
        effect.setVector3('sun', toSun).setVector3('climate', climate).setVector3('advection', advection)
        effect.setFloat('height', aloft).setVector4('opticalColumn', column).setVector4('cloudDeck', deck)
        effect.setVector2('cloudOrigin', origin).setColor3('groundHaze', scene.fogColor)
        effect.setVector4('cloudBody', body).setVector4('cloudStyle', style).setVector4('cloudLook', look)
        effect.setVector2('cloudLean', lean).setVector4('cloudKind', kind).setVector4('cloudMiddle', middle)
        effect.setFloat('cloudCell', cell).setFloat('cloudBend', 500 / RADIUS)
        effect.setFloat('planetKm', RADIUS / 1000).setFloat('cloudSteps', steps).setFloat('tick', paced(count))
        effect.setFloat('cloudReady', cloudReady)
        effect.setFloat('cloudHigh', icy).setTexture('noiseMap', noise)
        effect.setTexture('cloudBase', scape.base)
        effect.setTexture('cloudFine', scape.fine)
        effect.setTexture('cloudMap', scape.map)
      })
      if (!ready) return
      drawn = camera
      over.view = { camera, light: picture.texture, away: picture.away, toScreen: picture.toScreen }
    }, undefined, true)
    shader.onBindObservable.add(() => {
      const effect = shader.getEffect()
      const here = !!drawn && !scene.metadata?.portCapture && scene.activeCamera === drawn
      effect?.setFloat('cloudDrawn', here ? 1 : 0)
      const aboveHere = !!above && !scene.metadata?.portCapture && scene.activeCamera === above
      const wholeHere = !!whole && !scene.metadata?.portCapture && whole === scene.activeCamera
      effect?.setFloat('banksDrawn', aboveHere ? 1 : 0).setFloat('planetDrawn', wholeHere ? 1 : 0)
      if (aboveHere || wholeHere) {
        const shown = wholeHere ? all : banks
        effect?.setMatrix('bankView', shown.toScreen)
        effect?.setTexture('bankLight', shown.texture)
        effect?.setTexture('bankPlace', shown.away)
      }
      if (!here) return
      effect?.setMatrix('cloudView', picture.toScreen)
      effect?.setTexture('cloudPicture', picture.texture)
      // With the planet drawn beforehand nobody asks for the way, and no unit is free.
      if (wholeHere) effect?.setFloat('wayDrawn', 0).setTexture('wayMap', picture.away)
    })
  }
  shader.setFloat('grain', 0.006)
  sky.material = shader
  let ringed: ReturnType<typeof createRinged> | undefined
  const themes = {
    alpine: 1,
    dune: 2,
    ice: 3,
    ocean: 4,
    meadow: 5,
    badlands: 6,
    marsh: 7,
  }
  const climate = new Vector3()
  const advection = new Vector3()
  const column = new Vector4()
  const deck = new Vector4()
  const origin = new Vector2()
  let count = 0
  const firstView = initialMaps()
  let ready = true
  const update = (
    eye: Vector3,
    center: Vector3,
    axis: Vector3,
    sun: Vector3,
    meridian: number,
    elapsed: number,
    mode: number,
    latitude: number,
    site: boolean,
    world?: WorldKey,
    weather?: PlanetWeather,
    /** Place of the eye in open space, and its directions in the picture. */
    space?: { from: Triple; project: (v: Triple) => Triple; rings?: boolean; loosened?: Loosened },
    /** How much of the drawn ground is the planet's already, where there is any. */
    share?: number,
    opticalReach?: [number, number],
    prime = false,
    preparing = false,
  ): boolean => {
    ready = true
    opening = false
    ground = share
    if (share !== undefined) reach = opticalReach ?? reachOf(share)
    cover.land = undefined
    if (space?.rings) {
      // Another planet fills the sky. The rest of this is all about the home one.
      ringed ??= createRinged(scene, noise)
      ringed.update(space.from, center, elapsed, space.project, sun, axis, space.loosened)
      sky.material = ringed.material
      sky.position.copyFrom(eye)
      low = near = planetary = false
      return true
    }
    ringed?.hide()
    sky.material = shader
    if (space) {
      moon(space.from, elapsed, space.project)
      wanderers([sun.x, sun.y, sun.z], space.project([0, 0, 1]), elapsed)
    }
    shader.setFloat('theme', weather ? themes[weather.theme] : 0)
    const radii = Math.max(0, center.length() - 1)
    const height = radii * RADIUS
    const camera = scene.activeCamera
    const now = performance.now() / 1000
    cloudReady = localWeather(scape.ready && !!weather, now, preparing)
    shader.setFloat('cloudReady', cloudReady)
    if (mode < 0.5 && camera) {
      // East, up and south of the picture as directions of the turning planet.
      const [s, c] = [Math.sin(meridian), Math.cos(meridian)]
      const [z, r] = [Math.sin(latitude), Math.cos(latitude)]
      const frame = [
        [-s, c, 0],
        [r * c, r * s, z],
        [z * c, z * s, -r],
      ] as [Triple, Triple, Triple]
      const [x, y, k] = center.asArray().map((v) => -v / (1 + radii))
      const turned = (v: Triple) => [0, 1, 2].map((i) => v[0] * frame[0][i] + v[1] * frame[1][i] + v[2] * frame[2][i]) as Triple
      const tall = Math.tan(camera.fov / 2)
      globe.update({
        flight: world,
        prime,
        preparing,
        frame,
        below: turned([x, y, k]),
        height: radii,
        pixel: (2 * tall) / Math.max(1,scene.getEngine().getRenderHeight(true)),
        look: turned(camera.getDirection(Vector3.Forward(scene.useRightHandedSystem)).asArray() as Triple),
        cone: Math.atan(tall * Math.hypot(1, scene.getEngine().getAspectRatio(camera))),
        seconds: elapsed,
        now,
      })
    }
    shader.setFloat('planetKm', RADIUS / 1000)
    if (weather) {
      const { wind_m_s: wind, seconds, cloud, precipitation, visibility_m } = weather
      shader.setVector3('climate', climate.set(cloud, precipitation, visibility_m * 0.001))
      shader.setColor3('groundHaze', scene.fogColor)
      shader.setVector2(
        'cloudOrigin',
        origin.set(...cloudOrigin(meridian / (2 * Math.PI) + 0.5, latitude, center.x, center.z)),
      )
      shader.setVector4(
        'opticalColumn',
        column.set(...opticalColumn(height * 0.001, visibility_m * 0.001, sun.y)),
      )
      const { base_m = 1200, top_m = base_m + 1800 } = weather
      const [base, thickness, ...dimmed] = cloudLayer(base_m * 0.001, top_m * 0.001, visibility_m * 0.001, sun.y)
      const top = base + thickness
      shader.setVector4('cloudDeck', deck.set(base, thickness, ...dimmed))
      const { convection, anvil: spread } = weather.clouds ?? {}
      // The climate gives amounts that change smoothly. Older worlds only name a kind.
      const storm = Math.max(spread ?? Number(weather.kind === 'storm'), Math.min(1, Math.max(0, (precipitation - 0.25) * 2)))
      // A sheet of cloud closes more of its gaps than single heaps do.
      const cover = Math.min(1, cloud * (1.3 - 0.12 * (convection ?? Number(weather.kind !== 'stratus'))))
      const form = cloudForm(weather.clouds ?? {}, storm, top - base, cloudStyle)
      shader.setVector4('cloudBody', body.set(base, top, cloud > 0.01 ? cover : 0, form.even))
      shader.setVector4('cloudStyle', style.set(cloudSize.tall, form.span, form.bite, form.water))
      shader.setVector4('cloudLook', look.set(form.firm, cloudStyle.shear, cloudStyle.glow, cloudStyle.shade))
      shader.setVector2('cloudLean', lean.set(...form.lean))
      const { rolls = 0, anvil = 0, veil = 0, wave = 0, middle: second } = weather.clouds ?? {}
      shader.setVector4('cloudKind', kind.set(rolls, anvil, veil, wave))
      // Lenses hang at the height of the middle layer, also where that is empty.
      const { cover: share = 0, base_m: from = 3200, top_m: to = from + 250, cell_m = 500, convection: lively = 0 } = second ?? {}
      shader.setVector4('cloudMiddle', middle.set(from * 0.001, to * 0.001, share, lively))
      shader.setFloat('cloudCell', (cell = Math.min(8, Math.max(0.3, cell_m * 0.001))))
      shader.setFloat('cloudBend', 500 / RADIUS)
      shader.setFloat('cloudHigh', (icy = weather.clouds?.cirrus ?? -1))
      // WeatherLevel restores the natural column by 11.5 km. Let the chart
      // resume before the local volume itself hands over at 28 km. A zoom
      // changes neither the measured column nor the height of the observer.
      const local = Math.min(1, Math.max(0, (28000 - (weather.selectedAt_m ?? 28000)) / 16500))
      // One orbital bank represents both decks. Only the gaps common to
      // both let the ground show through. The ice stays separate.
      report.set(1 - (1 - body.z) * (1 - share), convection ?? 0, Math.max(0, icy), cloudReady * local * local * (3 - 2 * local))
      shader.setFloat('cloudSteps', scape.ready ? steps : 0)
      shader.setFloat('tick', (count = (count + 1) % 1024))
      const travel = weather.aloft_m ?? weather.transport_m
      shader.setVector3(
        'advection',
        travel
          ? advection.set(...travel).scaleInPlace(0.001)
          : advection.set(...wind).scaleInPlace(seconds * 0.001),
      )
      lens.set(origin.x - advection.x, height * 0.001, origin.y - advection.z)
    } else body.z = middle.z = kind.w = report.w = icy = 0
    toSun.copyFrom(sun)
    aloft = height
    low = mode < 0.5 && height < 44000
    // From far away the mountains are flat, and low down the ground itself is drawn.
    near = mode < 0.5 && radii < 0.55 && height >= edge
    themed = !!weather
    // Below, the low sky fills the whole picture.
    planetary = mode < 1.5 && !(themed && mode < 0.5 && height < edge)
    // Low launches can see every orbital pass on a single zoom. Wait for
    // real ground, then use the covered camera without publishing its rays.
    opening = preparing && site && low && !planetary && !opened
    if (resting(!planetary && low && !prime && !preparing, now, scene.getFrameId())) globe.rest()
    middleOf.copyFrom(center)
    cover.planet = planetary ? planet.set(center.x * RADIUS, center.y * RADIUS, center.z * RADIUS, height) : undefined
    sky.position.copyFrom(eye)
    shader.setFloat('site', site ? 1 : 0)
    shader.setFloat('height', height)
    shader
      .setVector3('center', center)
      .setVector3('sun', sun)
      .setVector3('cameraAxis', axis)
      .setFloat('mode', mode)
    // A first orbit can expose a blank ocean while its two live maps
    // are still running. Never block low flight or a later zoom.
    const needsMaps = preparing && mode < .5 && height >= edge && !!camera && sees(camera, 9500)
    ready = firstView(needsMaps && !(globe.available && globe.forecast), now)
    return globe.available
  }
  return Object.assign(update, { ready: () => ready })
}
