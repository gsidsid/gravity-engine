import { Y, Z, type V } from '../../vessel/geometry'
import { asset, type CityAsset, type CityPlacement } from '../asset.ts'
import { bench } from '../market/craft.ts'
import { bell, rack } from './habitat/threshold.ts'
import { down, rear, type Bench } from './habitat/trim.ts'
import { rain } from './habitat/porch.ts'
import { pressure } from './habitat/hatch.ts'
import { grit } from './habitat/screen.ts'
import { pull, vane, reeds } from './habitat/chime.ts'
import { squeegee, rasp, broom } from './habitat/tools.ts'
import { ring, radiant, induction, draft } from './habitat/hob.ts'
import { whistle, boiler, saddle } from './habitat/pot.ts'
import { stove } from './habitat/galley.ts'
import { winter } from './habitat/lantern.ts'
import { lee } from './habitat/loggia.ts'
import { breakfast } from './habitat/oriel.ts'
import { barrel, flask, vat } from './habitat/press.ts'
import { safe, chest, crock, cellar } from './habitat/pantry.ts'
import { basket } from './habitat/cloth.ts'
import { dryer } from './habitat/gallery.ts'
import { swing } from './habitat/outrigger.ts'
import { lineDry } from './habitat/washday.ts'
import { carrier, rail, willow } from './habitat/pegs.ts'
import { steam, contact, ember } from './habitat/irons.ts'
import { trestle, buck, mangle, rest } from './habitat/tables.ts'
import { steamBank, tile, store } from './habitat/bank.ts'
import { dropLeaf, scriptor, tally, lamp, adder, pocket } from './habitat/desk.ts'
import { elbow, strip, harp } from './habitat/lamps.ts'
import { crank, reader, wheels } from './habitat/counter.ts'
import { change, capsule, purse } from './habitat/wages.ts'

type Piece = (b: Bench) => void

/** The socket schedule is shared by each climate. The actual products
 * connecting those sockets use different tools, stock and structures. */
function domestic(
  id: string,
  size: V,
  place: CityPlacement,
  alpine: Piece,
  ice: Piece,
  badlands: Piece,
) {
  return asset('daily-life', 'life-foundry-' + id, size, place, (w, t, d) => {
    const b = bench(w, t, d)
    if (t === 'ice') ice(b)
    else if (t === 'badlands') badlands(b)
    else alpine(b)
  })
}

export const habitat: CityAsset[] = [
  domestic(
    'tenement-door',
    [3.68, 1.78, 3.44],
    {
      mount: 'wall',
      use: 'Set the back against a residential service core with the threshold on the landing. Mount the chime to the left and the cleaning tools to the right. Leave the central approach and overhead vents open.',
      clearance: [0.21, 0, 1.38, 0.39],
      sockets: [
        { name: 'core', at: [0, 1.32, -0.89], normal: rear },
        { name: 'chime', at: bell, normal: Z },
        { name: 'tools', at: rack, normal: Z },
      ],
    },
    rain,
    pressure,
    grit,
  ),
  domestic(
    'door-chime',
    [0.32, 0.24, 0.46],
    {
      mount: 'wall',
      use: 'Fit the rear foot to the entrance chime pad at hand height. Leave room below for the pull and keep the weather guard clear above.',
      clearance: [0.056, 0, 0.28, 0.039],
      sockets: [{ name: 'foot', at: [0, 0.23, -0.12], normal: rear }],
    },
    pull,
    vane,
    reeds,
  ),
  domestic(
    'brush-rack',
    [0.7, 0.49, 1.4],
    {
      mount: 'wall',
      use: 'Fasten the middle cleat over a wet sill or drain. Keep the front open to lift the cleaning tools off their retainers.',
      clearance: [0.057, 0, 0.54, 0.187],
      sockets: [{ name: 'cleat', at: [0, 0.7, -0.245], normal: rear }],
    },
    squeegee,
    rasp,
    broom,
  ),
  domestic(
    'hotplate',
    [0.56, 0.49, 0.29],
    {
      use: 'Seat on a dry worktop facing the stove controls into the aisle. Rest the water pot centrally on the hot shoe and keep a hand space between the handle and wall.',
      clearance: [0.1, 0.061, 0.31, 0.59],
      sockets: [
        { name: 'sole', at: [0, 0, 0], normal: down },
        { name: 'pot', at: ring, normal: Y },
      ],
    },
    radiant,
    induction,
    draft,
  ),
  domestic(
    'water-pot',
    [0.42, 0.35, 0.42],
    {
      use: 'Set the kettle on the centre of the hotplate or a level heatproof mat. Draw it upwards before pouring toward +X.',
      clearance: [0.115, 0.038, 0.18, 0.29],
      sockets: [{ name: 'shoe', at: [0, 0, 0], normal: down }],
    },
    whistle,
    boiler,
    saddle,
  ),
  domestic(
    'kitchen-bay',
    [3.86, 2.18, 3.2],
    {
      mount: 'wall',
      use: 'Place the service spine against the apartment core at slab level. The preparation counter and suspended utensils face the deck. Allow for rising steam above the stove.',
      clearance: [0.31, 0, 1.04, 0.43],
      sockets: [
        { name: 'core', at: [0, 1.48, -1.09], normal: rear },
        { name: 'stove', at: stove, normal: Y },
      ],
    },
    breakfast,
    winter,
    lee,
  ),
  domestic(
    'pickle-press',
    [0.34, 0.34, 0.46],
    {
      use: 'Seat inside a ventilated pantry on a drip tray or sound shelf. Bring the crock forward before handling the follower or removing its weight.',
      clearance: [0.048, 0.027, 0.381, 0.041],
      sockets: [{ name: 'base', at: [0, 0, 0], normal: down }],
    },
    barrel,
    flask,
    vat,
  ),
  domestic(
    'vented-pantry',
    [1.26, 0.85, 1.96],
    {
      use: 'Place inside a sheltered kitchen. The shelf takes the pickle press with its keeper toward the aisle. Leave the lid and cool-air returns open.',
      clearance: [0.14, 0.137, 0.791, 0.24],
      sockets: [
        { name: 'foot', at: [0, 0, -0.165], normal: down },
        { name: 'cool-shelf', at: cellar, normal: Y },
      ],
    },
    safe,
    chest,
    crock,
  ),
  domestic(
    'airing-balcony',
    [4.34, 2.37, 3.52],
    {
      mount: 'wall',
      use: 'Bear the gallery on a slab edge with its rear cleat against the apartment spine. Keep the drying lines and vent galleries open. Seat the peg tray on the sheltered right rail.',
      clearance: [0.29, 0, 0.93, 0.41],
      sockets: [
        { name: 'cleat', at: [0, 1.48, -1.185], normal: rear },
        { name: 'peg-shelf', at: basket, normal: Y },
      ],
    },
    lineDry,
    dryer,
    swing,
  ),
  domestic(
    'peg-tray',
    [0.44, 0.32, 0.25],
    {
      use: 'Set on the right guard shelf of the airing balcony. Lift the spring clips or spare line from above.',
      clearance: [0.024, 0.03, 0.127, 0.155],
      sockets: [{ name: 'base', at: [0, 0, 0], normal: down }],
    },
    carrier,
    rail,
    willow,
  ),
  domestic(
    'clothes-iron',
    [0.39, 0.24, 0.32],
    {
      use: 'Park the broad sole on the separate insulated rest, with the toe to the left. Keep a hand space above the controls.',
      clearance: [0.033, 0.037, 0.15, 0.224],
      sockets: [{ name: 'sole', at: [0, 0, 0], normal: down }],
    },
    steam,
    contact,
    ember,
  ),
  domestic(
    'press-table',
    [1.68, 0.86, 1.08],
    {
      use: 'Freestanding laundry station. Keep the front and toe of the table clear and park a clothes iron on the right rest.',
      clearance: [0.262, 0.183, 0.862, 0.392],
      sockets: [
        { name: 'foot', at: [0, 0, 0], normal: down },
        { name: 'rest', at: rest, normal: Y },
      ],
    },
    trestle,
    buck,
    mangle,
  ),
  domestic(
    'heat-bank',
    [1.54, 0.57, 1.16],
    {
      mount: 'wall',
      use: 'Attach the cold rear spine to a dry masonry return. Keep the bleed key and warm face clear of damp cloth, timber and stored materials.',
      clearance: [0.243, 0, 0.812, 0.401],
      sockets: [{ name: 'spine', at: [0, 0.544, -0.285], normal: rear }],
    },
    steamBank,
    tile,
    store,
  ),
  domestic(
    'ledger-desk',
    [1.86, 0.99, 1.47],
    {
      use: 'Work facing the paper rack with the lamp at the left hand, the reckoner in front and a shallow cash box at the right. Leave the entire central knee recess available.',
      clearance: [0.139, 0.092, 0.946, 0.176],
      sockets: [
        { name: 'rear-foot', at: [0, 0, -0.341], normal: down },
        { name: 'light', at: lamp, normal: Y },
        { name: 'register', at: adder, normal: Y },
        { name: 'cash', at: pocket, normal: Y },
      ],
    },
    dropLeaf,
    scriptor,
    tally,
  ),
  domestic(
    'ledger-lamp',
    [0.49, 0.43, 0.71],
    {
      use: 'Seat on the left end of the desk with a finger gap behind the cord. Leave the cone or reflector free to pivot above the writing area.',
      clearance: [0.049, 0.024, 0.19, 0.141],
      sockets: [{ name: 'base', at: [0, 0, 0], normal: down }],
    },
    elbow,
    strip,
    harp,
  ),
  domestic(
    'rent-reckoner',
    [0.47, 0.45, 0.38],
    {
      use: 'Place beside the wage tin, with a hand space in front of the register and sufficient clearance on the right to turn the handle.',
      clearance: [0.045, 0.021, 0.194, 0.099],
      sockets: [{ name: 'foot', at: [0, 0, 0], normal: down }],
    },
    crank,
    reader,
    wheels,
  ),
  domestic(
    'wage-tin',
    [0.41, 0.35, 0.27],
    {
      use: 'Keep the open cash container on the right-hand ledger pad. Leave the upper tray and spindle free for withdrawing the pay roll.',
      clearance: [0.042, 0.022, 0.184, 0.137],
      sockets: [{ name: 'sole', at: [0, 0, 0], normal: down }],
    },
    change,
    capsule,
    purse,
  ),
]
