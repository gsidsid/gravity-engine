import type { PortTheme } from '../../berths/reserve'
import { asset, type CityAsset, type CityPlacement } from '../asset.ts'
import type { CityExample } from '../manifest.ts'
import { services, type Service } from './services.ts'

const regions = ['alpine', 'ice', 'badlands'] as const
const functions: Record<Service['category'], CityPlacement> = {
  power: {
    use: 'Set over a buried feeder. The street-facing isolator needs a clear arc and the vents exhaust upward.',
    clearance: [.42, .29, 1.06, .86],
  },
  post: {
    use: 'Face the collection desk toward the pedestrian route. Keep a wheelchair turning space in front of it.',
    clearance: [.29, .16, 1.54, .39],
  },
  waste: {
    use: 'Keep the loading apron clear of columns. Retain vertical clearance to lift a full bin or press ram.',
    clearance: [.41, .24, 1.22, .95],
  },
}

export const municipalPrefix = 'street-furniture-service-'
export const serviceRegister: CityAsset[] = []
export const serviceExamples: CityExample[] = []
export const duty = new Map<string, Service['category']>()

function commission(theme: PortTheme, district: string) {
  const items = services(theme)
  const example: CityExample = {
    name: district + ' • service lane',
    host: 'Install on a level ' + theme + ' pavement beside a through walk. Keep the long side at +Z open.',
    placements: [],
  }
  for (const [i, p] of items.entries()) {
    const id = municipalPrefix + p.id
    const part = asset('street-furniture', id, [p.width, p.depth, p.height], {
      ...functions[p.category],
      sockets: [
        { name: 'anchor', at: [0, 0, 0], normal: [0, -1, 0] },
        { name: 'service-apron', at: [0, 0, p.depth / 2], normal: [0, 0, 1] },
      ],
    }, (w, _, fine) => p.build(w, fine))
    serviceRegister.push({ ...part, themes: [theme] })
    duty.set(id, p.category)
    example.placements.push({ id, at: [(i - 1) * 6.46, 0, -.34], yaw: 0 })
  }
  serviceExamples.push(example)
}

for (const [i, theme] of regions.entries()) commission(theme, ['Range', 'Frost', 'Copper'][i])
