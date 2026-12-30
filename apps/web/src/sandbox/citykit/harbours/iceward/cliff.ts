import type { V } from '../../../vessel/geometry'
import type { Yard } from '../../../urban/admiralty/works'
import { capstone, fracture, weather } from '../../summits/glacierRock'
import { basalt } from '../../summits/section'
import { type Book, interval } from '../plan'

// Each step describes the outside of an excavated bench up to its next
// setback. Retreats in the survey are real: a road behind an upper ledge
// must see daylight and a mast above a lower one must have clearance.
type Bench = [left: number, right: number, back: number, front: number, crown: number]
type Outcrop = [name: string, toe: number, ...benches: Bench[]]

const scarps: Outcrop[] = [
  ['cable head', -946,
    [-234, 169, -2690, -2063, -153], [-217, 151, -2660, -2097, 74],
    [-198, 95, -2580, -2186, 177]],
  ['old cut', -947,
    [-223, -89, -2286, -1770, -248], [-208, -117, -2241, -1870, -68]],
  ['return bearing', -948,
    [460, 663, -2762, -2307, -388], [472, 644, -2713, -2335, -269]],
  ['intake bank', -949,
    [1030, 1711, -3180, -1630, -226], [1057, 1683, -3133, -1681, 236],
    [1088, 1616, -3030, -1857, 428], [1167, 1472, -2950, -2041, 547]],
  ['water gate', -950,
    [1074, 1286, -1053, -737, -410], [1091, 1262, -1033, -758, -294]],
  ['spillway', -951,
    [1468, 1650, -1547, -1221, -356], [1487, 1631, -1524, -1260, -226]],
  ['watershed', -952,
    [1648, 2800, -3568, -2518, -122], [1674, 2750, -3540, -2540, 343],
    [1702, 2609, -3433, -2678, 531], [1760, 2422, -3376, -2748, 688]],
  ['near abutment', -953,
    [1670, 1855, -2590, -1910, -304], [1687, 1839, -2541, -1958, -159]],
  ['far abutment', -954,
    [2456, 2774, -2657, -1728, -208], [2490, 2751, -2583, -1831, 114],
    [2533, 2703, -2500, -1932, 287]],
  ['freight toe', -955,
    [1876, 2370, -917, -552, -485], [1901, 2332, -862, -597, -253]],
  ['boiler ledge', -945,
    [2822, 3714, -3049, -1923, -143], [2844, 3659, -3006, -1961, 91],
    [2915, 3562, -2958, -2164, 293], [3073, 3447, -2840, -2272, 428]],
  ['east moraine', -956,
    [3668, 3977, -2577, -1370, -231], [3692, 3953, -2523, -1422, 98],
    [3734, 3910, -2433, -1902, 197]],
  ['outfall', -957,
    [3301, 3573, -1583, -1154, -412], [3321, 3551, -1558, -1171, -204]],
]

export function cliffs(book: Book) {
  scarps.forEach(([name, base, ...rows], i) => {
    const boxes = rows.map(([l,r,a,c,top], j) =>
      interval(l,r,a,c,j ? rows[j-1][4] : base,top))
    book('Frost '+name,boxes,d => bed(d,base,rows,17*i+9))
  })
}

// A fracture continues into successive shelves with a slight change of
// strike. The ledge between courses collects wind-packed snow. Keeping the
// radial samples in order makes the cap and every return meet edge to edge.
function bed(d: Yard, base: number, rows: Bench[], key: number) {
  const width = rows[0][1]-rows[0][0], depth = rows[0][3]-rows[0][2]
  const count = Math.min(29, Math.ceil((width+depth)/135)+5)
  const n = 4 * (d.fine ? count+5 : d.mid ? count : Math.max(7,Math.ceil(count*.62)))
  const rays = Array.from({ length:n }, (_,i) => {
    const a = i*2*Math.PI/n, x = Math.sin(a), z = Math.cos(a)
    const scale = Math.max(Math.abs(x),Math.abs(z),(Math.abs(x)+Math.abs(z))/1.69)
    return { x:x/scale, z:z/scale, a }
  })
  const rings: V[][] = []
  const section = ([l,r,b,f]: Bench, y: number, spread: number, scale=1) => {
    const radius = Math.min(64, (r-l)*.14, (f-b)*.14)
    rings.push(rays.map(({x,z,a}):V => {
      const vein = Math.sin(7*a+.00073*y+key)+.42*Math.sin(13*a+.0018*y-key)
      const crack = Math.cos(17*a-.0032*y+key)+.54*Math.cos(23*a+.0076*y)
      const retreat = radius*(.587+.16*vein+.114*crack)
      const drift = spread*(.52+.17*vein+.113*crack)
      return [(l+r)/2+scale*x*((r-l)/2-retreat),y-drift,(b+f)/2+scale*z*((f-b)/2-retreat)]
    }))
  }
  for (const row of rows) {
    const rise = row[4]-base
    const courses = Math.max(2, Math.round(rise/(d.mid ? 78 : 134)))
    for (let k=0;k<courses;k++)
      section(row,base+rise*k/courses,k===0 ? 0 : Math.min(43,rise*.45/courses))
    section(row,row[4],Math.min(19,rise*.13))
    base = row[4]
  }
  const cap = rows[rows.length-1]
  section(cap,base,8,.79)
  section(cap,base,5,.46)
  const summit: V = [(cap[0]+cap[1])/2,base,(cap[2]+cap[3])/2]
  const heel: V = [(rows[0][0]+rows[0][1])/2,rings[0][0][1],(rows[0][2]+rows[0][3])/2]
  weather(rays.map((_,i)=>rings.map(level=>level[i])),true)
  for (let i=0;i<n;i++) {
    const j=(i+1)%n
    d.t.face([heel,rings[0][j],rings[0][i]],basalt,[0,-1,0])
    for(let k=1;k<rings.length;k++) {
      const a=rings[k-1],b=rings[k]
      fracture(d,a[i],a[j],b[j],b[i],key+13*i+31*k)
    }
    const top=rings[rings.length-1]
    capstone(d,top[i],top[j],summit)
  }
}
