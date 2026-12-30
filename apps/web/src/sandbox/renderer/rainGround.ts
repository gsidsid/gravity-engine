import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Weather } from '../light/rain'
import { liquids } from '../light/matter.ts'

const ease = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** One exposure for the opaque draw, including both halves of a survey change.
 * Rain in the air need not have reached the ground. Saturated soil need not
 * have a film of free water either, particularly on the first weather sample. */
export class GroundRain {
  private warm = 0
  private damp = 0
  private share = 0
  private film = 0
  private wash = 0
  private bend = 0
  private error = 0
  private high = 0
  private from = 0
  private x = 0
  private z = 0
  private roof = 0

  /** A primary fragment could have written a receiver byte. Even a dry
   * prewarm must then run the full decode, never a clipped trial. */
  get needsSoak() { return this.warm > 0 && this.share > 0 }

  prepare(w: Weather, precipitation: number, near: number, radius: number, x: number, z: number, roof: number) {
    this.warm = 0
    if (w.liquid !== liquids.water || !(near > 0) || !(w.wet > .01 || w.rain > 0 || precipitation > 0)) return
    // Use continuous snow depths here. The five-millimetre steps that
    // schedule the snow simulation must not switch an entire valley.
    this.warm = ease(2, 5, w.temperature - w.liquid.freezes) * (1 - ease(.0005, .035, w.lying)) *
      (1 - ease(.03, .65, w.hoar)) * (1 - ease(.25, 3, w.snowfall))
    this.damp = w.wet
    this.share = ease(.01, .17, w.wet)
    this.film = ease(.95, 2.05, w.waterMm) * ease(.76, .98, w.wet)
    this.wash = w.tide[1] > 0 ? w.tide[0] + 1.4 * w.tide[1] : -1e8
    this.bend = .5 / radius
    // Allow for the two units of depth offset on the contact mesh as
    // well as rounding at the vertex and sampled depth.
    this.error = 3e-7 / near
    this.high = ease(0, .0025, w.seasonal)
    this.from = w.pack[1]
    this.x = x
    this.z = z
    this.roof = roof
  }

  bind(effect: Effect, primary: boolean, terrain: boolean) {
    if (!primary || !this.warm) {
      effect.setFloat4('moisture', 0, 0, 0, 0)
      return
    }
    effect.setFloat4('moisture', this.warm, this.share, this.damp, this.film)
    if (terrain) {
      effect.setFloat4('waterLimits', this.wash, this.from, this.bend, this.error)
      effect.setFloat4('shelterAt', this.x, this.z, this.roof, this.high)
    }
  }
}

// Only static foliage (exact code 3) has an unused metal byte. Use it until
// weather, with no loss of precision in a body ID, normal or emission/depth.
// 1..127 are leaf fractions. 129..191 are soil fractions. 192..254 are
// fully porous soil plus the resolved share of standing water. Leave
// 0, 128 and 255 alone. Both weather and the raw motion guide restore it.
export const rainReceiver = `
int rainReceiver(inout vec4 material){
  if(int(material.a*255.+.5)!=3)return 0;
  int tag=int(material.r*255.+.5);
  if(tag<=0||tag==128||tag==255)return 0;
  material.r=0.;
  if(tag<128)return -tag;
  material.a=1./255.;
  return tag-128;
}
`

export const rainReceiverWGSL = /* wgsl */ `
fn rainReceiver(raw: ptr<function,vec4f>) -> i32 {
  if (i32((*raw).a * 255. + .5) != 3) { return 0; }
  let tag = i32((*raw).r * 255. + .5);
  if (tag <= 0 || tag == 128 || tag == 255) { return 0; }
  (*raw).r = 0.;
  if (tag < 128) { return -tag; }
  (*raw).a = 1. / 255.;
  return tag - 128;
}
`
