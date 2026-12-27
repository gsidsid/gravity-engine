import type { PortTheme } from '../../berths/reserve'
import type { Coating, V } from '../../vessel/geometry'

const sat = (t: number) => Math.min(1,Math.max(0,t))
function hash(w: number) {
  const q = Math.imul(w ^ (w >>> 16),0x45d9f3b)
  return (q ^ (q >>> 13)) >>> 0
}

export function seedAt(p: V, seed: number) {
  return hash(seed ^ Math.imul(Math.round(p[0]*1373),2246822519)
    ^ Math.imul(Math.round(p[1]*1373),3266489917) ^ Math.round(p[2]*1373))
}

const channel = (t: number) => Math.max(0, Math.min(255,Math.round(t)))

/** A rolled lip alternates between rubbed steel and old scale.
 * Do not brighten rubber or ceramic. */
export function rolledEdge(paint: Coating, seed: number): Coating {
  const [rgb, rough, stock] = paint
  const scuff = (seed&255)/255, bare = scuff > .69
  const loss = bare ? .07 + .78*(scuff-.69) : .23*(1-scuff)
  const chip = bare ? 172 : 24
  const mix = (v: number) => Math.round(v+(chip-v)*loss)
  const color = (mix(rgb>>>16)<<16)|(mix((rgb>>>8)&255)<<8)|mix(rgb&255)
  return [color,Math.max(.1,Math.min(.91,rough+(bare ? -.12 : .22)*loss)),stock]
}

/** Sample narrow, irregular paint failures and the drainage underneath
 * them. Retain the metre-scale exposure across the field of the plate. */
export function stains(
  theme: PortTheme, paint: Coating, seed: number,
  w: number, h: number, up: number, runs: number, rows: number,
) {
  const rand = () => (seed=hash(seed+829))/4294967296
  const ice = theme === 'ice', dry = theme === 'badlands'
  const [rgb, rough, stock] = paint
  const enamel = stock === 69 || stock === 72, steel = stock === 65 || stock === 66
  const mineral = ice ? [173,187,192] : dry ? [184,138,91] : [131,104,72]
  const iron = ice ? [44,55,61] : dry ? [133,67,32] : [105,48,21]
  const wall = sat(1.24 - 1.65*up), age = (.68 + .44*rand())*(stock === 64 ? .61 : stock === 68 ? .72 : 1)
  const sx = Math.min(.046,.017/w), sy = Math.min(.082,.019/h)
  const x = [.14*sx,sx], y = [.17*sy,sy]
  const strength = [rand(),0], length = [.13,.1]
  for (let k=0; k<runs; k++) {
    const center = .065 + (.87/runs)*(k+.19+.62*rand())
    const width = Math.min(.14/runs,(.006+.027*rand())/w)
    const depth = .071 + rand()**2*.86
    x.push(center-width,center,center+width*(.33+.58*rand()))
    strength.push(0,.16+.78*rand(),0)
    length.push(depth,depth,depth)
  }
  x.push(1-sx,1-.14*sx)
  strength.push(0,rand())
  length.push(.075,.082)
  for (let i=2; i<rows-2; i++) {
    const t = (i-1)/(rows-3)
    y.push(1.35*sy+(1-2.7*sy)*t*t*(3-2*t))
  }
  y.push(1-sy,1-.17*sy)

  return (i: number, j: number) => {
    const u = x[i]
    const v = y[j] + (j===0 || j===rows-1 ? 0 :
      (rand()-.5)*.97*Math.min(y[j]-y[j-1],y[j+1]-y[j]))
    const edge = j===0 || j===rows-1 || i===0 || i===x.length-1
    const pool = j===rows-2, crest = j===1
    const nick = i>1 && i<x.length-2 && i%3===0
    const trail = strength[i]*sat(1-h*v/length[i])*wall
    const grit = rand(), fleck = rand()
    const stain = age*(.73*trail + (edge ? .39 : pool ? .24 : crest ? .16 : .024)*grit)
    const sediment = age*(pool ? .26 : edge ? .071 : .012)*fleck*(dry ? 1.36 : ice ? 1.64 : .73)
    const abrasion = nick && edge && (enamel||steel) && fleck>.47
      ? .34 + .44*grit : 0
    const rust = ice || !enamel ? 0 : age*(.16*trail + (edge ? .52 : 0)*grit)
    const shade = Math.max(.15,1 - .95*stain - .064 + rand()*.13)
    const mix = (c: number,k: number) => {
      const base = c*shade, pitted = base+(iron[k]-base)*rust
      const dust = pitted+(mineral[k]-pitted)*sediment
      return channel(dust+(168-dust)*abrasion)
    }
    const color = (mix(rgb>>>16,0)<<16)|(mix((rgb>>>8)&255,1)<<8)|mix(rgb&255,2)
    const wet = (dry ? .042 : ice ? .087 : .29)*trail
    const grain = .165*stain + .37*sediment + .11*rust
    const finish = Math.max(.11,Math.min(.95,rough + grain - wet - abrasion*(steel ? .1 : .18)))
    return {u,v,coat:[color,finish,stock] as Coating}
  }
}
