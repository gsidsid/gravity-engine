// How far a thing is drawn follows from its size on the screen, never from
// metres. A chain names the forms a thing takes from near to far, and what
// carries it once its last form has gone: that has the same height, colour and
// light, so nothing simply ends.
//
// The lens and the setting belong to one thread. A worker that asks for sizes
// gets `seen()` with its job and calls `adopt` with it first.

/** A shape fades out between these sizes, in pixels. At that size its loss
 * can't be seen. */
export const fading = { from: 4, to: 2 } as const
/** One form hands over to the next while its size falls from this many times
 * the limit to the limit. */
export const blend = 1.5
// This is a single engineering budget, not a renderer mode. It does not
// track frame time, supersampling, temporal jitter or internal framebuffer size.
export const flightSharpness = 2 / 3

const lens = {
  /** Angle of one pixel. */
  pixel: (2 * Math.tan(0.4)) / 1080,
  /** 1 follows the sizes above. Half of it lets everything go at twice the size,
   * and so at half the distance. */
  sharpness: flightSharpness,
}

/** Tell the rule about the lens, once a frame. `fov` is the whole vertical angle. */
export function look(fov: number, height: number) {
  // A zero-size canvas during a tab move must not evict a whole world.
  if (Number.isFinite(height) && height > 0 && fov > 0 && fov < Math.PI)
    lens.pixel = (2 * Math.tan(fov / 2)) / height
}
/** The one setting for slower and faster machines. */
export function sharpen(sharpness: number) {
  if (sharpness > 0 && Number.isFinite(sharpness))
    lens.sharpness = Math.min(4, Math.max(0.1, sharpness))
}
export const sharpness = () => lens.sharpness

export const seen = () => ({ ...lens })
export function adopt(other: ReturnType<typeof seen>) {
  if (other.pixel > 0 && Number.isFinite(other.pixel)) lens.pixel = other.pixel
  sharpen(other.sharpness)
}

/** Angle that counts as one pixel, with the setting in it. Shaders get this number. */
export const grain = () => lens.pixel / lens.sharpness
/** Pixels that `size` metres cover from a distance, by the measure of the setting. */
export const covers = (size: number, distance: number) => size / Math.max(1e-6, distance * grain())
/** Distance at which `size` metres cover that many pixels. */
export const reach = (size: number, pixels: number = fading.to) => size / (pixels * grain())
/** 1 while a thing is there, 0 once it is too small to see. */
export function stays(size: number, distance: number) {
  return smooth(fading.to, fading.from, covers(size, distance))
}
function smooth(low: number, high: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - low) / (high - low)))
  return t * t * (3 - 2 * t)
}

/** Identical threshold on either side of a handover. Use an interval
 * [low,high) for each form, so adjacent forms never both reject a pixel. */
export const detailMask = `
float detailThreshold(vec2 pixel){
  return fract(52.982*fract(dot(floor(pixel),vec2(.06711056,.00583715))));
}
`

/** The same for shaders. `detailGrain` holds `grain()`, see `follow`. */
export const detailGLSL = detailMask + `
uniform float detailGrain;
float covers(float size,float away){return size/max(1e-6,away*detailGrain);}
float stays(float size,float away){return smoothstep(${fading.to.toFixed(1)},${fading.from.toFixed(1)},covers(size,away));}
// What is left of a form that is drawn down to that many pixels. The form after
// it has the rest.
float holds(float size,float away,float until){return smoothstep(until,until*${blend.toFixed(1)},covers(size,away));}
`
type Drawn = {
  onBindObservable: { add(use: () => void): unknown }
  getEffect(): { setFloat(name: string, value: number): unknown } | null | undefined
}
/** Keep `detailGrain` of a material up to date. Its uniforms must name it. */
export function follow<M extends Drawn>(material: M, measure: () => number = grain) {
  material.onBindObservable.add(() => material.getEffect()?.setFloat('detailGrain', measure()))
  return material
}

/** One form of a thing, drawn down to `until` pixels. */
export type Form = { name: string; until: number }
/** Forms from near to far, and what stands there after the last one.
 * `const van = chain('van', [{ name: 'full', until: 40 }, { name: 'box', until: 2 }], 'nothing: too small')` */
export function chain(name: string, forms: readonly Form[], after: string) {
  if (!forms.length || !after.trim()) throw new Error(name + ' needs a form and something that follows it')
  forms.forEach((f, i) => {
    // Each has to stand alone for a while between two blends.
    const room = i === forms.length - 1 ? fading.from : f.until * blend
    if (!f.name.trim() || !Number.isFinite(f.until) || !(f.until > 0) || (i && forms[i - 1].until < room))
      throw new Error(`${name}: ${f.name} must be drawn to a much smaller size than the form before it`)
  })
  const last = forms[forms.length - 1]
  if (last.until > fading.to)
    throw new Error(`${name} ends at ${last.until} pixels, where it can still be seen`)
  return {
    name,
    forms,
    after,
    /** Number of the form for a thing of `size` metres, or `forms.length` beyond the last. */
    at(size: number, distance: number) {
      const pixels = covers(size, distance)
      const k = forms.findIndex((f) => pixels > f.until)
      return k < 0 ? forms.length : k
    },
    /** From where to where a form is drawn, in metres. `mixed` starts it earlier,
     * for forms that blend by `share`. */
    span: (k: number, size: number, mixed = false): [number, number] => [
      k ? reach(size, forms[k - 1].until * (mixed ? blend : 1)) : 0,
      reach(size, forms[k].until),
    ],
    /** Complementary coverage for the material. Return the empty
     * interval for an absent form. No allocation on the per-instance path. */
    bounds(k: number, size: number, distance: number, out: Float32Array) {
      const px = covers(size, distance)
      const held = (i: number) => smooth(forms[i].until, forms[i].until * blend, px)
      out[0] = k ? held(k - 1) : 0
      out[1] = k === forms.length - 1 ? smooth(fading.to, fading.from, px) : held(k)
      return out
    },
    /** How much of a form is there, 0 to 1. The last one fades out, and before
     * that all shares together make 1. Shaders have `holds` for it. */
    share(k: number, size: number, distance: number) {
      const pixels = covers(size, distance)
      const rest = (i: number) =>
        i === forms.length - 1
          ? stays(size, distance)
          : smooth(forms[i].until, forms[i].until * blend, pixels)
      return Math.min(rest(k), k ? 1 - rest(k - 1) : 1)
    },
  }
}
