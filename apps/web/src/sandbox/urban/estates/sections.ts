import additions from './commissions.json' with { type: 'json' }
// These are architect's sections, not parameters sampled from a distribution.
// The same wing, porch, scissor stair or stack always gets the same actual
// span. Drawings use finished faces, in metres, relative to the ground lobby.
export type Skin = 'home' | 'screen' | 'hall' | 'plant' | 'lift' | 'lab' | 'rack' | 'garden' | 'pier'
export type Wing = [
  fromX: number,
  toX: number,
  back: number,
  front: number,
  sill: number,
  crown: number,
  skin: Skin,
  cut?: number,
]
export const sections: Record<string, Wing[]> = {
  Dovecote: [
    [-29, 18, -18, 17, 6, 22, 'home'],
    [-26, -1, -16, 13, 22, 38, 'home'],
    [9, 28, -15, 9, 22, 30, 'garden'],
    [-8, 4, -20, -10, 6, 42, 'lift'],
    [15, 30, -16, 16, 6, 21, 'screen'],
  ],
  'The Fold': [
    [-44, 38, -29, -8, 6, 53, 'home', 4],
    [-44, -22, -6, 27, 6, 41, 'home'],
    [16, 43, -6, 21, 6, 68, 'home', 5],
    [22, 38, -3, 16, 68, 76, 'garden'],
    [-18, 10, -6, 6, 6, 15, 'lab'],
  ],
  Sundial: [
    [-25, -5, -16, 14, 6, 18, 'home'],
    [-3, 24, -14, 8, 6, 22, 'home', 4],
    [0, 22, 9, 16, 6, 12, 'garden'],
  ],
  Juniper: [
    [-31, -9, -15, 19, 6, 55, 'home'],
    [-7, 28, -17, 14, 6, 37, 'garden'],
    [-12, 22, -19, -3, 37, 45, 'screen'],
    [-1, 11, 12, 19, 6, 36, 'lift'],
  ],
  Courriers: [
    [-51, 41, -21, 2, 6, 51, 'home'],
    [-36, 23, 3, 22, 6, 27, 'garden'],
    [-47, -25, -17, -4, 51, 59, 'lab'],
    [24, 49, 5, 24, 6, 37, 'home'],
    [-52, -38, 2, 17, 6, 29, 'lift'],
  ],
  Rivage: [
    [-44, 42, -19, 18, 6, 30, 'hall', 5],
    [-41, 24, -17, 13, 30, 55, 'home'],
    [-36, 13, -13, 10, 55, 74, 'garden'],
    [-34, -4, -12, 9, 74, 95, 'screen'],
    [-15, 4, 12, 21, 6, 70, 'lift'],
  ],
  Heath: [
    [-37, -12, -22, 18, 6, 26, 'home'],
    [11, 37, -23, 21, 6, 26, 'home'],
    [-10, 10, -21, -5, 6, 15, 'garden'],
    [-31, 31, 3, 15, 26, 38, 'home'],
  ],
  Lockside: [
    [-28, -9, -19, 17, 6, 76, 'lift'],
    [-8, 26, -17, 9, 6, 65, 'home'],
    [-29, 30, -18, 14, 76, 82, 'garden'],
    [18, 24, 10, 18, 6, 76, 'pier'],
    [1, 7, 10, 18, 6, 76, 'pier'],
  ],
  Pavilion: [
    [-44, 38, -21, 16, 6, 28, 'garden', 7],
    [-34, 26, -15, 11, 28, 42, 'hall', 6],
    [4, 23, -11, 9, 42, 49, 'lab'],
    [30, 46, -19, 5, 28, 39, 'garden'],
    [-45, -36, 12, 22, 6, 30, 'lift'],
  ],
  Lyric: [
    [-56, -35, -23, 26, 6, 50, 'pier', 7],
    [25, 59, -21, 25, 6, 50, 'lab', 6],
    [-34, 24, -22, 1, 6, 24, 'hall', 7],
    [-59, 54, -25, 22, 50, 73, 'screen', 8],
    [-40, 8, -16, 17, 73, 84, 'garden', 7],
  ],
  Assembly: [
    [-34, 34, -20, 20, 6, 13, 'hall'],
    [-31, -11, -16, 17, 13, 34, 'screen'],
    [-8, 31, -17, 14, 13, 23, 'garden', 5],
    [-7, 23, -15, 6, 23, 28, 'lab'],
  ],
  Orchard: [
    [-56, -42, -23, 27, 6, 27, 'lift'],
    [40, 55, -23, 27, 6, 27, 'lift'],
    [-41, 39, -23, -5, 6, 29, 'garden', 4],
    [-39, 36, 1, 23, 6, 18, 'garden', 6],
    [-22, 22, -18, -9, 29, 33, 'plant', 1],
  ],
  Beacon: [
    [-23, -9, -15, 15, 6, 41, 'lab'],
    [-7, 20, -14, 11, 6, 29, 'hall'],
    [-24, 9.176, -11, 12, 41, 54, 'screen'],
    [-3, 10, -8, 10, 29, 41, 'garden'],
  ],
  'Radio House': [
    [-27, 19, -17, 10, 6, 37, 'lab'],
    [-11, 16, -13, 6, 37, 91, 'screen'],
    [18, 27, -12, 20, 6, 105, 'lift'],
    [-15, 29, -16, 19, 105, 117, 'hall', 7],
    [-6, 6, -10, 2, 91, 105, 'pier'],
  ],
  Mariners: [
    [-48, -30, -21, 21, 6, 72, 'lift'],
    [-27, 43, -19, 1, 6, 63, 'hall'],
    [22, 49, 2, 20, 6, 101, 'lab'],
    [-49, 45, -10, 19, 72, 87, 'screen'],
    [7, 25, 4, 17, 87, 111, 'garden'],
  ],
  Trefoil: [
    [-34, -8, -22, 23, 6, 94, 'lab', 5],
    [1, 32, -22, 6, 6, 132, 'screen', 6],
    [-6, 23, 8, 24, 6, 65, 'lift'],
    [-5, 17, 5, 20, 94, 110, 'garden'],
    [-30, 6, -11, 5.23, 65, 74, 'hall'],
  ],
  Cumberland: [
    [-54, 55, -23, 19, 6, 41, 'hall'],
    [-41, 51, -21, 16, 41, 85, 'screen'],
    [-16, 48, -19, 13, 85, 133, 'lab'],
    [2, 42, -13, 9, 133, 160, 'garden'],
    [15, 35, 15, 24, 6, 132, 'lift'],
  ],
  Conservatory: [
    [-65, -32, -26, 19, 6, 147, 'home', 6],
    [17, 63, -27, 24, 6, 194, 'garden', 8],
    [-29, 15, -28, -8, 6, 78, 'lift'],
    [-42, 31, -13, 20, 93, 109, 'hall', 4],
    [-23, 24, 5, 18, 147, 160, 'screen'],
  ],
  Telegraph: [
    [-24, 8, -19, 17, 6, 112, 'screen', 5],
    [9, 26, -17, 12, 6, 139, 'lift'],
    [-25, 20, -13, 15.86, 112, 128, 'hall'],
    [11, 24, -14, 8, 139, 145, 'plant'],
  ],
  Fairbank: [
    [-36, 14, -22, 14, 6, 164, 'home'],
    [16, 38, -18, 19, 6, 90, 'lift'],
    [-23, 37, -24, 21, 94, 116, 'screen'],
    [-31, 11, 16, 24, 6, 94, 'pier'],
    [-28, 11, -17, 9, 164, 185, 'garden', 4],
  ],
  Union: [
    [-56, -24, -24, 23, 6, 79, 'lab', 7],
    [26, 55, -23, 24, 6, 79, 'lab', 7],
    [-25, 23, -18, 13, 6, 45, 'garden'],
    [-58, 59, -26, 21.42, 79, 102, 'hall', 6],
  ],
  Concord: [
    [-43, 42, -22, 11, 6, 33, 'screen'],
    [-41.28, 5, -21, 10, 33, 68, 'hall'],
    [-14, 8, 10, 23, 6, 79, 'lift'],
    [9, 38, -16, 9, 33, 50, 'garden'],
  ],
  Indigo: [
    [-27, 24, -17, 16, 6, 22, 'garden'],
    [-11, 26, -16, 12, 22, 52, 'screen'],
    [-26, -14, -14, 6, 22, 64, 'lift'],
    [-20, 22, 2, 14, 52, 61, 'lab'],
  ],
  'The Exchange': [
    [-34, -5, -18, 17, 6, 222, 'screen', 4],
    [3, 31, -19, 21, 6, 160, 'lab', 5],
    [-3, 15, -23, -10, 6, 144, 'lift'],
    [-14, 13, -4, 14.83, 62, 72, 'hall'],
    [-25, 27, -14, 16, 160, 179, 'garden'],
  ],
  'Weld Works': [
    [-52, 42, -26, 13, 6, 22, 'rack'],
    [-12, 24, -22, 7, 22, 35, 'plant'],
    [43, 53, -21, 22, 6, 39, 'lift'],
    [-49, 28, 14, 26, 6, 17, 'lab'],
  ],
  'Timber mill': [
    [-35, -17, -19, 18, 6, 20, 'rack'],
    [-15, 3, -21, 19, 6, 23, 'rack'],
    [5, 22, -19, 20, 6, 26, 'rack'],
    [23, 36, -16, 17, 6, 28, 'plant'],
  ],
  'Power unit': [
    [-24, 6, -17, 16, 6, 26, 'plant'],
    [8, 21, -11, 14, 6, 19, 'lab'],
    [-19, 1, -15, 8, 26, 31, 'rack'],
  ],
  Despatch: [
    [-57, 56, -19, 12, 6, 18, 'rack'],
    [-48, -15, -16, 8, 18, 24, 'plant'],
    [23, 52, 13, 20, 6, 14, 'lab'],
  ],
  Junction: [
    [-38, 11, -23, 14, 6, 20, 'rack'],
    [13, 40, -21, 20, 6, 32, 'lab'],
    [-33, -2, -18, 9, 20, 43, 'plant', 4],
    [-8, 32, 15, 22, 6, 17, 'screen'],
  ],
  'Rocket School': [
    [-46, -24, -24, 21, 6, 62, 'lift'],
    [-23, 40, -23, 19, 6, 28, 'hall', 6],
    [-19, 30, -18, 16, 28, 49, 'lab', 4],
    [-35, 6, -16.88, 14, 49, 68, 'screen', 3],
  ],
}

// The tallest wing carries a dedicated use. A roof garden has its own
// occupied pavilion, a tower has a lift overrun and a mill has north lights.
export type Crown = 'condenser'|'pergola'|'clerestory'|'belfry'|'signal'|'screens'|'sunroom'|'nursery'|'ribbon'|'sawtooth'|'collector'|'pavilion' | 'monitor' | 'plant' | 'lantern' | 'shed'
export const crowns: Record<string, Crown> = {
  Dovecote: 'signal',
  'The Fold': 'pavilion',
  Sundial: 'collector',
  Juniper: 'pergola',
  Courriers: 'screens',
  Rivage: 'lantern',
  Heath: 'pergola',
  Lockside: 'plant',
  Pavilion: 'ribbon',
  Lyric: 'clerestory',
  Assembly: 'sunroom',
  Orchard: 'nursery',
  Beacon: 'belfry',
  'Radio House': 'signal',
  Mariners: 'lantern',
  Trefoil: 'monitor',
  Cumberland: 'plant',
  Conservatory: 'pavilion',
  Telegraph: 'signal',
  Fairbank: 'pavilion',
  Union: 'screens',
  Concord: 'collector',
  Indigo: 'sunroom',
  'The Exchange': 'lantern',
  'Weld Works': 'condenser',
  'Timber mill': 'sawtooth',
  'Power unit': 'condenser',
  Despatch: 'clerestory',
  Junction: 'monitor',
  'Rocket School': 'lantern',
}

for (const entry of additions) {
  sections[entry.name] = entry.wings as Wing[]
  crowns[entry.name] = entry.crown as Crown
}
