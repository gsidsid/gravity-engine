export type Triple = [number, number, number]
export type Plan = { altitude_m: number; eccentricity: number }
export type Readout = {
  at_us: string
  period_us: string
  radius_m: number
  position_m: Triple
  velocity_m_s: Triple
}
export type Observation = Readout & {
  path_m: Float64Array
  generation: number
  request: number
  revision: string
  source: 'forecast' | 'playback'
  frame: 'Earth inertial'
}
export type Intent = {
  type: 'sample'
  generation: number
  request: number
  revision: string
  source: Observation['source']
  at_us: string
  plan: Plan
  samples: number
}
export type Failure = Pick<Intent, 'generation' | 'request' | 'revision'> & { error: string }
export type Response = Observation | Failure
export const RADIUS = 6371000
export const km = (m: number) => (m / 1000).toLocaleString('en-US', { maximumFractionDigits: 0 })
export function clock(us: number | string) {
  const n = Math.floor(Number(us) / 1e6)
  return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .map((t) => String(t).padStart(2, '0'))
    .join(':')
}
