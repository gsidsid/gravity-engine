import type { Drawing } from './drawing'
import { sides } from './drawing'
import { wing } from './crown'
import { foyer } from './foyer'

// Two level express tracks pass through open slots between the station,
// conductor school and hotel. Signal bridges rest on the actual towers.
export function meridian(d: Drawing) {
  const { box, p, mid, fine } = d
  wing(d, 'vault', -61, 61, -58, 35.11, 0, 37)
  wing(d, 'exchange', -56, 56, -53, 20, 37, 62, 'studio')
  for (const s of sides) {
    const x = 107 * s
    const a = s * 72
    wing(d, 'atelier', x - 23.68, x + 23.68, -54, 49, 0, 46)
    wing(d, s < 0 ? 'homes' : 'exchange', x - 19, x + 19, -42, 37, 46, d.h, 'relay')
    wing(d, 'span', a - 15, a + 15, -22, -1, 18, 27)
    wing(d, 'span', a - 15, a + 15, 16, 32, 16, 25)
    box(d.shade, a, 0.373, 0, 14.22, 0.746, 113)
    for (const sign of sides) {
      box(p.frame, a + 5.93 * sign, 1.265, 0, 1.318, 1.171, 112.41)
      box(d.rib, a + 2.541 * sign, 0.97, 0, 0.387, 0.483, 112)
      if (!mid) continue
      box(d.accent, a + 5.96 * sign, 1.847, 0, 0.671, 0.161, 112.16)
      for (const z of [0.466, 33.349]) {
        const top = z > 1 ? 24.68 : 26.79
        box(p.frame, a + sign * 6, top - 4.039, z - 0.24, 1.482, 5.731, 1.136)
        for (let k = 0; k < 3; k++)
          box(k === (s > 0 ? 1 : 0) ? d.signal : p.dark,
            a + sign * 6, top - 2.711 - k * 1.303, z + 0.391, 0.638, 0.703, 0.414, fine ? 0.139 : 0)
      }
    }
    if (mid) for (let j = -16; j <= 16; j++)
      box(d.deck, a, 0.829, j * 3.394, 7.481, 0.206, 0.691)
  }
  foyer(d, 'MERIDIAN', 'EXPRESS', 'LOCAL', 51, 32, 3)
}

// Markets and clearing meet on a common trading floor. The quotation
// gallery occupies the dark, recessed course below the office crown.
export function exchange(d: Drawing) {
  wing(d, 'atrium', -65, 65, -38, 22.18, 0, 39)
  wing(d, 'exchange', -49, 49, -35, 19, 39, 145)
  wing(d, 'vault', -46, 46, -33, 17, 145, 162)
  wing(d, 'exchange', -43, 43, -31, 15, 162, d.h, 'relay')
  for (const s of sides) {
    const x = s * 82
    wing(d, s < 0 ? 'atelier' : 'exchange', x - 15.43, x + 15.43, -33, 36, 0, 68, 'studio')
    wing(d, 'span', s * 58 - 13, s * 58 + 13, -21, -6, 46, 55)
    wing(d, 'park', s * 51 - 13, s * 51 + 13, 23, 38, 0, 28, 'court')
  }
  // Perimeter price line is held by paired mechanical cassettes.
  for (const sign of sides) {
    d.box(d.p.frame, 0, 153.4, sign * 23.94 - 8, 86.41, 3.616, 3.211)
    d.box(d.accent, 0, 153.4, sign * 25.547 - 8, 84.18, 2.71, 0.366)
    if (!d.mid) continue
    for (let k = -7; k <= 7; k++)
      d.box(k % 4 ? d.rib : d.signal, k * 5.41, 153.708, sign * 25.731 - 8, 4.738, 0.489, 0.153)
  }
  foyer(d, 'CIVIC EXCHANGE', 'MARKETS', 'ACCOUNTS', 35, 19, 2)
}

// Night auction. Chilled produce is unloaded under shelter on the two
// outer courts. The elevated auctioneers see both dispatch aprons.
export function auction(d: Drawing) {
  wing(d, 'atelier', -74, 74, -42, 26.32, 0, 33)
  wing(d, 'vault', -66, 66, -36, 20, 33, 52)
  wing(d, 'exchange', -41, 41, -31, 15, 52, d.h, 'relay')
  for (const s of sides) {
    const x = s * 105
    wing(d, 'atelier', x - 29.564, x + 29.564, -41, 2, 0, 53, 'stacks')
    wing(d, 'pier', x - 28, x - 20, 4, 38, 0, 22)
    wing(d, 'pier', x + 20, x + 28, 4, 38, 0, 22)
    wing(d, 'span', x - 27.48, x + 27.48, 4.84, 37.32, 22, 31)
    for (let j = -1; j <= 1; j++) {
      const a = x + 11.876 * j
      d.box(d.shade, a, 0.66, 11, 9.32, 1.32, 18.24)
      d.box(d.rib, a, 1.418, 11, 9.037, 0.224, 18.042)
      d.box(d.p.frame, a, 7.83, 1.48, 8.817, 12.68, 3.189)
      if (d.mid) {
        for (let i = 0; i < 6; i++)
          d.box(d.rib, a, 3.16 + i * 1.73, 3.063, 8.216, 1.543, 0.198)
        d.box(d.accent, a, 13.72, 3.388, 9.485, 0.656, 1.014)
        d.box(d.signal, a, 13.52, 3.878, 3.641, 0.178, 0.143)
      }
    }
  }
  foyer(d, 'NIGHT AUCTION', 'PRODUCE', 'DISPATCH', 55, 23, 0)
}

// The museum collections face inward across two deep restoration courts.
// Enclosed bridges link tall archive shelves with the climate-controlled vault.
export function compass(d: Drawing) {
  wing(d, 'vault', -58, 58, -50, 21.21, 0, 42)
  wing(d, 'pier', -40, 40, -46, 17, 42, 81)
  wing(d, 'atrium', -30, 30, -42, 13, 81, d.h, 'relay')
  for (const s of sides) {
    const x = s * 97
    wing(d, 'atelier', x - 26, x + 26, -46, 42, 0, 49)
    wing(d, 'vault', x - 23, x + 23, -43, 27, 49, 87, 'studio')
    wing(d, 'span', s * 64 - 12, s * 64 + 12, -18, -1, 25, 39)
    wing(d, 'span', s * 57 - 21, s * 57 + 21, -40, -23, 61, 73)
    wing(d, 'park', s * 51 - 15, s * 51 + 15, 22, 46, 0, 28, 'court')
  }
  foyer(d, 'COMPASS MUSEUM', 'COLLECTION', 'ARCHIVE', 32, 18, 1)
}
