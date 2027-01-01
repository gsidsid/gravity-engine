// Independent scalar oracle for the moving contact material. Keep this
// outside the flight bundle. It uses the survey's Float64 arithmetic.
import { locate } from '../src/sandbox/land/detail.ts'
import { triangle, smooth } from '../src/sandbox/land/field.ts'

export function contactReference(data, base, patch, count, cut, seams) {
  const { east, south, detail, heights } = patch
  const axis = data.axis, down = data.south ?? axis, n = east.length, width = axis.length
  const out = new Float32Array(32 * count)
  const factor = (a, i) => Math.min(a[i]-a[0], a[n-1]-a[i]) / (a[n-1]-a[0])
  const bands = [base.climate, base.grass, base.mineral, base.earth, base.state, base.burnt]
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = n*j+i, at = 32*k
    const left = i ? i-1 : 0, right = Math.min(n-1, i+1)
    const back = j ? j-1 : 0, front = Math.min(n-1, j+1)
    const a = (heights[n*j+left]-heights[n*j+right])/(east[right]-east[left])
    const b = (heights[n*back+i]-heights[n*front+i])/(south[front]-south[back])
    const s = 1/Math.sqrt(1+a*a+b*b)
    out[at] = a*s
    out[at+1] = s
    out[at+2] = b*s
    const u = locate(axis, east[i]), v = locate(down, south[j])
    const x = Math.fround((east[i]-axis[u])/(axis[u+1]-axis[u]))
    const z = Math.fround((south[j]-down[v])/(down[v+1]-down[v]))
    out[at+4] = (u+x+.5)/width
    out[at+5] = (v+z+.5)/down.length
    const amount = smooth(Math.min(factor(east,i), factor(south,j))/.09)
    for (let band = 0; band < 6; band++) for (let c = 0; c < 4; c++) {
      const low = triangle(bands[band],width,u+v*width,x,z,c)
      const value = band === 0 ? (c === 3 ? low : detail.vertices[4*k+1+c]) :
        band < 3 ? detail.biomes?.[8*k+4*(band-1)+c] ?? low :
        detail.soils ? detail.soils[12*k+4*(band-3)+c]/255 : low
      out[at+8+4*band+c] = low+(value-low)*amount
    }
  }
  function interpolate(to, i, j, t) {
    for (let c = 0; c < 32; c++) out[32*to+c] = (1-t)*out[32*i+c] + t*out[32*j+c]
  }
  if (seams) for (let k = 0; k < seams.length; k += 4)
    interpolate(seams[k], seams[k+1], seams[k+2], seams[k+3])
  cut?.cutsAt.forEach(({ i, j, t }, k) => interpolate(n*n+k,i,j,t))
  return out
}

export function packet(n, move = 0, offset = 0) {
  const east = Float64Array.from({ length: n }, (_, i) => {
    const v = Math.abs(i-(n-1)/2)
    return move + Math.sign(i-(n-1)/2)*(n !== 257 ? v :
      v <= 48 ? v/4 : v <= 80 ? 12+(v-48)/2 : v <= 100 ? 28+v-80 : v <= 116 ? 48+2*(v-100) : 80+4*(v-116))
  })
  const south = Float64Array.from(east, x => x - move)
  const count = n*n, buffer = new ArrayBuffer(60*count + offset)
  const vertices = new Float32Array(buffer,0,4*count)
  const biomes = new Float32Array(buffer,16*count,8*count)
  const soils = new Uint8Array(buffer,48*count + offset,12*count)
  for (let k = 0; k < count; k++) {
    const x = east[k%n], z = south[Math.floor(k/n)]
    vertices.set([100+4*Math.cos(x*Math.PI/2)*Math.cos(z*Math.PI/2), (k%13)/14, (k%17)/18, 270+k%27],k*4)
    for (let c = 0; c < 8; c++) biomes[k*8+c] = (k+c)%17 === 0 ? 1e-14 : ((k+move+c)%71)/74
    for (let c = 0; c < 12; c++) soils[k*12+c] = k*13 + move + c
  }
  return { east, south, vertices, biomes, soils }
}

export function chart() {
  const survey = packet(7)
  const axis = Float64Array.of(-256,-79,-30,0,44,66,257)
  const south = Float64Array.of(-256,-100,-33,0,29,78,256)
  return { ...survey, axis, south, theme: 'meadow', seed: 710 }
}
