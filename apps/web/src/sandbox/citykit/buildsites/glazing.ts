import { metal } from '../../port/metalwork'
import { type Axes, type Coating, type V } from '../../vessel/geometry'
import { bone, bronze, chalk, coal, hazard, iron, prism, sides, zinc, type Yard } from './yard'

const timber = metal.grit(0x856446)
const filter = metal.grate(0x524d41)
const wax = metal.ceramic(0xa7afa9)

// The cassette on the crane has a 10.2 m span, 7.2 m storey and a
// 573 mm sealed unit. Use its exact frame pitch here. In the A-rack the
// long edge follows Z and the little end clamps point up the incline.
function cassette(q: Yard, x: number, y: number, z: number, s: number) {
  const { t, post, lod, fine, ice, dust } = q
  const k = Math.SQRT1_2
  const axes: Axes = [[0,0,-s],[-s*k,k,0],[s*k,k,0]]
  const at = (u: number, h: number, n: number): V => [
    x+s*(3.05+k*(n-h)), y+3.482+k*(h+n), z-s*u,
  ]
  const box = (m: Coating,u: number,h: number,n: number,w: number,r: number,d: number) =>
    t.box(m,at(u,h,n),[w,r,d],0,axes)
  box(ice && s < 0 ? wax : prism,0,0,.46,10.2,7.2,.573)
  box(iron,0,0,.465,.228,7.184,.686)
  for (const e of sides) {
    box(post,e*5.1,0,.5,.37,7.28,.78)
    box(zinc,0,e*3.37,.493,10.17,.426,.93)
    box(hazard,e*3.876,3.35,.512,.41,.88,1.134)
    if (lod) {
      box(q.coat,e*3.83,-3.587,.344,.74,.409,1.33)
      box(coal,e*3.83,-3.25,.994,.512,.48,.194)
      box(hazard,e*3.83,-3.19,1.09,.231,.333,.064)
      box(q.coat,e*3.82,.021,.759,.169,6.25,.067)
      if (fine) {
        box(zinc,e*3.82,-1.37,.823,.338,.477,.091)
        box(iron,e*3.82,-1.358,.876,.187,.162,.039)
        for (const i of [-1,0,1])
          box(zinc,e*5.12,2.37*i,.896,.168,.294,.071)
      }
    }
  }
  if (dust && s > 0) {
    // Fine screen unrolls over the sunny bank only.
    box(filter,0,1.667,.819,9.84,2.863,.15)
    box(q.coat,0,.277,.901,9.94,.232,.204)
    if (lod) for (const h of [.89,1.67,2.45]) box(iron,0,h,.884,9.57,.073,.084)
  } else if (ice && s < 0) {
    for (const u of [-2.73,2.73]) box(q.coat,u,0,.772,.482,6.514,.091)
    if (lod) for (const e of sides)
      box(coal,e*2.73,-2.45,.826,.717,.623,.104)
  } else if (lod) {
    // The Alpine water break is fixed to the *outside* of the lower rail.
    box(iron,0,-3.32,.97,6.37,.185,.193)
    if (fine) for (const j of [-2,-1,0,1,2]) box(zinc,j*1.27,-3.32,1.077,.14,.18,.11)
  }
}

function rack(q: Yard, y: number) {
  const { box, rod, lod, fine, coat, post } = q
  const x = 12.48, z = -6.72
  for (const e of sides) {
    const a = x+e*4.18, b = z+e*3.82
    box(iron,a,y+.078,-5.1,.78,.156,31.6)
    box(zinc,a,y+.177,-5.1,.312,.116,31.34)
    for (const j of sides) {
      const p = z+j*3.82
      box(coat,a,y+.369,p,1.382,.417,2.227,lod ? .081 : 0)
      box(hazard,a,y+.239,-5.1+j*15.12,.81,.357,1.07)
      if (lod) {
        box(iron,a+e*.672,y+.377,p,.207,.294,1.34)
        box(chalk,a+e*.782,y+.381,p,.066,.138,.883)
      }
    }
    box(post,x,y+.658,b,13.54,.35,.732)
    for (const s of sides)
      rod(coat,[x+5.89*s,y+.642,b],[x+.21*s,y+6.322,b],.368,.437)
    box(iron,x,y+6.303,b,1.258,.491,.688)
    cassette(q,x,y,z,e)
  }
  box(post,x,y+6.444,z,.61,.411,10.97)
  box(coal,x,y+.716,z,.739,.423,10.48)
  if (!lod) return
  // Open truss below the crown and an exposed carriage brake.
  for (const e of sides) {
    rod(zinc,[x,y+.71,z+e*3.8],[x,y+6.29,z-e*3.8],.149,e < 0 ? .164 : .177)
    box(hazard,x,y+6.474,z+e*5.291,.849,.486,.415)
    if (fine) for (const s of sides)
      box(post,x+e*3.68,y+.133,z+s*3.82,.401,.158,.94)
  }
  box(coat,x,y+.787,z+4.66,2.306,1.236,1.17,.14)
  box(iron,x,y+.936,z+5.222,1.86,.638,.144)
  box(chalk,x-.46,y+1.028,z+5.307,.715,.078,.079)
  if (fine) for (const e of sides)
    q.t.pipe(zinc,[x+.584,y+.936+e*.147,z+5.265],[x+.584,y+.936+e*.147,z+5.384],.081,10)
}

// Two still horizontal cassettes on timber cribbing. Cut the covers
// back at the four pick points. Keep the through aisle between the two
// machines open for the installation cradle and its hanging wires.
function crib(q: Yard, y: number) {
  const { box, lod, fine } = q
  const x = -9.72, z = 3.07
  for (const e of sides) box(timber,x+e*3.72,y+.143,z,.739,.286,8.92)
  for (let j=0; j<2; j++) {
    const h = y+.54+j*.813
    box(j ? prism : q.coat,x,h,z,10.2,.573,7.2)
    for (const s of sides) {
      box(iron,x+s*5.1,h,z,.37,.78,7.28)
      box(zinc,x,h,z+s*3.37,10.17,.706,.426)
      if (j) box(timber,x+s*3.716,h-.414,z,.448,.302,8.258)
    }
  }
  box(q.post,x,y+1.358,z,.228,.686,7.184)
  for (const e of sides) {
    box(hazard,x+e*3.876,y+1.59,z,.267,.234,7.76)
    if (lod) for (const side of sides) {
      const a = x+e*3.876, p = z+side*3.76
      box(coal,a,y+1.09,p,.551,1.231,.582)
      if (fine) box(hazard,a,y+1.134,p+side*.285,.172,.82,.063)
    }
  }
}

// The 11.6 m gap in the side screen is opposite the suspended cassette.
function edge(q: Yard, y: number) {
  const { box, lod, fine, ice, dust } = q
  const h = ice ? 3.64 : dust ? 2.67 : 1.91
  for (const e of sides) {
    const z = -6+e*11.84
    const finish = ice ? bone : dust ? bronze : q.coat
    box(iron,25.09,y+.212,z,.717,.424,11.96)
    box(finish,25.1,y+.41+h*.5,z,.258,h,11.83)
    box(q.post,25.12,y+.416+h,z,.527,.23,12.07)
    box(hazard,25.269,y+.4+h*.71,z,.153,.241,11.712)
    for (const j of [-1,0,1]) {
      const p = z+5.76*j
      box(q.post,25.067,y+h*.5+.34,p,.478,h+.604,.416)
      if (j === -e) {
        box(coal,25.083,y+.93+h,p,.622,.887,.62)
        box(chalk,25.08,y+1.38+h,p,.496,.279,.509)
      }
      if (lod) q.rod(zinc,[25.04,y+h*.765,p],[23.3,y+.188,p],.138)
      if (lod) box(iron,23.34,y+.122,p,.692,.244,.513)
      if (fine && j) box(zinc,25.354,y+.86,p,.187,.733,.213)
    }
  }
}

export function glazing(q: Yard) {
  const y = 144.4
  const work = () => {
    rack(q,y)
    crib(q,y)
    edge(q,y)
    if (!q.lod) return
    // Interrupted registration strips leave the passage to the hoist.
    for (const e of sides) {
      q.box(bone,12.48+e*7.742,y+.012,-5.1,.162,.024,31.37)
      for (let i=0;i<5;i++)
        q.box(i === 4 ? hazard : bone,12.48+e*(1.81+i*.995),y+.014,11.44,.59,.028,1.17)
    }
  }
  if (q.ice) q.g.heatedFloor(work)
  else work()
}
