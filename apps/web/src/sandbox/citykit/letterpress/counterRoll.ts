import type { PortTheme } from '../../berths/reserve'
import { transfer } from './transfer'

// These luminous windows sit immediately over service hatches. Their
// neighbours still sell ad space. The two short lines below are printed in
// the existing 40 px calibration band, clear of the lamp sample at x1640.
// At street distance the working width is 147–165 texels per pane.
type Offer = [line: string, next: string, seal?: string]
// Keep the old atlas slots reserved for the three hot counters, including
// their two companion bands. They are now working lamps behind a diffuser.
const orders: Record<PortTheme, Record<number, Offer | null>> = {
  alpine: {
    7: null,
    10: ['SHOWERS', 'DRY ROOMS'],
    1: ['RAIN SHELLS', 'SEAM REPAIR', 'WASH / DRY'],
  },
  ice: {
    6: null,
    11: ['BOOT THAW', 'HOT BATHS'],
    4: ['SUIT LINERS', 'ZIP REPAIR', 'HOT DRY'],
  },
  badlands: {
    9: null,
    0: ['DUST RINSE', 'TOWELS'],
    2: ['FILTER WASH', 'SEAL CHECK', 'DECON'],
  },
}

export function counterRoll(c: CanvasRenderingContext2D, theme: PortTheme, row: number,
  reverse: boolean, lit = '#fff', spot = '#ccc', mask = false) {
  const order = orders[theme][row]
  if (order === undefined) return
  c.save()
  c.fillStyle = reverse || mask ? '#000' : '#121a1b'
  c.fillRect(1674,207,374,49)
  if (order === null) {
    c.fillStyle = spot
    if (theme === 'ice') {
      // Vertical heat vanes with a bicolour thermostat at the end.
      for (let i=0;i<9;i++) c.fillRect(1896+i*12,218,4,24)
      c.fillStyle = lit
      c.fillRect(2004,reverse?226:220,9,14)
    } else if (theme === 'badlands') {
      for (let i=0;i<3;i++) c.fillRect(1895,220+i*9,111-i*28,3)
    } else {
      c.fillRect(1898,224,112,3)
      c.fillRect(1898,234,112,3)
      c.fillStyle = lit
      c.fillRect(reverse?1928:1926,221,4,19)
    }
    c.restore()
    return
  }
  const [line,next,seal] = order
  // The indicator and the service word change together. Keep a clear
  // gutter on either side of the joint on the wide laundry installation.
  c.fillStyle = lit
  transfer(c,reverse ? next : line,1954,230,128,21,'middle',true,theme)
  // An active indicator runs below the cap line. Vertical strokes tight
  // against the word ends read as stray letters through the diffuser.
  for (const i of [-1,1]) {
    c.fillStyle = (reverse ? 1 : -1) === i ? lit : reverse ? '#404040' : '#5b5e5c'
    c.fillRect(1954+i*8-6,243,12,1.5)
  }
  if(seal) {
    // Press plate, three escaping steam lines and a horizontal bar.
    // This side remains steady throughout both illuminated states.
    c.strokeStyle = spot
    c.lineWidth = 1.85
    const u=1704
    c.beginPath()
    for(const x of [u-6,u,u+6]) {
      c.moveTo(x,219)
      c.bezierCurveTo(x-5,223,x+4,225,x,229)
    }
    c.moveTo(u-11,232)
    c.lineTo(u+10,232)
    c.lineTo(u+10,236)
    c.lineTo(u-8,236)
    c.closePath()
    c.moveTo(u-11,240)
    c.lineTo(u+10,240)
    c.stroke()
    c.fillStyle = lit
    transfer(c,seal,1784,230,114,22,'middle',true,theme)
  }
  c.restore()
}

/**
 * Add a second impression for reading from the pavement. Each town has
 * three counters. Their row numbers are distinct modulo four, so the two
 * free bands at +4 and +8 can hold the top and bottom of a 2x contact
 * print. RG = left panel (day and next), BA = right. Three-pixel overlap
 * across the fold gives the linear filter the same neighbours either way.
 * All other poster crops and the calibration sample at x=1640 stay put.
 */
export function* contactPrint(c:CanvasRenderingContext2D, theme:PortTheme,
  atlas:Uint8Array, width:number) {
  const pass=760*100*4, leaf=(1954-1764)*2*4
  for(const key in orders[theme]){
    const row=Number(key)
    c.save()
    c.setTransform(2,0,0,2,-3348,-414)
    counterRoll(c,theme,row,false,'#fff','#fff',true)
    c.translate(0,50)
    counterRoll(c,theme,row,true,'#fff','#fff',true)
    c.restore()
    // Both passes fit inside the single scanline canvas used for posters.
    const ink=c.getImageData(0,0,760,198).data
    for(let half=0;half<2;half++) {
      const target=(row+4+4*half)%12
      const seam=half===0?249:214
      for(let y=211;y<253;y++){
        let a=4*((46+y-seam)*760+4)
        let b=4*((target*256+y)*width+1684)
        for(let i=0;i<352;i++){
          atlas[b]=ink[a]
          atlas[b+1]=ink[a+pass]
          atlas[b+2]=ink[a+leaf]
          atlas[b+3]=ink[a+pass+leaf]
          a+=4
          b+=4
        }
      }
    }
    yield
  }
}
