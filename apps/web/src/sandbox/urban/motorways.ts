import { altered, freightDistricts, incident, reach as wearRange, routeKey } from '../citykit/mobility/abrasion/places'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { PortTheme } from '../berths/reserve'
import type { Eye, Facilities } from '../metropolis/intercity'
import { Works } from '../port/kit'
import { worksMesh } from '../port/upload'
import { place, type Streets, type Prototype } from './batches'
import type { Capital } from './chart'
import { distantChords, distantDecks, fall, footing, routeRegions, spring } from './motorways/section'
import { grain } from '../view/detail'
import { route, departures, registration, type Route } from './motorways/timetable'
import { cap, fork, intake, pier, tower } from './motorways/bearings'
import { workSide } from '../citykit/mobility/ordinary'
import { profiles } from '../citykit/mobility/ordinary/curvature'
import { deck } from './motorways/deck'
import { gantry, gate, leaf } from './motorways/gates'
import { tendon, web } from './motorways/tendon'
import { haunch } from './motorways/haunch'
import { reach, stroke, offset } from '../citykit/lifts/survey'
import { threshold, street, guides, carriage, tie } from '../citykit/lifts/steel'
import { ladder } from '../citykit/lifts/machinery'
import { loadTower } from '../citykit/lifts/tower'
import { roadLighting } from '../citykit/roadlights/install'
import { expressLoops } from '../citykit/orbits/install'
import { orbits } from '../citykit/orbits/survey'
import { guideBoards } from '../citykit/mobility/guideBoards'
import { paving } from '../citykit/orbits/alignment'
import { circulate } from '../citykit/orbits/traffic'
import { interchange } from '../citykit/orbits/interchange'
import { ramps } from './fleet/ramp'
import { rampSignals } from '../citykit/mobility/rampSignals'

type Model = (g: Works, theme: PortTheme, lod: number) => void

/** Drawing numbers are shared by every cut and skew angle. The chord
 * determines the first column of the instance matrix. The last column
 * stays parallel to the common transverse cut, even through the weave. */
function structures(paths: Route[], city: Capital, theme: PortTheme, streets: Streets) {
  const matrix = new Float32Array(16)
  function stock(key: string, make: Model) {
    const get = (lod: number) =>
      streets.part('Expressway ' + key + '/' + lod, (g) => make(g, theme, lod))
    const base = get(0)
    let near: Prototype | undefined, mid: Prototype | undefined
    return (d: number) => {
      if (d < 162 && streets.request((near ??= get(2)), d + 14)) return near
      if (d < 1050 && streets.request((mid ??= get(1)), d)) return mid
      return base
    }
  }
  const lights = roadLighting(city, streets, stock)
  const orbital = expressLoops(city, theme, streets, stock, lights.cap)
  const leftRepair = stock('work left', (g,t,l) => deck(g,t,l,0,-1))
  const rightRepair = stock('work right', (g,t,l) => deck(g,t,l,0,1))
  const plus = stock('merge right', (g,t,l) => deck(g,t,l,1))
  const minus = stock('merge left', (g,t,l) => deck(g,t,l,-1))
  const upper = stock('loading floor', threshold)
  const lower = stock('receiving siding', street)
  const columns = stock('paired guides', guides)
  const braces = stock('inspection ties', tie)
  const brakes = stock('jack station', (g,t,l) => tie(g,t,l,true))
  const rungs = streets.part('Expressway inspection ladder',ladder)
  const transfer = stock('roll-on gate', (g,t,l) => gate(g,t,l,true))
  const girder = stock('girder', deck),
    frame = stock('frame', cap),
    shoulder = stock('crutch', fork)
  const gates = stock('vehicle lift', gate),
    mast = stock('pylon', tower)
  const directions = new Map<string, ReturnType<typeof stock>>()
  const panels = new Map<Route, Map<number, ReturnType<typeof stock>>>()
  const profilesByRoad = new Map<Route,Int8Array>()
  const districts=freightDistricts(city)
  const routes=new Map<Route,number>()
  const curve = (code:number, range:number)=>{
    // Do not retain the full set of handed bend meshes. Reacquire a
    // transient by key and use the straight drawing while it warms up.
    const stock = (level:number)=>streets.part('Expressway bend '+code+'/'+level,
      g=>deck(g,theme,level,0,0,code),true)
    if(range<162){
      const near=stock(2)
      if(streets.request(near,range+14))return near
    }
    if(range<1050){
      const mid=stock(1)
      if(streets.request(mid,range))return mid
    }
    return girder(Infinity)
  }
  const boards = guideBoards(paths, orbits(city))
  for (const path of paths) {
    profilesByRoad.set(path,profiles(path.road,path.c,path.s))
    routes.set(path,routeKey(path.road[0][0],path.road[0][2]))
    const sites = new Map<number, ReturnType<typeof stock>>()
    for (const [i, plate] of boards.get(path.road)!) {
      const name = plate.join(' ')
      let choose = directions.get(name)
      if (!choose) {
        choose = stock('direction ' + name, (g, t, l) => gantry(g, t, l, plate))
        directions.set(name, choose)
      }
      sites.set(i, choose)
    }
    panels.set(path, sites)
  }
  const normal = stock('shaft', (g, t, lod) => pier(g, t, false, lod))
  const terminal = stock('lift abutment',loadTower)
  const heavy = stock('bearing', (g, t, lod) => pier(g, t, true, lod))
  const lift = stock('street portal', intake)
  const tension = stock('lower chord', tendon)
  const strut = stock('diagonal web', web)
  const open = stock('transfer arch', (g, t, lod) => haunch(g, t, false, lod))
  const closed = stock('crew crossing', (g, t, lod) => haunch(g, t, true, lod))
  const chords = distantChords()
  const distantGirder = streets.part('Expressway distant girder', g => deck(g, theme, 'outline'))
  const decks = distantDecks()

  const regions = routeRegions(paths, orbital.joins)
  function retain(eye: Eye) {
    drawRoutes(eye, regions.distant(eye.x, eye.z))
  }
  function draw(eye: Eye, retained = false) {
    orbital.draw(eye)
    drawRoutes(eye, retained ? regions.near : paths)
  }
  function drawRoutes(eye: Eye, visible: Route[]) {
    const pixel = grain()
    for (const p of visible) {
      const { road, c, s, x: cx, y, z: cz, half, width } = p
      const dx = eye.x - cx,
        dz = eye.z - cz,
        dy = eye.y - y
      // A visible orbital mouth must still have a road on its other
      // side. Retain the usual short range for all unrelated routes.
      const joined=orbital.hosts.has(road)
      if (!joined && (
        Math.abs(dx * c - dz * s) > half + 16400 ||
        Math.abs(dx * s + dz * c) > width + 16400 ||
        Math.abs(dy) > 16400
      ))
        continue
      if (!joined && !streets.visible(cx, y - 113, cz, half + width + 225)) continue
      for (let i = 0; i < road.length; i++) {
        const [x, , z, owner, role] = road[i]
        if (role) {
          const w = city.wards[owner - 1],
            rise = y - w[4]
          if (streets.visible(x, y - rise / 2, z, rise / 2 + 74)) {
            const d = Math.hypot(eye.x - x, eye.z - z, dy)
            const base = Math.hypot(eye.x - x, eye.z - z, Math.max(0, dy, -rise - dy))
            streets.stand(frame(d), x, y, z, c, s)
            if (role === 3) {
              const delta = footing(w, x, z)
              streets.stand(
                heavy(base),
                x + s * delta,
                y - 39,
                z + c * delta,
                c,
                s,
                1,
                (rise - 39) / 100,
                1,
              )
              // Preserve both sockets. The lower one is set back from
              // the street, the upper one lies on the motorway axis.
              const shear = -delta / 22
              place(matrix, 0, x + s * 17 * shear, y, z + c * 17 * shear, c, s)
              matrix[4] = s * shear
              matrix[6] = c * shear
              streets.add(shoulder(d), matrix)
            } else {
              const h = spring(rise)
              if (h) {
                const arch = role === 2 ? closed : open
                streets.stand(arch(Math.max(0, d - 16.62 - h)), x, y - 16.62, z, c, s, 1, h / 36)
              }
              for (const a of [-19, 19]) {
                const hand = a > 0 ? -1 : 1
                const streetLevel = Math.hypot(eye.x - x, eye.z - z, eye.y - w[4])
                streets.stand(lift(streetLevel), x + s * a, w[4], z + c * a, hand * c, hand * s)
                const column=role===2&&p.lifts?terminal:normal
                streets.stand(column(base), x + s * a, y - 2, z + c * a, c, s, 1, (rise - 8.5) / 100, 1)
                streets.stand(mast(d), x + s * a, y, z + c * a, c, s)
                streets.stand(lights.cap(d), x + s * a, y, z + c * a, hand * c, hand * s)
              }
              if (role === 1) streets.stand(panels.get(p)!.get(i)!(d), x, y, z, c, s)
              else {
                const e = i ? -1 : 1
                const landing = p.lifts?.[i ? 1 : 0]
                streets.stand(landing ? transfer(d) : gates(d), x, y, z, c * e, s * e)
                if (landing) {
                  streets.stand(upper(d),x,y,z,c*e,s*e)
                  const lowerLevel = Math.hypot(eye.x-x,eye.y-w[4],eye.z-z)
                  streets.stand(lower(lowerLevel),x,w[4],z,c*e,s*e)
                  const count = Math.max(2, Math.round((rise-7.5)/12.4))
                  for(const side of [-1,1]){
                    const px=x+e*stroke*c+side*s*offset
                    const pz=z-e*stroke*s+side*c*offset
                    // Keep the rack and lifting chains continuous. Only
                    // the guide extrusion is scaled to the well height.
                    // The inspection face points away from the street.
                    // Fit 40-rung flights to the actual run independently
                    // of the wider-spaced brake stations.
                    const ca=side*c,sa=side*s
                    streets.stand(columns(base),px,w[4],pz,ca,sa,1,(rise-2.5)/100,1)
                    if(base>1150) continue
                    if(base<198&&streets.request(rungs,base+34)){
                      const height=(rise-2.5)*.982
                      const flights=Math.max(3,Math.round(height/12))
                      for(let j=0;j<flights;j++){
                        const foot=w[4]+.001*(rise-2.5)+height*j/flights
                        if(streets.visible(px,foot+6,pz,9))
                          streets.stand(rungs,px,foot,pz,ca,sa,1,height/(12*flights),1)
                      }
                    }
                    const spacing=2+((w[11]>>>7)%3)
                    for(let k=0;k<count;k++) {
                      const level=w[4]+4.311+(k+.5)*(rise-8.713)/count
                      if(streets.visible(px,level,pz,6)){
                        const make=k===0||k===count-1||(k+(w[11]>>>10))%spacing===0 ? brakes : braces
                        streets.stand(make(Math.hypot(eye.x-px,eye.y-level,eye.z-pz)),px,level,pz,ca,sa)
                      }
                    }
                  }
                }
              }
            }
          }
        }
        if (!i) continue
        const [a, , b] = road[i - 1]
        const len = p.intervals[i] - p.intervals[i - 1]
        const u = (x + a) * 0.5,
          v = (z + b) * 0.5
        if (!streets.visible(u, y - 16, v, len * 0.5 + 27)) continue
        const d = Math.hypot(u - eye.x, v - eye.z, dy)
        lights.span(road, i, c, s, eye)
        const panel = p.panels[i]
        const cut = orbital.joins.get(road)?.get(i)
        const mouth = cut && orbital.openings.has(cut) ? cut : undefined
        const distant = !panel.drop && d > len * 0.5 + 1070
        const cuts = mouth && paving(mouth,len,distant)
        // Measure from the nearest steel, even high above a sagging span.
        // The orbital mouth has custom openings and keeps its exact cuts.
        const nearest = d - len * .5 - 40
        const remote = panel.drop && !cuts ? chords(panel, nearest > 1070 ? nearest * pixel : 0) : 0
        const simple = !mouth && decks(panel, nearest, pixel)
        const n = cuts?.length ?? (distant ? 1 : remote || Math.max(1, Math.round(len / 36)))
        const bow = !mouth&&n===1?profilesByRoad.get(p)![i]:0
        for (let k = 0; k < n; k++) {
          // The terminal owns its first 12.8 metres, with a genuine
          // pair of lift shafts. Keep both cuts even on a single far chord.
          const cutStart = p.lifts && i === 1 && k === 0 ? reach : 0
          const cutEnd = p.lifts && i === road.length-1 && k === n-1 ? reach : 0
          const lo = cuts ? cuts[k].start : k / n
          const hi = cuts ? cuts[k].finish : (k+1) / n
          const east = (x-a)*(hi-lo), south = (z-b)*(hi-lo)
          const span = len*(hi-lo)
          const centre = (lo+hi)*.5 + (cutStart-cutEnd)*.5/len
          const xx = a + (x-a)*centre, zz = b + (z-b)*centre
          if (n > 1 && !streets.visible(xx, y - 16, zz, Math.max(38,span*.5+22))) continue
          const range = n === 1 ? d : Math.hypot(xx - eye.x, zz - eye.z, dy)
          place(matrix, 0, xx, y, zz, c, s)
          const scale = (1 - (cutStart+cutEnd)/span)/36
          matrix[0] = east * scale
          matrix[2] = south * scale
          const repair = !mouth && !cutStart && !cutEnd ? workSide(road[0][3],i,k,n,span) : 0
          const module = mouth && cuts?.[k].open ? (mouth.hand>0?plus:minus) :
            repair > 0 ? rightRepair : repair < 0 ? leftRepair : girder
          const worn=range<wearRange&&!repair&&!mouth&&!cutStart&&!cutEnd?
            incident(theme,routes.get(p)!,p.intervals[i-1]+len*centre,span,
              districts[owner||road[i-1][3]||road[0][3]],0):undefined
          const chord=worn&&altered(streets,'Expressway steel '+bow+'/'+worn.seed,
            range,162,(g,lod)=>deck(g,theme,lod,0,0,bow,worn))
          const model = simple && !repair ? distantGirder : chord ?? (bow ? curve(bow,range) : module(range))
          streets.add(model, matrix)
          if (!panel.drop) continue
          // Only the wearing deck is cut. The two deep chords run
          // inside the wells, continuously between crossheads.
          if (cutStart || cutEnd) {
            matrix[0] = east / 36
            matrix[2] = south / 36
            matrix[12] = a + (x-a)*(lo+hi)*.5
            matrix[14] = b + (z-b)*(lo+hi)*.5
          }
          const start = fall(panel, lo), end = fall(panel, hi)
          const depth = (start + end) * 0.5
          // Shear the lower chord in elevation, preserving both end
          // faces. Each web connects to its centre splice at true depth.
          matrix[1] = (start - end) / 36
          matrix[13] = y - 12.55 - depth
          streets.add(tension(range), matrix)
          if (remote || depth < 1.32) continue
          matrix[1] = 0
          matrix[5] = depth / 16
          matrix[13] = y - 12.55
          streets.add(strut(range), matrix)
        }
      }
    }
  }
  return {draw,retain,chunks:orbital.chunks}
}

/** Six reversible freight-lift shutters at each end share one moving
 * mesh. A distant gate is an opaque mouth built into the static shell. */
export function* motorways(
  root: TransformNode,
  city: Capital,
  theme: PortTheme,
  hardware: Facilities,
  streets: Streets,
) {
  if (!city.motorways?.length)
    return { draw: (_eye: Eye) => {}, retain: (_eye: Eye) => {}, update: (_time: number, _eye: Eye) => [], dispose: () => {} }
  const paths: Route[] = []
  for (const road of city.motorways) {
    paths.push(route(city, road))
    if ((paths.length & 31) === 0) yield
  }
  const {draw,retain,chunks} = structures(paths, city, theme, streets)
  const links = interchange(paths,chunks,registration)
  const turns = ramps(city,chunks,links)
  const g = new Works()
  leaf(g, theme)
  // Upload yields before the thin instances are installed. Keep the
  // temporary unplaced shutter off the runway during that interval.
  const shop = new TransformNode('Urban • transfer assembly', root.getScene())
  shop.parent = root
  shop.setEnabled(false)
  const mesh = yield* worksMesh(g, hardware.material, shop, 'Urban • express freight lift')
  mesh.metadata = { skipRadiance: true, city: true, gravityMobile: true }
  mesh.isVisible = false
  mesh.parent = root
  const steel = new Works()
  carriage(steel,theme)
  const cradle = yield* worksMesh(steel,hardware.material,shop,'Urban • motorway lift platforms')
  cradle.metadata = { skipRadiance:true, city:true, gravityMobile:true }
  cradle.isVisible = false
  cradle.parent = root
  cradle.alwaysSelectAsActiveMesh = true
  cradle.doNotSyncBoundingInfo = true
  cradle.isPickable = false
  const decks = new Float32Array(16*4*paths.length)
  cradle.thinInstanceSetBuffer('matrix',decks,16,false)
  const signals=turns?yield* rampSignals(root,shop,hardware,turns):undefined
  shop.dispose()
  mesh.alwaysSelectAsActiveMesh = true
  mesh.doNotSyncBoundingInfo = true
  mesh.isPickable = false
  const matrices = new Float32Array(16 * 12 * paths.length)
  mesh.thinInstanceSetBuffer('matrix', matrices, 16, false)
  let count = 0, platforms = 0
  const moving = departures(paths, streets, (x, z, c, s, y, k) => {
    place(matrices, 16 * count++, x, y + 4.195 * k, z, c, s)
  }, (x,z,c,s,y)=>{
    place(decks,16*platforms++,x,y,z,c,s)
  }, links)
  return {
    draw,
    retain,
    update(time: number, eye: Eye) {
      count = platforms = 0
      const cars = moving(time, eye)
      circulate(turns?.through??chunks,streets,time,eye,cars,links)
      turns?.update(time,eye,streets,cars)
      signals?.update(time,eye)
      cradle.isVisible = platforms > 0
      cradle.thinInstanceCount = platforms
      if (platforms) cradle.thinInstanceBufferUpdated('matrix')
      mesh.isVisible = count > 0
      mesh.thinInstanceCount = count
      if (count) mesh.thinInstanceBufferUpdated('matrix')
      return cars
    },
    dispose() {
      signals?.dispose()
      mesh.dispose(false, false)
      cradle.dispose(false, false)
    },
  }
}
