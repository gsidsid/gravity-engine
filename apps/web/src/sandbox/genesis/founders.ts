import { founder } from './genome.ts'

// Where descent begins. This is data: a new family is one more entry, and the
// rules for growth, leaves, place and distance apply to it unchanged.
export const founders = {
  conifer: founder({
    height_m: 21, stout: 0.0095, taper: 0.85, units: 32, bare: 0.05, whorl: 5, fork: 1.72, close: 0.85, reach: 0.18, apical: 0.95, middle: 0.04, orders: 3, ratio: 0.4, crowd: 1.9, flat: 0.7,
    up: 0.12, seek: 0.12, kink: 0.06, weep: 0.35, leaf_m: 0.05, leaves: 4, tuft: 3, lean: 0.75, slim: 0.03, widest: 0.5, tip: 0.6, fold: 0, curl: 0.05, ripple: 0, gloss: 0.45,
    green: 0.72, dark: 0.78, bark: 0.45, pale: 0.25, warm_k: 280, width_k: 6.5, wet: 0.5, shade: 0.75, root_m: 0.35, wood: 0.8,
  }),
  broadleaf: founder({
    height_m: 15, stout: 0.0125, units: 16, bare: 0.24, whorl: 1.9, fork: 1.0, close: 0.45, reach: 0.42, apical: 0.35, middle: 0.35, orders: 3, ratio: 0.52, crowd: 1.6, flat: 0.15,
    up: 0.32, seek: 0.5, kink: 0.28, weep: 0.2, leaf_m: 0.085, leaves: 2, tuft: 1, lean: 0.95, slim: 0.34, widest: 0.4, tip: 1.25, heart: 0.25, teeth: 11, bite: 0.05, fold: 0.2, curl: 0.25,
    green: 0.38, dark: 0.45, bark: 0.55, pale: 0.6, turned: 0.35, warm_k: 285, width_k: 6, wet: 0.55, shade: 0.4, root_m: 0.5, wood: 0.7,
  }),
  shrub: founder({
    height_m: 1.3, stout: 0.011, units: 8, stems: 9, splay: 0.75, bare: 0.12, whorl: 1.3, fork: 0.7, reach: 0.4, apical: 0.4, middle: 0.5, orders: 2, ratio: 0.5, crowd: 1.3, up: 0.3, seek: 0.35, kink: 0.35, weep: 0.2,
    leaf_m: 0.032, leaves: 3, lean: 0.85, slim: 0.26, widest: 0.52, tip: 0.8, gloss: 0.6, green: 0.45, dark: 0.55, warm_k: 280, width_k: 11, wet: 0.4, shade: 0.45, root_m: 0.2, wood: 0.5,
  }),
  heath: founder({
    height_m: 0.28, stout: 0.012, units: 9, stems: 26, splay: 1.05, bare: 0.05, whorl: 1.6, fork: 0.6, reach: 0.4, orders: 1, crowd: 1.5, up: 0.4, kink: 0.4, leaf_m: 0.009, leaves: 5, tuft: 2, lean: 0.6, slim: 0.14,
    green: 0.4, dark: 0.55, bloom: 0.55, petal_m: 0.005, petals: 4, hue: 0.86, spike: 0.8, warm_k: 277, width_k: 8, wet: 0.45, shade: 0.2, root_m: 0.06, wood: 0.4,
  }),
  grass: founder({
    height_m: 0.42, stout: 0.0035, units: 4, stems: 24, splay: 0.42, bare: 0, reach: 0.05, orders: 0, up: 0.3, kink: 0.08, weep: 0.9, leaf_m: 0.3, leaves: 1, tuft: 1, lean: 0.24, slim: 0.0095, widest: 0.22, tip: 1.5, fold: 0.45, curl: 0.65, ripple: 0.02,
    green: 0.28, dark: 0.32, turned: 0.75, bloom: 0.22, petal_m: 0.004, petals: 3, hue: 0.12, spike: 1, warm_k: 283, width_k: 13, wet: 0.35, shade: 0.12, root_m: 0.05, wood: 0.15,
  }),
  fern: founder({
    height_m: 0.16, stout: 0.02, units: 3, stems: 1, bare: 0, orders: 0, leaves: 5, up: 0.5, leaf_m: 0.62, tuft: 2, lean: 0.62, slim: 0.2, widest: 0.35, tip: 1.6, leaflets: 15, lobes: 6, cut: 0.72, fold: 0.1, curl: 0.75, ripple: 0.05,
    green: 0.3, dark: 0.4, warm_k: 283, width_k: 7, wet: 0.7, shade: 0.95, root_m: 0.1, wood: 0.1,
  }),
  herb: founder({
    height_m: 0.34, stout: 0.007, units: 7, stems: 3, splay: 0.35, bare: 0, whorl: 0.7, fork: 0.6, reach: 0.4, orders: 1, up: 0.5, seek: 0.4, kink: 0.12, leaf_m: 0.07, leaves: 1.6, lean: 1.0, slim: 0.27, widest: 0.38, tip: 1.2, lobes: 3, cut: 0.35, teeth: 7, bite: 0.05, fold: 0.25, curl: 0.4,
    green: 0.32, dark: 0.35, bloom: 0.85, petals: 6, petal_m: 0.016, hue: 0.62, spike: 0.15, warm_k: 282, width_k: 9, wet: 0.5, shade: 0.35, root_m: 0.06, wood: 0.15,
  }),
  succulent: founder({
    height_m: 1.5, stout: 0.085, taper: 0.45, units: 12, stems: 1, bare: 0.3, whorl: 0.3, fork: 1.2, close: -0, reach: 0.5, orders: 1, ratio: 0.6, up: 0.85, kink: 0.08, weep: 0, leaves: 0, swell: 1, ribs: 14, spines: 0.8,
    green: 0.62, dark: 0.45, hairy: 0.3, bloom: 0.2, petal_m: 0.03, petals: 11, hue: 0.92, warm_k: 298, width_k: 12, wet: 0.06, shade: 0.05, root_m: 0.1, wood: 0.4,
  }),
}
