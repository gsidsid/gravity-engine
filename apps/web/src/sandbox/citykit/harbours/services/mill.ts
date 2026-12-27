import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { X, Y, Z } from '../../../vessel/geometry'
import { intake, pad, screw, slab, weld } from '../../fabric/armour'
import { returnWall } from '../reveal'
import { amber, basalt, brass, inspection, nickel, oxide, riser, shade, walk } from './plant'
import { cradle } from './loads'

// Bellows sit between fixed clamp lines. The upper run has an armoured
// sleeve, the lower run has a separate drop leg for hot scale removal.
export function expansion(d: Yard, x: number, z: number, s: number, j: number) {
  const { box, mid, fine, t } = d
  if (!mid) return
  const n = fine ? 32 : 14
  const low = j % 2 === 0
  const y = low ? -471 : -395
  const r = low ? 16.43 : 13.57
  t.pipe(low ? weld : rib,[x,y,z-9.857],[x,y,z+9.857],r+1.374,n)
  for (const k of sides) {
    const b=z+7.531*k
    t.pipe(low ? oxide : brass,[x,y,b-1.269],[x,y,b+1.269],r+2.684,n)
    if (fine) {
      const a = z + 10.796*k
      t.pipe(nickel,[x,y,a-.557],[x,y,a+.557],r+.502,24)
    }
  }
  if (!low) {
    for (const k of [-1,0,1])
      t.pipe(j===3 ? amber : nickel,[x,y,z+3.047*k-.682],[x,y,z+3.047*k+.682],r+2.208,n)
    return
  }
  const side = returnWall(d,x,z,s < 0 ? -1 : 1)
  side.t.pipe(shade,[0,y,14.917],[0,y,24.512],9.587,n)
  side.t.band(oxide,[0,y,0],21.577,25.98,10.437,6.292,.857,fine ? 36 : 24,[Z,X,Y])
  side.t.pipe(weld,[0,y,23.274],[0,y,27.418],5.53,n)
  side.box(amber,0,y-2.211,27.823,3.119,12.553,2.673,.598)
  if (fine) for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    screw(side,8.327*Math.cos(a),y+8.327*Math.sin(a),25.98,.899)
  }
  t.pipe(rib,[x,-485.2,z],[x,-497.8,z],6.672,n)
  t.pipe(d.lip,[x,-495.51,z],[x,-500.743,z],7.937,n)
  box(shade,x,-501.661,z,10.82,4.151,10.453,1.296)
}

export function clamp(d: Yard, x: number, z: number, s: number) {
  const { box, fine }=d
  const a = x+s*17.28
  const side = returnWall(d,a,z,s < 0 ? -1 : 1)
  slab(side,[0,-429,13.278,44.328,3.13],-1.663,2.381,shade,.625,nickel)
  box(oxide,a+s*2.347,-427.824,z,1.652,26.811,8.963,.353)
  box(amber,a+s*3.234,-418.465,z,.771,5.261,6.798)
  if (fine) for (const k of sides) {
    side.t.pipe(rib,[0,-429+17.82*k,1.289],[0,-429+17.82*k,3.428],3.439,16)
    screw(side,0,-429+17.82*k,3.428,2.043)
  }
}

// Expansion sleeves and the access bridge serve the actual port on the
// vessel. The upper uptake returns through the keel behind a heat shield.
export function still(d: Yard, x: number, z: number) {
  const { box, mid, fine, t }=d
  const n=fine ? 24 : mid ? 14 : 8
  riser(d,x,z,-286.615,-198.703,7.019,rib)
  t.pipe(oxide,[x,-260.51,z],[x,-229.52,z],10.461,n)
  box(rib,x,-377.448,z+38.753,116.924,6.551,12.783,.642)
  for (const s of sides) {
    const u=x+s*40
    box(weld,u,-377.636,z+20.982,16.512,8.563,35.187,1.319)
    t.beam(d.spine,[u,-407.713,z+4.863],[u,-376.673,z+35.903],6.712,8.732,.689)
    box(d.service,u,-419.92,z,25.527,18.036,32.132,2.089)
    if (!mid) continue
    const a=u+7.15*s
    riser(d,a,z+9.461,-422.481,-193.1,4.311,nickel)
    for (const h of [-402.718,-347.321,-280.415,-224.321]) {
      box(shade,u,h,z,19.592,7.066,20.813,.807)
      t.pipe(brass,[a,h-2.966,z+9.461],[a,h+2.966,z+9.461],6.459,n)
      box(amber,u-1.73*s,h,z+10.763,10.163,2.81,1.294)
    }
    inspection(d,u,-377.348,z+45.1445,15.362)
    if (!fine) continue
    for(const k of sides)
      box(zinc,u+s*8.383,-311.414,z+4.752*k,1.948,198.503,2.193)
    // Twin rails and welded rungs descend to the lower actuator deck.
    const p=x+s*53.674
    for(const k of sides)
      box(nickel,p+1.896*k,-397.574,z+43.019,.579,58.841,.796)
    for(let j=0;j<16;j++)
      box(j%5 ? weld : amber,p,-423.271+j*3.364,z+43.093,4.191,.488,.823)
  }
  if (!mid) return
  walk(d,x,-373.917,z+43.916,105.931)
  for (const y of [-257.89,-232.54]) t.pipe(nickel,[x,y-1.493,z],[x,y+1.493,z],11.832,n)
  box(d.lip,x,-314,z+25.16,13,3.117,5.91)
  for (const s of sides) {
    const u=x+s*26.965
    t.pipe(brass,[u,-404.46,z+34.116],[u,-404.46,z+3.479],3.285,n)
    t.pipe(oxide,[u,-426.614,z+34.116],[u,-404.46,z+34.116],3.224,n)
    box(d.spine,u,-404.357,z+34.116,10.189,11.473,10.278,1.474)
    t.pipe(weld,[u,-404.345,z+38.657],[u,-404.345,z+43.817],4.229,n)
    t.pipe(amber,[u,-404.345,z+43.361],[u,-404.345,z+44.927],2.791,8)
  }
}

// Racks carry the rectangular billets below the cut sheet. The inbound
// side holds open tube ends. Neither load floats above the pallet floor.
export function billets(d: Yard, x: number) {
  const { box, t, mid, fine } = d
  const a=x+13.583, z=-1302
  cradle(d,x-13.26,-347,z,65,d.lip)
  pad(d,a,z,21.374,71.671,-347.826,-344.538,1.757,shade,.292)
  for (let j=0;j<3;j++) {
    const y=-341.12+6.414*j
    for (let k=0;k<4;k++) {
      const u=a+(k-1.5)*4.71
      const b=z+((k+j)%3-1)*1.416
      box((k+j)%3 ? oxide : basalt,u,y,b,4.473,6.144,63.711,.396)
      if (mid) box((k===1 && j===0) ? amber : nickel,u,y,b+31.754,3.57,4.891,.634,.217)
    }
    for(const s of sides)
      box(rib,a,y-3.113,z+s*18.716,19.104,.831,6.332)
  }
  for (const s of sides) {
    const b=z+s*23.98
    for (const k of sides)
      box(weld,a+k*9.814,-334.624,b,1.226,23.716,2.747)
    box(amber,a,-324.683,b,21.117,1.762,2.846,.295)
    if (!mid) continue
    for (const k of sides) {
      const u=x+s*31.71,v=z+k*35.7
      box(rib,u,-336.12,v,9.184,27.028,9.71,1.185)
      box(oxide,u,-298.92,v,10.842,21.753,10.67,1.218)
      t.pipe(nickel,[u,-318.217,v],[u,-305.492,v],4.097,fine ? 18 : 9)
      t.pipe(amber,[u,-322.847,v],[u,-316.163,v],3.918,fine ? 18 : 9)
    }
    box(ink,x+s*31.567,-349.04,z,8.916,14.391,83.114,.746)
    box(weld,x+s*31.573,-355.89,z,9.998,6.184,81.338,.584)
    box(oxide,x+s*31.27,-351.868,z+41.842,7.131,8.233,3.911,.611)
    inspection(d,x+s*31.27,-351.868,z+43.7975,4.15)
  }
  if (!mid) return
  walk(d,x,-346.716,z+42.241,51.284)
  for (const b of [-1337,-1302,-1267])
    box(rib,x,-356.938,b,60.82,7.667,9.123,.987)
}

// Opposed guide wheels sit on the long top chord. Their heatshields
// face the foundry and the smaller gear cover faces the outside.
export function bogie(d: Yard, x: number, s: number) {
  const { box,t,mid,fine }=d
  const u=x+s*13.385
  const side=returnWall(d,u,-1314,s < 0 ? -1 : 1)
  box(ink,u,-278.613,-1314,5.59,17.938,430.811,1.313)
  box(nickel,u+s*2.784,-278.231,-1314,1.891,3.197,423.663)
  if (!mid) return
  for(const z of [-1343,-1270]){
    const a=(1314+z)*-s
    slab(side,[a,-279.434,51.797,33.516,6.417],-3.494,4.136,d.service,1.813,weld)
    for (const k of sides) {
      const v=a+k*13.091
      side.t.pipe(rib,[v,-278.47,1.631],[v,-278.47,6.434],10.57,fine ? 28 : 12)
      side.t.pipe(oxide,[v,-278.47,6.128],[v,-278.47,7.249],7.839,fine ? 24 : 10)
      side.t.pipe(zinc,[v,-278.47,6.838],[v,-278.47,8.061],4.182,8)
      if(fine) for(let j=0;j<6;j++) {
        const angle=j*Math.PI/3
        screw(side,v+6.186*Math.cos(angle),-278.47+6.186*Math.sin(angle),7.249,.842)
      }
    }
    box(shade,x,-302.679,z,28.97,7.433,26.769,1.314)
    box(amber,x,-306.367,z,24.767,1.578,9.324)
  }
  for (const z of [-1501,-1432,-1188,-1120]) {
    const a=(1314+z)*-s
    slab(side,[a,-285.93,19.636,32.817,3.028],-1.765,3.873,weld,.941,d.lip)
    intake(side,a,-286.61,3.873,14.16,18.827,8)
  }
}
