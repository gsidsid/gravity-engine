import type { Plan } from './inlay'
export type Optic = 'edge' | 'caution' | 'clear'

// One drawing controls which holes are machined in the deck, which
// hardware is installed and where it illuminates the surrounding surface.
// Pitch is in metres and the chase controller is measured in cycles / 3.
type Row = {
  first: Plan
  pitch: Plan
  count: number
  optic: Optic
  drive: number
  phase?: number
  perStand?: boolean
}
export type Socket = { x: number; z: number; optic: Optic; mode: number }
export const centres = [-38, 0, 38]
export const leadEnd = (id: number) => (id === 3 ? 81 : 69)
const short: Row[] = [
  { first: [16.39, -3.6], pitch: [0, -7.3], count: 2, optic: 'caution', drive: 2, perStand: true },
  {
    first: [16.39, 3.6],
    pitch: [0, 7.3],
    count: 2,
    optic: 'edge',
    drive: 3,
    phase: 0.135,
    perStand: true,
  },
  { first: [9.73, -29.58], pitch: [13.68, 0], count: 4, optic: 'caution', drive: 0 },
]
const lead = (id: number): Row => ({
  first: [13.75, 27],
  pitch: [0, (leadEnd(id) - 28) / 3],
  count: 4,
  optic: 'edge',
  drive: 3,
  phase: 0.059,
  perStand: true,
})
const lift: Row[] = [
  { first: [74, -8], pitch: [0, -14], count: 4, optic: 'caution', drive: 0 },
  { first: [74, 8], pitch: [0, 14], count: 4, optic: 'clear', drive: 0 },
  { first: [8, -73], pitch: [14, 0], count: 4, optic: 'caution', drive: 0 },
  { first: [8, 73], pitch: [14, 0], count: 4, optic: 'edge', drive: 0 },
  { first: [21, 82], pitch: [0, 10], count: 6, optic: 'edge', drive: 3, phase: 0.045 },
]

export function guidance(id: number) {
  const sockets: Socket[] = []
  const rows = id === 2 ? lift : [...short, lead(id)]
  for (const { first, pitch, count, optic, drive, phase = 0, perStand } of rows) {
    for (const centre of perStand ? centres : [0]) {
      for (let j = 0; j < count; j++)
        for (const side of [-1, 1]) {
          sockets.push({
            x: centre + side * (first[0] + pitch[0] * j),
            z: first[1] + pitch[1] * j,
            optic,
            mode: drive + j * phase,
          })
        }
    }
  }
  return sockets
}

// The white atlas cell can carry the fixture photometry index in its
// horizontal coordinate. Survey plates and the cove use separate codes.
export const opticUV: Record<Optic, number> = { edge: 0.117, caution: 0.13, clear: 0.143 }
export const coveUV = 0.105

const fixed = (x: number) => x.toFixed(6)
const uv = ([x, z]: Plan) => 'vec2(' + fixed(x) + ',' + fixed(z) + ')'
const tint = {
  edge: 'vec3(.212,.724,.973)',
  caution: 'vec3(.928,.458,.174)',
  clear: 'vec3(.983,.842,.696)',
}
// Resolve the closest fitting in each bar, not all 156 sources for every
// fragment. The glow falls to zero well inside the adjacent fixture's
// footprint. The pulse phase matches the existing signal pass.
function spill(row: Row, step = uv(row.pitch)) {
  const { first, count, drive, phase = 0, optic, perStand } = row
  const mode =
    drive === 3
      ? '(.72+1.02*pow(max(0.,cos(station*' + fixed(phase * 6 * Math.PI) + '+portTime*9.)),9.))'
      : drive === 2
        ? '(.89+.145*cos(portTime*3.))'
        : '1.'
  return `
    {
      vec2 bank=${perStand ? 'standAxis' : 'deckAxis'}-${uv(first)};
      vec2 stride=${step};
      float station=clamp(round(dot(bank,stride)/dot(stride,stride)),0.,${fixed(count - 1)});
      vec2 delta=bank-stride*station;
      float d2=dot(delta,delta);
      if(d2<20.){
        float pool=.113/(.592+.593*d2)+.44/(1.+10.*d2);
        float pulse=mix(1.,${mode},smoothstep(.776,1.982,d2));
        lightPool+=${tint[optic]}*pulse*pool*(1.-smoothstep(7.,20.,d2));
      }
    }
  `
}

export const guidanceSpill = `
  if(vDiffuseUV.x>.159 && vDiffuseUV.x<.225){
    float deckID=round((vDiffuseUV.x-.15)*50.);
    vec2 deckAxis=vec2(abs(componentP.x),componentP.z);
    vec2 standAxis=vec2(abs(deckAxis.x-38.*min(1.,round(deckAxis.x/38.))),deckAxis.y);
    vec3 lightPool=vec3(0.);
    if(deckID==2.){
      ${lift.map((row) => spill(row)).join('')}
    } else {
      ${short.map((row) => spill(row)).join('')}
      ${spill(lead(1), '(deckID==1.?' + uv(lead(1).pitch) + ':' + uv(lead(3).pitch) + ')')}
    }
    color.rgb+=lightPool*(.226+1.34*dusk)*(.73+.294*salt);
  } else if(vDiffuseUV.x>.098 && vDiffuseUV.x<.154) {
    // The sidewall and flush shoulder inherit the same pool right through
    // the installation cut. The rail's datum is 2.29 m from its outer lip.
    bool cove=vDiffuseUV.x<.111;
    vec2 local=componentP.xz+vec2(0.,cove?2.29:0.);
    float d2=dot(local,local);
    vec3 radiance=vDiffuseUV.x<.124?${tint.edge}:vDiffuseUV.x<.137?${tint.caution}:${tint.clear};
    float pool=.113/(.592+.593*d2)+.44/(1.+10.*d2);
    float wall=process==24.||process==28.?1.:.41+.236*salt;
    color.rgb+=radiance*pool*wall*(.226+1.34*dusk)*(.73+.294*salt)*(1.-smoothstep(7.,20.,d2));
  }
`
