import { perimeter, type Perimeter } from '../simulation/perimeter.ts'
import type { RoadPlan } from '../simulation/roadPlan.ts'
import { decodeSite, supplyPerimeter, urbanStructures, type SitePlan } from '../simulation/sites.ts'
import { advance } from './slices.ts'

type Drawing = { site: SitePlan; blocks: string; perimeter?: Perimeter }
// A chart replacement can overlap the same city's outgoing survey.
// Share only a live drawing from the very same flight packet. Holding the
// flight's latest observation must not pin a retired city's JS arrays.
const drawings = new WeakMap<RoadPlan,WeakRef<Drawing>>()
export function paving(plan: RoadPlan): Drawing | undefined {
  if (!plan.site || !plan.terrain) return
  const live = drawings.get(plan)?.deref()
  if (live) return live
  return remember(plan,prepare(plan.site))
}

function remember(plan: RoadPlan, drawing: Drawing) {
  if (drawing.perimeter) supplyPerimeter(drawing.site,drawing.perimeter)
  if (typeof WeakRef !== 'undefined') drawings.set(plan,new WeakRef(drawing))
  return drawing
}

function prepare(source:string): Drawing {
  const site = decodeSite(source), city = site.capital
  let blocks = site, packed: Perimeter | undefined
  if (city) {
    // Tiny sites need no separate buffer. Keep a JSON path for sparse,
    // outlying or older regions that do not fit the dense perimeter grid.
    if (city.wards.length >= 1024) {
      const estimate = city.wards.length + city.walks.length + (city.galleries?.length??0) + (site.urban?.length??0) + 4096
      packed = perimeter(urbanStructures(site,true),estimate)
    }
    if (packed) {
      blocks = { ...site, capital:undefined }
    } else {
      blocks = { ...site, capital:{ ...city, houses:[], frontage:[], bearings:[], vaults:[], plinths:[],
        wards:city.wards.map(([x,z,u,v,y,d,c,s,,,use,seed]) => [x,z,u,v,y,d,c,s,0,0,use,seed]) } }
    }
  }
  return { site, blocks:JSON.stringify(blocks), perimeter:packed }
}

// Sending a capital as 100,000 individually cloned arrays can itself cost
// a frame. The same worker that validates the exact flight site packs its
// fixed-width records losslessly. Keep optional and irregular fields intact.
type Table = { target:number[][]; width:number; count:number }
type Packet = { drawing:Drawing; tables:Table[]; values:Float64Array; frontage?:Uint32Array }
export type PavingJob = { kind:'paving'; site:string; port:MessagePort }

export function sendPaving({ site, port }: PavingJob) {
  try {
    const drawing = prepare(site), plan = drawing.site, city = plan.capital
    const tables: Table[] = []
    let length = 0
    function rows(target?:number[][]) {
      if (!target?.length) return
      const width = target[0].length, count = target.length
      length += width*count
      tables.push({target,width,count})
    }
    rows(plan.urban); rows(plan.stationBoxes); rows(plan.stationLots); rows(plan.terraces_out)
    if (city) {
      rows(city.wards); rows(city.houses); rows(city.walks); rows(city.galleries)
      rows(city.bearings); rows(city.vaults); rows(city.plinths)
      for (const line of city.motorways??[]) rows(line)
    }
    const values = new Float64Array(length)
    let at = 0
    for (const {target,width} of tables) {
      for (const row of target) { values.set(row,at); at += width }
      // Structured clone preserves the shared array reference between
      // the validated plan and this table, irrespective of optional fields.
      target.length = 0
    }
    const packet: Packet = { drawing,tables,values }
    const transfer: ArrayBuffer[] = [values.buffer]
    if (drawing.perimeter) transfer.push(drawing.perimeter.boxes.buffer as ArrayBuffer)
    if (city?.frontage?.length) {
      // fitsFrontage has already validated each 29-bit packed address.
      const frontage = Uint32Array.from(city.frontage)
      packet.frontage = frontage
      transfer.push(frontage.buffer)
      city.frontage.length = 0
    }
    port.postMessage(packet,transfer)
  } catch (error) {
    port.postMessage({ error:String(error) })
  } finally {
    port.close()
  }
}

function* unpack({drawing,tables,values,frontage}:Packet) {
  let at = 0, remaining = 512
  for (const {target,width,count} of tables) {
    target.length = count
    for (let i=0;i<count;i++) {
      const row = new Array<number>(width)
      for (let j=0;j<width;j++) row[j] = values[at++]
      target[i] = row
      if (!--remaining) { remaining = 512; yield }
    }
  }
  if (frontage) {
    const target = drawing.site.capital!.frontage!
    target.length = frontage.length
    for (let i=0;i<frontage.length;i++) {
      target[i] = frontage[i]
      if ((i&8191)===8191) yield
    }
  }
}

type Client = { send(job:PavingJob):void; ready(drawing:Drawing):void; fail(message:string):void }
type Request = { clients:Set<Client>; owner?:Client; cancel?:()=>void }
const queued = new WeakMap<RoadPlan,Request>()

function start(plan:RoadPlan, request:Request, owner:Client) {
  request.owner = owner
  let channel:MessageChannel|undefined
  let live = true, next:ReturnType<typeof setTimeout>|undefined
  const close = request.cancel = () => {
    live = false
    clearTimeout(limit)
    clearTimeout(next)
    channel?.port1.close()
    channel?.port2.close()
  }
  function publish(drawing?:Drawing, error?:string) {
    if (!live) return
    close()
    queued.delete(plan)
    const clients = [...request.clients]
    request.clients.clear()
    for (const client of clients) {
      if (drawing) client.ready(drawing)
      else client.fail(error ?? 'Could not prepare city')
    }
  }
  // Failure to start an extra job on an already-busy worker leaves the
  // existing validated path available. An invalid survey still fails.
  function retry() {
    if (!live) return
    let drawing:Drawing|undefined
    try { drawing = paving(plan) } catch (error) { return publish(undefined,String(error)) }
    publish(drawing)
  }
  const limit = setTimeout(retry,12_000)
  function receive({data}:MessageEvent<Packet|{error:string}>) {
    if (!live) return
    clearTimeout(limit)
    request.owner = undefined
    if ('error' in data) return publish(undefined,data.error)
    const {drawing} = data, restore = unpack(data)
    function step() {
      if (!live) return
      if (advance(restore,1.4)) publish(remember(plan,drawing))
      else next = setTimeout(step,0)
    }
    step()
  }
  // The first crew posts its waiting road gate while hiring the workers.
  queueMicrotask(()=>{
    if (!live) return
    try {
      channel = new MessageChannel()
      channel.port1.onmessageerror = retry
      channel.port1.onmessage = receive
      owner.send({kind:'paving',site:plan.site!,port:channel.port2})
    } catch { retry() }
  })
}

/** Backed by a retained terrain hand, without borrowing flight state or
 * starting a second worker pool. Transfer ownership to a surviving crew
 * on replacement. A cancelled job can never publish into another chart. */
export function requestPaving(plan:RoadPlan, client:Client) {
  if (!plan.terrain || !plan.site || plan.site.length<512*1024 ||
      typeof MessageChannel==='undefined' || drawings.get(plan)?.deref()) return
  let request = queued.get(plan)
  if (!request) queued.set(plan,request={clients:new Set()})
  const job = request
  job.clients.add(client)
  if (job.clients.size===1) start(plan,job,client)
  return () => {
    if (!job.clients.delete(client) || (job.clients.size && job.owner!==client)) return
    job.cancel?.()
    const owner = job.clients.values().next().value
    if (owner) start(plan,job,owner)
    else queued.delete(plan)
  }
}
