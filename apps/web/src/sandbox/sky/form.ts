/** How a cloud looks. How much of the sky it takes is up to the weather. */
export type CloudStyle = {
  /** How far fine shapes eat into the edges. */ bite: number
  /** Water in the cloud: low lets light through, high is solid. */ water: number
  /** Edges: 0 melts into the sky, 1 is cut out. */ firm: number
  /** How far the wind draws it out, 0 to 3. */ shear: number
  /** Strength of the sun in it and at its rims. */ glow: number
  /** How dark it is where the sun does not reach, 0 to 1. */ shade: number
}
const styles = {
  soft: { bite: 0.9, water: 6, firm: 0, shear: 0.35, glow: 0.8, shade: 0.5 },
  billowing: { bite: 0.5, water: 30, firm: 0.75, shear: 0, glow: 1.9, shade: 0.35 },
  windswept: { bite: 1.7, water: 9, firm: 0.15, shear: 3, glow: 1.05, shade: 0.6 },
  dramatic: { bite: 0.55, water: 34, firm: 0.6, shear: 0.2, glow: 2.7, shade: 1 },
} satisfies Record<string, CloudStyle>
/** Height of the tallest as a share of the layer, and width of a group, 1 is
 * about eight kilometres. */
export const cloudSize = { tall: 1.1, span: 0.85 }
export function readClouds(query: string): CloudStyle {
  const name = new URLSearchParams(query).get('clouds')
  return styles[name && Object.hasOwn(styles, name) ? (name as keyof typeof styles) : 'billowing']
}
export const cloudStyle: CloudStyle = { ...readClouds(globalThis.location?.search ?? '') }

/** What the weather says about the clouds of a place, beside their amount and
 * height. A field that is missing leaves that part to the style. */
export type CloudAir = {
  /** Water in the cloud. */ kg_m3?: number
  /** Size of the groups in which clouds stand. */ cell_m?: number
  /** From a flat sheet at 0 to towers at 1. */ convection?: number
  /** Wind at the top minus that at the base, east and south. */ shear_m_s?: readonly [number, number]
  /** High thin ice, 0 to 1. */ cirrus?: number
  /** Low cloud in long rolls. */ rolls?: number
  /** Storm tops spread out under the lid of the weather. */ anvil?: number
  /** An even sheet of high ice with a halo. */ veil?: number
  /** Lenses that stand behind high ground. */ wave?: number
  /** A second layer: a grey sheet without convection, a mackerel sky with it. */
  middle?: { cover: number; base_m: number; top_m: number; cell_m: number; convection: number }
}
/** The drawn form of a cloud: the weather sets the kind, the style the hand. */
export function cloudForm(air: CloudAir, storm: number, deep_km: number, style: CloudStyle) {
  const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
  const { kg_m3, cell_m, convection, shear_m_s: shear = [0, 0] } = air
  const flat = convection === undefined ? 0 : (1 - clamp(convection, 0, 1)) ** 2
  // Air rises through a cloud at about 4 m/s and drifts with the wind meanwhile.
  let [east, south] = shear.map((v) => (v / 4) * deep_km)
  const much = Math.hypot(east, south) / (1.2 * deep_km)
  if (much > 1) [east, south] = [east / much, south / much]
  return {
    span: cell_m === undefined ? cloudSize.span : clamp(cell_m / 8000, 0.3, 3.4),
    // Small heaps are torn by the dry air around them.
    bite: style.bite * (cell_m === undefined ? 1 : 1 + 1.3 * clamp(1 - cell_m / 6000, 0, 1)),
    water: style.water * (kg_m3 === undefined ? 1 : clamp((kg_m3 / 0.45e-3) ** 0.6, 0.3, 2.2)),
    firm: style.firm * (1 - 0.6 * flat),
    even: Math.max(0.6 * storm, 0.85 * flat),
    lean: [east, south] as const,
  }
}
