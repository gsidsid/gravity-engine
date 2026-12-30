import type { PortTheme } from '../../berths/reserve'
import { asset, type CityAsset } from '../asset.ts'
import type { CityExample } from '../manifest.ts'
import { patch, type Patch } from './vergeKit.ts'
import { cartons } from './cartons.ts'
import { notice } from './notice.ts'
import { rootHeave } from './rootHeave.ts'
import { catchbasin } from './catchbasin.ts'

export type Verge = 'basin' | 'heave' | 'cartons' | 'notice'
export const vergeRegister: CityAsset[] = []
export const vergeExamples: CityExample[] = []
export const vergeDuty = new Map<string, Verge>()
type Size = [number, number, number]

function commission(theme: PortTheme, town: string) {
  const example: CityExample = {
    name: town + ' • pavement and drainage',
    host: 'Install along a level kerb at +Y = 0. The inner walkway faces +Z. Keep inspection covers and door aprons clear.',
    placements: [],
  }
  function detail(kind: Verge, name: string, use: string, build: (p: Patch) => void,
    size: (i: number) => Size, service: number, row: number) {
    for (let i = 0; i < 3; i++) {
      const id = 'street-furniture-' + name + '-' + (i + 1)
      const dims = size(i)
      const part = asset('street-furniture', id, dims, {
        use, clearance: [.15, .06, service, .389],
        sockets: [
          { name: 'paving', at: [0, 0, 0], normal: [0, -1, 0] },
          { name: 'kerb', at: [0, 0, -.5 * dims[1]], normal: [0, 0, -1] },
        ],
      }, (g, climate, fine) => build(patch(g, climate, fine, i)))
      vergeRegister.push({ ...part, themes: [theme] })
      vergeDuty.set(id, kind)
      example.placements.push({ id, at: [(i - 1) * 3.67, 0, row * 3], yaw: 0 })
    }
  }
  detail('basin', theme === 'ice' ? 'melt-trace' : theme === 'badlands' ? 'sand-catch' : 'rain-gully',
    'Connect to the storm main. Give the end cover space for a pin key.', catchbasin,
    i => [[1.413, 1.834, 1.213][i], theme === 'ice' ? .77 : theme === 'badlands' ? .846 : .706, .049], .48, 0)
  if (theme !== 'ice') {
    detail('heave', theme === 'alpine' ? 'dock-joint' : 'salt-grass',
      'Site at a lifted paving joint beyond the through route. Keep the crown clear of services.',
      rootHeave, () => [2.05, 1.139, .691], .138, 1)
    detail('cartons', theme === 'alpine' ? 'wet-packing' : 'salvage-sweep',
      'Occasional refuse next to a loading shop or a public bin. Keep outside walking and cycling routes.',
      cartons, () => [1.84, 1.02, .511], .128, 2)
    detail('notice', theme === 'alpine' ? 'watermark' : 'shift-board',
      'Public postings on the pedestrian side. Leave room to read or replace the outdoor bills.',
      notice, () => [3.12, .88, 2.62], .915, 3)
  }
  vergeExamples.push(example)
}

commission('alpine', 'Range')
commission('badlands', 'Copper')
commission('ice', 'Frost')
