import additions from './commissions.json' with { type: 'json' }
// The two perpendicular streets at each address have independent uses.
// Entries are in order on the west and east elevations of the building.
// The principal tenant takes the wider corner and the smaller room in the
// middle is shared by both sides of each block.
export type Business = 'market' | 'garden' | 'dock' | 'hall' | 'gallery' | 'steps' | 'plant'
export type Row = [anchor: Business, words: string, neighbour: Business, inner: Business]
export const tenants: Record<string, [Row, Row]> = {
  Dovecote: [
    ['garden', 'THE NEST', 'hall', 'market'],
    ['market', 'GRAIN', 'garden', 'plant'],
  ],
  'The Fold': [
    ['steps', 'RAMPART', 'market', 'garden'],
    ['hall', 'WEST END', 'dock', 'plant'],
  ],
  Sundial: [
    ['market', 'FRUIT', 'garden', 'hall'],
    ['garden', 'THE CLOCK', 'market', 'hall'],
  ],
  Juniper: [
    ['garden', 'GLASSHOUSE', 'market', 'steps'],
    ['market', 'SILVER LEAF', 'hall', 'garden'],
  ],
  Courriers: [
    ['dock', 'AIR POST', 'plant', 'market'],
    ['hall', 'RESIDENTS', 'market', 'steps'],
  ],
  Rivage: [
    ['gallery', 'THE RIVER', 'market', 'hall'],
    ['steps', 'RIVAGE', 'garden', 'market'],
  ],
  Heath: [
    ['market', 'THE STORE', 'dock', 'hall'],
    ['garden', 'HEATHER', 'hall', 'steps'],
  ],
  Lockside: [
    ['steps', 'LOCK HOUSE', 'garden', 'market'],
    ['dock', 'MOORINGS', 'hall', 'plant'],
  ],
  Pavilion: [
    ['gallery', 'ARCADE', 'hall', 'garden'],
    ['hall', 'PAVILION', 'garden', 'market'],
  ],
  Lyric: [
    ['steps', 'LYRIC', 'market', 'hall'],
    ['dock', 'BACKSTAGE', 'plant', 'steps'],
  ],
  Assembly: [
    ['hall', 'COUNCIL', 'steps', 'garden'],
    ['gallery', 'CIVIC HALL', 'market', 'steps'],
  ],
  Orchard: [
    ['garden', 'APPLE YARD', 'hall', 'market'],
    ['market', 'HARVEST', 'garden', 'dock'],
  ],
  Beacon: [
    ['gallery', 'LANTERN', 'market', 'steps'],
    ['steps', 'OBSERVATORY', 'hall', 'plant'],
  ],
  'Radio House': [
    ['hall', 'STUDIO', 'gallery', 'market'],
    ['market', 'ON AIR', 'plant', 'steps'],
  ],
  Mariners: [
    ['hall', 'CREW HOUSE', 'dock', 'steps'],
    ['steps', 'MARINERS', 'market', 'garden'],
  ],
  Trefoil: [
    ['market', 'PRINT SHOP', 'gallery', 'garden'],
    ['hall', 'TREFOIL', 'garden', 'plant'],
  ],
  Cumberland: [
    ['steps', 'CUMBERLAND', 'hall', 'gallery'],
    ['gallery', 'CROSSING', 'market', 'steps'],
  ],
  Conservatory: [
    ['garden', 'NURSERY', 'steps', 'market'],
    ['gallery', 'THE GROVE', 'garden', 'hall'],
  ],
  Telegraph: [
    ['dock', 'WIRE WORKS', 'hall', 'plant'],
    ['hall', 'TELEGRAPH', 'market', 'steps'],
  ],
  Fairbank: [
    ['steps', 'FAIRBANK', 'garden', 'market'],
    ['hall', 'BANK HALL', 'plant', 'gallery'],
  ],
  Union: [
    ['gallery', 'UNION', 'garden', 'hall'],
    ['hall', 'TRADE HALL', 'steps', 'market'],
  ],
  Concord: [
    ['market', 'PARADE', 'plant', 'garden'],
    ['steps', 'CONCORD', 'gallery', 'hall'],
  ],
  Indigo: [
    ['gallery', 'INDIGO', 'market', 'steps'],
    ['market', 'DYE HOUSE', 'dock', 'plant'],
  ],
  'The Exchange': [
    ['steps', 'COUNTING HOUSE', 'hall', 'market'],
    ['market', 'COFFEE', 'garden', 'gallery'],
  ],
  'Weld Works': [
    ['dock', 'WELD WORKS', 'plant', 'market'],
    ['plant', 'FURNACES', 'dock', 'hall'],
  ],
  'Timber mill': [
    ['market', 'TIMBER', 'plant', 'dock'],
    ['dock', 'SAW MILL', 'hall', 'plant'],
  ],
  'Power unit': [
    ['plant', 'POWER', 'dock', 'hall'],
    ['hall', 'GRID CONTROL', 'plant', 'steps'],
  ],
  Despatch: [
    ['dock', 'DESPATCH', 'market', 'steps'],
    ['market', 'SUPPLY', 'hall', 'plant'],
  ],
  Junction: [
    ['hall', 'TRANSFER', 'dock', 'market'],
    ['plant', 'JUNCTION', 'steps', 'gallery'],
  ],
  'Rocket School': [
    ['gallery', 'FLIGHT LAB', 'steps', 'hall'],
    ['dock', 'FLIGHT TEST', 'plant', 'market'],
  ],
  Sluice: [
    ['plant', 'WATER', 'hall', 'dock'],
    ['garden', 'SPRINGS', 'steps', 'market'],
  ],
  Registry: [
    ['hall', 'REGISTRY', 'market', 'steps'],
    ['gallery', 'RECORDS', 'hall', 'plant'],
  ],
  'Shuttle Loom': [
    ['market', 'CLOTH', 'dock', 'plant'],
    ['steps', 'THE LOOM', 'hall', 'market'],
  ],
  'Foundry Walk': [
    ['dock', 'CASTING', 'plant', 'hall'],
    ['hall', 'BRASS HOUSE', 'gallery', 'plant'],
  ],
  'Print Court': [
    ['market', 'SHEET PRESS', 'garden', 'dock'],
    ['gallery', 'PRINT ROOM', 'steps', 'hall'],
  ],
  Commons: [
    ['garden', 'FIELD HOUSE', 'hall', 'steps'],
    ['hall', 'COMMONS', 'garden', 'gallery'],
  ],
  Gantry: [
    ['plant', 'GANTRY', 'steps', 'market'],
    ['dock', 'HEAVY LIFT', 'market', 'plant'],
  ],
  Beryl: [
    ['market', 'GEM HOUSE', 'garden', 'hall'],
    ['gallery', 'BERYL', 'steps', 'market'],
  ],
  Embassy: [
    ['steps', 'EMBASSY', 'gallery', 'hall'],
    ['garden', 'THE PALMS', 'steps', 'market'],
  ],
  'Nine Yards': [
    ['dock', 'THE YARDS', 'hall', 'plant'],
    ['market', 'CLOTHING', 'dock', 'garden'],
  ],
  Lagoon: [
    ['hall', 'FERRY', 'market', 'garden'],
    ['garden', 'LAGOON', 'dock', 'steps'],
  ],
  'Atlas Hall': [
    ['market', 'ATLAS MARKET', 'garden', 'hall'],
    ['gallery', 'MAP ROOM', 'steps', 'market'],
  ],
  Lighterage: [
    ['plant', 'PUMP ROOM', 'dock', 'market'],
    ['steps', 'DECK ACCESS', 'hall', 'plant'],
  ],
  Turbine: [
    ['gallery', 'TURBINE', 'market', 'plant'],
    ['dock', 'MECHANICAL', 'hall', 'steps'],
  ],
  Bastion: [
    ['steps', 'ASSEMBLY', 'garden', 'market'],
    ['dock', 'BASTION', 'plant', 'hall'],
  ],
  'High Bank': [
    ['garden', 'RIVER WALK', 'steps', 'hall'],
    ['market', 'HIGH BANK', 'gallery', 'garden'],
  ],
  'River Market': [
    ['market', 'RIVER TRADE', 'garden', 'dock'],
    ['garden', 'RIVER HOUSE', 'market', 'hall'],
  ],
  'Hull Works': [
    ['plant', 'SMELTER', 'dock', 'steps'],
    ['dock', 'HULL WORKS', 'plant', 'hall'],
  ],
  'Upper Basin': [
    ['steps', 'BASIN HOUSE', 'gallery', 'market'],
    ['hall', 'UPPER BASIN', 'market', 'dock'],
  ],
  'Three Wells': [
    ['garden', 'THREE WELLS', 'steps', 'plant'],
    ['market', 'WATER TABLE', 'hall', 'garden'],
  ],
  Arena: [
    ['hall', 'NORTH STAND', 'market', 'steps'],
    ['steps', 'SOUTH STAND', 'dock', 'hall'],
  ],
  'Transit Slip': [
    ['steps', 'PORT MUSEUM', 'market', 'garden'],
    ['gallery', 'AIR MUSEUM', 'steps', 'hall'],
  ],
  Forum: [
    ['gallery', 'FORUM', 'hall', 'garden'],
    ['hall', 'AUDITORIUM', 'steps', 'market'],
  ],
  Breakwater: [
    ['dock', 'SEA WALL', 'hall', 'plant'],
    ['plant', 'TIDE WORKS', 'garden', 'dock'],
  ],
}

// Keep loading and service entries on the same return as their tenant.
for (const entry of additions) {
  const [a,b]=entry.tenants as [Business,Business]
  const side=(role:Business,other:Business):Row=>[
    role, entry.name.toUpperCase(), role==='dock'?'plant':other, entry.use===3?'plant':'hall'
  ]
  tenants[entry.name]=[side(a,b),side(b,a)]
}
