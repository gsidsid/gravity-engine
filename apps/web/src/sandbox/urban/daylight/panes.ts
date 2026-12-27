import { bays } from '../../light/rooms'
import { tile, type Works } from '../../port/kit'

// Project a made-to-measure run of frames into the signed wall section.
// A single sheet can span a dozen rooms. Giving the whole sheet the
// same emission made a night flight look like rows of fluorescent tubes.
type Window = {
  axis: number
  x: number
  y: number
  width: number
  rise: number
}

export function measuredWindows(model: Works) {
  const book = new Map<number, Window>()
  for (const { id, normal, p, at } of model.faces) {
    const bay = bays[id]
    if (!bay) continue
    const axis = Math.abs(normal[0]) > .999 ? 2 : Math.abs(normal[2]) > .999 ? 0 : -1
    if (axis === -1) continue
    const x = Math.min(p[0][axis], p[1][axis])
    const y = p[3][1]
    const across = Math.abs(p[1][axis] - p[0][axis]), up = p[0][1] - y
    if (across < .25 || up < .25) continue
    const window = {
      axis, x, y,
      width: across / Math.max(1, Math.round(across / bay[0])),
      rise: up / Math.max(1, Math.round(up / bay[1])),
    }
    for (let i=0; i<4; ++i) book.set(at+i,window)
  }
  return book
}

export function glazing(sheet: number, stock: number) {
  if (stock === 71 || stock === 75) return .79
  if (sheet === tile.transit) return .49
  if (sheet === tile.windows) return .76
  return bays[sheet] ? .87 : 0
}

export function transmission(frame: Window, x: number, y: number, dx: number, dy: number) {
  // Box filter the sill, header and paired mullions in metres. At small
  // projected sizes integrate the mean opening instead of losing a row.
  const { width, rise } = frame
  const a = (x-frame.x) / width, b = (y-frame.y) / rise
  const u = (a-Math.floor(a))*width, v=(b-Math.floor(b))*rise
  const sill = rise>2.6 ? .36 : .06, head=rise>2.6 ? .5 : .06
  const glass = (d:number, pitch:number, foot:number, lo:number, hi:number) => {
    if (foot >= pitch) return Math.max(0,1-(lo+hi)/pitch)
    const bottom=d-foot*.5, top=d+foot*.5
    const left=Math.max(0, -hi-bottom), right=Math.max(0, top-pitch-lo)
    return (left+right+Math.max(0,Math.min(pitch-hi,top)-Math.max(lo,bottom)))/foot
  }
  return glass(u,width,dx,.043,.043)*glass(v,rise,dy,sill,head)
}

// Sheet tints multiply the atlas artwork. White indicates an unpainted
// texture, not a bright white door or louvre.
export function ground(sheet:number) {
  switch (sheet) {
    case tile.vent: case tile.grating: case tile.turbine: return .246
    case tile.shutter: case tile.hangar: return .371
    case tile.service: case tile.grid: case tile.door: case tile.rib: return .46
    case tile.cladding: case tile.armour: case tile.metal: return .617
    default: return bays[sheet] ? .325 : 1
  }
}

