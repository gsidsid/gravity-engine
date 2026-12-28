import { type District, code } from '../../urban/citadels/shop'
import { tile } from '../../port/kit'
import { sides, copper, steel, charcoal, iron, zinc, folded } from '../crown/shop'
import { type Yard, bench, seat, guard, lock, slot, traverse } from './bench'
import { lightwell } from './headworks'

// The original 13.33 m call sign sat behind a six-metre setback. Carry
// the same civic lettering on the vertical operating wall, ahead of its
// weather screen. Both shoulders of the landing can now see all of it.
function identifier(a: Yard) {
  const { block, site:b, lod, near }=a
  const x=-29,y=566.476
  block(b.frame,x,y,-6.774,38.662,18.617,13.379)
  block(iron,x,y,-.108,37.179,17.761,1.896)
  block(charcoal,x,y,.845,34.664,16.074,.952)
  if(lod)for(const s of sides) {
    block(b.trim,x+s*17.772,y,.843,1.224,16.269,1.101)
    if(near)for(const q of sides)block(steel,x+s*17.744,y+q*6.881,1.449,.807,.841,.395)
  }
  code(b,'CA',x,y,1.583,13.33,b.light)
}

// A split open mast straddles the wet plant risers and returns at three
// belt levels to the west face of the exchange. The gap in the middle
// carries the maintenance cradle all the way up to its head beam.
function mast(a: Yard) {
  const { site:b, block, near, lod, g }=a
  seat(a,b.frame,-149.286,474,-56.2,25.971,64.817,8.421)
  for (const z of [-76.4,-36]) {
    seat(a,b.line,-149.286,482.421,z,13.162,11.483,99.94)
    block(zinc,-155.831,531.88,z,2.231,97.115,4.339)
    for (const h of [489.026,527.613,569.324])
      block(b.rib,-140.177,h,z,22.359,5.432,8.961)
  }
  block(b.frame,-149.286,579.411,-56.2,16.383,8.833,56.736)
  block(steel,-149.286,583.798,-56.2,13.241,2.134,54.672)
  block(iron,-149.286,548.879,-56.2,13.541,4.84,33.285)
  block(b.trim,-149.286,554.698,-56.2,17.983,9.433,25.371)
  if(!lod)return
  for (const s of sides) {
    const z=-56.2+s*8.678
    g.pipe(charcoal,[-149.286,558.292,z],[-149.286,575.813,z],.617,near?14:8)
    const v=-56.2+s*20.2
    g.pipe(copper,[-157.112,482.087,v],[-157.112,578.068,v],1.813,near?16:9)
    if(near)for(let i=0;i<5;i++)
      block(b.rib,-156.219,495.181+18.582*i,v,6.772,1.948,5.335)
  }
  block(iron,-158.213,554.663,-56.2,1.671,6.179,21.517)
  for(let i=0;i<4;i++)block(zinc,-159.229,552.834+i*1.258,-56.2,.868,.493,19.129)
  if(near)slot(a,-149.286,501.041,-30.213,10.333,26.872)
}

// Three flood-control desks open onto a continuous balcony. The wider
// middle chamber sets the structural span. Its gangway is accessible
// from the western lock without penetrating the working face.
function rain(a: Yard) {
  const { site:b, block, near, lod }=a
  mast(a)
  const y=510.93
  block(b.frame,-28.168,509.462,-1.787,179.174,2.936,23.434)
  block(b.line,-28.168,509.134,9.718,180.477,2.316,1.779)
  for (const [x,w,h] of [[-72,33.652,28.81],[-22,53.538,37.64],[31,37.271,28.81]]) {
    // Independent mechanical base and observation room.
    block(iron,x,y+4.384,-7.961,w+.812,9.066,11.381)
    block(b.flank,x,y+h*.5+4.221,-6.713,w,h-9.392,13.116)
    lightwell(a,x,y+h*.5+4.869,-.155,w-5.47,h-15.273,3.791,tile.transit)
    block(b.frame,x,y+h-1.343,-4.267,w+2.413,3.817,17.928)
    if(lod)slot(a,x,y+5.179,-2.2185,w-7.737,4.384)
  }
  block(b.line,-104.257,529.43,-7.369,18.617,37.357,12.617)
  slot(a,-104.257,533.818,-1.013,13.298,21.562)
  lock(a,-104.257,y,-1.014)
  block(iron,-29,552.354,-3.194,179.241,4.841,19.116)
  for(const x of [-92.127,-51.378,7.816,54.711]) {
    block(b.frame,x,530.622,-5.063,3.764,39.654,15.637)
    if(lod)block(b.rib,x,533.614,2.793,2.672,34.093,2.344)
    if(near)block(zinc,x,529.765,3.987,.521,23.679,.527)
  }
  if(!lod)return
  traverse(a,-28.168,y,6.527,174.241,4.834)
  guard(a,-28.168,y,9.386,176.394)
  for(const x of [-115.824,59.62])guard(a,x,y,-1.16,19.966,true)
}

// Outboard heat recovery jackets wrap past the old corners. Both are
// seated on the tall shaft, below the beacon lid. Enclosed winter watch
// rooms have two distinct, sill-heated viewing slots at different levels.
function thermal(a: Yard) {
  const { block, site:b, lod, near }=a
  for (const s of sides) {
    const x=-29+s*93.617
    folded(a,x-17.303,x+17.303,[
      [-99.826,508.421,b.rib],[-99.826,577.112,b.shell],[-90.557,586.381,b.shell],
      [1.833,586.381,b.frame],[8.445,579.769,b.rib],[8.445,514.632,b.trim],[2.234,508.421,b.frame],
    ],b.shell)
    block(iron,x,544.947,8.338,24.763,51.327,3.561)
    block(b.rib,x,548.44,9.986,18.651,39.595,2.153)
    slot(a,x,534.887,11.159,14.898,8.187)
    slot(a,x,556.637,11.164,14.892,12.673)
    if(lod) {
      const u=x+s*17.489
      block(b.frame,u,548.446,-46.311,1.541,50.597,85.846)
      block(b.trim,u+s*.714,548.996,-26.211,1.498,48.412,6.227)
      for (const z of [-80,-61,-44,-12])
        block(b.rib,u+s*1.203,548.124,z,2.312,53.681,12.033)
      block(b.frame,x,586.548,-48.273,27.128,1.646,78.141)
      if(near)for(let j=0;j<6;j++)block(b.rib,x,587.633,-80.229+j*12.417,24.103,.854,10.333)
    }
  }
  block(b.frame,-29,532.921,-5.461,150.736,45.943,16.271)
  block(b.shell,-29,532.691,2.492,151.921,10.461,9.964)
  block(b.trim,-29,537.772,7.133,149.172,2.174,2.401)
  for(const x of [-67,9]) {
    lightwell(a,x,520.411,2.6745,64.019,8.701,5.193,tile.ribbon)
    lightwell(a,x,546.212,2.6745,58.882,7.298,4.636,tile.offices)
  }
  block(b.rib,-29,532.362,.971,5.661,45.115,14.283)
  block(b.shell,-29,553.983,-2.108,150.917,4.991,23.356)
  if(!lod)return
  for(const x of [-99,-34,-24,41])block(zinc,x,532.836,7.212,1.236,44.305,3.218)
  block(iron,-29,532.94,7.434,112.961,5.916,.887)
  if(near)for(const x of [-65.5,7.5])slot(a,x,532.991,7.941,33.21,3.748)
}

// Copper keeps the solar load off the pressure hull with an open double
// skin. Return plenums are accessible from behind the tall west screen.
// A continuous external visor hides the recessed operations floor.
function shade(a: Yard) {
  const { site:b, block, lod, near }=a
  const y=513.27
  block(iron,-29,y-2.107,-.66,193.466,4.214,25.231)
  block(b.shell,-108.742,542.368,-6.447,34.189,59.781,15.978)
  block(b.frame,-108.742,573.267,-7.581,36.02,4.364,21.941)
  slot(a,-108.742,540.437,1.587,28.576,45.295)
  block(b.frame,-15,532.673,-7.621,149.852,38.959,13.467)
  lightwell(a,-15,534.384,-.8875,134.23,23.753,4.332,tile.offices)
  block(b.line,-15,517.811,-1.918,148.991,7.721,10.073)
  for(const [u,h,d] of [[-15,548.842,25.753],[-15,523.068,22.632]]) {
    const z=-13.027+d*.5
    block(b.rib,u,h,z,153.028,3.537,d)
    block(b.trim,u,h-.541,z+d*.5-.177,152.549,1.599,1.353)
  }
  for(const x of [-82,-52,22,52]) {
    block(b.flank,x,533.735,9.461,3.153,41.377,4.761)
    if(lod)block(iron,x,533.163,11.918,1.639,39.271,1.413)
  }
  for(const z of [-91.381,-73.019,-54.657,-36.295]) {
    block(b.frame,-137.981,542.564,z,12.214,80.937,11.994)
    if(lod) {
      block(b.trim,-144.182,546.312,z,1.954,70.997,8.278)
      if(near)block(zinc,-145.164,546.413,z,1.269,64.253,2.065)
    }
  }
  block(b.rib,-139.933,585.191,-63.754,18.342,5.816,77.71)
  block(b.line,-141.211,579.667,-63.754,19.973,6.813,78.712)
  if(!lod)return
  block(charcoal,-15,534.368,2.424,138.711,1.46,6.119)
  block(b.frame,-15,540.687,2.431,132.213,.834,6.366)
  if(near)for(let j=0;j<9;j++)
    block(zinc,-77+j*15.5,535.697,4.816,.676,21.667,3.913)
}

export function watchDesk(b: District) {
  const a=bench(b)
  if (b.cold) thermal(a)
  else if (b.dry) shade(a)
  else rain(a)
  identifier(a)
}
