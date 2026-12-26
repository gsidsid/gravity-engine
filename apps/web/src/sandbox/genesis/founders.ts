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

  // Trees
  maple: founder({
    height_m: 14, stout: 0.013, units: 15, bare: 0.2, whorl: 2.4, fork: 0.85, close: 0.35, reach: 0.46, apical: 0.4, middle: 0.35, orders: 3, ratio: 0.52, crowd: 1.5, up: 0.4, seek: 0.45, kink: 0.18, leaf_m: 0.12, leaves: 2, lean: 1.1,
    slim: 0.52, palm: 1, lobes: 5.5, cut: 0.42, tip: 0.6, heart: 0.5, teeth: 14, bite: 0.09, fold: 0.12, curl: 0.35, stalk: 0.7, turned: 1, green: 0.3, dark: 0.4, bark: 0.1, pale: 0.72, warm_k: 283, width_k: 6, wet: 0.6, shade: 0.6, root_m: 0.4, wood: 0.75,
    cork: 0.45, yields: 0.3, sheds: 0.35, strand: 4.5, tuft: 2,
  }),
  oak: founder({
    height_m: 15, stout: 0.02, units: 13, bare: 0.18, whorl: 1.8, fork: 1.2, close: 0.4, reach: 0.55, apical: 0.15, middle: 0.4, orders: 3, ratio: 0.56, crowd: 1.4, up: 0.22, seek: 0.55, kink: 0.55, leaf_m: 0.14, leaves: 2.4, lean: 0.85,
    slim: 0.33, widest: 0.62, tip: 0.85, lobes: 4.4, cut: 0.55, gloss: 0.55, green: 0.36, dark: 0.55, turned: 0.8, bark: 0.0, pale: 0.78, warm_k: 285, width_k: 7, wet: 0.45, root_m: 0.8, wood: 0.95, cork: 0.85, yields: 0.05, sheds: 0.12, strand: 3.6, tuft: 3,
  }),
  birch: founder({
    height_m: 14, stout: 0.0085, units: 20, bare: 0.25, whorl: 1.7, fork: 0.75, reach: 0.32, apical: 0.65, middle: 0.35, orders: 3, ratio: 0.5, crowd: 2.0, up: 0.35, kink: 0.2, weep: 0.85, leaf_m: 0.055, leaves: 2, lean: 1.1, slim: 0.36, widest: 0.32, tip: 1.6, teeth: 15, bite: 0.09,
    green: 0.25, dark: 0.3, turned: 0.05, bark: 0.1, pale: 1, stalk: 0.35, warm_k: 277, width_k: 7, wet: 0.55, shade: 0.15, root_m: 0.3, wood: 0.6, cork: 0.25, yields: 0.95, sheds: 0.4, strand: 1, tuft: 2,
  }),
  willow: founder({
    height_m: 10, stout: 0.02, units: 11, bare: 0.2, whorl: 2, fork: 0.9, reach: 0.55, apical: 0.15, middle: 0.5, orders: 3, ratio: 0.72, crowd: 1.5, up: 0.15, seek: 0.2, kink: 0.25, weep: 1.4, leaf_m: 0.12, leaves: 3, lean: 0.6, slim: 0.085, widest: 0.35, tip: 2, teeth: 20, bite: 0.04, curl: 0.4,
    green: 0.35, dark: 0.3, hairy: 0.2, turned: 0.05, bark: 0.2, pale: 0.7, warm_k: 285, width_k: 8, wet: 0.85, shade: 0.15, root_m: 0.3, wood: 0.35, cork: 0.75, yields: 0.1, strand: 6, tuft: 2,
  }),
  pine: founder({
    height_m: 24, stout: 0.013, units: 20, bare: 0.35, whorl: 3.6, fork: 1.35, close: 0.5, reach: 0.22, apical: 0.6, middle: 0.35, orders: 2, ratio: 0.42, crowd: 1.7, flat: 0.1, up: 0.42, seek: 0.4, kink: 0.25, leaf_m: 0.2, leaves: 4, tuft: 16, lean: 0.6, slim: 0.008, tip: 0.6, curl: 0.15, holds: 0.45,
    green: 0.5, dark: 0.55, bark: 1, pale: 0.72, warm_k: 285, width_k: 9, wet: 0.3, shade: 0.2, root_m: 0.7, wood: 0.8, cork: 1, yields: 0.05, sheds: 0.55, strand: 2.6,
  }),
  thorntree: founder({ // flat crowns of small twice divided leaves, on dry plains
    height_m: 8, stout: 0.018, units: 9, bare: 0.68, whorl: 2.6, fork: 1.0, close: -0, reach: 0.65, apical: 0, middle: 1, orders: 3, ratio: 0.5, crowd: 1.5, flat: 0.6, up: 0.12, seek: 0.1, kink: 0.45, leaf_m: 0.13, leaves: 3, lean: 1.1, slim: 0.2, widest: 0.5, tip: 0.6, leaflets: 19, again: 2, fold: 0.1, curl: 0.15,
    green: 0.4, dark: 0.45, hairy: 0.15, bark: 0.5, pale: 0.45, warm_k: 298, width_k: 9, wet: 0.2, shade: 0.05, root_m: 1.2, wood: 0.9, cork: 0.7, yields: 0.1, strand: 5, tuft: 2,
  }),
  bottletree: founder({ // a fat trunk of water, and leaves like open hands
    height_m: 12, stout: 0.09, taper: 0.62, units: 9, bare: 0.62, whorl: 3, fork: 0.95, reach: 0.45, apical: 0, middle: 0.9, orders: 3, ratio: 0.5, crowd: 1.1, up: 0.25, kink: 0.5, leaf_m: 0.16, leaves: 3, lean: 1, leaflets: 6, fan: 1, slim: 0.2, widest: 0.6, tip: 1, stalk: 0.7,
    green: 0.35, bark: 0.2, pale: 0.72, warm_k: 299, width_k: 9, wet: 0.2, shade: 0.05, root_m: 0.7, wood: 0.35, cork: 0.15, yields: 0.85, tuft: 4,
  }),
  // One stem, one crown
  palm: founder({
    height_m: 12, stout: 0.013, taper: 0.4, units: 30, bare: 0, orders: 0, kink: 0.12, up: 0.35, leaves: 1.1, holds: 0.05, leaf_m: 4.4, lean: 1.15, leaflets: 74, slim: 0.035, widest: 0.3, tip: 1.4, fold: 0.45, curl: 0.75, weep: 0.6, parallel: 1, stalk: 0.35, ripple: 0,
    gloss: 0.6, green: 0.35, dark: 0.4, turned: 0.7, bark: 0.2, pale: 0.6, warm_k: 299, width_k: 8, wet: 0.5, shade: 0.2, root_m: 0.4, wood: 0.85, cork: 0.1, yields: 0.6, joint: 0.35,
  }),
  fanpalm: founder({
    height_m: 11, stout: 0.022, taper: 0.4, units: 34, bare: 0, orders: 0, kink: 0.05, up: 0.4, leaves: 1.9, holds: 0.1, skirt: 0.55, leaf_m: 1.1, lean: 0.95, slim: 0.5, palm: 1, lobes: 25, cut: 0.62, split: 0.75, tip: 1, heart: 0.75, fold: 0.7, curl: 0.35, ripple: 0.1, stalk: 1.2,
    gloss: 0.6, green: 0.3, dark: 0.4, turned: 0.25, bark: 0.3, pale: 0.5, warm_k: 297, width_k: 9, wet: 0.3, shade: 0.1, root_m: 0.5, wood: 0.85, cork: 0.2,
  }),
  treefern: founder({
    height_m: 4.5, stout: 0.022, taper: 0.4, units: 20, bare: 0, orders: 0, kink: 0.08, up: 0.4, leaves: 1.1, holds: 0.05, coil: 0.5, leaf_m: 2.1, lean: 1.25, leaflets: 34, again: 2, slim: 0.17, widest: 0.25, tip: 1.2, lobes: 5, cut: 0.4, curl: 0.6, stalk: 0.25, fold: 0.1,
    green: 0.3, dark: 0.45, turned: 0.7, bark: 0.8, pale: 0.05, warm_k: 291, width_k: 6, wet: 0.8, shade: 0.9, root_m: 0.2, wood: 0.4, cork: 0.9, yields: 0, strand: 6,
  }),
  dragon: founder({ // forks after it flowers, with a rosette on every tip
    height_m: 5, stout: 0.032, taper: 0.45, units: 9, bare: 0.4, whorl: 1.8, fork: 0.7, close: 0.1, reach: 0.42, apical: 0.1, middle: 0.8, orders: 2, ratio: 0.68, crowd: 0.55, up: 0.5, seek: 0.3, kink: 0.3, weep: 0, leaf_m: 0.3, leaves: 5, tuft: 4, holds: 0.22, skirt: 0.35, lean: 0.9, slim: 0.05, widest: 0.15, tip: 1.3, thick: 0.2, fold: 0.3, curl: 0, parallel: 1,
    green: 0.5, dark: 0.45, turned: 0.1, bark: 0.4, pale: 0.4, warm_k: 294, width_k: 10, wet: 0.12, shade: 0.05, root_m: 0.4, wood: 0.5, cork: 0.8, yields: 0.05, strand: 1.6,
  }),
  kapok: founder({ // stands above a warm wet wood: a long clear stem under a wide crown
    height_m: 27, stout: 0.019, taper: 0.7, units: 17, bare: 0.55, whorl: 3.2, fork: 1.15, close: 0.1, reach: 0.62, apical: 0.3, middle: 0.35, orders: 3, ratio: 0.5, crowd: 2.1, flat: 0.35, up: 0.05, seek: 0.4, kink: 0.3, leaf_m: 0.17, leaves: 2.4, lean: 0.95,
    slim: 0.32, widest: 0.5, tip: 1.7, gloss: 0.7, fold: 0.2, curl: 0.3, green: 0.4, dark: 0.7, turned: 0.6, bark: 0.35, pale: 0.6, warm_k: 299, width_k: 9, wet: 0.88, shade: 0.35, root_m: 0.4, wood: 0.6, cork: 0.15, yields: 0.7, strand: 2, tuft: 2,
  }),
  // Jointed stems
  bamboo: founder({
    height_m: 8, stout: 0.0045, taper: 0.55, units: 26, stems: 14, splay: 0.28, bare: 0.3, whorl: 2.4, fork: 0.7, reach: 0.12, orders: 1, up: 0.25, weep: 0.75, kink: 0.05, joint: 0.9, hollow: 0.85, leaf_m: 0.17, leaves: 1.8, lean: 0.8, slim: 0.075, widest: 0.25, tip: 1.6, parallel: 1, curl: 0.5,
    green: 0.25, dark: 0.35, bark: 0.3, pale: 0.6, warm_k: 294, width_k: 10, wet: 0.65, shade: 0.5, root_m: 0.25, wood: 0.7,
  }),
  reed: founder({
    height_m: 2.4, stout: 0.0022, taper: 0.5, units: 13, stems: 22, splay: 0.16, bare: 0.1, orders: 0, up: 0.4, weep: 0.25, kink: 0.05, joint: 0.6, hollow: 0.8, leaf_m: 0.42, leaves: 1, lean: 0.75, slim: 0.03, widest: 0.2, tip: 1.6, parallel: 1, curl: 0.75, fold: 0.25, ripple: 0.02,
    green: 0.5, dark: 0.35, turned: 0.05, bloom: 1, plume: 0.9, petal_m: 0.017, hue: 0.4, warm_k: 287, width_k: 12, wet: 0.95, shade: 0.1, root_m: 0.2, wood: 0.74,
  }),
  cattail: founder({
    height_m: 0.12, stout: 0.03, taper: 0.4, units: 5, stems: 7, splay: 0.13, orders: 0, up: 0.5, weep: 0.1, kink: 0.04, leaf_m: 1.4, leaves: 1.6, holds: 0.8, lean: 0.16, slim: 0.0085, widest: 0.3, tip: 1, thick: 0.25, parallel: 1, curl: 0.15, fold: 0.1, ripple: 0.02,
    green: 0.45, dark: 0.35, turned: 0.05, bloom: 0.8, cob: 0.85, petal_m: 0.017, warm_k: 286, width_k: 13, wet: 0.98, shade: 0.1, root_m: 0.2, wood: 0.2, scape: 1.45,
  }),
  horsetail: founder({ // green whorls and no leaves to speak of
    height_m: 0.55, stout: 0.0045, taper: 0.6, units: 17, stems: 9, splay: 0.22, bare: 0.2, whorl: 6, spiral: 1.2, fork: 1.05, close: 0.35, reach: 0.32, apical: 0.75, middle: 0.35, orders: 1, up: 0.3, kink: 0.03, joint: 1, hollow: 0.9, leaves: 0, tuft: 5, leaf_m: 0.004, lean: 0.12, slim: 0.14,
    green: 0.4, dark: 0.35, warm_k: 281, width_k: 9, wet: 0.85, shade: 0.5, root_m: 0.15, wood: 0.5,
  }),
  // Leaves from the ground
  swordfern: founder({
    height_m: 0.14, stout: 0.14, taper: 0.4, units: 9, orders: 0, leaves: 3.4, holds: 0.7, coil: 0.35, leaf_m: 0.85, lean: 0.5, leaflets: 82, slim: 0.075, widest: 0.2, tip: 1.2, teeth: 16, bite: 0.07, curl: 0.42, fold: 0.1, stalk: 0.2, gloss: 0.6,
    green: 0.35, dark: 0.42, turned: 0.8, bark: 0.8, warm_k: 283, width_k: 7, wet: 0.7, shade: 1, root_m: 0.1, wood: 0.1,
  }),
  bracken: founder({
    height_m: 0.1, stout: 0.05, units: 4, stems: 5, splay: 0.5, orders: 0, leaves: 1, holds: 0.6, coil: 0.35, leaf_m: 0.95, lean: 0.5, leaflets: 22, again: 3, slim: 0.24, widest: 0.3, tip: 0.8, curl: 0.55, stalk: 0.65, fold: 0.05,
    green: 0.22, dark: 0.35, turned: 1, warm_k: 284, width_k: 9, wet: 0.5, shade: 0.7, root_m: 0.15, wood: 0.1,
  }),
  agave: founder({
    height_m: 0.16, stout: 0.32, taper: 0.4, units: 14, orders: 0, leaves: 3, holds: 0.9, leaf_m: 0.52, lean: 0.82, slim: 0.175, widest: 0.42, tip: 1.35, thick: 0.4, parallel: 1, fold: 0.5, curl: -0.18, ripple: 0, teeth: 14, bite: 0.05, gloss: 0.2, kink: 0.02,
    green: 0.95, dark: 0.1, hairy: 1.0, bloom: 0.06, scape: 7, umbel: 0.75, petal_m: 0.03, petals: 6, hue: 0.2, warm_k: 296, width_k: 13, wet: 0.08, shade: 0.05, root_m: 0.12, wood: 0.2,
  }),
  stonecrop: founder({
    height_m: 0.07, stout: 0.09, units: 12, stems: 7, splay: 0.8, orders: 0, leaves: 4, holds: 0.75, leaf_m: 0.032, lean: 1.0, slim: 0.32, widest: 0.7, tip: 0.55, thick: 0.6, fold: 0.1, curl: -0.4, ripple: 0, gloss: 0.3,
    green: 0.75, dark: 0.05, hairy: 0.5, turned: 0.9, bloom: 0.5, scape: 2.5, umbel: 0.4, petals: 5, petal_m: 0.007, hue: 0.2, warm_k: 288, width_k: 14, wet: 0.1, shade: 0.2, root_m: 0.03, wood: 0.1,
  }),
  daisy: founder({
    height_m: 0.05, stout: 0.05, units: 6, stems: 5, splay: 0.4, orders: 0, leaves: 2, holds: 0.8, leaf_m: 0.09, lean: 1.05, slim: 0.14, widest: 0.72, tip: 0.6, teeth: 9, bite: 0.14, stalk: 0.4, green: 0.3, dark: 0.45,
    bloom: 1, scape: 4, petals: 21, petal_m: 0.026, disc: 0.95, hue: 1, warm_k: 284, width_k: 10, wet: 0.45, shade: 0.2, root_m: 0.05, wood: 0.1,
  }),
  umbel: founder({ // lace on tall stalks
    height_m: 0.6, stout: 0.005, units: 6, stems: 2, splay: 0.15, whorl: 0.8, fork: 0.5, reach: 0.4, orders: 1, up: 0.6, kink: 0.15, leaf_m: 0.16, leaves: 1, lean: 0.85, leaflets: 11, again: 3, slim: 0.12, tip: 0.8, widest: 0.5, stalk: 0.4, curl: 0.3,
    green: 0.28, dark: 0.35, hairy: 0.1, bloom: 1, umbel: 0.9, petals: 5, petal_m: 0.0065, scape: 0.8, hue: 1, warm_k: 285, width_k: 9, wet: 0.45, shade: 0.3, root_m: 0.15, wood: 0.15, hollow: 0.7,
  }),
  lupin: founder({ // hands of leaflets and a tall spike
    height_m: 0.42, stout: 0.008, units: 8, stems: 3, splay: 0.4, whorl: 0.6, fork: 0.5, reach: 0.3, orders: 1, up: 0.6, kink: 0.12, leaf_m: 0.045, leaves: 1.5, lean: 0.95, leaflets: 9, fan: 1, slim: 0.13, widest: 0.62, tip: 0.8, stalk: 1.1, fold: 0.3,
    green: 0.5, dark: 0.4, hairy: 0.25, bloom: 1, spike: 1, scape: 2.6, petals: 4, petal_m: 0.011, hue: 0.62, warm_k: 283, width_k: 10, wet: 0.35, shade: 0.15, root_m: 0.2, wood: 0.15,
  }),
  buttercup: founder({ // glossy cups on thin forked stalks
    height_m: 0.16, stout: 0.012, units: 6, stems: 4, splay: 0.45, whorl: 0.8, fork: 0.6, reach: 0.45, orders: 1, ratio: 0.8, up: 0.7, kink: 0.2, leaf_m: 0.05, leaves: 1, holds: 0.7, lean: 1.0, leaflets: 5, fan: 1, slim: 0.32, widest: 0.7, tip: 0.8, lobes: 3, cut: 0.6, stalk: 1,
    green: 0.3, dark: 0.45, bloom: 1, scape: 1.6, petals: 5, petal_m: 0.012, disc: 0.4, hue: 0.2, warm_k: 283, width_k: 10, wet: 0.6, shade: 0.3, root_m: 0.07, wood: 0.1,
  }),
  cranesbill: founder({ // cut leaves and wide flowers of five petals
    height_m: 0.2, stout: 0.011, units: 6, stems: 6, splay: 0.6, whorl: 0.8, fork: 0.7, reach: 0.4, orders: 1, ratio: 0.8, up: 0.5, kink: 0.25, leaf_m: 0.05, leaves: 1.4, holds: 0.8, lean: 1.1, leaflets: 7, fan: 1, slim: 0.3, widest: 0.7, tip: 0.9, lobes: 3, cut: 0.5, stalk: 1.2,
    green: 0.3, dark: 0.4, hairy: 0.12, turned: 0.7, bloom: 0.9, scape: 1, petals: 5, petal_m: 0.019, disc: 0.12, hue: 0.76, warm_k: 285, width_k: 10, wet: 0.45, shade: 0.5, root_m: 0.1, wood: 0.12,
  }),
  bellflower: founder({
    height_m: 0.22, stout: 0.007, units: 9, stems: 4, splay: 0.3, orders: 0, whorl: 0.6, fork: 0.5, reach: 0.2, up: 0.7, kink: 0.15, leaf_m: 0.045, leaves: 2.2, holds: 0.7, lean: 0.9, slim: 0.12, widest: 0.4, tip: 1,
    green: 0.4, dark: 0.35, bloom: 1, spike: 0.5, scape: 0.9, petals: 5, petal_m: 0.016, disc: 0.1, hue: 0.6, warm_k: 280, width_k: 11, wet: 0.4, shade: 0.35, root_m: 0.06, wood: 0.1,
  }),
  poppy: founder({
    height_m: 0.12, stout: 0.016, units: 6, stems: 3, splay: 0.4, orders: 0, leaves: 2, holds: 0.8, leaf_m: 0.12, lean: 0.9, leaflets: 9, slim: 0.12, widest: 0.5, tip: 0.8, teeth: 6, bite: 0.15, stalk: 0.3, curl: 0.4,
    green: 0.4, dark: 0.3, hairy: 0.25, bloom: 0.8, scape: 3, petals: 4, petal_m: 0.034, disc: 0.3, hue: 0.4, warm_k: 288, width_k: 10, wet: 0.3, shade: 0.05, root_m: 0.08, wood: 0.1,
  }),
  // Dry ground
  saltbush: founder({ // a grey mound of felted leaves on crooked wood
    height_m: 0.8, stout: 0.014, units: 8, stems: 8, splay: 0.95, bare: 0.1, whorl: 2.2, fork: 0.7, reach: 0.5, apical: 0.3, middle: 0.5, orders: 1, ratio: 0.5, crowd: 1.6, up: 0.45, kink: 0.5, weep: 0.05,
    leaf_m: 0.02, leaves: 5, tuft: 2, lean: 0.7, slim: 0.17, widest: 0.62, tip: 0.6, curl: 0.1, ripple: 0, gloss: 0.1, green: 0.55, dark: 0.02, hairy: 1, bark: 0.3, pale: 0.55,
    warm_k: 298, width_k: 14, wet: 0.13, shade: 0.05, root_m: 0.12, wood: 0.6, hue: 0.05,
  }),
  needlegrass: founder({ // tussock of stiff rolled blades, most of them last year's
    height_m: 0.1, stout: 0.03, units: 4, stems: 13, splay: 0.75, bare: 0, orders: 0, up: 0.3, kink: 0.08, leaf_m: 0.42, leaves: 2, holds: 0.9, lean: 0.36, slim: 0.0085, widest: 0.2, tip: 1.6, parallel: 1, roll: 0.4, fold: 0.4, curl: 0.5, ripple: 0.02,
    green: 0.1, dark: 0.05, hairy: 0.5, turned: 0.15, skirt: 0.55, bloom: 0, scape: 0, hue: 0,
    warm_k: 297, width_k: 15, wet: 0.15, shade: 0.05, root_m: 0.06, wood: 0.2,
  }),
  wormwood: founder({ // thin grey twigs on short wood, on cold plains with little rain
    height_m: 0.65, stout: 0.012, units: 8, stems: 11, splay: 0.6, bare: 0.12, whorl: 1.8, fork: 0.45, reach: 0.42, apical: 0.45, middle: 0.6, orders: 1, ratio: 0.5, crowd: 1.7, up: 0.7, kink: 0.35, weep: 0.05,
    leaf_m: 0.024, leaves: 5, tuft: 3, lean: 0.55, slim: 0.12, widest: 0.8, tip: 0.6, lobes: 3, cut: 0.4, gloss: 0.05, green: 0.75, dark: 0.12, hairy: 0.9, bark: 0.4, pale: 0.4,
    warm_k: 281, width_k: 11, wet: 0.17, shade: 0.05, root_m: 0.25, wood: 0.55,
  }),
  // Wood edges
  dogrose: founder({ // long arching canes with divided leaves and single flowers
    height_m: 1.6, stout: 0.006, units: 13, stems: 12, splay: 0.7, bare: 0.08, whorl: 1, fork: 0.8, reach: 0.24, apical: 0.6, middle: 0.5, orders: 1, ratio: 0.5, crowd: 1.3, up: 0.2, seek: 0.3, kink: 0.2, weep: 0.7,
    leaf_m: 0.09, leaves: 2, lean: 0.95, slim: 0.3, leaflets: 7, widest: 0.5, tip: 1, teeth: 9, bite: 0.06, gloss: 0.4, green: 0.35, dark: 0.45, bark: 0.4, pale: 0.3,
    bloom: 0.35, petals: 5, petal_m: 0.025, disc: 0.25, hue: 0.85, warm_k: 286, width_k: 9, wet: 0.45, shade: 0.35, root_m: 0.25, wood: 0.5,
  }),
  // Floor of warm wet woods
  ginger: founder({ // leaning canes with two rows of long leaves
    height_m: 1.5, stout: 0.0075, taper: 0.5, units: 13, stems: 9, splay: 0.45, bare: 0.12, orders: 0, up: 0.3, weep: 0.35, kink: 0.04, leaf_m: 0.4, leaves: 1, holds: 1, lean: 0.8, slim: 0.12, widest: 0.42, tip: 1.6, parallel: 0.6, gloss: 0.6, fold: 0.25, curl: 0.55, ripple: 0.05,
    green: 0.3, dark: 0.5, turned: 0.2, bark: 0.6, warm_k: 299, width_k: 8, wet: 1, shade: 0.85, root_m: 0.12, wood: 0.35,
  }),
  taro: founder({ // heart-shaped blades on long stalks from the ground
    height_m: 0.2, stout: 0.12, units: 5, stems: 1, splay: 0.6, orders: 0, leaves: 1, holds: 0.8, leaf_m: 0.8, lean: 0.4, slim: 0.38, widest: 0.27, tip: 1.2, heart: 1, stalk: 1.2, curl: 0.45, fold: 0.22, ripple: 0.1, gloss: 0.2,
    green: 0.35, dark: 0.65, turned: 0.4, warm_k: 299, width_k: 9, wet: 1, shade: 0.9, root_m: 0.08, wood: 0.1,
  }),
  rattan: founder({ // a palm that never lifts its stem: long arching leaves from the ground
    height_m: 0.35, stout: 0.05, taper: 0.5, units: 9, stems: 1, bare: 0, orders: 0, up: 0.6, kink: 0.04, leaves: 1.2, holds: 0.9, leaf_m: 2.3, lean: 0.55, leaflets: 58, slim: 0.05, widest: 0.42, tip: 1.3, fold: 0.35, curl: 0.95, parallel: 1, stalk: 0.4,
    gloss: 0.55, green: 0.38, dark: 0.6, turned: 0.4, bark: 0.5, warm_k: 299, width_k: 8, wet: 0.95, shade: 0.9, root_m: 0.2, wood: 0.4,
  }),
  banana: founder({ // paddles as long as a man, torn by the wind, on a stem of rolled leaves
    height_m: 2.6, stout: 0.035, taper: 0.5, units: 14, stems: 2, splay: 0.25, bare: 0, orders: 0, up: 0.4, kink: 0.04, leaves: 0.8, holds: 0.35, coil: 0.3, leaf_m: 2, lean: 0.55, slim: 0.15, widest: 0.5, tip: 0.7, parallel: 0.8, split: 0.45, stalk: 0.2, fold: 0.3, curl: 0.8, ripple: 0.12,
    gloss: 0.45, green: 0.25, dark: 0.35, turned: 0.7, bark: 0.3, pale: 0.3, warm_k: 300, width_k: 7, wet: 0.95, shade: 0.4, root_m: 0.25, wood: 0.15, yields: 0.9,
  }),
  heliconia: founder({ // stiff upright paddles and hanging red bracts
    height_m: 1.1, stout: 0.011, taper: 0.6, units: 8, stems: 6, splay: 0.28, bare: 0.1, orders: 0, up: 0.5, kink: 0.03, leaves: 1, holds: 1, leaf_m: 0.75, lean: 0.5, slim: 0.14, widest: 0.45, tip: 1.2, parallel: 0.7, stalk: 0.3, fold: 0.3, curl: 0.5, gloss: 0.5,
    green: 0.3, dark: 0.5, turned: 0.3, bloom: 0.38, spike: 1, scape: 0.7, petals: 3, petal_m: 0.06, hue: 0.4, warm_k: 300, width_k: 7, wet: 0.9, shade: 0.6, root_m: 0.12, wood: 0.35,
  }),
  shadewood: founder({ // stands under the great trees: a thin stem and large dark leaves
    height_m: 9, stout: 0.0085, units: 15, bare: 0.35, whorl: 2, fork: 1.2, close: 0.2, reach: 0.34, apical: 0.6, middle: 0.4, orders: 3, ratio: 0.5, crowd: 1.2, flat: 0.5, up: 0.15, seek: 0.3, kink: 0.25, weep: 0.35, leaf_m: 0.24, leaves: 1.8, lean: 1, slim: 0.2, widest: 0.55, tip: 1.8,
    gloss: 0.75, fold: 0.2, curl: 0.4, green: 0.4, dark: 0.75, turned: 0.6, bark: 0.4, pale: 0.55, warm_k: 299, width_k: 8, wet: 0.88, shade: 0.95, root_m: 0.25, wood: 0.6, cork: 0.1, yields: 0.8, strand: 2, tuft: 2,
  }),
  // Trees that stand in water
  cypress: founder({ // feathery, on a swollen foot, rust red before it drops its needles
    height_m: 21, stout: 0.02, taper: 1.1, units: 24, bare: 0.3, whorl: 2.6, fork: 1.45, close: 0.5, reach: 0.24, apical: 0.7, middle: 0.4, orders: 2, ratio: 0.42, crowd: 1.7, flat: 0.7, up: 0.1, seek: 0.3, kink: 0.25, weep: 0.5, leaf_m: 0.03, leaves: 3, lean: 1.2, slim: 0.018, tip: 0.8,
    green: 0.2, dark: 0.3, turned: 0.9, bark: 0.45, pale: 0.5, warm_k: 291, width_k: 10, wet: 0.95, shade: 0.35, root_m: 0.3, wood: 0.6, cork: 0.5, yields: 0.3, strand: 7,
  }),
  alder: founder({ // round notched leaves, often several trunks from one stool
    height_m: 15, stout: 0.012, units: 19, bare: 0.18, whorl: 2, fork: 0.95, close: 0.4, reach: 0.27, apical: 0.65, middle: 0.35, orders: 3, ratio: 0.5, crowd: 2, up: 0.25, kink: 0.25, weep: 0.4, leaf_m: 0.075, leaves: 2.2, lean: 1, slim: 0.46, widest: 0.6, tip: 0.4, teeth: 12, bite: 0.05, stalk: 0.3,
    gloss: 0.5, green: 0.4, dark: 0.7, turned: 0.6, bark: 0.75, pale: 0.35, warm_k: 281, width_k: 7, wet: 0.95, shade: 0.3, root_m: 0.25, wood: 0.6, cork: 0.6, yields: 0.4, strand: 1.6, tuft: 2,
  }),
  mangrove: founder({ // a low dense crown on arching roots
    height_m: 9, stout: 0.013, units: 13, bare: 0.32, whorl: 2.2, fork: 1.1, close: 0.2, reach: 0.42, apical: 0.3, middle: 0.5, orders: 3, ratio: 0.55, crowd: 1.6, flat: 0.2, up: 0.3, seek: 0.4, kink: 0.4, weep: 0.2, leaf_m: 0.11, leaves: 2.6, lean: 0.8, slim: 0.24, widest: 0.5, tip: 1.2,
    gloss: 0.7, fold: 0.2, green: 0.3, dark: 0.5, turned: 0.6, bark: 0.4, pale: 0.4, warm_k: 299, width_k: 6, wet: 1, shade: 0.2, root_m: 0.2, wood: 0.7, cork: 0.2, yields: 0.6, strand: 2, tuft: 2, stilts: 0.9,
  }),
  // Wet ground
  bogmyrtle: founder({ // knee-high thicket on ground that never dries
    height_m: 0.95, stout: 0.009, units: 9, stems: 13, splay: 0.45, bare: 0.2, whorl: 1.2, fork: 0.6, reach: 0.35, apical: 0.5, middle: 0.6, orders: 2, ratio: 0.5, crowd: 1.3, up: 0.5, kink: 0.25,
    leaf_m: 0.036, leaves: 3, lean: 0.7, slim: 0.2, widest: 0.7, tip: 0.6, teeth: 5, bite: 0.04, gloss: 0.3, green: 0.4, dark: 0.35, hairy: 0.2, bark: 0.8, pale: 0.2,
    warm_k: 281, width_k: 12, wet: 0.85, shade: 0.25, root_m: 0.12, wood: 0.5,
  }),
  flag: founder({ // fans of sword leaves and a few wide flowers
    height_m: 0.1, stout: 0.07, units: 5, stems: 5, splay: 0.4, orders: 0, up: 0.4, kink: 0, leaf_m: 0.6, leaves: 1.7, holds: 0.8, lean: 0.24, slim: 0.024, widest: 0.35, tip: 1.3, parallel: 1, thick: 0.1, fold: 0.15, curl: 0.25, ripple: 0.02, gloss: 0.3,
    green: 0.6, dark: 0.35, bloom: 0.75, scape: 0.95, petals: 6, petal_m: 0.036, disc: 0.1, hue: 0.6, warm_k: 285, width_k: 11, wet: 0.85, shade: 0.3, root_m: 0.1, wood: 0.2,
  }),
  // Cold ground: low, dense, and out of the wind
  cottongrass: founder({ // thin blades and white tufts on bare stalks
    height_m: 0.06, stout: 0.05, units: 4, stems: 9, splay: 0.35, orders: 0, up: 0.4, kink: 0.05, leaf_m: 0.24, leaves: 2.4, holds: 0.9, lean: 0.3, slim: 0.011, widest: 0.2, tip: 1.6, parallel: 1, curl: 0.4, green: 0.25, dark: 0.35, turned: 0.8, skirt: 0.35,
    bloom: 0.8, scape: 1.3, petals: 26, petal_m: 0.013, disc: 0, hue: 1, warm_k: 268, width_k: 13, wet: 0.75, shade: 0.05, root_m: 0.04, wood: 0.2,
  }),
  cushion: founder({ // hundreds of short shoots pressed into a dome
    height_m: 0.055, stout: 0.02, units: 5, stems: 60, splay: 0.7, orders: 0, up: 0.35, kink: 0.1, leaf_m: 0.011, leaves: 5, tuft: 3, holds: 0.5, lean: 0.75, slim: 0.13, widest: 0.4, tip: 1, curl: 0.1, green: 0.3, dark: 0.4,
    bloom: 0.75, scape: 0.3, petals: 5, petal_m: 0.0055, disc: 0.1, hue: 0.8, warm_k: 264, width_k: 13, wet: 0.35, shade: 0.05, root_m: 0.015, wood: 0.2, mat: 0.45,
  }),
  moss: founder({
    height_m: 0.04, stout: 0.012, units: 7, stems: 60, splay: 0.7, orders: 0, up: 0.4, kink: 0.25, leaf_m: 0.008, leaves: 5, tuft: 4, holds: 0.7, lean: 0.8, slim: 0.2, widest: 0.35, tip: 1.6, curl: 0.3, green: 0.1, dark: 0.35, turned: 0.3,
    warm_k: 268, width_k: 19, wet: 0.6, shade: 0.9, root_m: 0.01, wood: 0.1, mat: 0.7,
  }),
  reindeerlichen: founder({ // pale lace, forked again and again
    height_m: 0.06, stout: 0.02, units: 4, stems: 30, splay: 0.8, orders: 0, up: 0.4, kink: 0.4, leaf_m: 0.032, leaves: 5, tuft: 3, lean: 0.8, leaflets: 11, again: 2, slim: 0.16, widest: 0.7, tip: 0.6, curl: 0.35, ripple: 0.15, stalk: 0.1, gloss: 0.05, turned: 0,
    pigment: 1, dark: 0.25, pale: 0.9, mat: 0.45, warm_k: 262, width_k: 17, wet: 0.2, shade: 0.4, root_m: 0.01, wood: 0.1,
  }),
  dwarfwillow: founder({ // a tree that creeps, no higher than the wind allows
    height_m: 0.16, stout: 0.03, units: 8, stems: 9, splay: 1.35, bare: 0.1, whorl: 1.3, fork: 0.8, reach: 0.7, apical: 0.3, middle: 0.6, orders: 1, ratio: 0.6, crowd: 1.4, flat: 0.8, up: 0.2, seek: 0.2, kink: 0.6, weep: 0.3,
    leaf_m: 0.026, leaves: 3, lean: 0.8, slim: 0.36, widest: 0.5, tip: 0.6, gloss: 0.6, green: 0.4, dark: 0.4, turned: 0.8, bark: 0.8, warm_k: 268, width_k: 11, wet: 0.45, shade: 0.1, root_m: 0.03, wood: 0.5, mat: 0.3,
  }),
  lotus: founder({ // the stalk joins the middle of the blade
    height_m: 0.1, stout: 0.05, units: 4, stems: 8, splay: 0.35, orders: 0, leaves: 0.7, holds: 0.6, leaf_m: 0.42, lean: 0.35, slim: 0.5, palm: 1, shield: 0.45, lobes: 17, cut: 0, curl: -0.65, fold: 0.05, ripple: 0.16, stalk: 1.4,
    green: 0.65, dark: 0.3, hairy: 0.15, bloom: 0.45, scape: 2, petals: 18, petal_m: 0.085, hue: 0.83, warm_k: 296, width_k: 9, wet: 1, shade: 0.1, root_m: 0.1, wood: 0.1,
  }),
  pitcher: founder({ // rolled leaves that hold water
    height_m: 0.05, stout: 0.12, units: 6, stems: 3, splay: 0.3, orders: 0, leaves: 1.6, holds: 0.8, leaf_m: 0.34, lean: 0.26, slim: 0.16, widest: 0.78, tip: 0.5, roll: 0.86, parallel: 0.7, curl: 0.12, fold: 0, ripple: 0.04, gloss: 0.6,
    green: 0.0, dark: 0.15, turned: 1, pigment: 0, bloom: 0.4, scape: 1.3, petals: 5, petal_m: 0.03, hue: 0.4, warm_k: 289, width_k: 8, wet: 0.9, shade: 0.1, root_m: 0.05, wood: 0.1,
  }),
  // Stems that hold water
  column: founder({
    height_m: 7, stout: 0.046, taper: 0.4, units: 16, bare: 0.32, whorl: 0.5, fork: 1.5, reach: 0.42, apical: 0, middle: 0.25, orders: 1, up: 0.9, seek: 0.1, kink: 0.05, weep: 0, leaves: 0, swell: 1, ribs: 18, spines: 0.75, areole: 0.35, thorn: 0.22,
    green: 0.45, dark: 0.5, hairy: 0.35, bark: 0.6, bloom: 0.15, petal_m: 0.05, petals: 24, hue: 1, warm_k: 299, width_k: 11, wet: 0.08, shade: 0.05, root_m: 0.15, wood: 0.5, ratio: 0.7,
  }),
  barrel: founder({
    height_m: 0.5, stout: 0.52, taper: 0.4, units: 10, orders: 0, up: 0.5, kink: 0.02, weep: 0, leaves: 0, swell: 1, ribs: 21, spines: 0.9, areole: 0.24, thorn: 0.4,
    green: 0.45, dark: 0.45, bark: 0.9, bloom: 0.7, petal_m: 0.05, petals: 22, hue: 0.22, warm_k: 299, width_k: 11, wet: 0.08, shade: 0.05, root_m: 0.08, wood: 0.4, hairy: 0.2,
  }),
  pricklypear: founder({
    height_m: 0.27, stout: 0.31, units: 7, stems: 5, splay: 0.6, orders: 2, ratio: 0.82, fork: 0.6, close: 0.1, crowd: 0.42, flat: 1, up: 0.45, seek: 0, kink: 0.12, weep: 0, leaves: 0, swell: 1, pinch: 1, flatten: 0.85, spines: 0.3, areole: 0.22, thorn: 0.22,
    green: 0.5, dark: 0.35, hairy: 0.55, bark: 0.2, bloom: 0.35, petal_m: 0.035, petals: 16, hue: 0.2, warm_k: 296, width_k: 13, wet: 0.12, shade: 0.05, root_m: 0.08, wood: 0.4,
  }),
  cholla: founder({
    height_m: 1.3, stout: 0.035, taper: 0.4, units: 9, stems: 2, splay: 0.4, bare: 0.3, whorl: 2.4, fork: 0.95, reach: 0.3, apical: 0, middle: 0.8, orders: 3, ratio: 0.6, crowd: 0.7, up: 0.3, kink: 0.3, weep: 0, leaves: 0, swell: 1, ribs: 7, warts: 0.9, spines: 1, areole: 0.3, thorn: 0.62,
    green: 0.4, dark: 0.35, hairy: 0.3, bark: 0.05, bloom: 0.1, petal_m: 0.02, petals: 10, hue: 0.3, warm_k: 298, width_k: 11, wet: 0.07, shade: 0.05, root_m: 0.1, wood: 0.5,
  }),
  // Not from Earth. Nothing here is a special case: a red dwarf leaves black
  // and red foliage, and low gravity and thick air leave broad thin forms.
  lantern: founder({ // hollow stalks with bowls that face a sun that never moves
    height_m: 26, stout: 0.006, taper: 0.5, units: 15, stems: 3, splay: 0.35, bare: 0.4, whorl: 2, fork: 0.8, reach: 0.22, apical: 0.2, middle: 0.8, orders: 1, up: 0.3, seek: 0.6, kink: 0.2, weep: 0.1, joint: 0.9, hollow: 0.92, leaf_m: 1.5, leaves: 0.3, holds: 0.5, lean: 0.9, slim: 0.5,
    palm: 1, shield: 0.42, lobes: 9, cut: 0.32, split: 0.3, tip: 0.9, curl: -0.7, fold: 0.35, ripple: 0.1, stalk: 0.5, pigment: 0.4, dark: 0.3, bark: 0.9, pale: 0.4, bloom: 0.5, plume: 0.3, petal_m: 0.05, warm_k: 268, width_k: 18, wet: 0.35, shade: 0.7, root_m: 0.3, wood: 0.6,
  }),
  methanereed: founder({ // stiff pale coils at 94 K, fed by methane rain
    height_m: 3.5, stout: 0.012, taper: 0.45, units: 9, stems: 7, splay: 0.55, orders: 0, up: 0.45, kink: 0.35, weep: 0, joint: 0.5, hollow: 0.6, leaf_m: 0.9, leaves: 1.6, lean: 0.9, slim: 0.06, widest: 0.3, tip: 1.6, roll: 0.75, thick: 0, curl: 1.25, parallel: 1, coil: 0.8,
    pigment: 1, dark: 0.55, bark: 0.6, pale: 0.6, bloom: 0.8, scape: 0.7, disc: 1, petals: 26, petal_m: 0.07, hue: 0.3, warm_k: 94, width_k: 5, wet: 0.6, shade: 0.9, root_m: 0.1, wood: 0.3,
  }),
}
