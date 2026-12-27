import type { CityExample } from '../../manifest.ts'

export const habitatExamples: CityExample[] = [
  {
    name: 'Upper landing at the wet stair',
    host: 'Set a solid core wall at z = −0.89 m. Run the landing along +X at the threshold datum. Preserve at least 1.38 m of free space in front of the entrance and drain the wet sill toward the service stair.',
    placements: [
      { id: 'life-foundry-tenement-door', at: [0, 0, 0], yaw: 0 },
      { id: 'life-foundry-door-chime', at: [-1.16, 1.13, 0.54], yaw: 0 },
      { id: 'life-foundry-brush-rack', at: [1.19, 0.19, 0.575], yaw: 0 },
    ],
    joins: [
      { from: [0, 'chime'], to: [1, 'foot'] },
      { from: [0, 'tools'], to: [2, 'cleat'] },
    ],
  },
  {
    name: 'Breakfast bay and cool cupboard',
    host: 'Back the bay with a wall at z = −1.09 m. Continue the kitchen deck to the left pantry and carry a second level, heatproof worktop 934 mm above it at x = 3.03 m. The two worktops share a dry landing.',
    placements: [
      { id: 'life-foundry-kitchen-bay', at: [0, 0, 0], yaw: 0 },
      { id: 'life-foundry-hotplate', at: [0.87, 0.934, 0.44], yaw: 0 },
      { id: 'life-foundry-vented-pantry', at: [-3.12, 0, -0.222], yaw: 0 },
      { id: 'life-foundry-pickle-press', at: [-3.398, 0.738, -0.108], yaw: 0 },
      { id: 'life-foundry-hotplate', at: [3.03, 0.934, 0.44], yaw: 0 },
      { id: 'life-foundry-water-pot', at: [3.03, 1.15, 0.44], yaw: 0 },
    ],
    joins: [
      { from: [0, 'stove'], to: [1, 'sole'] },
      { from: [2, 'cool-shelf'], to: [3, 'base'] },
      { from: [4, 'pot'], to: [5, 'shoe'] },
    ],
  },
  {
    name: 'Airing gallery beside the press room',
    host: 'Seat the gallery on a slab edge with its rear bearing at z = −1.185 m. A service room on the same landing takes the pressing table to the right. Mount the heater against the return wall at x = 6.844 m. Keep a dry working zone in front of the press.',
    placements: [
      { id: 'life-foundry-airing-balcony', at: [0, 0, 0], yaw: 0 },
      { id: 'life-foundry-peg-tray', at: [1.28, 1.116, 0.711], yaw: 0 },
      { id: 'life-foundry-press-table', at: [3.99, 0, 0.721], yaw: 0 },
      { id: 'life-foundry-clothes-iron', at: [4.514, 0.899, 0.733], yaw: 0 },
      { id: 'life-foundry-heat-bank', at: [6.559, 0.078, 0.684], yaw: -Math.PI / 2 },
    ],
    joins: [
      { from: [0, 'peg-shelf'], to: [1, 'base'] },
      { from: [2, 'rest'], to: [3, 'sole'] },
    ],
  },
  {
    name: 'Rent ledger at the clerks’ landing',
    host: 'Stand the desk on a level indoor landing. The writing chair and approach remain on the west side, facing +X. Fit a shallow back wall no closer than x = −0.16 m.',
    placements: [
      { id: 'life-foundry-ledger-desk', at: [-0.781, 0, 0.258], yaw: -Math.PI / 2 },
      { id: 'life-foundry-ledger-lamp', at: [-0.827, 0.785, -0.332], yaw: -Math.PI / 2 },
      { id: 'life-foundry-rent-reckoner', at: [-0.856, 0.785, 0.267], yaw: -Math.PI / 2 },
      { id: 'life-foundry-wage-tin', at: [-0.848, 0.785, 0.873], yaw: -Math.PI / 2 },
    ],
    joins: [
      { from: [0, 'light'], to: [1, 'base'] },
      { from: [0, 'register'], to: [2, 'foot'] },
      { from: [0, 'cash'], to: [3, 'sole'] },
    ],
  },
]
