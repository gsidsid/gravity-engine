import { h82Ink } from './h82Plan.ts'
import { coupeInk } from './coupePlan.ts'
import { d2Ink } from './d2Plan.ts'
import { micaInk } from './micaPlan.ts'
import { consulInk, consulLine } from './consulPlan.ts'

// The first pigment is the launch car. The other four are catalogue
// colours. Roof ceramic, trim, wheel caps and safety panels keep their
// own paint code, including the D7's rail yellow and the Nami's chalk.
export const pigments: Readonly<Record<number, readonly number[]>> = {
  10: [0x752631, 0x172d44, 0x344841, 0x905635, 0xa6a09f], // ROTHE
  11: [0x1b3941, 0x858e90, 0x652b20, 0x26374b, 0xaa9776], // SEN
  12: [0x485050, 0x515833, 0x843d26, 0x213744, 0xb09574], // HARROW
  13: [consulInk, 0x582031, 0xa49885, 0x123c39, 0x243470], // ROTHE Consul
  14: [micaInk, 0x485e67, 0x7d5345, 0x51635a, 0x414850], // SEN Mica
  15: [d2Ink, 0x864a37, 0x556556, 0x626d74, 0xb88b45], // HARROW D2
  16: [h82Ink, 0xa86842, 0x485661, 0x9a9383, 0x5e5954], // HARROW H82
  17: [coupeInk, 0x8b3525, 0x126b8f, 0xb0b4a9, 0x43243e], // SEN Sumi
}

// Secondary coach line is satin nickel for private hire and tinted
// enamel for licensed orbital transfers. Both use the same registration.
export const transfer=[consulLine,0xb09073,0x48423e,0xdeb570,0xc1ced7]
