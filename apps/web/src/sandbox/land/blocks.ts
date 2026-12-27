import { footing } from './footing.ts'
import { rubbleShader } from './rubble.glsl.ts'
import { lighting } from './atmosphere.ts'
import { curve } from './curve.ts'
import { chain, detailGLSL, seen, sharpness } from '../view/detail.ts'

// Loose rock too far away for its triangles: the same stones, each as a plain
// block of 20 triangles that is cut to its shape and has its colour. They come
// in squares of one size class, so a wide stone is loaded from far away and a
// small one only from near. apps/worker/src/planet/stones.rs holds the format.

/** Size classes, the widest first. */
export const classes = 7
/** Side of a cell of the widest class in metres, the step from one class to
 * the next, and cells along the side of a square. */
export const pitch = 9,
  ratio = 0.56,
  cells = 64
/** Side of a square of one class. */
export const squareOf = (level: number) => pitch * ratio ** level * cells
/** Width of the widest and the narrowest stone in a class. */
export const widthsOf = (level: number) => [0.8, 0.4].map((v) => v * pitch * ratio ** level)
/** Bytes per stone. */
export const blockBytes = 64
/** What is drawn of a stone, by its width in pixels. */
export const forms = chain(
  'Loose rock',
  [
    { name: 'its own triangles', until: 14 },
    { name: 'a plain block', until: 2 },
  ],
  'gravel in the picture of the ground, in the colour of the same rock',
)
/** Angle that counts as one pixel for stones. Blocks cost so little that the
 * usual setting draws them down to true pixels. A lower one lets them go
 * sooner, and a higher one has nothing to add. */
export const dot = () => seen().pixel / Math.min(1, 3 * sharpness())
/** Blocks take over from the triangles while those are still whole, inside
 * them. In widths over distance, as multiples of the smallest with triangles. */
export const over = [1.45, 1.9] as const

/** `level` is the size class. */
export type BlocksKey = { level: number; x: number; z: number }
export type BlocksData = {
  /** East, up and south of the point that stones are measured from. */
  origin: [number, number, number]
  low: number
  high: number
  /** `blockBytes` for each. */
  stones: Uint8Array
}

/** Unpack a square and leave out the stones that `clear` refuses. */
export function unpackBlocks(
  bytes: Uint8Array,
  clear?: (x: number, z: number, width: number) => boolean,
): BlocksData {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const count = view.getUint32(0, true),
    head = 40
  if (bytes.byteLength !== head + count * blockBytes) throw Error('Unsupported square of far stones')
  const origin = [0, 1, 2].map((i) => view.getFloat64(16 + 8 * i, true)) as [number, number, number]
  const stones = bytes.slice(head)
  let kept = 0
  for (let k = 0; k < count; k++) {
    const at = head + k * blockBytes,
      v = (i: number) => view.getFloat32(at + 4 * i, true)
    if (clear && !clear(origin[0] + v(0), origin[2] + v(2), v(3))) continue
    stones.copyWithin(kept, at - head, at - head + blockBytes)
    kept += blockBytes
  }
  return {
    origin,
    low: view.getFloat32(4, true),
    high: view.getFloat32(8, true),
    stones: stones.slice(0, kept),
  }
}

/** The corners of a block in half sides of its box, each with its number. Rust
 * says how far the stone reaches towards each. */
export const blockCorners = new Float32Array(
  [
    [0, 1, 0],
    [-1, 0.8, -1],
    [1, 0.8, -1],
    [1, 0.8, 1],
    [-1, 0.8, 1],
    [0, 0, -1],
    [1, 0, 0],
    [0, 0, 1],
    [-1, 0, 0],
    [-1, -0.8, -1],
    [1, -0.8, -1],
    [1, -0.8, 1],
    [-1, -0.8, 1],
  ].flatMap((c, k) => [...c, k]),
)
/** The top is a fan, and so is each side. Nothing closes it below. */
export const blockTriangles = new Uint16Array(
  [0, 1, 2, 3].flatMap((k) => {
    const next = (k + 1) % 4
    const a = 1 + k,
      b = 1 + next,
      c = 9 + next,
      d = 9 + k,
      mid = 5 + k
    return [
      [0, b, a],
      [mid, a, b],
      [mid, b, c],
      [mid, c, d],
      [mid, d, a],
    ].flat()
  }),
)

const vertex = `${lighting}${curve}${footing}${detailGLSL}
attribute vec4 corner,place,lie,turn,paint,sides,far0,far1,far2,far3;
attribute vec2 slope,wet;
uniform vec3 origin;
uniform vec4 aperture;
uniform float smallest;
flat varying vec4 sheet,turnOf;
flat varying vec3 sides_;
flat varying float face;
varying vec3 inBox,own;
varying vec3 facing,local,seenFrom;
varying vec4 skin;
varying vec2 side;
flat varying vec3 along,across;
varying vec4 rest;
flat varying float lava,frozen;
vec3 turned(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){
  vec4 q=normalize(turn);
  vec3 up=vec3(slope.x,sqrt(max(0.,1.-dot(slope,slope))),slope.y);
  // Ships touch a finer ground than the one drawn away from them, and far away
  // that is coarser still. A stone lies on what is drawn at its place.
  vec2 at=origin.xz+place.xz;
  bool close=at.x>aperture.x&&at.x<aperture.z&&at.y>aperture.y&&at.y<aperture.w;
  float ground=origin.y+lie.x;
  float drawn=close?ground:drawnGround(at,ground-lie.y);
  vec3 foot=vec3(at.x,drawn,at.y);
  vec3 sunk=vec3(0.,fall((world*vec4(foot,1.)).xyz),0.);
  float far=length(cameraPosition-(world*vec4(foot-sunk,1.)).xyz);
  float width=place.w,seen=width/max(far,.01);
  // It shrinks into the ground on its way down to the least size. It grows
  // inside of its own triangles before those go.
  float size=stays(width,far)*(1.-smoothstep(${over[0]}*smallest,${over[1]}*smallest,seen));
  if(size<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  int k=int(corner.w+.5);
  vec4 four=k<4?far0:k<8?far1:k<12?far2:far3;
  vec3 half_=sides.xyz*width,inside=corner.xyz*half_*four[k&3];
  vec3 p=foot+(vec3(0.,place.y-lie.x,0.)+turned(q,inside))*size;
  local=p;skin=paint;
  float rock=floor(sides.w*255.+.5);
  frozen=0.;lava=step(2.5,rock);
  along=turned(q,vec3(1.,0.,0.));across=turned(q,vec3(0.,0.,1.));
  side=inside.xz+inside.yy*vec2(.62,.79)+fract(floor(far3.yz*255.+.5)*vec2(.7548777,.5698403))*7.;
  sheet=vec4(0.);inBox=corner.xyz;own=vec3(0.,1.,0.);turnOf=q;sides_=half_;face=0.;
  rest=vec4(dot(p-foot,up)/width,wet.x,width,wet.y);
  facing=turned(q,inside/max(half_*half_,vec3(1e-4)));
  seenFrom=cameraPosition-(world*vec4(p-sunk,1.)).xyz;
  illuminate(p,lie.zw);
  gl_Position=worldViewProjection*vec4(p-sunk,1.);
}
`
const swap = (source: string, from: string, to: string) => {
  if (source.split(from).length !== 2) throw Error('The shader of loose rock has changed: ' + from)
  return source.replace(from, to)
}
/** The colour and light of a stone with triangles. Only its faces are plain. */
export const blockShader = {
  vertexSource: vertex,
  fragmentSource: swap(
    rubbleShader.fragmentSource.replaceAll(/\bsides\b/g, 'sides_'),
    'round=normalize(facing)',
    'round=plain(seenFrom,facing)',
  ).replace(
    'void main(){',
    `vec3 plain(vec3 at,vec3 way){
  vec3 n=cross(dFdx(at),dFdy(at));float l=length(n);
  way=normalize(way);
  n=l>0.?n/l:way;
  return dot(n,way)<0.?-n:n;
}
void main(){`,
  ),
}
