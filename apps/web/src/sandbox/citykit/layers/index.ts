import type { PortTheme } from '../../berths/reserve'
import type { Ward } from '../../urban/chart'
import type { Piece, Seat } from '../../urban/fittings'
import type { Footprint } from '../../urban/pavement/survey'
import { mix, roofSurvey } from './roofs'
import { returns } from './returns'

type Ground = (p: Piece, x: number, z: number, turn: number) => boolean

// Each row is a job and the equipment that belongs alongside that job.
// For example the panel crew needs a stillage, never a road roller.
// The host can operate alone if its second berth has no room.
const jobs = {
  drying: ['return drying', 'daily-life-laundry-sling', 'street-furniture-letters-box'],
  wash: ['return wash', 'kiosk-scrubber-swap', 'construction-sump-pump'],
  fluid: ['service court glycol', 'suspended-utility-stay-siphon', 'construction-injection-pump'],
  lift: ['service court davit', 'construction-facade-stillage', 'construction-scissor-cradle'],
  ash: ['service court ash', 'construction-rubble-skip', 'construction-spreader-beam'],
  mail: ['service court drift', 'micro-transit-shore-rectifier'],
  bridge: ['service court bridge', 'construction-trench-shield', 'construction-sump-pump'],
  line: ['service court crosscut', 'micro-transit-shore-rectifier', 'construction-cable-payout'],
  fleet: ['pavilion FLEET WASH', 'construction-sump-pump', 'suspended-utility-stay-siphon'],
  tools: ['pavilion TOOL HIRE', 'construction-foundry-core-drill', 'construction-spreader-beam'],
  panel: ['construction-foundry-panel-setter', 'construction-facade-stillage'],
  raise: ['construction-foundry-mast-hoist', 'construction-spreader-beam'],
  paving: ['construction-laminate-paver', 'construction-twin-drum-roller'],
  core: ['construction-foundry-core-drill', 'construction-rubble-skip'],
  access: ['construction-scissor-cradle', 'construction-facade-stillage'],
  relay: ['suspended-utility-power-festoon', 'construction-cable-payout'],
  duct: ['suspended-utility-stay-siphon', 'construction-trench-shield'],
  feed: ['micro-transit-shore-rectifier', 'construction-cable-payout'],
  cable: ['construction-cable-payout', 'construction-trench-shield'],
} as const
type Task = keyof typeof jobs
type Work = {piece: Piece, extra: Piece[]}
type Layers = ReturnType<typeof serviceLayers>

export function serviceLayers(theme: PortTheme, entries: Map<string, Piece>) {
  returns(theme, entries)
  const stock = (job: Task): Work[] => {
    const [head,...rest] = jobs[job]
    const piece = entries.get(head)
    if (!piece?.floor) return []
    const extra = rest.map(id=>entries.get(id)).filter((p): p is Piece => !!p?.floor)
    return [{piece,extra}]
  }
  // Occupied homes get a janitorial return or an occasional lift repair.
  // Freight workshops need track maintenance even in cities with no
  // industrial district along the passenger approach.
  const weather: Task = theme === 'ice' ? 'fluid' : theme === 'badlands' ? 'wash' : 'drying'
  const works: Task[] = ['wash','fleet','tools','ash','lift','fluid','panel','raise','paving','core',
    'relay','duct','access','feed','cable',weather]
  const programs: Task[][] = [
    ['drying','drying','wash','lift','access',weather],
    ['drying','wash','tools','lift','fluid','access','panel',weather],
    [...works,'line','bridge','mail','drying'],
    [...works,'bridge','raise','paving','core'],
  ]
  return {
    seed: theme === 'ice' ? 0x548d : theme === 'alpine' ? 0x3481 : 0x53e9,
    programs: programs.map(list => list.flatMap(stock)),
    lookout: entries.get('pavilion OVERLOOK'),
    arbor: entries.get('garden-foundry-orchid-walk'),
    roof: roofSurvey(theme),
  }
}

export function roofCircuit(layers: Layers, ...args: Parameters<Layers['roof']>) {
  return layers.roof(...args)
}

// A covered walk spans the service alley rather than the main road.
// The balcony is the -X end of the assembly, stairs +X. Always place
// the balcony at the rim looking out, stairs down towards the shops.
function overlook(p:Piece, key:number, u:number, v:number, xmin:number, zmin:number, rim:number, ground:Ground, arbor?:Piece){
  const span=p.width*.5+p.clear[0],depth=p.depth*.5+Math.max(p.clear[1],p.clear[2])
  for(let i=0;i<8;i++){
    const side=(i+(key>>>9))&7
    const sx=side&1?1:-1,sz=side&2?1:-1,across=!!(side&4)
    const end=(across?v:u)-rim-span-.21
    const lo=(across?xmin:zmin)+depth+.67,hi=(across?u:v)-rim-depth-.23
    if(end-span<(across?zmin:xmin)||lo>hi)continue
    const t=across?(sz>0?1:3):(sx>0?2:0)
    for(const h of [hi,lo,(lo+hi)*.5]){
      if(!ground(p,sx*(across?h:end),sz*(across?end:h),t))continue
      // A sheltered approach to the foot of the flight. The rear of
      // the 1.72 m path faces the landing after a 440 mm drain gap.
      if(arbor?.floor && arbor.width*.5+arbor.clear[0]<=depth){
        const approach=end-span-.44-arbor.depth*.5-arbor.clear[1]
        if(approach-arbor.depth*.5-arbor.clear[2]>=(across?zmin:xmin))
          ground(arbor,sx*(across?h:approach),sz*(across?approach:h),(t+1)%4)
      }
      return
    }
  }
}

// Survey from each lease back towards the perimeter. Preserve both
// public walks, loading doors and a separate egress along the deck rim.
// "ground" applies the common physical keepouts last, including earlier
// street occupations and surveyed piers. Nothing else may push a seat.
export function layerSeats(
  layers: Layers, w: Ward, lots: Footprint[], shoulder: number, cross: number,
  seats: Seat[], ground: Ground,
) {
  const [,,u,v,,,,,,,use,packed]=w
  const role=use-4, tasks=layers.programs[role]
  if(!tasks?.length || !lots.length || u<32 || v<32) return
  const key=mix((packed>>>2)^layers.seed)
  const publicDeck=(key&15)===12 && (role===1 || role===2)
  if (!publicDeck && (key&15) >= (role>=2 ? 10 : role===1 ? 4 : 3)) return
  const xmin=Math.max(16,cross+1.88),zmin=Math.max(16,shoulder+1.88),rim=6.48
  if (u-rim<xmin+3 || v-rim<zmin+3) return
  const prior=new Set<string>()
  for(const {piece,y} of seats)if(y===0){
    prior.add(piece.id)
    if(piece.stock)for(const id of piece.stock)prior.add(id)
  }
  const used=(p:Piece)=>prior.has(p.id)||p.stock?.some(id=>prior.has(id))
  if(publicDeck){
    const p=layers.lookout
    const q=layers.arbor
    if(p?.floor&&!used(p))overlook(p,key,u,v,xmin,zmin,rim,ground,q&&!used(q)?q:undefined)
    return
  }
  const first=(key>>>8)%tasks.length, start=(key>>>16)%lots.length
  let attempts=0
  for(let i=0;i<Math.min(3,tasks.length);i++){
    const {piece:p,extra}=tasks[(i+first)%tasks.length]
    if(used(p))continue
    const half=p.width*.5+p.clear[0],back=p.depth*.5+p.clear[1],front=p.depth*.5+p.clear[2]
    for(let n=0;n<Math.min(lots.length,8);n++){
      const {x,z,u:a,v:b}=lots[(n+start)%lots.length]
      const sx=x<0?-1:1, sz=z<0?-1:1
      if(x===0||z===0)continue
      for(let pass=0;pass<2;pass++){
        const across=!!((key>>>4^pass)&1)
        const low=across?zmin:xmin, near=across?xmin:zmin
        const high=(across?v:u)-rim,far=(across?u:v)-rim
        const t=Math.abs(across?z:x), r=Math.abs(across?x:z)
        const along=across?b:a,depth=across?a:b
        const turn=across?(sx<0?1:3):(sz<0?0:2)
        const put=(obj:Piece,h:number,d:number)=>ground(obj,sx*(across?d:h),sz*(across?h:d),turn)
        if(high-low<half*2||far-near<back+front)continue
        for(let bay=0;bay<3;bay++){
          // Rear aligned with the lease, then its outer return, then
          // the gap towards the other lease. Keep a straight 2 m exit.
          const h=bay===0?t:t+(bay===1?1:-1)*(along+half+.84)
          const d=bay===0?r+depth+front+2.01:Math.min(r+depth-back,far-back)
          if(h-half<low||h+half>high||d-front<near||d+back>far)continue
          if(++attempts>42)return
          if(!put(p,h,d))continue
          for(let k=0;k<extra.length;k++){
            const q=extra[(k+(key>>>11))%extra.length]
            if(used(q)||d-q.depth/2-q.clear[2]<near||d+q.depth/2+q.clear[1]>far)continue
            const side=q.width/2+q.clear[0]
            for(const hand of [-1,1]){
              const after=h+hand*(half+side+.73)
              if(after-side>=low&&after+side<=high&&put(q,after,d))return
            }
          }
          return
        }
      }
    }
  }
}
