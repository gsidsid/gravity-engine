import type { World } from './world.ts'
import * as r from './rocks.ts'

// Inputs only. These worlds exist to show that the core needs no code of
// their own. Sources for the numbers: NASA planetary fact sheets, Huygens
// (Titan), Hayabusa2 (Ryugu). The last two are invented.
const still = { pressure_pa: 0, density_kg_m3: 0, viscosity_pa_s: 1e-5, stirred_m: 0 }
const water = { name: 'water', freezes_k: 273.15, boils_k: 373, liquid_kg_m3: 1000, solid_kg_m3: 910, viscosity_pa_s: 1e-3, liquid_tone: [0.02, 0.05, 0.055], solid_tone: [0.86, 0.89, 0.93] } as const

export const temperate: World = {
  name: 'temperate', seed: 4101, gravity_m_s2: 9.81, radius_m: 6.371e6,
  air: { pressure_pa: 101325, density_kg_m3: 1.2, viscosity_pa_s: 1.8e-5, stirred_m: 1200 },
  light: { flux_w_m2: 1000, star_k: 5772, sun: [0.55, 0.62, 0.42], sky: [0.25, 0.42, 0.75] },
  climate: { mean_k: 287, lapse_k_m: 0.0065, swing_k: 12, wind_m_s: 6, wind_from: 0.4 },
  volatiles: [{ ...water, falls_m_y: 1.1, level_m: 120 }],
  crust: [{ rock: r.limestone, thick_m: 420 }, { rock: r.shale, thick_m: 160 }, { rock: r.granite, thick_m: 9000 }],
  dip: 0.06, uplift_m_my: 190, faults_m_my: 0, relief_m: 1400, age_my: 6, impacts: 0.02, sand_m: 0, sand_size_m: 2.5e-4,
  life: { founders: ['conifer', 'broadleaf', 'shrub', 'grass', 'fern', 'herb'], vigour: 1 },
}
export const moon: World = {
  name: 'moon', seed: 77, gravity_m_s2: 1.62, radius_m: 1.737e6, air: still,
  light: { flux_w_m2: 1361, star_k: 5772, sun: [0.86, 0.22, -0.2], sky: [0, 0, 0] },
  climate: { mean_k: 250, lapse_k_m: 0, swing_k: 270, wind_m_s: 0, wind_from: 0 },
  volatiles: [], crust: [{ rock: r.anorthosite, thick_m: 1e5 }],
  dip: 0, uplift_m_my: 0, faults_m_my: 0, relief_m: 700, age_my: 3900, impacts: 30, sand_m: 0, sand_size_m: 7e-5, life: null,
}
export const asteroid: World = {
  name: 'asteroid', seed: 162173, gravity_m_s2: 1.4e-4, radius_m: 250, air: still,
  light: { flux_w_m2: 950, star_k: 5772, sun: [0.7, 0.45, -0.35], sky: [0, 0, 0] },
  climate: { mean_k: 250, lapse_k_m: 0, swing_k: 90, wind_m_s: 0, wind_from: 0 },
  volatiles: [], crust: [{ rock: r.chondrite, thick_m: 1e4 }],
  dip: 0, uplift_m_my: 0, faults_m_my: 0, relief_m: 46, age_my: 1000, impacts: 14, sand_m: 0, sand_size_m: 1e-3, life: null,
}
export const mars: World = {
  name: 'mars', seed: 1976, gravity_m_s2: 3.71, radius_m: 3.39e6,
  air: { pressure_pa: 640, density_kg_m3: 0.017, viscosity_pa_s: 1.1e-5, stirred_m: 2200 },
  light: { flux_w_m2: 500, star_k: 5772, sun: [0.75, 0.4, 0.3], sky: [0.5, 0.33, 0.2] },
  climate: { mean_k: 212, lapse_k_m: 0.0025, swing_k: 85, wind_m_s: 20, wind_from: 0.9 },
  volatiles: [{ ...water, boils_k: 273.6, falls_m_y: 1e-5 }, { name: 'carbon dioxide', freezes_k: 148, boils_k: 148, liquid_kg_m3: 1100, solid_kg_m3: 1500, viscosity_pa_s: 1e-4, falls_m_y: 0.5, liquid_tone: [0.1, 0.1, 0.1], solid_tone: [0.85, 0.86, 0.88] }],
  crust: [{ rock: { ...r.sandstone, tone: [0.33, 0.15, 0.07], skin: [0.38, 0.16, 0.065] }, thick_m: 700 }, { rock: { ...r.basalt, skin: [0.3, 0.13, 0.06] }, thick_m: 1e5 }],
  dip: 0.02, uplift_m_my: 0, faults_m_my: 0.35, relief_m: 1500, age_my: 3000, impacts: 1.3, sand_m: 26, sand_size_m: 1.1e-4, sand_tone: [0.2, 0.1, 0.055], life: null,
}
export const titan: World = {
  name: 'titan', seed: 2005, gravity_m_s2: 1.352, radius_m: 2.575e6,
  air: { pressure_pa: 146700, density_kg_m3: 5.4, viscosity_pa_s: 6.3e-6, stirred_m: 3000 },
  light: { flux_w_m2: 2, star_k: 5772, sun: [0.5, 0.6, 0.4], sky: [0.62, 0.36, 0.1] },
  climate: { mean_k: 93.7, lapse_k_m: 0.0012, swing_k: 1.5, wind_m_s: 1.1, wind_from: 0.1 },
  volatiles: [{ name: 'methane', freezes_k: 90.7, boils_k: 117, liquid_kg_m3: 450, solid_kg_m3: 520, viscosity_pa_s: 1.8e-4, falls_m_y: 0.35, level_m: 250, liquid_tone: [0.012, 0.009, 0.006], solid_tone: [0.7, 0.66, 0.6] }],
  crust: [{ rock: r.waterIce, thick_m: 1e5 }],
  dip: 0.03, uplift_m_my: 22, faults_m_my: 6, relief_m: 850, age_my: 30, impacts: 1, sand_m: 14, sand_size_m: 2.5e-4, sand_tone: [0.07, 0.04, 0.02], life: null,
}
export const cliffs: World = {
  name: 'cliffs', seed: 9009, gravity_m_s2: 1.9, radius_m: 2.1e6,
  air: { pressure_pa: 9000, density_kg_m3: 0.12, viscosity_pa_s: 1.5e-5, stirred_m: 4000 },
  light: { flux_w_m2: 800, star_k: 4300, sun: [0.62, 0.42, 0.62], sky: [0.38, 0.36, 0.55] },
  climate: { mean_k: 262, lapse_k_m: 0.0019, swing_k: 60, wind_m_s: 9, wind_from: 2.4 },
  volatiles: [{ ...water, boils_k: 317, falls_m_y: 0.05 }],
  crust: [{ rock: { ...r.dunite, bedded: 0.45 }, thick_m: 1e5 }],
  dip: 0.02, uplift_m_my: 0, faults_m_my: 700, relief_m: 2200, age_my: 16, impacts: 0.6, sand_m: 0, sand_size_m: 2e-4, life: null,
}
/** So hot that rock rains. The sea is melt, the peaks carry metal frost. */
export const rockrain: World = {
  name: 'rockrain', seed: 1387, gravity_m_s2: 14, radius_m: 9.6e6,
  air: { pressure_pa: 3.2e6, density_kg_m3: 7.4, viscosity_pa_s: 6e-5, stirred_m: 2600 },
  light: { flux_w_m2: 9000, star_k: 4900, sun: [0.5, 0.35, 0.7], sky: [0.75, 0.28, 0.1] },
  climate: { mean_k: 1446, lapse_k_m: 0.03, swing_k: 30, wind_m_s: 3, wind_from: 1.1 },
  volatiles: [
    { name: 'silicate melt', freezes_k: 1405, boils_k: 2900, liquid_kg_m3: 2600, solid_kg_m3: 2800, viscosity_pa_s: 20, falls_m_y: 0.6, level_m: 500, liquid_tone: [0.05, 0.03, 0.03], solid_tone: [0.06, 0.05, 0.05] },
    { name: 'lead sulphide', freezes_k: 1391, boils_k: 1700, liquid_kg_m3: 6900, solid_kg_m3: 7500, viscosity_pa_s: 3e-3, falls_m_y: 0.8, liquid_tone: [0.2, 0.2, 0.22], solid_tone: [0.55, 0.57, 0.64] },
  ],
  crust: [{ rock: r.corundum, thick_m: 1e5 }],
  dip: 0.15, uplift_m_my: 800, faults_m_my: 60, relief_m: 1900, age_my: 3, impacts: 0.2, sand_m: 0, sand_size_m: 4e-4, life: null,
}
export const worlds = { temperate, moon, asteroid, mars, titan, cliffs, rockrain }
