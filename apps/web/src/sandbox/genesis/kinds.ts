import { skin } from './bark.ts'
import { fallGLSL, falls } from './fall.ts'
import { child, smooth, type P } from './exact.ts'
import { palette } from './grow.ts'
import { edgeOf, leafletOf, outline, wilts } from './leaf.ts'
import { needleOf } from './leafage.ts'
import { field } from './sprigs.ts'
import { grown, natives, organs, spread } from './natives.ts'
import { fading, grain } from '../view/detail.ts'
import { forms } from '../view/forms.ts'

// The table of kinds for shaders: colours and shapes from the genes, by the
// species number of a plant record. Functions of the number only, so near
// plants, branches and distant crowns agree without passing anything along.

// Keep the decimal values authored by the original shader generator. Its
// decimal strings represented negative zero as zero.
const rounded = (v: number) => {
  if (!Number.isFinite(v)) throw Error('Non-finite plant trait')
  const value = Math.round(v * 1e4) / 1e4
  return value === 0 ? 0 : value
}
const float = (v: number) => {
  const s = rounded(v).toString()
  return /[.e]/.test(s) ? s : s + '.'
}
// A zoomed-in observer can resolve a plant further off. Keep at least the
// existing view of its own branches. The close grove holds roots to 47 m.
const branchPixels = forms.shrub.forms[0].until
export const plantFrames = 10
// One set of metre limits for slot selection and the four shader intervals.
export const stockLimits = {
  close: 12, fineLimit: 17, distant: 34, bedLimit: 38, reedLimit: 53,
  leavesUntil: forms.herb.forms[0].until,
} as const
export const shrubReach = (species: number, height: number) =>
  Math.min(47, Math.max(16, height * Math.max(1, 2 * spread[species]) *
    Math.max(45, 1 / (branchPixels * grain()))))
const inks = natives.map((s) => palette(s.genome, child(s.key, 998)))
const col = (pick: (i: (typeof inks)[number]) => P) => inks.map(pick)

/** Half width per length of a leaf on one side at a share `u` of its length.
 * `cut` is a row of `kindBlade`, `r` belongs to the leaf. */
const blades = natives.map((s) => outline(s.genome))
export const bladeShape = `float bladeHalf(float u,float side,vec4 cut,vec4 r){
  if(u<=0.||u>=1.)return 0.;
  float x=u<cut.w?u/cut.w:(1.-u)/(1.-cut.w);
  float h=pow(1.-(1.-x)*(1.-x),u<cut.w?.5+.25*r.x:.6+.35*r.y);
  h*=1.+.05*sin(u*(34.+14.*r.z)+6.*r.w)+.07*sin(u*9.+side*3.14);
  if(cut.y>1.){
    float p=u*cut.y+.25*(r.z-.5)+.08*side*(r.w-.5);
    h*=1.-cut.z*pow(.5+.5*cos(6.283185*p),1.4)*smoothstep(0.,.12,u)*(1.-smoothstep(.86,1.,u));
  }
  return cut.x*(.9+.2*r.y)*h;
}
`

// The ground shader chooses among five species. Return those exact
// profiles directly inside its litter loop, without indexing all plants.
const fallen = ['aspen', 'maple', 'oak', 'birch', 'willow']
export const fallenGLSL = 'vec4 fallenShape(int pick){\n' + fallen.map((id, index) => {
  const profile = blades[natives.findIndex(s => s.id === id)]
  const branch = index === fallen.length - 1 ? '' : 'if(pick==' + index + ')'
  return branch + 'return vec4(' + profile.map(float).join(',') + ');\n'
}).join('') + '}\n'

// Every column has std140 array stride 16. vec3 and vec4 have this same
// stride in WGSL. Keep the packed scalars in a vec3 for that reason.
function speciesTable() {
  const columns = {
    kindLeaf: col(i => i.leaf),
    kindOld: col(i => i.old),
    kindBark: col(i => i.bark),
    kindPetal: col(i => i.petal),
    kindMiddle: col(i => i.middle),
    kindSpine: col(i => i.spine),
    kindSeed: col(i => i.seed),
    // Reach, crown shape, response to wind, tree flag.
    kindForm: natives.map((s, i) => [
      spread[i],
      s.form !== 'boughs' ? -1 : s.leaf === organs.needles && s.genome.apical > 0.7 ? 1 : 0,
      s.give,
      s.tree ? 1 : 0,
    ]),
    // Cracking, depth, shedding and banding of mature bark.
    kindRind: natives.map(({ genome: g }) => {
      const { cracked, cork } = skin(g, 0.2)
      return [cracked, Math.min(1, 0.35 + 60 * cork), g.sheds, smooth(g.yields * 2 - 0.5)]
    }),
    // Leaflet width, divisions, lobes and stalk attachment.
    kindCut: natives.map(({ genome: g }) => [
      g.leaflets < 2 ? 0.6 : Math.min(0.92, Math.max(0.3, g.slim * leafletOf(g) * Math.max(3, g.leaflets))),
      g.leaflets < 2 ? g.slim : g.again,
      g.fan > 0.5 && g.leaflets >= 2 ? 0.93 : Math.max(g.cut, g.split),
      g.shield > 0.12 ? 1 : g.thick > 0.3 ? -1 : 0,
    ]),
    kindEdge: natives.map((s) => [...edgeOf(s.genome), 0.3 * s.genome.gloss]),
    kindBlade: blades,
    // Winter leaf loss, drought sensitivity, width of palm lobes.
    kindTraits: natives.map(({ tree, genome: g }, i) => [
      falls[i] ? 1 : 0, tree ? 0 : wilts(g), Number((g.palm > 0.5 ? Math.max(0.05, g.cut) : 0).toFixed(3)),
    ]),
    // Needle length, lean, count per unit and aspect ratio.
    kindNeedle: natives.map(({ leaf, genome: g }) => leaf === organs.needles
      ? [needleOf(g), g.lean + 0.2, g.tuft > 8 ? 9 : 7.5, g.tuft > 8 ? 0.02 : 0.042].map(v => Number(v.toFixed(4)))
      : [0, 0, 0, 0]),
    // Layers of the foliage and needle atlases, and the frond crown flag.
    kindField: field.map(([a, b], i) => [a, b, natives[i].form === 'fronds' ? 1 : 0]),
    // Fan shape, green stems, width of a leaf bunch and droop.
    kindFar: natives.map(({ leaf, genome: g }) => [
      leaf === organs.fan ? 2 : 1,
      g.swell > 0.5 || g.wood < 0.3 || g.joint > 0.5 ? 1 : 0,
      Number((g.slim * (g.holds < 0.5 ? 2 : 1)).toFixed(4)),
      Number((leaf === organs.needles ? Math.min(0.5, Math.max(0.36, 2.6 * needleOf(g))) : g.weep).toFixed(3)),
    ]),
  }
  const name = 'PlantKinds'
  const data = new Float32Array(Object.keys(columns).length * natives.length * 4)
  let declaration = 'uniform ' + name + ' {\n', table = 'struct PlantTable {\n', cursor = 0
  for (const [key, rows] of Object.entries(columns)) {
    const width = rows[0].length
    if ((width !== 3 && width !== 4) || rows.length !== natives.length) throw Error('Invalid plant column ' + key)
    declaration += '  vec' + width + ' ' + key + '[' + rows.length + '];\n'
    table += `  ${key}: array<vec${width}f, ${rows.length}>,\n`
    for (const row of rows) {
      if (row.length !== width) throw Error('Invalid plant row in ' + key)
      for (let i = 0; i < width; i++) data[cursor + i] = rounded(row[i])
      cursor += 4
    }
  }
  return { name, data, declaration: declaration + '};\n', wgsl: table + `}\nvar<uniform> ${name}: PlantTable;\n` }
}
export const species = speciesTable()

export const kindsGLSL =
  species.declaration +
  fallGLSL +
  bladeShape +
  `int kindAt(float species){return clamp(int(species+.5),0,${natives.length - 1});}
bool kindGrown(float species){return species>${grown - 0.5};}
/** Mean colour of a mass of leaves, which shade each other and turn their
 * edges to the light. Leaves of trees in full green return about 7 % of red
 * light, 11 % of green and 3 % of blue, as on photos of real woods. A stem that is green itself keeps the colour of its skin. */
vec3 kindFoliage(int k){vec3 c=kindLeaf[k];if(kindForm[k].w>.5&&kindForm[k].y<.5)c*=vec3(.84,.84,.76);return kindForm[k].z<.05?c*.9:mix(vec3(dot(c,vec3(.25,.6,.15))),c,.86)*(kindForm[k].w>.5?.8:.6);}
/** How far a small plant has dried, 0 to 1. The fraction of its kind says how
 * dry the place is, see land/company.ts. Neighbours do not turn at once. */
float kindDry(float species,float seed){float s=2.5*fract(species);return s>0.?clamp(1.7*s-.35-.4*fract(seed*29.3),0.,1.)*kindTraits[kindAt(species)].y:0.;}
/** How far a tree is into the fall of its leaves, 0 to 1, and the share it lost. */
float kindTurn(float species,float seed){return kindTraits[kindAt(species)].x*fallAt(2.5*fract(species),seed);}
float kindBare(float species,float seed){return fallBare(kindTurn(species,seed));}
/** Its leaves, in the colours of autumn, or brown to pale straw. */
vec3 kindSere(vec3 hue,float species,float seed){float turn_=kindTurn(species,seed);if(turn_>0.){hue=mix(hue,kindOld[kindAt(species)]*(.62+.3*fract(seed*7.7)),smoothstep(0.,.4,turn_));return mix(hue,vec3(.2,.125,.065),.7*smoothstep(.55,1.,turn_));}float dry=kindDry(species,seed);return mix(hue,mix(vec3(.2,.135,.075),vec3(.36,.27,.16),fract(seed*7.7)),.88*dry);}
/** Drawn as a tree, with a crown of its own. */
bool kindTree(float species,float height){return kindGrown(species)?kindForm[kindAt(species)].w>.5:species<3.5&&height>=4.5;}
/** How far off a smaller plant is drawn from its own shape. */
uniform float detailGrain,plantFrame;
float plantArrival(float first){return smoothstep(0.,${float(plantFrames)},plantFrame-first);}
float plantSpan(float species,float height){return height*max(1.,2.*kindForm[kindAt(species)].x);}
float kindSeen(float species,float height){
  float scale=detailGrain>0.?max(45.,1./(${float(branchPixels)}*detailGrain)):45.;
  return clamp(scale*plantSpan(species,height),16.,47.);
}
float plantCover(float species,float height,float d){
  float px=plantSpan(species,height)/max(.000001,detailGrain*d);
  return smoothstep(${float(forms.shrub.forms[1].until)},${float(fading.from)},px);
}
bool kindBroad(float species){return species>2.5&&!(kindGrown(species)&&(${natives
    .map((s, i) => (i >= grown && s.leaf === organs.needles ? `kindAt(species)==${i}` : ''))
    .filter(Boolean)
    .join('||')}));}
`
