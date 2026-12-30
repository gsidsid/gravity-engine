import { Sweep } from '../../gpu/work.ts'
import type { SurveyBudget, SurveyWriter } from './survey.ts'
import { Constants } from '@babylonjs/core/Engines/constants'
import '@babylonjs/core/Engines/WebGPU/Extensions/engine.renderTarget'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import { bankLimit, Ledger, sheets, slotOf, type Piece, type Sheet } from './ledger'
import { bankReach, bedClearance } from './rings'
import { grain } from '../view/detail.ts'
import { packDeposit, type Deposit } from './matter'
import type { Silhouettes } from './silhouettes.ts'

// Settled snow has a thickness, worked out once per piece of ground and kept.
// A top-down projection finds the exposed surface. From those heights follows
// where snow holds, where it slides off, how it rounds off at an edge and
// where it banks up against a wall. The frame then only reads the result.
//
// The site has two such sheets around the camera, a fine and a wide one, that
// wrap around like a treadmill. Things that move carry a sheet of their own in
// their own axes, so the snow turns with them.

/** One solid that carries its own snow. */
export type Coat = { roots: [number, number]; low: [number, number]; span: number }
export type Placed = { coat: Coat; id: string }

type Settlement = {
  sweep: Sweep
  bed: number
  depth: number
  yard: number
  wind: number[]
  material: number[]
  scars: number[]
}
type GroundSheet = {
  h?: RenderTargetWrapper
  bed?: RenderTargetWrapper
  scratch?: RenderTargetWrapper
  working?: Piece & Settlement
  ledger: Ledger
}
type Fitted = {
  coat: Coat
  h: RenderTargetWrapper
  outline: Sweep
  bed?: RenderTargetWrapper
  bedKey: number
  working?: Settlement & { image: RenderTargetWrapper }
}
function releaseCoat(c: Fitted) {
  c.h.dispose()
  c.bed?.dispose()
  c.working?.image.dispose()
}

const CLAMP = false,
  REPEAT = true
export class SnowSheets {
  private readonly engine: WebGPUEngine
  private readonly pairs: Record<'near' | 'wide', GroundSheet>
  private readonly coats = new Map<string, Fitted>()
  private readonly survey: SurveyWriter
  private readonly budget: SurveyBudget
  private grain?: RenderTargetWrapper
  private fern?: RenderTargetWrapper
  private root = -1
  private sourceId?: number
  private revision?: number
  private readonly detach: () => void
  private bed = 0
  private restarting = false
  private dormant = false
  private depth = 0
  private scarred = ''
  private blow = [0.917, 0.399]
  private readonly share = { near: 0, wide: 0 }
  private matter?: Deposit
  readonly scars: number[] = new Array(24).fill(0)
  constructor(engine: WebGPUEngine, survey: SurveyWriter, budget: SurveyBudget) {
    this.engine = engine
    this.survey = survey
    this.budget = budget
    const pair = (s: Sheet) => ({ ledger: new Ledger(s) })
    this.pairs = { near: pair(sheets.near), wide: pair(sheets.wide) }
    const restored = engine.onContextRestoredObservable.add(() => {
      this.sourceId = undefined
      this.clearBeds()
      this.grain?.dispose()
      this.fern?.dispose()
      this.grain = this.fern = undefined
    })
    this.detach = () => engine.onContextRestoredObservable.remove(restored)
  }
  /** An append may reuse both texture and root. Conversely, changing
   * only the movers can relocate a completely unchanged static tree. */
  matches(root: number, texture?: InternalTexture | null, revision?: number) {
    if (revision !== undefined) return this.sourceId !== undefined && this.revision === revision && !!texture
    if (this.revision !== undefined) return false
    return this.sourceId !== undefined && this.root === root && this.sourceId === texture?.uniqueId
  }
  private clearBeds() {
    this.dormant = false
    this.share.near = this.share.wide = 0
    this.pairs.near.ledger.clear()
    this.pairs.wide.ledger.clear()
    this.pairs.near.working = this.pairs.wide.working = undefined
    this.coats.forEach(releaseCoat)
    this.coats.clear()
  }
  /** No exhaust or half-settled snow from another launch. Retain the
   * expensive roof heights and any beds that exactly match the new air. */
  restart() {
    this.restarting = true
    this.scars.fill(0)
    this.pairs.near.working = this.pairs.wide.working = undefined
    for (const c of this.coats.values()) {
      c.working?.image.dispose()
      c.working = undefined
    }
    this.pairs.near.ledger.hide()
    this.pairs.wide.ledger.hide()
  }
  private target(size: number, type: number, format: number, samplingMode: number, repeat: boolean, label: string, mips = false) {
    const t = this.engine.createRenderTargetTexture(
      { width: size, height: size },
      { label, type, format, samplingMode, generateDepthBuffer: false, generateMipMaps: mips },
    )
    const wrap = repeat ? Constants.TEXTURE_WRAP_ADDRESSMODE : Constants.TEXTURE_CLAMP_ADDRESSMODE
    this.engine.updateTextureWrappingMode(t.texture!, wrap, wrap)
    return t
  }
  /** The hull can collect airborne ice over dry ground. Its grain
   * has no dependence on a port, traced roofs or standing snow. */
  textures(
    stage: (name: 'grain' | 'fern', target: RenderTargetWrapper) => Effect,
    draw: () => void,
  ) {
    const { engine } = this
    if (!this.grain) {
      this.grain = this.target(512, Constants.TEXTURETYPE_UNSIGNED_BYTE, Constants.TEXTUREFORMAT_RGBA, 3, REPEAT, 'snow grain', true)
      this.fern = this.target(1024, Constants.TEXTURETYPE_UNSIGNED_BYTE, Constants.TEXTUREFORMAT_RGBA, 3, REPEAT, 'frost feathers', true)
      for (const [name, tile] of [['grain', this.grain], ['fern', this.fern]] as const) {
        stage(name, tile)
        draw()
        // Closing the render pass generates the requested mip chain once.
        engine.unBindFramebuffer(tile)
      }
    }
  }
  /** Do a little of the outstanding work. `stage` starts a full-screen pass. */
  advance(
    stage: (name: 'grain' | 'fern' | 'settle', target: RenderTargetWrapper) => Effect,
    draw: () => void,
    web: { root: number; texture: InternalTexture; revision?: number; shelter?: Silhouettes },
    eye: { x: number; y: number; z: number },
    depth: number,
    yard: number,
    matter: Deposit,
    ship: Coat | undefined,
    parked: Placed | undefined,
    blow: readonly [number, number] = [0.917, 0.399],
    snowMargin = -Infinity,
  ) {
    const { engine } = this
    this.textures(stage, draw)
    if (!this.matches(web.root, web.texture, web.revision)) {
      this.revision = web.revision
      this.sourceId = web.texture.uniqueId
      this.root = web.root
      this.clearBeds()
    }
    // A new depth makes new beds, but not for every flake.
    const scarred = this.scars.map((v) => v.toFixed(1)).join()
    const depthStep = this.restarting ? 0 : 0.12 * this.depth + 0.001
    if (Math.abs(depth - this.depth) > depthStep || scarred !== this.scarred || matter !== this.matter || Math.hypot(blow[0] - this.blow[0], blow[1] - this.blow[1]) > (this.restarting ? 0 : 0.02)) {
      this.blow = [...blow]
      this.matter = matter
      this.depth = depth
      this.scarred = scarred
      this.bed++
    }
    // Wake with the usual prefetch margin. Require another 128 m to
    // sleep again so a change of lens does not churn the survey.
    const dormant = snowMargin > (this.dormant ? 0 : 128)
    if (this.restarting || (this.dormant && !dormant)) {
      this.restarting = false
      for (const name of ['near', 'wide'] as const) {
        const { beds } = this.pairs[name].ledger
        for (const [id, held] of beds) if (held.bed !== this.bed) beds.delete(id)
        if (!beds.size) this.share[name] = 0
      }
    }
    const { budget, survey } = this
    // Freeze the inputs for one unfinished piece. A new gust can supersede
    // queued pieces but must never change half a bank under the pilot.
    const start = (size: number, object: boolean): Settlement => ({
      sweep: new Sweep(size, size), bed: this.bed, depth: this.depth, yard,
      wind: this.blow, material: packDeposit(matter), scars: object ? new Array(24).fill(0) : this.scars.slice(),
    })
    const settle = (job: Settlement, from: RenderTargetWrapper, to: RenderTargetWrapper,
      box: number[], texel: number, object: boolean, grant: number) => {
      // A windy site reads a wider neighbourhood, at most twice per
      // texel under an eave. Object-local deposits use the short stencil.
      const cost = !object && job.material[11] > 0 ? 4 : 1
      return budget.advance(object ? 'coat' : 'settle', job.sweep, cost, (row, rows) => {
        const effect = stage('settle', to)
        effect.setFloat4('piece', box[0], box[1], box[2], box[3])
        effect.setFloat('texel', texel)
        effect._bindTexture('heights', from.texture!)
        effect.setFloat4('bed', job.depth, job.yard, object ? 1 : 0, 0)
        effect.setFloat2('WIND', job.wind[0], job.wind[1])
        effect.setFloatArray4('deposit', job.material)
        effect.setFloatArray4('scars', job.scars)
        engine.enableScissor(0, row, job.sweep.width, rows)
        try { draw() } finally { engine.disableScissor() }
      }, grant)
    }
    let pending = false
    const reserved = ship || parked ? budget.remaining / 3 : 0
    const clearance = bedClearance(eye, yard)
    for (const name of ['near', 'wide'] as const) {
      const pair = this.pairs[name]
      const { ledger } = pair
      const { texel, piece, size } = ledger.sheet
      // No site survey for wilderness snow, airborne ice or a dry apron.
      if (yard < -.5 || (!web.shelter && web.root < 0) || !depth || clearance > bankReach(name) * 1.2) {
        this.share[name] = 0
        pair.working = undefined
        ledger.hide()
        continue
      }
      if (web.shelter && !web.shelter.ready()) {
        pending = true
        continue
      }
      // The seasonal pack can still be visible on high mountains. Here
      // every surface close enough to read a rolling sheet is dry. Hide
      // its addresses but keep valid heights and deposits for a return.
      if (dormant) {
        if (!this.dormant) ledger.hide()
        continue
      }
      const h = pair.h ??= this.target(size, Constants.TEXTURETYPE_FLOAT, Constants.TEXTUREFORMAT_R, 1, REPEAT, 'skyline')
      const bed = pair.bed ??= this.target(size, Constants.TEXTURETYPE_HALF_FLOAT, Constants.TEXTUREFORMAT_RGBA, 2, REPEAT, 'snow bed')
      const grant = (budget.remaining - reserved) * (name === 'near' ? 2 / 3 : 1)
      const stop = budget.used + grant, area = piece * piece
      // Keep the first supported neighbourhood moving even during a camera
      // cut. Once a deposit is ready to run it gets priority over the fringe.
      const traces = Math.min(6, Math.floor(grant * (ledger.waiting ? .33 : 1) / area))
      let interrupted = false
      ledger.next(eye.x, eye.z, this.bed, traces, name === 'near' ? 2 : 3, {
        working: pair.working,
        trace: p => {
          const { i, j } = slotOf(ledger.sheet, p)
          const box = [p.x * piece * texel, p.z * piece * texel, i * piece, j * piece]
          budget.advance('skyline', new Sweep(piece, piece), 1, (row, rows) => {
            if (web.shelter) {
              web.shelter.skyline(h.texture!, box, texel, piece)
              return
            }
            survey.write(web.texture, h.texture!, { kind: 'skyline', root: web.root, piece: box, texel },
              i * piece, j * piece + row, piece, rows)
          })
        },
        settle: p => {
          const { i, j } = slotOf(ledger.sheet, p)
          const box = [p.x * piece * texel, p.z * piece * texel, i * piece, j * piece]
          if (pair.working?.x !== p.x || pair.working.z !== p.z ||
              (pair.working.bed !== this.bed && pair.working.sweep.pending === area))
            pair.working = { ...p, ...start(piece, false) }
          const scratch = pair.scratch ??= this.target(piece, Constants.TEXTURETYPE_HALF_FLOAT,
            Constants.TEXTUREFORMAT_RGBA, 1, CLAMP, 'snow piece')
          const job = pair.working
          if (!settle(job, h, scratch, box, texel, false, stop - budget.used)) {
            interrupted = true
            return
          }
          survey.publish(scratch.texture!, bed.texture!, i * piece, j * piece)
          pair.working = undefined
          return job.bed
        },
      })
      if (!interrupted) pair.working = undefined
      budget.defer('skyline', ledger.missing, ledger.missing * area)
      const waiting = ledger.waiting - Number(interrupted)
      budget.defer('settle', waiting, waiting * area)
      this.share[name] = ledger.active ? Math.min(1, this.share[name] + .125) : 0
      // The launch fence waits only for the initial visible blend. Distant
      // prefetch and the outer pieces keep progressing after exposure.
      if (clearance < bankReach(name) && this.share[name] < 1) pending = true
    }
    this.dormant = dormant
    const own = (id: string, coat: Coat, grant: number) => {
      let c = this.coats.get(id)
      if (c && (c.coat.roots[0] !== coat.roots[0] || c.coat.roots[1] !== coat.roots[1] ||
          c.coat.span !== coat.span || c.coat.low[0] !== coat.low[0] || c.coat.low[1] !== coat.low[1])) {
        releaseCoat(c)
        this.coats.delete(id)
        c = undefined
      }
      const size = coat.span > 70 ? 2048 : 1024, texel = coat.span / size
      if (!c) {
        c = {
          h: this.target(size, Constants.TEXTURETYPE_FLOAT, Constants.TEXTUREFORMAT_R, 1, CLAMP, 'outline'),
          outline: new Sweep(size, size), coat, bedKey: -1,
        }
        this.coats.set(id, c)
      }
      if (c.bedKey === this.bed) return
      const stop = budget.used + grant
      const { h, outline } = c
      if (!outline.complete && !budget.advance('outline', outline, coat.roots[1] ? 2 : 1, (row, rows) => {
        survey.write(web.texture, h.texture!, { kind: 'outline', roots: coat.roots, low: coat.low, texel },
          0, row, size, rows)
      }, grant)) {
        pending = true
        return
      }
      if (!c.working && stop - budget.used < size) {
        budget.defer('coat', 1, size * size)
        if (!c.bed) pending = true
        return
      }
      const job = c.working ??= {
        ...start(size, true),
        image: this.target(size, Constants.TEXTURETYPE_HALF_FLOAT, Constants.TEXTUREFORMAT_RGBA, 2, CLAMP, 'coat bed'),
      }
      if (!settle(job, h, job.image, [...coat.low, 0, 0], texel, true, stop - budget.used)) {
        if (!c.bed) pending = true
        return
      }
      c.bed?.dispose()
      c.bed = job.image
      c.bedKey = job.bed
      c.working = undefined
    }
    if (ship) own('ship', ship, budget.remaining / (parked ? 2 : 1))
    if (parked) own(parked.id, parked.coat, budget.remaining)
    // The cache holds complete coats only. A vehicle out of range does
    // not retain a large staging surface or continue a partial outline.
    for (const [id, c] of this.coats) {
      if ((ship && id === 'ship') || id === parked?.id) continue
      if (!c.bed || this.coats.size > 4) {
        releaseCoat(c)
        this.coats.delete(id)
      } else {
        c.working?.image.dispose()
        c.working = undefined
      }
    }
    return pending
  }
  /** What the mesh of deep snow reads. */
  lend(effect: Effect) {
    effect.setFloat('detailGrain', grain())
    effect.setFloat2('snowShare', this.dormant ? 0 : this.share.near, this.dormant ? 0 : this.share.wide)
    effect.setFloat4('nearTiles', ...this.pairs.near.ledger.tiles)
    effect.setFloat4('wideTiles', ...this.pairs.wide.ledger.tiles)
    effect._bindTexture('nearBed', this.pairs.near.bed?.texture ?? this.engine.emptyTexture)
    effect._bindTexture('wideBed', this.pairs.wide.bed?.texture ?? this.engine.emptyTexture)
    effect._bindTexture('snowGrain', this.grain?.texture ?? this.engine.emptyTexture)
  }
  bind(effect: Effect, parked: Placed | undefined) {
    const none = this.engine.emptyTexture
    const ship = this.coats.get('ship'),
      coat = parked && this.coats.get(parked.id)
    this.lend(effect)
    effect._bindTexture('nearHeights', this.pairs.near.h?.texture ?? this.engine.emptyTexture)
    effect._bindTexture('wideHeights', this.pairs.wide.h?.texture ?? this.engine.emptyTexture)
    effect._bindTexture('shipHeights', ship?.bed ? ship.h.texture! : none)
    effect._bindTexture('shipBed', ship?.bed?.texture ?? none)
    effect._bindTexture('coatHeights', coat?.bed ? coat.h.texture! : none)
    effect._bindTexture('coatBed', coat?.bed?.texture ?? none)
    effect._bindTexture('frostFern', this.fern?.texture ?? none)
    const box = (c?: { coat: Coat; bedKey: number }): [number, number, number, number] =>
      c && c.bedKey >= 0 ? [c.coat.low[0], c.coat.low[1], c.coat.span, 1] : [0, 0, 1, 0]
    effect.setFloat4('shipSheet', ...box(ship))
    effect.setFloat4('coatSheet', ...box(coat))
    if (this.matter) effect.setFloatArray4('deposit', packDeposit(this.matter))
    effect.setFloat('most', Math.min(0.7, Math.max(0.05, this.depth * bankLimit)))
  }
  dispose() {
    this.detach()
    for (const p of Object.values(this.pairs)) {
      p.h?.dispose()
      p.bed?.dispose()
      p.scratch?.dispose()
    }
    this.clearBeds()
    this.grain?.dispose()
    this.fern?.dispose()
  }
}
