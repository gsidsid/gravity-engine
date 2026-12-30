import { reflectedSurface } from './glsl'
import { chartGLSL } from '../genesis/lawn'
import { heldSlope } from './climate'
import { terrainAirGLSL } from '../renderer/terrainAir'
import { leafGLSL } from './leaf'
import { before, finish, splice, spliced, surface } from './splice'

// The light stage takes the light of everything far away from one small picture
// of the surroundings. The ground has to be lit in there: half of what falls on
// a steep slope comes from the land below it.
const glimpsed = reflectedSurface + `
uniform vec4 mantle;
uniform vec3 cameraPosition;
uniform vec4 waterLimits,shelterAt;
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

// At optical depth 10.4 at most 0.0031% of the surface radiance reaches
// the eye. Fade the fine material over another optical depth. Keep the
// original depth, sun, slope and sky exposure for the lighting passes.
const hiddenSoil = `
  gN=n;gTone=soilMean;gRough=.88;gAo=illumination.g;gSun=illumination.r;
  grow();gl_FragColor=groundMark();return;`
const obscured = `
#ifdef TERRAIN_AIR
  float airShare=0.;
  vec3 soilMean=vec3(0.);
  if(airScreen.x>0.&&glimpse.a<=0.&&range>420.&&n.y>.24&&
     yearly()>=271.5&&biome.z>=274.25&&dry.z<=.018*(1.-.65*dry.w)&&lasting.y<.29&&
#ifdef SHORE
     p.y>(SHORE)+18.&&
#endif
     fired.x<.019&&fired.w<.009){
    float depth_=groundDepth(detailGrain);
    if(depth_>10.4){
      airShare=airColumn.w*smoothstep(10.4,11.4,depth_);
      soilMean=mix(vec3(.096,.082,.068),vec3(.055,.087,.026),sat(green.x+.4*biome.w));
      if(airShare>=1.&&pooled<=-.45){${hiddenSoil}}
    }
  }
#endif
`

// Test the broken bank after frost has displaced it. On this footprint
// waterAt no longer resolves tussocks or blades. The forest roof can only
// reduce water coverage, so a dry result is final. Never predict a crown
// hit or alter the actual branch that writes the water material.
const obscuredBank = `
#ifdef TERRAIN_AIR
  if(airShare>=1.&&pooled>-.45){
    if(footing>=.6&&pooled<1.1){
      float bank=waterAt(p,pooled,footing,range,salinity(p.y)).water;
      if(bank<.49){${hiddenSoil}}
    }
    airShare=0.;
  }
#endif
`

const dimSoil = `
#ifdef TERRAIN_AIR
  if(airShare>0.&&mere.water<=.5){
    gN=normalize(mix(gN,normalize(side.xyz),airShare));
    gTone=mix(gTone,soilMean,airShare);gRough=mix(gRough,.88,airShare);
    gAo=mix(gAo,illumination.g,airShare);gSun=mix(gSun,illumination.r,airShare);
    gCrease=mix(gCrease,1.,airShare);
  }
#endif
`

// The same program draws through survey handoffs. A missing distance
// field, like a potential crown anywhere on the ray, keeps the full bed.
const woodedTile = 'defined(TILED) && defined(GLOBE) && defined(CHARTED) && defined(TEMPERATE_TILE)' +
  ' && defined(NO_GROUND_SNOW) && defined(NO_DESERT_TILE) && !defined(YARD_EDGE) && !defined(STREETS) && !defined(GRADED_SITE)'
const poolRay = `#if ${woodedTile}
uniform highp sampler2D crownGaps;
// The nearest occupied 8x8 block is at least (distance - .5) blocks
// from this block's center. Subtract the offset to the ray sample.
float crownRoom(vec2 uv,int blocks){
  vec2 at=clamp(uv,vec2(0.),vec2(1.))*float(blocks);
  ivec2 cell=min(ivec2(at),ivec2(blocks-1));
  vec2 off=abs(at-vec2(cell)-.5);
  float distance_=floor(255.*texelFetch(crownGaps,cell,0).r+.5);
  return 8.*(distance_-.5-max(off.x,off.y));
}
bool clearPool(vec2 p,vec3 v,vec3 n,float footprint){
  int size=textureSize(cover,0).x,blocks=textureSize(crownGaps,0).x;
  if(extent.z<=0.||size<64||blocks*8!=size)return false;
  vec2 uv=(p-extent.xy)/extent.z;
  // poolCanopy uses only the depth fallback outside .491 of the chart.
  if(max(abs(uv.x),abs(uv.y))>.493)return true;
  // Same two species as forestRoof. Its intercept is between the foot
  // and the taller tree, scaled by at most 40 * (.62 + .8) = 56.8.
  float mild_=biome.z-.5*max(0.,biome.z-max(200.+127.5*lasting.w,lasting.w<.004?biome.z:0.)-8.);
  vec2 climate=vec2(biome.x,mild_);
  float bound=57.*max(forestKind(climate,0.).a,forestKind(climate,1.).a)+.1;
  vec2 span=v.xz*(bound/max(.24,dot(n,v)/n.y))/extent.z;
  // Cover each half of the ray from its midpoint. poolCanopy reads
  // bilinear taps up to 1.5 times the coarser mip texel from the hit.
  // Leave room for rounding at 2, 4 and 8 texels per mip.
  float margin=footprint<6.?5.:footprint<18.?8.:15.;
  vec2 q=uv+.5;
  float room=min(crownRoom(q+.25*span,blocks),crownRoom(q+.75*span,blocks));
  return room>margin+.255*max(abs(span.x),abs(span.y))*float(size);
}
#endif
`

const exposedWater = `float shade=canopy.x;
      float woodShade=timber(pooled,range,1.,salt,0.);
      gSun=sunshine(shaded,smoothstep(60.,450.,range),dapple(p,sun,shade),roots.x,1.-.042*woodShade);
      ${waterSurface}
      grow();gl_FragColor=glimpse.a>0.?seenAround():groundMark();
      return;`

// Once fully submerged, heath and grass on the bed do not shadow the
// surface. Keep the same water depth, sedge, floating leaves, waves, root
// shadows and reflected sky as the long path. Test after heave and before
// the soil noise. The real roof of a distant forest can cover a pool.
const openPool = `#if defined(CONTACT_GROUND) && defined(CHARTED) && defined(NO_DESERT_TILE) && (defined(NO_GROUND_SNOW) || defined(WARM_TILE)) && !defined(YARD_EDGE)
  #define READ_CROWNS
  bool openWater=range<=320.&&1.-smoothstep(270.,277.,yearly())<=.01;
#elif defined(TILED) && defined(GLOBE) && !defined(YARD_EDGE) && !defined(STREETS) && !defined(GRADED_SITE) && (defined(CHARTED) || !defined(FOREST_FLOOR))
  // Judge liquid water by the current season. An annual mean below 277 K
  // can still describe a warm, snow-free floodplain. Leave cold ground,
  // ice, geothermal sites, shore wash and probe captures on the full path.
  bool openWater=glimpse.a<=0.&&biome.z>=274.25&&yearly()>=271.5&&oldIce<=.01&&
      dry.z<=.018*(1.-.65*dry.w)&&fired.x<.019&&fired.w<.009&&
      biome.w*smoothstep(320.,1150.,range)<=.015;
#ifdef SHORE
  openWater=openWater&&p.y>(SHORE)+2.2;
#endif
  #define READ_CROWNS
#endif
#ifdef READ_CROWNS
  // The crown map uses neighbouring positions for its mip level. Read it
  // while the bank and water still share a quad. An uncharted forest floor
  // also needs derivatives of the soil and stays on the long path above.
  vec2 canopy=overhead(p,range,1.-n.y);
  if(pooled>-.45&&openWater){
    float salt=salinity(p.y);
    Mere mere=waterAt(p,pooled,footing,range,salt);
    if(mere.water>=1.){
      vec2 roots=rootShade(shadows,focus,p.xz,range,canopy.y);
      ${exposedWater}
    }
  }
#if ${woodedTile}
  // On a temperate tile without snow, water deeper than .18 m has
  // zero procedural tree support when both crown samples are empty.
  // Retain the ordinary heath shadows on fine footprints.
  if(glimpse.a<=0.&&pooled>.181&&footing>=.35&&range>320.&&
     biome.z>=274.25&&fired.x<.019&&fired.w<.009&&
#ifdef SHORE
     p.y>(SHORE)+2.2&&
#endif
     biome.w*smoothstep(320.,1150.,range)>.015&&clearPool(p.xz,v,n,footing)){
    float salt=salinity(p.y);
    Mere mere=waterAt(p,pooled,footing,range,salt);
    // Both the canopy's local weight and the open-water weight
    // can force a full clearing. Preserve the blend between them.
    if(mere.water>.501&&(range<=2369.||mere.water>.921)){
      vec2 roots=rootShade(shadows,focus,p.xz,range,canopy.y);
      // Frozen ground can attenuate roots through bare patches below
      // 2 m or a blended pond above 17.9 m. Otherwise claimed is zero.
      if(roots.x<=0.||yearly()>=277.||(footing>=2.&&footing<=17.8)){
        ${exposedWater}
      }
    }
  }
#endif
#endif
`

// Read the guide just once, before treating any exposed earth. Keep the
// road paint, markings and their own wetness at their original depth.
const road = `  vec4 guide=roadAt(p.xz);
  float footprint=max(.047,.58*max(length(px),length(py)));
  float paved=1.-smoothstep(-footprint,3.1+4.*mid.z+footprint,guide.x);`

const substrate = `
#ifdef STREETS
${road}
#endif
  float planted=0.;
  if(moisture.x>0.&&glimpse.a<=0.){
    // Same curved height as the weather pass. Leave room for the depth
    // step both vertically and along the bent sea under an oblique ray.
    vec3 here=cameraPosition-eye;
    float radius=length(here.xz),bend_=waterLimits.z;
    float height=here.y+dot(here.xz,here.xz)*bend_;
    float error=waterLimits.w*range;
    float margin=.15+error*(abs(eye.y)+bend_*range*(2.*radius+range*error));
    float openAir=smoothstep(.05,1.8,height-waterLimits.x-margin);
    openAir*=1.-shelterAt.w*smoothstep(-55.,0.,height+margin-waterLimits.y);
    openAir*=smoothstep(272.15,277.15,biome.z);
    float frozen_=max(max(max(snow,blue),max(cliff,seep)),max(max(pond,rift.share),oldIce));
    float shore_=max(max(mere.water,mere.mud),max(mere.mound,max(sandy,strand)));
    openAir*=1.-smoothstep(0.,.065,max(frozen_,shore_));
    float mineral=max(max(rock,scree),max(max(raw,pan),max(floor_,heaped)));
    openAir*=1.-smoothstep(.01,.54,mineral);
    openAir*=1.-smoothstep(0.,.06,max(trodden,claimed));
    if(shelterAt.z>0.)
      openAir*=smoothstep(0.,750.,length(here.xz-shelterAt.xy)-shelterAt.z-range*error);
#ifdef STREETS
    openAir*=smoothstep(0.,18.,guide.x-(3.1+4.*mid.z+footprint));
#endif
#ifdef GRADED_SITE
    vec2 edge_=abs(landPoint.xz-apronBounds.xy)-apronBounds.zw;
    openAir*=smoothstep(95.,320.,max(edge_.x,edge_.y));
#endif
    exposedSoil=moisture.x*openAir;
    planted=sat(max(max(wood.cover,sat(1.3*biome.w)),max(rich,living)));
  }
`

const drainage = `
  float soilByte=0.;
  if(exposedSoil>0.&&moisture.y>0.){
    // The slope comes from the mesh, before its relief. Roots and
    // gravel drain first. Use the same hollows that shaped the ground.
    float cover_=planted*(1.-.74*pebbles);
    float basin=.49-.53*crest+.23*(.5-broad.w);
    float variation=.38*(.5-mid.z)+.19*(.5-fine.z)+.18*ragged.y-.086*fleck.x;
    float resolved=1.-smoothstep(.18,1.1,footing);
    float dip=sat(basin+variation*resolved);
    float level=1.-smoothstep(.0018,.019,grade);
    float hollow_=dip*level*(1.-.59*pebbles);
    float exposed=(1.-.94*smoothstep(.06,.85,cover_))*(1.-.85*pebbles);
    float held=moisture.w*exposed*level;
    float area=smoothstep(.76-.17*moisture.w,.97-.15*moisture.w,dip);
    float share=exposedSoil*moisture.y;
    float pool=held*area*resolved*smoothstep(.72,1.,share);
    soilByte=floor(63.*share*(1.+pool)+.5);
    // Match the fraction the weather pass will read. Preserve a broad
    // highlight and the mean darkening after individual pools disappear.
    float mean=held*smoothstep(.415,.83,basin)*(1.-resolved);
    float amount=min(1.,soilByte/63.)*sat(moisture.z*(.84+.29*hollow_));
    vec3 stain=mix(vec3(.41,.435,.445),vec3(.515,.575,.50),cover_);
    stain=mix(stain,vec3(.61,.62,.63),.7*pebbles);
    gTone*=mix(vec3(1.),stain*(1.-.25*mean),amount);
    float grain_=clamp(.67-.16*hollow_+.084*cover_,.51,.75);
    gRough=mix(gRough,min(gRough,mix(grain_,.47,mean)),amount*(1.-.55*pebbles));
  }
  grow();
  if(soilByte>0.)lumenMeta.ra=vec2(128.+soilByte,3.)/255.;
`

/** Hands the ground of land/ground.ts to the light stage as a surface. */
export const ground = spliced(({ vertexSource, fragmentSource }) => {
  return {
    // Only the cube consumes the vertex fog integral. Primary terrain
    // gets its atmosphere from actual depth after lighting. Both keep
    // the same solar exposure and sky occlusion computed just above.
    vertexSource: splice(vertexSource, [
      before('uniform float viewDistance;', 'uniform vec4 glimpse;\n'),
      before('#ifdef CLOSE_GROWTH', '  if(glimpse.a<=0.){veil=vec3(0.);transmission=1.;return;}\n'),
    ]),
    fragmentSource: splice(fragmentSource, [
      [road, ''],
      before('  float wet=climateAir.y;\n// The chart brings leaves of its own.', substrate),
      ['vec2 bend,inout vec3 base,inout vec3 gradient', 'vec2 bend,float soil,inout vec3 base,inout vec3 gradient'],
      ['range,duff,snow,bend*.4,ground,grad,soilLight);', 'range,duff,snow,bend*.4,exposedSoil,ground,grad,soilLight);'],
      ['tint*=1.-.223*wet*(1.-.41*organic);', 'tint*=1.-.223*wet*(1.-soil)*(1.-.41*organic);'],
      ['ground*=(1.-.247*wet)*(1.-.3*wet*sat(1.4*biome.w));',
       'float woodWet=wet*(1.-exposedSoil);ground*=(1.-.247*woodWet)*(1.-.3*woodWet*sat(1.4*biome.w));'],
      before(
        'varying vec3 landPoint,eye;',
        surface + glimpsed + terrainAirGLSL + leafGLSL + '#ifdef CHARTED\n' + chartGLSL + '#endif\n',
      ),
      // This is exactly haze(lit) once the ray no longer transmits any
      // land light. Keep depth and silhouette. No camera pixel takes it.
      before(
        '  // Level ground is seen from above',
        '  if(glimpse.a>0.&&transmission<=0.){gl_FragColor=vec4(veil,1.);return;}\n',
      ),
      before('float poolCanopy(', poolRay),
      before('  Rift rift=Rift(', openPool),
      before('  // Level ground is seen from above', obscured),
      before('  Rift rift=Rift(', obscuredBank),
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
        `gN=n;gRough=mix(mix(mix(coarse_,.8,rock),.82,snow),.12,sat(slick*1.2)*(1.-exposedSoil));gRough=mix(gRough,iceRough,blue);gRough=mix(gRough,.55,rift.share);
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
    planted=max(planted,low.a);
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
      gRough=mix(gRough,mix(.91,.72,sat(climateAir.y)*(1.-exposedSoil)),.62*shed_*low.a);
    }
    if(low.a>0.){
      // A complete chart means the colour samples arrived. The land below
      // still varies, especially in gaps under trees. Keep its relief and
      // light. Close to the eye chartDeep darkens the feet of actual blades.
      float openTurf=mix(.55,.86,sat(max(1.45*biome.w,1.24*shade)))*(1.-1.36*chartDeep);
      vec3 growth=mix(cover_,gTone,openTurf);
      gTone=mix(gTone,mix(growth,natural(brush.rgb),brush.a),low.a);
      gN=normalize(mix(gN,normalize(side.xyz),.13*low.a));
    }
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
  ${dimSoil}
  ${drainage}
  gl_FragColor=glimpse.a>0.?seenAround():groundMark();`,
      ],
    ]),
  }
})
