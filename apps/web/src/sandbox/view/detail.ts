// How far a thing is drawn follows from its size on the screen, never from
// metres. A chain names the forms a thing takes from near to far, and what
// carries it once its last form has gone: that has the same height, colour and
// light, so nothing simply ends.

/** A shape fades out between these sizes, in pixels. At that size its loss
 * can't be seen. */
export const fading = { from: 4, to: 2 } as const
/** No form may stop being drawn while it is larger than this. */
const largest = fading.from
/** The picture has at most this many lines when sizes are counted, so that a
 * finer screen doesn't cost more triangles. */
const lines = 1080

const lens = {
  /** Angle of one pixel. */
  pixel: (2 * Math.tan(0.4)) / lines,
  /** 1 follows the sizes above. Half of it lets everything go at twice the size,
   * and so at half the distance. */
  sharpness: 1 / 3,
}

/** Tell the rule about the lens, once a frame. `fov` is the whole vertical angle. */
export function look(fov: number, height: number) {
  lens.pixel = (2 * Math.tan(fov / 2)) / Math.min(lines, Math.max(1, height))
}
/** The one setting for slower and faster machines. */
export function sharpen(sharpness: number) {
  if (sharpness > 0 && Number.isFinite(sharpness))
    lens.sharpness = Math.min(4, Math.max(0.1, sharpness))
}
export const sharpness = () => lens.sharpness

/** Angle that counts as one pixel, with the setting in it. Shaders get this number. */
export const grain = () => lens.pixel / lens.sharpness
/** Pixels that `size` metres cover from a distance, by the measure of the setting. */
export const covers = (size: number, distance: number) => size / Math.max(1e-6, distance * grain())
/** Distance at which `size` metres cover that many pixels. */
export const reach = (size: number, pixels: number = fading.to) => size / (pixels * grain())
/** 1 while a thing is there, 0 once it is too small to see. */
export function stays(size: number, distance: number) {
  const t = (covers(size, distance) - fading.to) / (fading.from - fading.to)
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)
}

/** The same for shaders. `detailGrain` holds `grain()`, see `follow`. */
export const detailGLSL = `
uniform float detailGrain;
float covers(float size,float away){return size/max(1e-6,away*detailGrain);}
float stays(float size,float away){return smoothstep(${fading.to.toFixed(1)},${fading.from.toFixed(1)},covers(size,away));}
`
type Drawn = {
  onBindObservable: { add(use: () => void): unknown }
  getEffect(): { setFloat(name: string, value: number): unknown } | null | undefined
}
/** Keep `detailGrain` of a material up to date. Its uniforms must name it. */
export function follow<M extends Drawn>(material: M) {
  material.onBindObservable.add(() => material.getEffect()?.setFloat('detailGrain', grain()))
  return material
}

/** One form of a thing, drawn down to `until` pixels. */
export type Form = { name: string; until: number }
/** Forms from near to far, and what stands there after the last one.
 * `const van = chain('van', [{ name: 'full', until: 40 }, { name: 'box', until: 2 }], 'nothing: too small')` */
export function chain(name: string, forms: readonly Form[], after: string) {
  if (!forms.length || !after) throw new Error(name + ' needs a form and something that follows it')
  forms.forEach((f, i) => {
    if (!(f.until > 0) || (i && f.until >= forms[i - 1].until))
      throw new Error(`${name}: ${f.name} must be drawn to a smaller size than the form before it`)
  })
  const last = forms[forms.length - 1]
  if (last.until > largest)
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
    /** From where to where a form is drawn, in metres. */
    span: (k: number, size: number): [number, number] => [
      k ? reach(size, forms[k - 1].until) : 0,
      reach(size, forms[k].until),
    ],
  }
}
