import { reduce } from './forms'
import { unpack, type Order } from './stock'
import { coffee } from './summit'
import { Shell, type Coating, type V } from '../../vessel/geometry'
import { bakeVisibility } from '../../vessel/occlusion'
import { pavilion, type Climate, type Venue } from './pavilion'

// Mesh upload belongs on the render thread. Emit the existing vessel
// layout directly into transferable streams on the geometry worker.
export type Piece = Venue | 'bar'
class Casting extends Shell {
  actor = 0
  private readonly colors: number[] = []
  private readonly coordinates: number[] = []
  private readonly polish: number[] = []
  override vertex(p: V, n: V, paint: Coating, u = -1, v = -1) {
    const id = this.pos.length / 3
    const [rgb, rough, kind] = paint
    this.pos.push(...p)
    this.norm.push(...n)
    this.coordinates.push(u, v)
    this.polish.push(rough, kind + this.actor)
    this.colors.push(((rgb >> 16) & 255) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, 1)
    return id
  }
  pack(venue: Piece) {
    // Keep the placard type on each vertex, independent of which nearby
    // terrace owns the shadow page. Roughness is always strictly positive.
    if (venue === 'porch') for (let i = 0; i < this.polish.length; i += 2) this.polish[i] *= -1
    bakeVisibility(this.pos, this.idx, this.norm, this.colors, 30)
    return {
      venue,
      pos: new Float32Array(this.pos),
      norm: new Float32Array(this.norm),
      color: new Float32Array(this.colors),
      uv: new Float32Array(this.coordinates),
      uv2: new Float32Array(this.polish),
      idx: new Uint32Array(this.idx),
    }
  }
}
export function fabricate(venue: Piece, weather: Climate) {
  const body = new Casting(true)
  if (venue === 'bar')
    coffee(body, (n) => {
      body.actor = n
    })
  else pavilion(venue, weather, body)
  return body.pack(venue)
}
export type Parts = ReturnType<typeof fabricate>

/** One workshop per port. Complete bodies stay procedural and go directly to
 * the renderer. The worker keeps the body behind reduced forms until the near upload. */
export function workshop() {
  const bodies = new Map<Piece, Parts>()
  return async ({ piece, weather, form, url }: Order): Promise<Parts> => {
    function model() {
      const body = bodies.get(piece) ?? fabricate(piece, weather)
      if (form) bodies.set(piece, body)
      else bodies.delete(piece)
      return body
    }
    if (form && url) {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(5000) })
        if (response.ok && response.body) {
          const raw = response.body.pipeThrough(new DecompressionStream('gzip'))
          const bytes = await new Response(raw).arrayBuffer()
          return unpack(piece, bytes, form === 1 ? model() : undefined)
        }
      } catch {
        // A missing or damaged asset can be rebuilt from the same source.
      }
    }
    const body = model()
    return form ? reduce(body, form) : body
  }
}
