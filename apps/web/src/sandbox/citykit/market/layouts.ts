import type { CityExample } from '../manifest.ts'

const south=Math.PI, west=-Math.PI/2, east=Math.PI/2

export const marketExamples: CityExample[] = [
  {
    name: 'Foundry lunch rail below the return main',
    host: 'Use a drained galley deck. Vent the oven through the high bay. Carry the malt window in a staffed wall recess on the west side.',
    placements: [
      { id: 'shopfront-ember-flatbread', at: [-1,0,-4], yaw: 0 },
      { id: 'shopfront-malt-window', at: [-6.1,0,-3.72], yaw: 0 },
      { id: 'kiosk-dew-still', at: [3.47,0,-3.4], yaw: 0 },
      { id: 'kiosk-shift-wash', at: [-6.31,0,1.43], yaw: east },
      { id: 'daily-life-tiffin-rail', at: [1.2,0,2.751], yaw: south },
      { id: 'daily-life-shift-supper', at: [1.507,.992,2.758], yaw: south },
      { id: 'daily-life-shift-flask', at: [.806,.992,2.777], yaw: south },
    ],
    joins: [
      { from: [4,'tray-pad'], to: [5,'tray-sole'] },
      { from: [4,'flask-pad'], to: [6,'table'] },
    ],
  },
  {
    name: 'Left luggage at the night freight exchange',
    host: 'Run a mail conduit beneath the north wall and a flush service trench under the rear of the bench. Reserve the turning lane between the gates and the east key return.',
    placements: [
      { id: 'kiosk-night-post', at: [-4.97,0,-1.87], yaw: 0 },
      { id: 'kiosk-porters-bench', at: [-.7,0,-1.87], yaw: 0 },
      { id: 'kiosk-indent-press', at: [-1.517,.84,-1.87], yaw: 0 },
      { id: 'kiosk-tag-spindle', at: [.098,.84,-1.87], yaw: 0 },
      { id: 'kiosk-freight-tare', at: [3.03,0,-1.87], yaw: 0 },
      { id: 'kiosk-key-depot', at: [5.82,0,2.03], yaw: west },
      { id: 'daily-life-sling-crate', at: [2.59,0,-4.14], yaw: south },
      { id: 'daily-life-courier-pannier', at: [-4.53,0,-4.37], yaw: south },
    ],
    joins: [
      { from: [1,'press-rail'], to: [2,'rail-bolt'] },
      { from: [1,'tag-rail'], to: [3,'strap-rail'] },
    ],
  },
  {
    name: 'Lower mill alterations row',
    host: 'Provide a pair of open work alcoves flanking the tailor. Keep a rear delivery aisle across all three and collect runoff under the eastern dye vat. The drying lockers face the shop doors across the public walk. Supply a west fare rail 850 mm high for the change machine.',
    placements: [
      { id: 'shopfront-stitch-loft', at: [0,0,-3.45], yaw: 0 },
      { id: 'shopfront-dye-house', at: [5.78,0,-2.955], yaw: 0 },
      { id: 'shopfront-sole-repair', at: [-5.44,0,-3.15], yaw: 0 },
      { id: 'daily-life-storm-wardrobe', at: [3.56,0,3.287], yaw: south },
      { id: 'daily-life-laundry-sling', at: [5.09,0,3.151], yaw: south },
      { id: 'daily-life-boot-scraper', at: [2.01,0,3.123], yaw: south },
      { id: 'kiosk-take-number', at: [-3.57,0,2.496], yaw: south },
      { id: 'kiosk-brass-change', at: [-6.15,.85,2.382], yaw: south },
    ],
  },
]
