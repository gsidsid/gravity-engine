import { globe } from '../simulation/body.ts'
import { smooth, type LandData } from './field.ts'
import type { reading } from './reading.ts'

// How far the grass of a place has turned to straw. Land under grass is land
// with too little water for trees, and the more it lacks, the longer grass
// stands dead there. Thin soil holds less rain and dries out first. In the
// tropics the rains follow the sun, so savannas are green in their summer and
// golden in their winter. Further off, frost takes the green out of the grass.

/** Time of the year at a latitude: moisture that it adds to the mean, and how
 * far into its summer the place is, from 1 to -1. As `Planet::season_at` has it.
 * The north has its midsummer at time zero. */
export function seasonAt(latitude_deg: number, time_s = 0): [rains: number, summer: number] {
  const z = Math.sin((latitude_deg * Math.PI) / 180),
    far = Math.abs(z)
  const summer = Math.cos((2 * Math.PI * time_s) / globe.year_s) * (2 * smooth((z / 0.3 + 1) / 2) - 1)
  return [0.14 * summer * smooth((far - 0.05) / 0.12) * (1 - smooth((far - 0.3) / 0.15)), summer]
}

/** 0 green, 1 all straw. Cold grass is olive and never quite dries. */
export function sere(
  kelvin: number,
  moist: number,
  depth: number,
  yearly = kelvin,
  [rains, summer] = [0, 1],
) {
  // Water that it is short of for a closed wood, as `Globe::need` has it. Roots of
  // grass are shallow and feel the rains twice as much.
  const need = Math.min(0.68, Math.max(0.3, 0.45 + 0.0115 * (kelvin - 287)))
  const lack = need - moist - 2 * rains * smooth(moist / 0.3) + 0.35 * (0.6 - depth)
  const cooled = Math.max(0, kelvin - yearly) * (1 - summer)
  return Math.max(
    smooth((lack + 0.08) / 0.32) * smooth((kelvin - 279) / 10),
    0.6 * smooth(cooled / 14) * smooth((284 - kelvin + cooled) / 10),
  )
}

/** The same wherever a survey is read, on the globe. The small worlds have none. */
export function drying(data: Pick<LandData, 'globe' | 'place'>) {
  const season = seasonOf(data)
  return (at: Pick<ReturnType<typeof reading>, 'kelvin' | 'moist' | 'depth' | 'yearly'>) => {
    if (!data.globe) return 0
    const kelvin = at.kelvin(),
      yearly = at.yearly()
    // A survey without a yearly mean reads as 200 K.
    return sere(kelvin, at.moist(), at.depth(), yearly > 200 ? yearly : kelvin, season)
  }
}
export const seasonOf = ({ globe: round, place }: Pick<LandData, 'globe' | 'place'>) =>
  round && place ? seasonAt(place[0] / 1e6) : seasonAt(90)

/** The same for the ground. uneven_: crowns are dry sooner and hollows later. */
export const sereGLSL = `
uniform vec2 season;
float sereAt(float kelvin,float moist,float depth,float yearly_,float uneven_){
  float lack=clamp(.45+.0115*(kelvin-287.),.3,.68)-moist-2.*season.x*smoothstep(0.,.3,moist)+.35*(.6-depth);
  float cooled=max(0.,kelvin-yearly_)*(1.-season.y);
  return max(smoothstep(-.08,.24,lack+uneven_)*smoothstep(279.,289.,kelvin),
    .6*smoothstep(0.,14.,cooled)*smoothstep(0.,10.,284.-kelvin+cooled+20.*uneven_));
}
`
