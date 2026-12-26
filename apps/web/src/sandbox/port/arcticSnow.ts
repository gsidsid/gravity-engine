import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Scene } from '@babylonjs/core/scene'
import { lattice, random } from '../land/field'

/** Periodic salt aggregate and broken ice. R drives reflectance, GA
 * perturbs the highlight and B stores the embedded grit distribution.
 * The same texture at a lower frequency breaks the edges of the drifts. */
export function* brine(scene: Scene) {
  const n = 512,
    noise = lattice(3711),
    rng = random(712)
  const height = new Float32Array(n * n)
  const pixels = new Uint8ClampedArray(4 * n * n)
  for (let i = 0; i < n * n; i++) {
    if (i % (64 * n) === 0) yield
    const x = (i % n) / n,
      z = (i >> 9) / n
    const ledge = noise(x * 4, z * 4, 4)
    const seam = noise(x * 16 + 0.617 * ledge, z * 16 - 0.311 * ledge, 16)
    const crack =
      1 - Math.min(1, Math.abs(noise(x * 8 + seam * 0.371, z * 8 + 0.327 * seam, 8) - 0.552) * 46)
    const pits = noise(x * 128, z * 128, 128) - 0.5
    const grit =
      0.389 * noise(x * 64, z * 64, 64) + 0.327 * noise(x * 256, z * 256, 256) + 0.284 * rng()
    const grain = (rng() - 0.5) * 42
    const cavity = Math.max(0, 0.26 - grit) * 212
    height[i] = 8 * grit + 16 * pits - 7 * crack + grain * 0.27 - cavity * 0.419
    pixels[4 * i] =
      135 + grain + 36 * (ledge - 0.5) + 56 * (seam - 0.5) + 68 * pits - 32 * crack - cavity
    pixels[4 * i + 2] = 128 + 211 * (grit - 0.5) + 68 * (seam - 0.5) - 31 * crack
  }
  for (let i = 0; i < n * n; i++) {
    pixels[4 * i + 1] = 128 + 1.761 * (height[(i + n) % (n * n)] - height[i])
    pixels[4 * i + 3] = 128 + 1.761 * (height[i % n === n - 1 ? i + 1 - n : i + 1] - height[i])
  }
  yield
  const texture = RawTexture.CreateRGBATexture(new Uint8Array(pixels.buffer), n, n, scene, true, false)
  texture.coordinatesIndex = 1
  texture.anisotropicFilteringLevel = 8
  texture.name = 'Frost • ice lenses, slush and salt'
  texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE
  return texture
}

// Meter-scale, inverse of frost.massDriver's bearing. The accelerator
// warms on both sides of the track. Its access corridors retain a cold
// centre while the metal at the cable joints sheds melt water.
export const rime = String.raw`
  {
    float pix=length(fwidth(siteP));
    vec2 p=siteP.xz;
    vec2 drift=siteWind(p+siteP.y*.239);
    vec2 o=p-vec2(-1150.,-145.);
    vec2 bed=vec2(.924528*o.x-.381112*o.y,.381112*o.x+.924528*o.y);
    float u=abs(bed.x);
    float shelf=siteBand(drift*vec2(.0061,.0134),.0134*pix);
    float pack=siteBand(p*.043+2.727*shelf,.043*pix);
    float crust=siteBand(drift*vec2(.139,.216)+1.012*pack,.216*pix);
    float frost=siteBand(p*.733+1.173*crust,.733*pix);
    float slope=smoothstep(.39,.948,localNormal.y-.23*localNormal.x);
    float footprint=1.-smoothstep(.0,.472+.611*pack,siteP.y);
    float fresh=.291*shelf+.213*pack+.169*crust+.114*frost+.138*wet+.076*residue;
    float load=0.;
    float maxCap=.81;
    float small=0.;
    #ifdef DIFFUSE
      if(vDiffuseUV.y< -1.76||(vDiffuseUV.x>.5&&vDiffuseUV.y>.875))small=1.;
    #endif
    if(u<451.&&abs(bed.y)<1374.&&abs(siteP.y-82.)<2.7){
      // Cast protective slabs, interrupted cable trenches and paired
      // maintenance roads on the otherwise continuous bare rock deck.
      vec2 grid=vec2(u,bed.y)/vec2(12.5,18.75);
      vec2 q=abs(fract(grid+.5)-.5);
      float seam=edgeFade(min(q.x,q.y),.009+.022*pix)*(1.-smoothstep(.21,4.,pix));
      float slab=siteHash(floor(grid))-.5;
      float lane=min(abs(u-122.),abs(u-242.));
      float pavement=1.-smoothstep(7.,8.,lane);
      float paint=edgeFade(abs(lane-6.77),.213+.31*pix)*(1.-smoothstep(.23,3.21,pix));
      float line=edgeFade(lane,.211+.18*pix)*step(.29,fract(bed.y*.093));
      float circuit=edgeFade(abs(u-72.),1.76);
      float striped=step(.61,fract((bed.y+u*.311)/6.7));
      color.rgb*=1.+slab*.36-.336*seam-.193*pavement-.156*circuit;
      color.rgb+=vec3(.419,.262,.137)*(paint+.73*circuit*striped+.53*line)*(1.-smoothstep(.3,5.,pix));
      load=.387*(1.-smoothstep(41.,77.,u))+.281*pavement;
      load+=.221*(1.-smoothstep(4.7,12.,abs(u-82.3)));
      fresh+=.066*slab+.012;
    }
    // Elevated office decks and the hangar floors are dry. Contact
    // thickening is deliberately absent from boots, glass and moving kit.
    if(abs(p.x)<486.&&abs(p.x)>174.&&siteP.y<.515)load=1.;
    float snow=smoothstep(.462,.64,fresh-load);
    float cover=max(slope*snow,.412*footprint)*(1.-small);
    vec3 grains=sitePowder(diffuseBase,.271*frost+.462*pack+.267*wet);
    grains*=.693+.293*shelf+.198*crust;
    color.rgb=mix(color.rgb,grains,maxCap*cover);
    color.rgb*=1.-.126*edgeFade(abs(fresh-load-.48),.072)*slope*(1.-small);
  }`
