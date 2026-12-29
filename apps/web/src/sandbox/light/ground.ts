import { reflectedSurface } from './glsl'
import { chartGLSL } from '../genesis/lawn'
import { heldSlope } from './climate'
import { leafGLSL } from './leaf'
import { before, finish, splice, surface, surfaceShader } from './splice'

// The light stage takes the light of everything far away from one small picture
// of the surroundings. The ground has to be lit in there: half of what falls on
// a steep slope comes from the land below it.
const glimpsed = reflectedSurface + `
uniform vec4 mantle;
vec4 seenAround(){
  vec3 n=normalize(mat3(world)*gN);
  return vec4(haze(reflectedTone(gTone,max(0.,dot(n,sun))*gSun,(.6+.4*n.y)*gAo)),1.);
}
vec4 groundMark(){
#ifdef TILED
  // Forward depth becomes coarse through the cabin glass. The reciprocal
  // clip W still distinguishes neighbouring slopes. Keep forward depth
  // in 16 m units, with the opposite sign to pre-lit colour. Even at
  // 1,000 km this stays within the half-float range of the attachment.
  if(gl_FragCoord.z>.999996)
    return vec4(0.,0.,0.,-.0625/max(gl_FragCoord.w,1e-6));
#endif
  return vec4(0.);
}
`

const waterSurface = `// Water is one surface, whatever the ground under it is like.
    gTone=mere.tone;gRough=mere.rough;gCrease=1.;
    gN=normalize(vec3(mere.lean.x,1.,mere.lean.y));
    gAo=sat(illumination.g*(1.-.92*shade)*(1.-.024*woodShade));
    if(mere.raft<.5){
      // Between two leaves the water is as smooth as anywhere.
      lumenSurface(normalize(mat3(world)*gN),gTone,min(gRough,.17),.02,clamp(gSun,0.,1.),.25+.75*gAo,5.,0.);
      gl_FragColor=glimpse.a>0.?seenAround():groundMark();
      return;
    }
    // Leaves are never a mirror, or their rims would show a bright sky that the
    // trees over them hide.
    gRough=max(gRough,.5);`

const openPool = `#if defined(CONTACT_GROUND) && defined(CHARTED) && defined(NO_DESERT_TILE) && (defined(NO_GROUND_SNOW) || defined(WARM_TILE)) && !defined(YARD_EDGE)
  // A verified snow-free contact patch can have open water as far
  // as the eye sees. Keep heave, shadow and all water detail. Before
  // the forest roof, fully covered water replaces every soil output,
  // provided there is no heath lighting, even at full living cover.
  vec2 canopy=overhead(p,range,1.-n.y);
  if(pooled>-.45&&range<=320.&&1.-smoothstep(270.,277.,yearly())<=.01){
    float salt=salinity(p.y);
    Mere mere=waterAt(p,pooled,footing,range,salt);
    if(mere.water>=1.){
      float shade=canopy.x;
      float woodShade=timber(pooled,range,1.,salt,0.);
      vec2 roots=rootShade(shadowsTexture,shadowsSampler,focus,p.xz,range,canopy.y);
      gSun=sunshine(shaded,smoothstep(60.,450.,range),dapple(p,sun,shade),roots.x,1.-.042*woodShade);
      ${waterSurface}
      grow();gl_FragColor=glimpse.a>0.?seenAround():groundMark();
      return;
    }
  }
  #define READ_CROWNS
#endif
`

/** Hands the ground of land/ground.ts to the light stage as a surface. */
export const ground = surfaceShader('terrain', ({ vertexSource, fragmentSource }) => {
  return {
    // Only the cube consumes the vertex fog integral. Primary terrain
    // gets its atmosphere from actual depth after lighting. Both keep
    // the same solar exposure and sky occlusion computed just above.
    vertexSource: splice(vertexSource, [
      before('uniform float viewDistance;', 'uniform vec4 glimpse;\n'),
      before('#ifdef CLOSE_GROWTH', '  if(glimpse.a<=0.){veil=vec3(0.);transmission=1.;return;}\n'),
    ]),
    fragmentSource: splice(fragmentSource, [
      before(
        'varying vec3 landPoint,eye;',
        surface + glimpsed + leafGLSL + '#ifdef CHARTED\n' + chartGLSL + '#endif\n',
      ),
      // This is exactly haze(lit) once the ray no longer transmits any
      // land light. Keep depth and silhouette. No camera pixel takes it.
      before(
        '  // Level ground is seen from above',
        '  if(glimpse.a>0.&&transmission<=0.){gl_FragColor=vec4(veil,1.);return;}\n',
      ),
      before('  Rift rift=Rift(', openPool),
      // Only retire soil detail once this draw's weather pass is certain
      // to hide it. The slope over a whole bank still shapes its light.
      before(
        '  // Grass that a dry season turned to straw',
        `  vec3 bankNormal=n;
  float buried=0.;
  if(mantle.x+mantle.y>0.&&glimpse.a<=0.&&biome.w<.02&&oldIce<=.01&&dry.z<=.02*(1.-.65*dry.w)&&pooled<=-.45){
    float height=(world*vec4(p,1.)).y-range*range*mantle.w-2.;
    float full=max(mantle.x,mantle.y*smoothstep(mantle.z,mantle.z+28.,height));
    vec3 tilt=grad*.5+face.lean*mix(mix(.2,.75,scree),1.1,rock);
    bankNormal=normalize(n+tilt-dot(n,tilt)*n);
    float steep=length(bankNormal.xz)/max(bankNormal.y,.01);
    buried=full*(1.-stays(.79,range))*(1.-smoothstep(.14,${heldSlope.toFixed(4)},steep));
    if(buried>=1.){
      gN=bankNormal;gTone=vec3(.69,.71,.735);
      grow();gl_FragColor=groundMark();
      return;
    }
  }
`,
      ),
      // The ground counts as solid, but the leaves of far woods also pass light on.
      before('crowns=mix(crowns,vec3(.8,.86,.91)', 'crowns*=1.+.7*leafThin(crowns);\n    '),
      [
        'vec3 color=ground*(ambient+beamTint()*beam*(1.36*direct+.05)*mix(1.,cavity,.5));',
        'vec3 color=ground;',
      ],
      before(
        'float glint=',
        `gN=n;gRough=mix(mix(mix(coarse_,.8,rock),.82,snow),.12,sat(slick*1.2));gRough=mix(gRough,iceRough,blue);gRough=mix(gRough,.55,rift.share);
  // Still water lies level. Thin ice covers it where the day stays below freezing.
  float still_=pond*(1.-snow),lid=1.-smoothstep(272.,274.,biome.z);
  gRough=mix(gRough,mix(.05,.2,lid),still_);
  gN=normalize(mix(gN,vec3(.012*swell(p.xz/.7).z,1.,.012*swell(p.xz/.7).w),still_));
  gSun=beam;
  float carved=max(.02,hollow*cavity);
  gAo=sat(ao/carved);gCrease=pow(sat(carved),1.+.8*rock);
  vec3 open=color;float open_=1.;
  `,
      ),
      [
        'wet,illumination.g,\n          beam*sat(dot(sun,normalize(side.xyz))),prevailing.z);',
        'wet,1.,.46,prevailing.z);\n  open=mix(open,color,paved);open_=1.-paved;gN=normalize(mix(gN,normalize(side.xyz),.85*paved));gRough=mix(gRough,.78,paved);',
      ],
      // The darkest turf is meant for a sky that also lit it by itself.
      [
        finish,
        `gTone=natural(open);
  gTone=mix(gTone,weathered(gTone),max(max(rock,scree),pebbles)*(1.-snow)*open_);
  gTone=mix(gTone,mix(vec3(.55,.585,.63),vec3(.69,.71,.735),sat(mid.z+.4*(broad.w-.5)))*(1.-.3*lip),snow*open_*(1.-.35*lip));
  gTone=mix(gTone,iceTone,blue*open_);
  gTone=mix(gTone,rift.tone,rift.share*open_);
  gTone=mix(gTone,mix(mix(vec3(.05,.038,.02),vec3(.012,.015,.013),shoal),mix(vec3(.2,.25,.28),vec3(.42,.49,.53),fine.z),lid),still_*open_);
  gTone+=.032*vec3(.8,1.,.42)*living*(1.-rock)*(1.-snow)*(1.-sat(dot(gTone,vec3(6.))));
#ifdef CHARTED
  // Its share first: far away, and under rock and snow, none of it shows.
  float shown_=(1.-max(mere.water,.85*mere.mud))*(1.-pan)*(1.-.95*raw)*(1.-.8*floor_)*(1.-trodden)*(1.-claimed)*(1.-smoothstep(120.,400.,range))*(1.-rock)*(1.-snow)*(1.-scree)*open_;
#ifdef SHORE
  shown_*=(1.-sandy)*smoothstep(.02,.5,p.y-SHORE+.8*(fine.z-.5)+.6*(mid.z-.5));
#endif
  if(shown_>0.){
    vec4 low=chartOf(p.xz+2.6*smoothstep(8.,45.,range)*ragged);
    low.a*=shown_;
    float coarse=max(length(px),length(py)),narrow=min(length(px),length(py));
    float stands=smoothstep(3.,9.,range)*rich,turfy=1.;
    if(low.a>0.){
      // Bare soil and sand have no tufts.
      if(stands<1.&&rich>0.)turfy=mix(1.,tufts(p.xz,coarse),rich);
      if(stands>0.)turfy=mix(turfy,upright(p.xz,v,chartHeight,narrow),stands);
    }
    vec3 cover_=low.rgb*weave*turfy*matted;
    // Blades pass light on to each other, see leaf.ts.
    cover_*=1.+.3*rich*leafThin(cover_);
    if(low.a>0.&&biome.w>.01){
      float shed_=.9*sat(biome.w)*(.2+.8*smoothstep(.05,.5,shade))*(1.-.5*smoothstep(.5,.9,biome.x));
      cover_=fallen(cover_,p.xz,shed_,biome.x,min(coarse,1.6*sqrt(coarse*narrow)),
        vec3(leafVisible(range),floorVisible(.6,range),floorVisible(2.3,range)));
      // The mean of the leaf layer still scatters light once individual
      // blades are smaller than a pixel. Wet leaves are a little smoother.
      gRough=mix(gRough,mix(.91,.72,sat(climateAir.y)),.62*shed_*low.a);
    }
    gTone=mix(gTone,mix(cover_,natural(brush.rgb),brush.a),low.a);
    gAo=mix(gAo,sat(illumination.g*(1.-.5*shade))*(1.-.58*roots.y)*mattedLight.y,low.a);gCrease=mix(gCrease,1.,low.a);
    gSun=mix(gSun,illumination.r*(1.-.91*flecked)*(1.-.92*roots.x)*mattedLight.x,low.a);
    gN=normalize(mix(gN,normalize(side.xyz),.35*low.a));
  }
#endif
  // Crowns are not in the traced scene. They hide most of the sky from the soil,
  // its light as well as its mirror image in wet ground.
  gAo*=1.-mix(.55,.15,mingled)*sat(1.3*biome.w);
  // Mud is dark and smooth, and hides the stones in it. It shines in the hollows
  // only. A tussock is moss and sedge down to the water.
  float mire=sat(mere.mud+mere.water);
  gTone=mix(gTone,mix(vec3(.026,.018,.011),vec3(.066,.047,.028),sat(.5+.6*fleck.x+.8*(mid.z-.5))),.95*mire);
  gTone=mix(gTone,mix(vec3(.03,.045,.012),vec3(.095,.12,.03),sat(.5+fleck.x+.6*(fine.z-.5))),.85*mere.mound);
  gRough=mix(gRough,mix(.47,.85,smoothstep(.3,.6,.5+.5*fleck.x+.6*(fine.z-.5))),mire);gRough=mix(gRough,.9,mere.mound);
  gN=normalize(mix(gN,normalize(side.xyz),.6*mire));gAo*=1.-.35*mire*sat(1.3*biome.w);
  if(mere.water>.5){
    ${waterSurface}
  }
  if(buried>0.)gN=normalize(mix(gN,bankNormal,buried));
  grow();gl_FragColor=glimpse.a>0.?seenAround():groundMark();`,
      ],
    ]),
  }
})
