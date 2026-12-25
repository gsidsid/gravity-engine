import type { Rock } from './world.ts'

// Rocks by what they are made of. Colours are linear reflectances.
const rock = (r: Partial<Rock> & Pick<Rock, 'name' | 'tone' | 'skin'>): Rock => ({
  density_kg_m3: 2700,
  cohesion_pa: 6e5,
  erodes: 1,
  dissolves: 0,
  cracks_m: 2.2,
  bedded: 0,
  grain: 'crystal',
  ...r,
})
export const granite = rock({ name: 'granite', tone: [0.37, 0.33, 0.3], skin: [0.25, 0.22, 0.19] })
export const basalt = rock({ name: 'basalt', tone: [0.075, 0.075, 0.078], skin: [0.12, 0.085, 0.06], density_kg_m3: 2950, cohesion_pa: 8e5, cracks_m: 0.9, grain: 'glass' })
export const sandstone = rock({ name: 'sandstone', tone: [0.46, 0.27, 0.16], skin: [0.34, 0.15, 0.08], density_kg_m3: 2300, cohesion_pa: 3e5, erodes: 2.2, cracks_m: 3.5, bedded: 0.9, grain: 'sand' })
export const shale = rock({ name: 'shale', tone: [0.15, 0.15, 0.16], skin: [0.17, 0.14, 0.11], density_kg_m3: 2450, cohesion_pa: 7e4, erodes: 6, cracks_m: 0.35, bedded: 1, grain: 'mud' })
export const limestone = rock({ name: 'limestone', tone: [0.52, 0.49, 0.43], skin: [0.34, 0.34, 0.33], density_kg_m3: 2600, cohesion_pa: 6e5, erodes: 1.2, dissolves: 0.7, cracks_m: 1.8, bedded: 0.7, grain: 'mud' })
export const anorthosite = rock({ name: 'anorthosite', tone: [0.3, 0.29, 0.27], skin: [0.12, 0.115, 0.105], density_kg_m3: 2750, cohesion_pa: 5e5 })
export const waterIce = rock({ name: 'water ice', tone: [0.34, 0.27, 0.19], skin: [0.13, 0.075, 0.03], density_kg_m3: 940, cohesion_pa: 5e5, erodes: 1.6, dissolves: 0.25, cracks_m: 6, bedded: 0.5, grain: 'ice' })
export const chondrite = rock({ name: 'chondrite', tone: [0.055, 0.052, 0.05], skin: [0.045, 0.043, 0.042], density_kg_m3: 2000, cohesion_pa: 2e4, cracks_m: 1.4 })
export const dunite = rock({ name: 'dunite', tone: [0.13, 0.15, 0.07], skin: [0.07, 0.06, 0.05], density_kg_m3: 3300, cohesion_pa: 7e6, erodes: 0.4, cracks_m: 9 })
export const corundum = rock({ name: 'corundum', tone: [0.1, 0.05, 0.07], skin: [0.05, 0.03, 0.045], density_kg_m3: 3950, cohesion_pa: 3e6, erodes: 0.5, cracks_m: 4, bedded: 0.4 })
