import type { Room } from '../../urban/estates/returns'

// A counter inside a larger lease gets its business from that address.
// The pump room supplies drinking water, the post office packs parcels,
// and the map room shares its bindery with the bookseller next door.
const concessions: Record<string, string> = {
  'PUMP ROOM': 'FILTER BAR',
  'THE NEST': 'HERBS',
  'THE CLOCK': 'WATCHES',
  RAMPART: 'STRAPS',
  GLASSHOUSE: 'SEEDS',
  'AIR POST': 'PACKING',
  RESIDENTS: 'COFFEE',
  'THE RIVER': 'RIVER MAPS',
  RIVAGE: 'LINEN',
  'LOCK HOUSE': 'CHARTS',
  PAVILION: 'TEA',
  LYRIC: 'SCORES',
  'CIVIC HALL': 'BOOKS',
  'APPLE YARD': 'CIDER',
  LANTERN: 'WICKS',
  STUDIO: 'SLEEVES',
  MARINERS: 'CORDAGE',
  CROSSING: 'FOLIOS',
  NURSERY: 'HERBS',
  TELEGRAPH: 'CABLE',
  FAIRBANK: 'PRINTS',
  'TRADE HALL': 'BOOKS',
  INDIGO: 'LINEN',
  'COUNTING HOUSE': 'RECORDS',
  'WELD WORKS': 'FITTINGS',
  DESPATCH: 'PACKING',
  TRANSFER: 'COFFEE',
  'FLIGHT TEST': 'PARTS',
  SPRINGS: 'FLOWERS',
  REGISTRY: 'BINDERY',
  'THE LOOM': 'STRAPS',
  GANTRY: 'FITTINGS',
  'HEAVY LIFT': 'CHAIN',
  BERYL: 'METALS',
  'THE PALMS': 'FRUIT',
  FERRY: 'DECK MAPS',
  'MAP ROOM': 'BINDERY',
  TURBINE: 'PARTS',
  ASSEMBLY: 'COFFEE',
  'RIVER HOUSE': 'TACKLE',
  'BASIN HOUSE': 'CHARTS',
  'UPPER BASIN': 'COFFEE',
  'NORTH STAND': 'JUICE',
  'PORT MUSEUM': 'POSTERS',
  FORUM: 'PRINTS',
  AUDITORIUM: 'SCORES',
}
type Stock = 'textile' | 'paper' | 'produce' | 'repair' | 'coffee'
// Match the tenants exactly. A service descriptor like "HOUSE" or "POST"
// can be in a shop name without identifying its trade.
const merchandise: Record<string, Stock> = {}
function supply(stock: Stock, names: string[]) {
  for (const name of names) merchandise[name] = stock
}
supply('textile', [
  'CLOTH',
  'CLOTHING',
  'LINEN',
  'DYE HOUSE',
  'STRAPS',
  'THREAD WORKS',
  'LEATHER MARKET',
  'VIREO',
  'CORDAGE',
  'CABLE',
  'SLEEVES',
  'HAVEL',
  'BLUE SLIP',
])
supply('paper', [
  'SHEET PRESS',
  'PRINTS',
  'PRINT SHOP',
  'SCORES',
  'CHARTS',
  'BOOKS',
  'RIVER MAPS',
  'DECK MAPS',
  'FOLIOS',
  'POSTERS',
  'RECORDS',
  'BINDERY',
  'ATLAS MARKET',
  'ECHO BANK',
])
supply('produce', [
  'SEEDS',
  'HERBS',
  'FRUIT',
  'FLOWERS',
  'SILVER LEAF',
  'GRAIN',
  'HARVEST',
  'BRIDGE KEEP',
  'GROUNDSWELL',
  'RIVER TRADE',
])
supply('repair', [
  'WICKS',
  'WATCHES',
  'FITTINGS',
  'METALS',
  'PACKING',
  'TIMBER',
  'GEM HOUSE',
  'THE STORE',
  'SUPPLY',
  'PARTS',
  'CHAIN',
  'TACKLE',
  'TOOLSMITH',
  'HOURGLASS',
  'LITTLE COPPER',
  'PORTERS',
  'SHUTTLE CLUB',
])
export function trade(b: Room) {
  const name = b.words || concessions[b.host] || (b.d.ice ? 'TEA' : b.d.dry ? 'WATER' : 'COFFEE')
  const stock = merchandise[name] ?? 'coffee'
  return { name, stock }
}
