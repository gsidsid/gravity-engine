import { before, finish, position, splice, spliced, surface, surfaceShader } from './splice'
import { buriedGLSL, canopyGLSL, plantSnowGLSL } from './canopy'
import { crownReach } from './trees'

/** Foliage between a point in a crown and the sun or sky. Lengths are in
 * heights of the tree, with its foot at the origin. */
const crown =
  `
float reachOf(float species){return species<.5?${crownReach[0]}:species<1.5?${crownReach[1]}:species<2.5?${crownReach[2]}:species<3.5?${crownReach[3]}:.75;}
// The older kinds in linear light near that of real leaves. In the cold season
// (genesis/fall.ts) larch turns to gold and aspen to yellow.
vec3 lively(float species,float seed){
  if(species<1.5)return vec3(1.);
  float turned=smoothstep(0.,.4,clamp(3.25*fract(species)-.3*fract(seed*29.3),0.,1.));
  if(species<3.5){
    // leafTint runs from green to dry. This takes its place, so that no tree
    // is golden in the summer or green when it has turned.
    float dry=fract(seed*15.33);
    vec3 first=species<2.5?mix(vec3(.197,.207,.119),vec3(.377,.311,.171),dry):mix(vec3(.152,.227,.118),vec3(.303,.294,.164),dry);
    vec3 green=species<2.5?vec3(.179,.221,.107):vec3(.176,.232,.109),gold=species<2.5?vec3(.358,.274,.094):vec3(.364,.318,.1);
    return mix(green*mix(vec3(.94,.97,1.02),vec3(1.12,1.04,.94),dry),gold*mix(vec3(1.,.92,1.),vec3(1.,1.05,1.),dry),turned)/first;
  }
  return species<4.5?vec3(.9,1.,1.02):vec3(1.12,1.14,1.32);
}
// A new pattern each frame, for the later stages to average.
uniform float tick;
float grainAt(vec2 pixel){
  return fract(52.9829189*fract(dot(pixel+5.588238*tick,vec2(.06711056,.00583715))));
}
` +
  String.raw`
float crownEdge(float h,float reach,float conifer){
  float cone=reach*1.15*(1.02-h)*smoothstep(.03,.15,h);
  float t=(h-.6)/.41;
  return max(.004,mix(reach*sqrt(max(0.,1.-t*t)),cone,conifer));
}
vec2 crownLightAt(vec3 q,vec3 toSun,float reach,float conifer){
  float thick=0.;
  for(int i=0;i<5;i++){
    vec3 p=q+toSun*(.02+.05*float(i));
    float edge=crownEdge(p.y,reach,conifer);
    thick+=.05*(1.-smoothstep(.55*edge,1.06*edge,length(p.xz)))*step(p.y,1.);
  }
  float edge=crownEdge(q.y,reach,conifer);
  float inner=1.-clamp(length(q.xz)/edge,0.,1.);
  return vec2(exp(-mix(min(8.,2./reach),15.,conifer)*thick),mix(1.,.42,inner)*mix(.62,1.,smoothstep(.0,.6,q.y)));
}
`

// Vegetation never enters the reflection cube. Atmosphere is integrated once
// from the final depth, so keep its four coefficients out of these interfaces.
const deferred = '#define DEFER_AIR\n'

/** Distant crowns, boughs and tussocks. */
export const cards = surfaceShader('foliage cards', ({ vertexSource, fragmentSource }) => {
  return {
    vertexSource:
      splice(deferred + vertexSource, [
        before('void main(){', crown + 'varying vec3 crownAt;varying vec4 crownForm;varying vec3 lookAt;\n'),
        before(
          'hue=leafTint(kind,seed);',
          `crownAt=vec3(axis.x*spread*width,vertical,axis.y*spread*width);
    crownForm=vec4(.46*width,kind<2.5?1.:0.,layer>1.5||bankGrass?0.:1.,seed);
    // Sedge fills out down to the root. Extend the volume used to shade
    // it below the soil, keeping the lower crown rim (.19) off the blades.
    if(!bankGrass&&abs(kind-7.)<.5)crownAt.y=.28+.72*vertical;
    lookAt=v;
    `,
        ),
      ]),
    fragmentSource: splice(deferred + fragmentSource, [
      before('uniform sampler2D atlas,relief;', surface + crown + 'uniform vec4 prevailing;\nvarying vec3 crownAt;varying vec4 crownForm;varying vec3 lookAt;\n'),
      before(
        'color=albedo*lit*(.581+.789*detail.r);',
        `gKind=3.;gRough=mix(.85,.62,leaf);
    gTone=natural(albedo*(.62+.74*detail.r));
    gSun=illumination.r;gAo=illumination.g;
    if(crownForm.z>.5){
      // Lay the flat picture of a crown over the round body it stands for.
      vec3 q=crownAt;
      float edge=crownEdge(q.y,crownForm.x,crownForm.y),off=length(q.xz);
      vec2 out_=normalize(lookAt.xz+1e-5);
      q.xz+=out_*sqrt(max(0.,edge*edge-off*off))*(.62+.5*detail.r);
      vec2 body=crownLightAt(q,sun,crownForm.x,crownForm.y);
      vec2 lean=vec2(-out_.y,out_.x)*(detail.b-.5)*1.3;
      gN=normalize(vec3(q.xz/edge+lean,mix(1.7*(q.y-.5),.5,crownForm.y)+.5*(detail.r-.5)).xzy);
      gSun*=body.x;gAo*=body.y*(.6+.5*detail.r);
    }else{
      gN=normalize(vec3(lookAt.x*.35+(detail.b-.5)*.5,1.,lookAt.z*.35));
      gSun*=mix(.3,1.,light.y);gAo*=mix(.4,1.,light.y);
    }
    `,
      ),
      [finish, 'grow();gl_FragColor=vec4(0.);'],
    ]),
  }
})

/** Grass blades, flowers and reeds. */
export const blades = surfaceShader('grass blades', ({ vertexSource, fragmentSource }) => {
  return {
    vertexSource: splice(vertexSource, [
      before('void main(){', 'uniform highp vec4 moisture;varying vec3 bladeN;varying vec2 bladeL;\n'),
      ['(1.-.19*climateAir.y);', '(1.-.19*climateAir.y*(1.-moisture.x*(1.-bloom)));'],
      ['albedo=surface*(fill+beam)*trait.y*ao*(', 'albedo=surface*trait.y*(1.25*('],
      ['fract(seed*73.41));', 'fract(seed*73.41)));'],
      before(
        position,
        `bladeN=vec3(r.x*.55+part.x*.3,1.,r.y*.55+part.z*.3);
  bladeL=illumination.rg*vec2(mix(.35,1.,smoothstep(.0,.6,part.y)),ao);
  `,
      ),
    ]),
    fragmentSource: splice(fragmentSource, [
      before('varying vec3 albedo;', surface + 'varying vec3 bladeN;varying vec2 bladeL;\n'),
      [
        'gl_FragColor=vec4(haze(albedo*(1.+.064*softness+gloss)),1.);',
        `exposedLeaf=1.-softness;
  gN=normalize(bladeN);gTone=natural(albedo*(1.+gloss));gRough=.58;gKind=3.;
  gSun=bladeL.x;gAo=bladeL.y;grow();gl_FragColor=vec4(0.);`,
      ],
    ]),
  }
})

/** The woodland floor: litter, roots, fallen timber, heath. */
export const undergrowth = surfaceShader('undergrowth', ({ vertexSource, fragmentSource }) => {
  return {
    vertexSource,
    fragmentSource: splice(fragmentSource, [
      before('varying vec3 tint,surfacePoint,normalAt,eye;', surface),
      ['color*=1.-.17*wet;', 'color*=1.-.17*wet*(wood>.5?1.:1.-moisture.x);'],
      before(
        'float incidence=dot(n,sun);',
        `gN=wood>.5?n:normalize(n*sign(n.y+.001)+vec3(0.,.9,0.));
  gTone=natural(color);gRough=mix(.62,.88,wood);gKind=wood>.5?1.:3.;
  gSun=illumination.r;gAo=illumination.g;
  `,
      ),
      [finish, 'grow();gl_FragColor=vec4(0.);'],
    ]),
  }
})

/** Trees near the camera, with real limbs and sprays. */
export const boughs = surfaceShader('tree boughs', ({ vertexSource, fragmentSource }) => {
  return {
    vertexSource: splice(deferred + vertexSource, [
      before('void main(){', crown + 'varying vec2 bough;varying vec3 bulge;varying float shown;\n'),
      ['+1.38*h*seed', ''],
      ['vec3 leaf=leafTint(species,seed);', 'vec3 leaf=leafTint(species,seed)*lively(species,seed);'],
      ['q.xz*=grow;', 'shown=species<3.5&&origin.w>=4.5?1.-smoothstep(38.,47.,d):grow;grow=shown>0.?species<3.5&&origin.w>=4.5?1.:grow:0.;q.xz*=grow;'],
      before(
        position,
        `bough=grow>.001?crownLightAt(q/vec3(grow,1.,grow),sun,reachOf(species)*fullness,species<2.5?1.:0.):vec2(1.);
  bulge=normalize(vec3(q.x,(species<2.5?.16:species<3.5?.9*(q.y-.45):.35+.5*q.y),q.z)+vec3(0.,.001,0.));
  // The ground's own copy of this crown's shadow would darken it twice.
  illumination.r=mix(illumination.r,illumination.r/max(.43,1.-.57*groundShade),.6);
  `,
      ),
    ]),
    fragmentSource: splice(deferred + fragmentSource, [
      before('uniform sampler2D shoots;', surface + crown + 'uniform vec4 prevailing;\nvarying vec2 bough;varying vec3 bulge;varying float shown;\n'),
      ['step(2.6,scale.y)', 'float(scale.y>2.6)*float(abs(scale.y-4.)>.5)'],
      before('vec3 n=normalize(barkAxis);', 'if(grainAt(gl_FragCoord.xy)>=shown)discard;\n '),
      before(
        'float incidence=dot(n,sun);',
        `vec3 skin=mix(tint*variation,tint*variation*vec3(.47,.67,.384),moss);
 gN=scale.x>.5?normalize(bulge+.45*n*sign(dot(n,bulge)+.001)):n;gTone=natural(skin*mix(.9,1.22,leaf));gRough=mix(.9,.55,leaf);gKind=scale.x>.5?3.:1.;
 gSun=illumination.r*bough.x;gAo=illumination.g*bough.y*(.6+.4*smoothstep(.02,.76,root));
 `,
      ),
      [finish, 'grow();gl_FragColor=vec4(0.);'],
    ]),
  }
})

/** Around any of the above: the plant stands in the snow that lies, and carries
 * what fell on it. */
export const snowy = spliced(({ vertexSource, fragmentSource }) => {
  const done = 'grow();gl_FragColor=vec4(0.);'
  return {
    vertexSource: splice(vertexSource, [
      before('void main(){', canopyGLSL + buriedGLSL + 'varying vec3 ladenAt;\n'),
      before(position, 'p.y-=buried(p,.3);ladenAt=(world*vec4(p,1.)).xyz;\n  '),
    ]),
    fragmentSource: splice(fragmentSource, [
      before(
        'void main(){',
        canopyGLSL +
          plantSnowGLSL +
          `varying vec3 ladenAt;
void settle(){
  if(laden.x+laden.y<=.002)return;
  bool leafy=gKind>2.5;
  // A shape stands for many leaves, and some of them always lie level.
  vec3 up=normalize(gN+vec3(0.,leafy?.45:0.,0.));
  if(snowPlant(ladenAt,up,leafy?.8:.3,leafy?.9:.3,0.,gTone,gRough,gN)>.6)gKind=1.;
}
`,
      ),
      [done, done],
    ]).replaceAll(done, 'settle();' + done),
  }
})
