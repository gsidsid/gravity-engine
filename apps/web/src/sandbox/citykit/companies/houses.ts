// A mark is a set of printing plates. Coordinates use a common 100-unit
// cap square. The same outlines are used for the castings, small service
// badges and advertising glass. Counterspaces pass all the way through.
export type House = {
  name:string
  business:string
  code:string
  near:string
  far:string
  light:string
  accent:string
  plates:readonly [string,string]
  type:string
  display:string
  width:number
  tracking:number
  stem:number
}
export const houses: readonly House[]=[
  {
    name:'Marlowe', business:'Regenerative medicine and long-term care', code:'ML',
    near:'#171519', far:'#462f38', light:'#f3e5d2', accent:'#d59e92',
    // Two opposing leaves and a teardrop counter. Printers retain
    // the hairlines even on the small clinic seals.
    plates:[
      'M48 2 C12 11 0 36 6 59 C9 73 16 82 30 89 C12 70 9 50 20 34 C25 24 37 14 48 2 Z M52 98 C88 89 100 64 94 41 C91 27 84 18 70 11 C88 30 91 50 80 66 C75 76 63 86 52 98 Z',
      'M57 7 C25 31 11 63 42 90 C30 61 44 29 57 7 Z M43 93 C75 69 89 37 58 10 C70 39 56 71 43 93 Z',
    ],
    type:'serif',display:'Marlowe',width:1,tracking:5,stem:10
  },
  {
    name:'KERN', business:'Kern Heavy Industries, orbital fabrication and the works exchange', code:'KH',
    near:'#171918',far:'#3f3523',light:'#f7e7c6',accent:'#ffb136',
    // The flange of a steel section is cut away twice, once to take
    // the diagonal web, then to leave the K in the open joint.
    plates:[
      'M0 4 L28 4 L28 96 L0 96 Z M35 36 L67 4 L100 4 L53 51 L35 69 Z',
      'M38 76 L57 57 L96 96 L58 96 Z M68 52 L99 21 L99 52 Z',
    ],
    type:'industrial',display:'KERN',width:1.19,tracking:6,stem:26
  },
  {
    name:'ORSINI', business:'Night optics and fleet targeting instruments', code:'OR',
    near:'#181718',far:'#391c1d',light:'#efdbc2',accent:'#eb5642',
    // Split iris. The two halves exchange the thin and broad edge,
    // with the focal line left completely clear through the centre.
    plates:[
      'M1 45 C8 18 28 8 59 8 L99 8 L79 28 L59 28 C39 28 27 32 18 45 Z M99 55 C92 82 72 92 41 92 L1 92 L21 72 L41 72 C61 72 73 68 82 55 Z',
      'M27 45 L39 33 L73 33 L61 45 Z M27 67 L39 55 L73 55 L61 67 Z',
    ],
    type:'optic',display:'ORSINI',width:1.27,tracking:20,stem:17
  },
  {
    name:'Pelagos', business:'Deep sounding and autonomous orbit survey', code:'PG',
    near:'#06181d',far:'#194347',light:'#e2f2eb',accent:'#7ccabe',
    // Collimated beams, interrupted at the parallax baseline.
    plates:[
      'M0 10 L19 10 L52 43 L43 52 Z M48 57 L57 48 L100 91 L81 91 Z M40 62 L11 91 L0 91 L34 56 Z M60 38 L89 9 L100 9 L66 44 Z',
      'M0 30 L25 55 L0 80 L0 65 L10 55 L0 45 Z M100 70 L75 45 L100 20 L100 35 L90 45 L100 55 Z',
    ],
    type:'survey',display:'PELAGOS',width:1.33,tracking:14,stem:13
  },
  {
    name:'Strait Union', business:'High-orbit freight and customs transfer', code:'SU',
    near:'#221d2b',far:'#352d46',light:'#eee2ce',accent:'#ab99d7',
    plates:[
      'M4 11 L46 11 L46 29 L23 29 L23 71 L46 71 L46 89 L4 89 Z M54 11 L96 11 L96 89 L54 89 L54 71 L77 71 L77 29 L54 29 Z',
      'M30 41 L51 41 L51 33 L70 50 L51 67 L51 59 L30 59 Z',
    ],
    type:'cargo',display:'STRAIT UNION',width:.855,tracking:7,stem:17
  },
  {
    name:'Long Arc', business:'Orbital cartography and long-baseline observatories', code:'LA',
    near:'#0e1223',far:'#282641',light:'#e3dfd8',accent:'#adaee5',
    // A fiducial crosses both limbs of the observatory instrument.
    plates:[
      'M43 7 C-9 14 -9 86 43 93 L43 86 C4 80 4 20 43 14 Z M57 7 C109 14 109 86 57 93 L57 86 C96 80 96 20 57 14 Z M47 0 L53 0 L53 100 L47 100 Z',
      'M19 47 L38 47 L38 53 L19 53 Z M62 47 L81 47 L81 53 L62 53 Z M62 25 L74 25 L74 37 L62 37 Z',
    ],
    type:'precision',display:'LONG ARC',width:.999,tracking:24,stem:9
  },
  {
    name:'Solstice', business:'Heliospheric weather and solar inspection', code:'SO',
    near:'#1d1c1a',far:'#453421',light:'#f0eddb',accent:'#ff9c31',
    plates:[
      'M2 47 C6 -10 94 -10 98 47 L74 47 C71 20 29 20 26 47 Z M34 47 C36 28 64 28 66 47 Z',
      'M2 54 L98 54 L96 63 L4 63 Z M9 70 L91 70 L84 79 L16 79 Z M25 86 L75 86 L62 95 L38 95 Z',
    ],
    type:'solar',display:'SOLSTICE',width:1.05,tracking:7,stem:19
  },
  {
    name:'Linden', business:'Local diagnostic clinics and licensed dispensaries', code:'LD',
    near:'#0d2128',far:'#25434d',light:'#ebf4f0',accent:'#7cdae0',
    plates:[
      'M35 4 L65 4 L65 35 L96 35 L96 47 L53 47 L53 17 L47 17 L47 47 L4 47 L4 35 L35 35 Z',
      'M4 53 L47 53 L47 83 L53 83 L53 53 L96 53 L96 65 L65 65 L65 96 L35 96 L35 65 L4 65 Z',
    ],
    type:'care',display:'LINDEN',width:.94,tracking:19,stem:14
  },
]

export function house(id:number):House {
  return houses[id] ?? houses[0]
}
