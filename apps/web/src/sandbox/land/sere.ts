import { smooth } from './field.ts'

// How far the grass of a place has turned to straw. Land under grass is land
// with too little water for trees, and the more it lacks, the longer grass
// stands dead there. Thin soil holds less rain and dries out first.

/** Water that a place is short of for a closed wood, as `Globe::need` has it. */
const lack = (kelvin: number, moist: number, depth: number) =>
  Math.min(0.68, Math.max(0.3, 0.45 + 0.0115 * (kelvin - 287))) - moist + 0.35 * (0.6 - depth)

/** 0 green, 1 all straw. Cold grass is olive and never quite dries. */
export const sere = (kelvin: number, moist: number, depth: number) =>
  smooth((lack(kelvin, moist, depth) + 0.08) / 0.32) * smooth((kelvin - 279) / 10)

/** The same for the ground. uneven_: crowns are dry sooner and hollows later. */
export const sereGLSL = `
float sereAt(float kelvin,float moist,float depth,float uneven_){
  float lack=clamp(.45+.0115*(kelvin-287.),.3,.68)-moist+.35*(.6-depth);
  return smoothstep(-.08,.24,lack+uneven_)*smoothstep(279.,289.,kelvin);
}
`
