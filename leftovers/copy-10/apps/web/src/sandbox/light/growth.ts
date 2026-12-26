import { surfaceOutputs } from './glsl'
import { crownReach, portrait } from './trees'

// Hands the ground and its plants to the light stage. Their own shaders keep
// deciding shape, placement and colour. Just before each one starts to light
// itself, the values are written out as a surface instead. What follows no
// longer reaches the picture, so the compiler drops it.

type Source = { vertexSource: string; fragmentSource: string }

function splice(source: string, edits: readonly (readonly [find: string, put: string])[]) {
  for (const [find, put] of edits) {
    const at = source.indexOf(find)
    if (at < 0) throw Error('Plant shader changed near: ' + find.slice(0, 60))
    source = source.slice(0, at) + put + source.slice(at + find.length)
  }
  return source
}
const before = (find: string, put: string) => [find, put + find] as const
const position = 'gl_Position=worldViewProjection*vec4(p,1.);'
const finish = 'gl_FragColor=vec4(haze(color),1.);'

const surface =
  surfaceOutputs +
  String.raw`
uniform mat4 world;
vec3 gN=vec3(0.,1.,0.),gTone=vec3(.1);
float gRough=.9,gSun=1.,gAo=1.,gKind=1.;
// These sources mix display colours. Measured leaves and soils reflect a
// little more than such a colour does once it is linear.
vec3 natural(vec3 c){
  c=pow(max(c*1.36,vec3(0.)),vec3(2.2));
  // Living greens are duller than paint: chlorophyll still returns some red
  // and blue, and dry stalks grey the yellow.
  float g=dot(c,vec3(.25,.6,.15));
  return mix(vec3(g)*vec3(1.06,1.,.82),c,.76);
}
void grow(){
  gTone*=1.-.3*climateAir.y;
  gRough=mix(gRough,gRough*.62,climateAir.y);
  lumenSurface(normalize(mat3(world)*gN),gTone,gRough,0.,clamp(gSun,0.,1.),clamp(gAo,0.,1.),gKind,0.);
}
`
/** Foliage between a point in a crown and the sun or sky. Lengths are in
 * heights of the tree, with its foot at the origin. */
const crown =
  `
float reachOf(float species){return species<.5?${crownReach[0]}:species<1.5?${crownReach[1]}:species<2.5?${crownReach[2]}:species<3.5?${crownReach[3]}:.75;}
// A new pattern each frame, for the later stages to average.
float grainAt(vec2 pixel,float seconds){
  return fract(52.9829189*fract(dot(pixel+5.588238*floor(mod(seconds*61.,64.)),vec2(.06711056,.00583715))));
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
  return vec2(exp(-15.*thick),mix(1.,.42,inner)*mix(.62,1.,smoothstep(.0,.6,q.y)));
}
`

const portraitAt = `
uniform sampler2D crownTone,crownShape;
void pose(){
  float grain=grainAt(gl_FragCoord.xy,prevailing.z),other=fract(grain*7.31+.37),third=fract(grain*13.7+.71);
  if(grain>smoothstep(38.,47.,crownAt.z))discard;
  float side=(atan(lookAt.z,lookAt.x)-crownForm.w)/6.2831853*${portrait.sides}.;
  float tilt=asin(clamp(lookAt.y,-1.,1.));
  tilt=tilt<${portrait.tilts[1]}?max(0.,tilt/${portrait.tilts[1]}):min(2.,1.+(tilt-${portrait.tilts[1]})/${(portrait.tilts[2] - portrait.tilts[1]).toFixed(3)});
  side=mod(floor(side+other),${portrait.sides}.);tilt=floor(tilt+.999*third);
  float index=floor(crownForm.y+.5)*${portrait.sides * portrait.tilts.length}.+tilt*${portrait.sides}.+side;
  vec2 grid=vec2(${portrait.across}.,${portrait.down}.),cell=vec2(mod(index,grid.x),floor(index/grid.x));
  vec2 uv=clamp(crownAt.xy,-.98,.98)*.5+.5,dx=dFdx(crownAt.xy)*.5/grid,dy=dFdy(crownAt.xy)*.5/grid;
  // Beyond the fifth level neighbouring portraits run into each other.
  float pixels=max(length(dx),length(dy))*${portrait.across * portrait.width}.,cap=min(1.,14./max(pixels,1e-4));
  vec4 a=textureGrad(crownTone,(cell+uv)/grid,dx*cap,dy*cap);
  if(a.a<mix(.42,.08+.84*fract(grain*3.17+.13),smoothstep(.8,2.2,pixels)))discard;
  vec4 b=textureGrad(crownShape,(cell+uv)/grid,dx*cap,dy*cap);
  a.rgb/=a.a;
  vec3 n=b.rgb/b.a*2.-1.;
  float c=cos(crownForm.w),s=sin(crownForm.w);
  gN=normalize(vec3(c*n.x-s*n.z,n.y,s*n.x+c*n.z));
  vec3 right=normalize(vec3(lookAt.z,0.,-lookAt.x)),up=cross(lookAt,right);
  vec3 q=vec3(0.,.5,0.)+right*crownAt.x*${portrait.half[0]}*crownForm.x+up*crownAt.y*${portrait.half[1]}+lookAt*(a.b-.5)*crownForm.x;
  vec2 body=crownLightAt(q,sun,reachOf(crownForm.y)*crownForm.x,crownForm.y<2.5?1.:0.);
  gTone=natural(mix(wood*.8,hue*1.22,a.g)*a.r*2.);
  gKind=a.g>.3?3.:1.;gRough=mix(.9,.55,a.g);
  gSun=illumination.r*body.x;gAo=illumination.g*body.y;
}
`

/** Rocks, distant crowns, boughs and tussocks. */
export function cards({ vertexSource, fragmentSource }: Source): Source {
  return {
    vertexSource:
      splice(vertexSource, [
        before('void main(){', 'varying vec3 crownAt;varying vec4 crownForm;varying vec3 lookAt;\n'),
        before(
          'hue=leafTint(kind,seed);',
          `crownAt=vec3(axis.x*spread*width,vertical,axis.y*spread*width);
    crownForm=vec4(.46*width,kind<2.5?1.:0.,layer>1.5||bankGrass?0.:1.,seed);
    lookAt=v;
    `,
        ),
        before(
          position,
          `if(layer>-.5&&layer<1.5&&kind<3.5&&origin.w>=4.5){
    // A portrait of the grown tree, turned towards the lens.
    float H=layer<.5&&range>32.?origin.w:0.;
    vec3 middle=landPoint(origin.xyz)+vec3(0.,.478*origin.w,0.);
    vec3 d=normalize(cameraPosition-(world*vec4(middle,1.)).xyz);
    vec3 right=normalize(vec3(d.z,0.,-d.x)+vec3(1e-5,0.,0.)),up=cross(d,right);
    float full=.665+.691*fract(72.347*seed);
    p=middle+H*(right*position.x*${(2 * portrait.half[0]).toFixed(2)}*full+up*(position.y-.5)*${(2 * portrait.half[1]).toFixed(2)});
    crownAt=vec3(position.x*2.,position.y*2.-1.,range);
    crownForm=vec4(full,kind,2.,6.28318*seed);
    lookAt=d;
  }
  `,
        ),
      ]),
    fragmentSource: splice(fragmentSource, [
      before('uniform sampler2D atlas,relief;', surface + crown + 'uniform vec4 prevailing;\nvarying vec3 crownAt;varying vec4 crownForm;varying vec3 lookAt;\n'),
      before('void main(){', portraitAt),
      before(
        'vec4 branch=texture2D(atlas,coordinates.xy);',
        'if(crownForm.z>1.5){pose();grow();gl_FragColor=vec4(0.);return;}\n    ',
      ),
      before(
        'vec3 ambient=vec3(.41,.464,.536)',
        `gN=n;gTone=natural(stone*(.361+.743*hue.x));gRough=.86;
    gSun=illumination.r;gAo=illumination.g*(.55+.45*smoothstep(-.5,.4,radial.y));
    `,
      ),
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
}

/** Grass blades, flowers and reeds. */
export function blades({ vertexSource, fragmentSource }: Source): Source {
  return {
    vertexSource: splice(vertexSource, [
      before('void main(){', 'varying vec3 bladeN;varying vec2 bladeL;\n'),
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
        `gN=normalize(bladeN);gTone=natural(albedo*(1.+gloss));gRough=.58;gKind=3.;
  gSun=bladeL.x;gAo=bladeL.y;grow();gl_FragColor=vec4(0.);`,
      ],
    ]),
  }
}

/** The woodland floor: litter, roots, fallen timber, heath. */
export function undergrowth({ vertexSource, fragmentSource }: Source): Source {
  return {
    vertexSource,
    fragmentSource: splice(fragmentSource, [
      before('varying vec3 tint,surfacePoint,normalAt,eye;', surface),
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
}

/** Trees near the camera, with real limbs and sprays. */
export function boughs({ vertexSource, fragmentSource }: Source): Source {
  return {
    vertexSource: splice(vertexSource, [
      before('void main(){', crown + 'varying vec2 bough;varying vec3 bulge;varying float shown;\n'),
      ['+1.38*h*seed', ''],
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
    fragmentSource: splice(fragmentSource, [
      before('uniform sampler2D shoots;', surface + crown + 'uniform vec4 prevailing;\nvarying vec2 bough;varying vec3 bulge;varying float shown;\n'),
      before('vec3 n=normalize(barkAxis);', 'if(grainAt(gl_FragCoord.xy,prevailing.z)>=shown)discard;\n '),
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
}

/** The ground itself, until its new tiles write a surface of their own. */
export function ground({ vertexSource, fragmentSource }: Source): Source {
  return {
    vertexSource,
    fragmentSource: splice(fragmentSource, [
      before('varying vec3 landPoint,side,eye;', surface),
      ['vec3 color=ground*lit;', 'vec3 color=ground;'],
      before(
        'color+=beamTint()*beam*(.024*rock',
        `gN=n;gRough=mix(mix(.94,.82,rock),.12,sat(slick*1.2));
  gRough=mix(gRough,.7,snow);
  gSun=illumination.r*(1.-.91*coverLight)*(1.-.92*roots.x)*soilLight.x;
  gAo=sat(illumination.g*(1.-.51*diffuseCover)*(.84+.25*fractured)*(1.-.58*roots.g)*soilLight.y);
  vec3 open=color;
  `,
      ),
      [
        'wet,illumination.g,\n          beam*sat(dot(sun,normalize(side))),prevailing.z);',
        'wet,1.,.46,prevailing.z);\n  open=mix(open,color,paved);gN=normalize(mix(gN,side,.85*paved));gRough=mix(gRough,.78,paved);',
      ],
      [finish, 'gTone=natural(open);grow();gl_FragColor=vec4(0.);'],
    ]),
  }
}
