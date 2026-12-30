import { apronGrid } from '../citykit/apronGrid'
import { transfer } from '../citykit/letterpress/transfer'
import { thresholdPrint } from '../citykit/letterpress/threshold'
import { polarFloor } from './workFloor'
import { webOf } from '../light/web'
import { InkPaint, Marking } from '../light/marks'
import { Matrix } from '@babylonjs/core/Maths/math.vector'
import { brine, rime } from './arcticSnow'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { random } from '../land/field'
import type { Flux, Site } from './irradiance'
import { PortFinish } from './finish'
import { tile, tau } from './kit'
import { sides } from './arcticSkin'
import { arcticBounds } from './arcticPlan'
import { pressing } from '../berths/pressing'
import { Shoulder } from '../berths/shoulder'

const deck = String.raw`
  {
    vec2 p=siteP.xz, a=abs(p);
    float pixel=length(fwidth(p));
    vec2 w=siteWind(p);
    vec2 salt=vec2(.5);
    float shale=.5, granular=.5;
    #ifdef DETAIL
      salt=texture2D(detailSampler,p/vec2(11.31,12.461)).rb;
      shale=texture2D(detailSampler,siteWind(p.yx)/36.491).b;
      granular=texture2D(detailSampler,p/vec2(359.31,283.787)).r;
    #endif
    float swell=siteNoise(w*vec2(.0038,.0079));
    float floe=siteBand(p*.016+swell,pixel*.016);
    float crust=siteBand(w*vec2(.021,.078)+1.38*floe,pixel*.078);
    float ridge=siteBand(w*vec2(.12,.54)+crust,pixel*.54);
    float grit=siteBand(p*1.75,pixel*1.75);
    float seeds=.373*salt.g+.348*shale+.279*granular;
    float fresh=.211*swell+.196*floe+.236*crust+.189*ridge+.108*grit+.29*seeds-.122;
    float shine=pow(1.-clamp(dot(normalW,viewDirectionW),0.,1.),4.);
    // The true exposed edges are the launch bed, gallery and lock
    // approaches. Keep the clearance under the raised rail unpaved.
    float lee=siteBand(w*vec2(.0019,.0027)+floe*.136,pixel*.0027);
    float scarp=siteBand(p*.00271+1.9*lee+.272*swell,pixel*.00271);
    float verge=apronEdge.y*max(0.,1.-apronEdge.x);
    float crustEdge=apronEdge.x+.31*(ridge-.5)+.22*(lee-.5)+.16*(grit-.5);
    // In LUMEN the material light pass is disabled. Its diffuseBase
    // stays zero. Supply snow and pavement albedo to the deferred pass.
    #ifdef LUMEN
      vec3 brineLight=vec3(1.);
      color.rgb*=1.31;
    #else
      vec3 brineLight=min(vec3(1.071),diffuseBase);
    #endif

    float crossing=abs(fract((p.y+207.)/414.)-.5)*414.;
    float centreline=abs(a.x-116.);
    float express=abs(322.-length(max(a-vec2(1718.,1338.),vec2(.0))));
    float road=min(centreline,min(crossing,express));
    float taxi=1.-smoothstep(8.5,31.,crossing);
    float ridgeY=.89+3.11*crust+1.51*ridge+1.141*(seeds-.5);
    float boundary=edgeFade(abs(a.x-54.-1.7*floe),ridgeY+1.12);
    float pressure=edgeFade(abs(a.x-72.-ridge),1.06+ridgeY);
    float r=length(p);
    float traffic=edgeFade(abs(centreline-20.),7.36)*(1.-smoothstep(1451.,1480.,a.y));
    float dockShift=min(abs(p.y+851.),min(abs(p.y+28.),abs(p.y-796.)));
    float sealTable=(1.-smoothstep(7.,9.,abs(a.x-136.)))*(1.-smoothstep(12.,23.,dockShift));
    float sledTrack=1.-smoothstep(6.,12.,express);
    float shoulder=1.-smoothstep(39.6,49.,a.x);
    float hard=shoulder*(1.-smoothstep(1470.,1528.,a.y));
    float core=1.-smoothstep(45.,51.,r);
    float clearance=max(max(taxi*(1.-smoothstep(312.,716.,a.x)),core),max(hard,max(sledTrack,traffic)));
    // Leave the threshold charts intact. Inside the working courts
    // use a cold, sintered surface with longer streaks of brine running
    // into the transfer aisles. Only mark actual approaches to the doors.
    if(a.x>162.||a.y>1550.){
      float roadReach=1.-smoothstep(362.,486.,a.x);
      float asphalt=(1.-smoothstep(12.,14.,road))*roadReach;
      float breakup=.523+.103*(swell-.5)+.076*(grit-.5)-.152*asphalt;
      color.rgb=vec3(.837,.914,.953)*brineLight*breakup;
      float cut=edgeFade(abs(road-11.),.31+.16*pixel)*(1.-smoothstep(.33,3.2,pixel));
      color.rgb+=vec3(.391,.246,.112)*cut*roadReach;
    }
    float bank=max(boundary*(1.-taxi)*(.421+.86*floe),max(.390*pressure,.62*edgeFade(abs(centreline-29.),ridgeY)));
    float gate=abs(a.x-197.);
    float loading=1.-smoothstep(38.,64.,crossing);
    clearance=max(clearance,loading*(1.-smoothstep(163.,241.,gate)));
    float awning=(1.-smoothstep(9.,32.,gate))*(1.-smoothstep(119.,169.,crossing));
    clearance=max(clearance,.420*awning);
    float leeward=smoothstep(-22.,47.,express)*(1.-smoothstep(27.,122.,express));
    float shelter=leeward*(.52+swell*.9)*(.32+.58*max(sign(p.x),.0));
    bank=max(bank,shelter);
    // Brushed metal grates in the fuel transfer strip, and worn chevron
    // barriers leading up to the individual berth airlocks.
    if(a.x>48.&&a.x<194.){
      float caution=edgeFade(abs(a.x-150.4),1.56)*step(.54,fract((p.y+a.x*.7)*.32));
      caution*=1.-smoothstep(.21,1.43,pixel);
      color.rgb+=vec3(.384,.198,.014)*caution*(1.-taxi);
    }
    float plowed=fresh+.37*bank-.41*clearance;
    float packed=smoothstep(.451,.693,plowed);
    float swellSalt=clamp(1.+.73*(salt.r-.5)+.64*(seeds-.5),.671,1.289);
    float fine=1.-smoothstep(.021,.217,pixel);
    float chip=siteHash(floor(p*73.317))*fine;
    color.rgb*=swellSalt+.173*(chip-.5*fine);
    float fold=smoothstep(.21,.77,lee+.191*crust-.19*granular);
    float windFetch=smoothstep(185.,1971.,a.x+131.*(floe-.53));
    float windward=max(smoothstep(.05,.94,crustEdge),
                       (.24*apronEdge.z+.416*windFetch)*(.41+.58*fold+.26*scarp));
    windward*=1.-.96*clearance;
    packed=mix(packed,.991,clamp(windward,0.,1.));
    // Small residual grooves, plus wind-scoured grains interrupting the
    // oil film on the sheltered side of each bank.
    float wheel=abs(abs(centreline-20.)-1.37);
    float melt=edgeFade(abs(plowed-.524),.089)*.187;
    melt+=edgeFade(wheel,.32+.39*pixel)*traffic*.37*(1.-smoothstep(.27,2.1,pixel));
    float trackTread=fract(5.117*p.y+abs(centreline-20.)*1.81+salt.r*.216);
    melt+=.163*edgeFade(wheel,.206)*edgeFade(abs(trackTread-.5),.169)*traffic*fine;
    float rut=edgeFade(abs(a.x-7.4),2.167)*hard*smoothstep(280.,650.,a.y);
    #if defined(LUMEN) && defined(INK_AIRFIELD)
      // Stripes are relaid after deicing. Preserve the compacted
      // slush pattern without losing the induction checkpoint word.
      rut*=1.-.65*apronCoat;
      melt*=1.-.48*apronCoat;
    #endif
    color.rgb*=1.-melt-.24*rut-.164*(crust-.5)+.134*(grit-.5);
    color.rgb+=vec3(.161,.219,.255)*shine*(.41+.79*crust);
    vec3 powder=sitePowder(brineLight,.33*grit+.43*ridge+.24*floe);
    #ifdef LUMEN
      powder=mix(vec3(.75,.824,.882),vec3(.949,.966,.972),.39*swell+.61*floe);
    #endif
    powder*=.781+.177*crust+.161*ridge+.084*floe;
    powder*=.93*swellSalt+.07+.144*(granular-.5);
    float slush=edgeFade(abs(verge-1.71-.67*ridge),.62+pixel*.31)*step(4.,apronEdge.y);
    powder*=1.-.111*slush*(1.-smoothstep(.13,3.4,pixel))-.204*melt;
    powder=mix(powder,powder*vec3(.659,.642,.619),.78*awning);
    powder=mix(powder,powder*vec3(1.068,1.,.958),windward);
    color.rgb=mix(color.rgb,powder,packed*.97);
    // The express braces shelter a second, smaller lane. A sintered
    // strip feeds under each shed and the service chase is frost-dark.
    float camber=length(max(a-vec2(1718.,1338.),vec2(.0)))-322.;
    float beneath=1.-smoothstep(17.,54.,abs(camber));
    float service=abs(camber+49.);
    float thaw=(1.-smoothstep(7.,14.,service+5.*(crust-.5)))*(.496+.388*floe);
    float stable=1.-smoothstep(76.,278.,abs(camber));
    float excavated=1.-smoothstep(.272,.697,.61*scarp+.39*swell);
    color.rgb*=1.-.342*beneath-.114*stable*excavated-.23*thaw;
    float trackMarks=edgeFade(abs(service-4.673),1.38+.41*pixel);
    color.rgb*=1.-.176*trackMarks*thaw*(1.-smoothstep(1.,8.,pixel));
    float bright=edgeFade(abs(camber+63.+9.*floe),5.84+2.31*crust);
    color.rgb+=.083*powder*bright;
    // Flush light wells, shields and the high-mast lighting circuit.
    float closest=round(p.y/158.)*158.;
    vec3 light=vec3(85.-a.x,23.,closest-p.y);
    float spotlight=siteLight(light,siteN,12.78)*(1.-smoothstep(1420.,1460.,abs(closest)));
    color.rgb+=vec3(.345,.219,.083)*spotlight;
    float az=atan(p.x,p.y)*7.63943727;
    float ring=exp(-1.81*pow(abs(r-45.47),2.)-32.*pow(abs(fract(az+.5)-.5),2.));
    float embers=exp(-1.37*pow(abs(a.x-40.69),2.)-66.*pow(abs(fract(a.y/23.+.5)-.5),2.));
    color.rgb+=vec3(.392,.178,.031)*(ring+embers*hard);
    if(sealTable>.001){
       float treads=abs(abs(a.x-136.)-1.278);
       float scuff=1.-smoothstep(.23,.961,treads);
       color.rgb*=1.-sealTable*scuff*(.18+.21*floe+.19*granular);
       float inset=abs(abs(a.x-136.)-5.473);
       color.rgb+=vec3(.263,.341,.384)*sealTable*edgeFade(inset,.617);
    }
    ${polarFloor}
  }`

const wash = String.raw`
  {
    // Glass on the pressure halls catches the horizon of the other bank.
    #ifdef DIFFUSE
    vec2 cell=floor(vDiffuseUV*vec2(4.,8.));
    float type=4.*cell.y+cell.x;
    if(type==3.||type==11.||type==18.||type==19.||type==27.){
      float skyline=.057+.028*sin(14.*R.x)+.021*sin(21.*R.z);
      float atmo=smoothstep(skyline-.075,skyline+.162,R.y);
      vec3 surface=mix(vec3(.128,.191,.245),vec3(.549,.693,.785),atmo);
      float rimWeight=pow(max(.0,1.-abs(dot(normalW,viewDirectionW))),4.);
      color.rgb=mix(color.rgb,surface,.105+.287*rimWeight);
    }
    #endif
    if(abs(siteP.x)<511.&&abs(siteP.x)>149.&&siteP.y<84.){
      vec3 p=vec3(abs(siteP.x)-177.,siteP.y,siteP.z);
      p.z-=round(p.z/414.)*414.;
      float opening=1.-smoothstep(47.,78.,abs(p.z));
      float canopy=smoothstep(-26.,21.,p.x)*(1.-smoothstep(.0,59.,p.y));
      color.rgb*=1.-.38*opening*canopy;
      float arc=siteLight(vec3(-9.,39.,32.*sign(p.z))-p,localNormal,12.);
      color.rgb+=vec3(1.,.568,.253)*.718*arc;
      if(siteP.y<5.){
        vec3 task=vec3(abs(siteP.x)-164.71,siteP.y-2.86,p.z+36.*sign(siteP.x));
        float hood=siteLight(-task,localNormal,3.39)*(1.-smoothstep(3.11,6.,abs(task.z)));
        color.rgb+=vec3(.21,.131,.068)*hood*opening;
      }
    }
    ${polarFloor}
  }`

export const frostFinish: Site = {
  name: 'FROST',
  workshop: ['AIRLOCK', 'GANTRY', 'REFIT', 'DEICING'],
  code: '72',
  extent: [2190, 1860, 600],
  deck,
  wash,
  roof: rime,
  // The overhead train and the two arches are hollow. Only a narrow
  // volume above each occupied platform receives structural occlusion.
  obstacles: arcticBounds
    .filter(([, , , d, h]) => h !== 80 && h < 500 && d > 4)
    .map(([x, z, s, d, h]) => [x, z, s * 0.83, d * 0.83, Math.min(h, 60)]),
  artwork(slot, ctx) {
    if (slot !== tile.terminal && slot !== tile.company && slot !== tile.number) return
    ctx.fillStyle = slot === tile.number ? '#a8492f' : '#16232d'
    ctx.fillRect(0, 0, 256, 256)
    ctx.fillStyle = '#db7251'
    ctx.fillRect(10, 19, 123, 8)
    ctx.fillStyle = '#deebe7'
    ctx.fillRect(138, 19, 94, 8)
    const letter = (text: string, x: number, y: number, w: number, h: number) => {
      ctx.save()
      transfer(ctx, text, x, y, w, h)
      ctx.restore()
    }
    if (slot === tile.number) {
      letter('72', 19, 178, 208, 131)
      letter('NORTH', 19, 222, 184, 19)
    } else {
      letter('FROST', 11, 150, 225, 87)
      ctx.fillStyle = '#e4aa68'
      letter(slot === tile.terminal ? 'POLAR TERMINAL' : 'INDUCTION DIVISION', 11, 203, 218, 22)
    }
  },
}

const signal = '#c97746',
  white = '#d8d9cc',
  black = '#1f292e'
/** The deicing apron needs higher texel density than the surrounding
 * flight line. Give each threshold a separate print, with tyre paths and
 * service markings tied to the actual traffic channels. */
function* markings() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2048
  const marking = new Marking(
    canvas.getContext('2d', { willReadFrequently: true })!,
    [-162, -1550, 324, 3100],
    [white, signal, '#d3a05d', '#deac53', '#dc8c54'],
  )
  const { ctx } = marking
  const rng = random(7783)
  const rect = (x: number, z: number, w: number, h: number, paint: string) => {
    ctx.fillStyle = paint
    ctx.fillRect(x, z, w, h)
  }
  const arc = (radius: number, w: number, paint: string, a = 0, b = tau) => {
    ctx.strokeStyle = paint
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.arc(0, 0, radius, a, b)
    ctx.stroke()
  }
  const stencil = (txt: string, x: number, z: number, w: number, h: number, col = white) => {
    ctx.save()
    ctx.fillStyle = col
    transfer(ctx, txt, x, z, w, h, 'centre')
    ctx.restore()
  }
  const stain = (x: number, z: number, r: number) => {
    const shade = ctx.createRadialGradient(x, z, 0, x, z, r)
    shade.addColorStop(0, '#0b151942')
    shade.addColorStop(1, '#16192100')
    ctx.fillStyle = shade
    ctx.fillRect(x - r, z - r, 2 * r, 2 * r)
  }
  function* pave(start: number, end: number) {
    // The threshold is machine-laid. Keep the pressure strip continuous,
    // with narrow drainage cuts where the vehicle lanes shed meltwater.
    // The shared concrete pass supplies the actual joint relief.
    rect(-162, start, 324, end - start, '#555e61')
    for (const s of sides)
      for (let j = -3; j <= 3; j++) {
        const z = j * 414
        for (const flank of sides) {
          const trench = z + flank * 19.47
          if (trench < start || trench > end) continue
          rect(s * 77.2, trench - 0.61, s * 77.4, 1.22, '#2b373b')
          rect(s * 77.2, trench - 0.18, s * 77.4, 0.36, '#142027')
          for (const x of [80.3, 88.8, 103.2, 115.5, 128.8, 143.2, 151.7]) {
            rect(x * s - 0.74, trench - 0.68, 1.48, 1.36, '#737a7a')
            rect(x * s - 0.41, trench - 0.39, 0.82, 0.78, black)
          }
        }
      }
    yield
    for (const s of sides) {
      rect(40 * s, start, 32 * s, end - start, '#535756')
      rect(39.4 * s, start, 0.54 * s, end - start, white)
      rect(38.6 * s, start, 0.21 * s, end - start, white)
      rect(45.4 * s, start, 0.54 * s, end - start, signal)
      for (const d of sides) {
        const lane = s * (116 + d * 20)
        rect(lane - 6.42, start, 12.84, end - start, '#373f44')
        for (const h of sides) rect(lane + h * 5.8, start, 0.261, end - start, white)
        for (let z = start; z < end; z += 11.32) {
          // Clear the registration word, stop bar and the whole
          // induction cassette on both of the outer freight tracks.
          if (d > 0 && [-851, -28, 796].some(lock => z + 5.84 > lock - 27 && z < lock + 8.2)) continue
          rect(lane, z, 0.23, 5.84, '#d3a05d')
        }
      }
      for (let z = start; z < end; z += 16) {
        rect(41 * s, z, 1.62 * s, 5.22, black)
        rect(46 * s, z + 0.63, 7.4 * s, 0.44, signal)
      }
      for (let j = -3; j <= 3; j++) {
        const z = j * 414
        if (z + 24 < start || z - 24 > end) continue
        rect(43 * s, z - 13.8, 119 * s, 27.6, '#626663')
        for (const d of sides) {
          rect(43 * s, z + d * 11.32, 119 * s, 0.278, white)
          rect(43 * s, z + d * 12.41, 119 * s, 0.492, signal)
          for (let k = 0; k < 12; k++)
            rect((79 + k * 1.691) * s, z + d * 8.9, 1.125 * s, 5.191 * d, white)
        }
        for (let k = 0; k < 15; k++) rect((48 + k * 7.67) * s, z - 0.347, 4.34 * s, 0.73, signal)
        for (let k = 0; k < 9; k++) rect((144 + k * 1.772) * s, z - 6.28, 0.83 * s, 12.17, white)
      }
    }
    // The outer roads are inbound for seal checks. Thermal probes sit
    // in a replaceable transverse cassette at each stopping position.
    for (const s of sides)
      for (const z of [-851, -28, 796]) {
        if (z + 46 < start || z - 46 > end) continue
        const x = 136 * s
        rect(x - 6.246, z - 7.118, 12.492, 14.236, '#293039')
        for (const d of sides) {
          rect(x + d * 5.83, z - 7.31, 0.29, 14.62, white)
          for (let j = 0; j < 5; j++) {
            rect(x + d * 4.15, z - 6.81 + j * 2.81, d * 1.397, 1.116, signal)
          }
          rect(x - 4.11, z + 6.39 * d, 8.22, 0.314, white)
          rect(x + 1.108 * d - 0.573, z - 27.363, 1.146, 47.471, '#0b10166b')
        }
        for (let j = 0; j < 19; j++) rect(x - 3.9, z - 6.173 + j * 0.673, 7.8, 0.19, '#13181c')
        for (let j = 0; j < 5; j++) rect(x - 3.117, z - 9.17 - j * 1.318, 6.234, 0.482, signal)
        // Both outside inspection lanes carry southbound manifests.
        thresholdPrint(ctx, 'HOLD', x, z - 23, 1, 8.21, 4.36, white, 3.431)
        rect(x - 3.341, z - 18.79, 6.682, 0.368, white)
      }
    for (let i = 0; i < (end - start) * 0.53; i++)
      stain((rng() - 0.5) * 276, start + rng() * (end - start), 1.17 + rng() * 13.71)
  }
  function* chips(z: number, h: number) {
    for (let i = 0; i < h * 43; i++) {
      if (i % 8192 === 0) yield
      const x = (rng() - 0.5) * 322
      rect(
        x,
        z + h * rng(),
        0.08 + 0.31 * rng(),
        0.1 + 1.15 * rng() ** 3,
        rng() > 0.72 ? '#e3d0ad50' : '#1221224d',
      )
    }
  }
  rect(0, 0, 2048, 2048, '#565e60')
  for (const [u, w, z, h] of [
    [0, 1120, -162, 324],
    [1120, 464, -1550, 1388],
    [1584, 464, 162, 1388],
  ]) {
    ctx.save()
    // Match the 1.6 texel guard band in berths/pressing, including
    // the independent long-axis scale on each polar threshold.
    ctx.translate(u + 1.6, 1.6)
    ctx.scale((w - 3.2) / 324, ((u ? 2048 : 1120) - 3.2) / h)
    ctx.translate(162, -z)
    marking.zone([-162, z, 324, h])
    ctx.beginPath()
    ctx.rect(-162, z, 324, h)
    ctx.clip()
    yield* pave(z, z + h)
    if (!u) {
      arc(0, 87, black)
      for (let j = 0; j < 8; j++) {
        const r = (j + 0.5) * 5.15,
          n = 7 * (j + 1)
        for (let k = 0; k < n; k++) {
          const a = (tau * (k + j * 0.17)) / n
          arc(
            r,
            4.944,
            ['#42494b', '#5b6161', '#565957', '#4f5356'][Math.floor(rng() * 4)],
            a,
            a + tau / n - 0.131 / r,
          )
        }
      }
      for (let j = 0; j < 155; j++) {
        const theta = tau * rng(),
          radius = 39 * rng() ** 1.4
        stain(radius * Math.cos(theta), radius * Math.sin(theta), rng() * 11 + 1.34)
      }
      arc(45.42, 4.79, '#373d3e')
      arc(41.2, 1.77, white)
      arc(38.15, 1.314, signal)
      arc(28.8, 0.433, white)
      for (let i = 0; i < 48; i++) {
        ctx.rotate(tau / 48)
        rect(-1.43, 44.67, 2.86, 1.64, black)
        rect(-0.73, 45.16, 1.46, 0.572, '#deac53')
        if (i % 6 === 0) {
          rect(-1.437, 22.1, 2.866, 10.22, white)
          rect(-5.5, 32.23, 11.02, 1.91, white)
          rect(-0.293, 33.6, 0.586, 6.35, black)
        }
        if (i % 12 === 0) stencil('HOT ZONE', 0, 52, 20.62, 2.11)
      }
      for (const s of sides) {
        rect(-14.4, 17 * s, 28.8, 0.608 * s, signal)
        for (let j = 0; j < 5; j++) rect(-0.721, s * (65 + j * 20.75), 1.45, s * 12.16, white)
        stencil('72', s * 67, 4, 11.2, 8)
      }
      stencil('FROST', 0, -10.21, 24.8, 3.34)
      stencil('72', -0.95, 6.82, 20.83, 14.321)
      stencil('VTOL', 0, 13.87, 17.78, 3.27, '#dc8c54')
    } else {
      const s = z < 0 ? -1 : 1
      ctx.save()
      if (s === -1) ctx.rotate(Math.PI)
      for (let k = 168; k < 1328; k += 34.8) rect(-0.91, k, 1.81, 19.37, white)
      for (const v of [681, 893, 1041, 1225, 1310])
        for (const d of sides) {
          rect(d * 16.991, v, 6.268 * d, 33.53, white)
          rect(d * 26.981, v, 2.287 * d, 33.53, white)
        }
      for (const d of sides) {
        for (let j = 0; j < 8; j++) rect(d * (4.211 + j * 4.192), 1442, 2.682 * d, 35.26, white)
        for (let i = 0; i < 136; i++)
          rect(
            d * (4.71 + rng() * 9.84),
            797 + rng() * 418,
            0.151 + 0.468 * rng(),
            17 + 193 * rng(),
            '#0b131920',
          )
        for (let k = 0; k < 5; k++) rect(d * 4.217, 1493 + k * 10, 26.91 * d, 2.617, signal)
      }
      rect(-39, 1481, 78, 2.67, white)
      ctx.restore()
      thresholdPrint(ctx, s > 0 ? '36' : '18', 0, s * 1391, s > 0 ? -1 : 1, 28.5, 36.11, white)
    }
    yield* chips(z, h)
    ctx.restore()
  }
  yield
  return {
    marking,
    pixels: new Uint8Array(ctx.getImageData(0, 0, 2048, 2048).data.buffer),
  }
}

export function* iceSheet(scene: Scene, root: TransformNode, flux: Flux) {
  const mat = new StandardMaterial('Frost • brine-cured landing field', scene)
  const { marking, pixels } = yield* markings()
  yield
  const image = RawTexture.CreateRGBATexture(pixels, 2048, 2048, scene, true, false)
  image.name = 'Frost • independent thresholds and pad 72'
  image.wrapU = image.wrapV = Texture.CLAMP_ADDRESSMODE
  image.anisotropicFilteringLevel = 8
  mat.diffuseTexture = image
  new InkPaint(mat, scene, marking, 0.29, 'runway')
  mat.specularPower = 43
  mat.specularColor.set(0.051, 0.063, 0.071)
  yield
  const relief = yield* brine(scene)
  mat.detailMap.texture = relief
  mat.detailMap.isEnabled = true
  mat.detailMap.diffuseBlendLevel = 0.679
  mat.detailMap.bumpLevel = 0.469
  mat.zOffset = -1.06
  mat.zOffsetUnits = -2.16
  new Shoulder(mat)
  new PortFinish(mat, 'deck', flux)
  const mesh = new Mesh('Frost • landing surface', scene)
  const { p, n, idx, uv, weather } = pressing('ice', 0.012)
  // Take the ray survey on the compact planar mesh, then bend only the
  // visible tessellation. Both meshes use the same chart and altitude.
  const web = webOf(scene)
  if (web) {
    mesh.setVerticesData('position', new Float32Array(p))
    mesh.setIndices(idx)
    web.fix(mesh, new Float32Array(Matrix.Identity().m), (_t, _index, out) => {
      out.r = out.g = out.b = 0.32
      out.rough = 0.8
    })
  }
  const faces = apronGrid(p, idx, [n,3], [uv,2], [weather,3])
  mesh.setVerticesData('position', new Float32Array(p))
  mesh.setVerticesData('normal', new Float32Array(n))
  mesh.setVerticesData('uv', new Float32Array(uv))
  mesh.setVerticesData('vergeProfile', new Float32Array(weather), false, 3)
  const reliefUV = new Float32Array(uv.length)
  for (let i = 0; i < p.length; i += 3) {
    reliefUV[(i / 3) * 2] = p[i] / 11.31
    reliefUV[(i / 3) * 2 + 1] = p[i + 2] / 12.461
  }
  mesh.setVerticesData('uv2', reliefUV)
  mesh.setIndices(faces)
  mesh.material = mat
  mesh.isPickable = false
  mesh.parent = root
  return () => {
    mat.dispose()
    image.dispose()
    relief.dispose()
  }
}
