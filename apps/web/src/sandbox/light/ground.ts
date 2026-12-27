import { chartGLSL } from '../genesis/lawn'
import { leafGLSL } from './leaf'
import { slabs, snowNoise } from './snow'
import { before, finish, splice, spliced, surface } from './splice'

// The light stage takes the light of everything far away from one small picture
// of the surroundings. The ground has to be lit in there: half of what falls on
// a steep slope comes from the land below it.
const glimpsed = `
// Sunlight on a white surface, and light of the sky. Zero outside that picture.
uniform vec4 glimpse;
vec4 seenAround(){
  vec3 n=normalize(mat3(world)*gN);
  vec3 light=gTone*(glimpse.rgb*max(0.,dot(n,sun))*gSun+glimpse.a*(.6+.4*n.y)*gAo);
  // Stored as skyward() in passes.ts reads it: the film's curve for the
  // brightest channel, which carries the others along and keeps the hue.
  float m=max(light.r,max(light.g,light.b))+1e-5;
  light*=(2.51*m+.03)/(m*(2.43*m+.59)+.14);
  return vec4(haze(pow(light,vec3(1./2.2))),1.);
}
`

// The snow of the season falls on the finished picture of the land (rain.ts). The
// ground asks here whether it will hide a place whole, with some room to spare.
// mantle: from what height in the scene, the slopes that hold it, how these vary.
const covered = snowNoise + slabs + `
uniform vec4 mantle;
// Both its relief and the bare triangle, "side", must be flat enough: where they
// differ much, the snow goes by the triangle.
bool mantled(vec3 p,vec3 n,vec3 lean,vec3 side){
  if(p.y+world[3].y<mantle.x)return false;
  vec3 m=n+lean-dot(n,lean)*n;
  float steep=max(length(m.xz)/max(m.y,.01),length(side.xz)/max(abs(side.y),1e-6));
  return m.y>0.&&steep<mantle.y+mantle.z*slabs(p.xz)-.27;
}
`

/** Hands the ground of land/ground.ts to the light stage as a surface. */
export const ground = spliced(({ vertexSource, fragmentSource }) => {
  return {
    vertexSource,
    fragmentSource: splice(fragmentSource, [
      before(
        'varying vec3 landPoint,eye;',
        surface + glimpsed + leafGLSL + covered + '#ifdef CHARTED\n' + chartGLSL + '#endif\n',
      ),
      // Under it only the relief of the land counts, so nothing else is worked out.
      // Close by the soil still shapes the snow. The picture of the surroundings has
      // none, crowns stand out of it, and glaciers and older snow have forms of
      // their own.
      before(
        '  // Grass that a dry season turned to straw, first on crowns',
        `  if(range>120.&&glimpse.a<=0.&&biome.w<.02&&oldIce<=.01&&dry.z<=.02*(1.-.65*dry.w)&&pooled<=-.45){
    vec3 lean=grad*.5+face.lean*mix(mix(.2,.75,scree),1.1,rock);
    if(mantled(p,n,lean,cross(ddx,ddy))){
      gN=normalize(n+lean-dot(n,lean)*n);gTone=vec3(.69,.71,.735);
      grow();gl_FragColor=vec4(0.);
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
  float shown_=(1.-max(mere.water,.85*mere.mud))*(1.-pan)*(1.-.95*raw)*(1.-.8*floor_)*(1.-trodden)*(1.-claimed)*(1.-smoothstep(25.,95.,range))*(1.-rock)*(1.-snow)*(1.-scree)*open_;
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
      if(stands>0.)turfy=mix(turfy,upright(p.xz,v,.17*rich*(1.-.6*biome.w),narrow),stands);
    }
    vec3 cover_=low.rgb*weave*turfy*matted;
    if(low.a>0.&&biome.w>.01)cover_=fallen(cover_,p.xz,.9*sat(biome.w)*(.2+.8*smoothstep(.05,.5,shade))*(1.-.5*smoothstep(.5,.9,biome.x)),biome.x,min(coarse,1.6*sqrt(coarse*narrow)));
    gTone=mix(gTone,mix(cover_,natural(brush.rgb),brush.a),low.a);
    gAo=mix(gAo,sat(illumination.g*(1.-.5*shade))*mattedLight.y,low.a);gCrease=mix(gCrease,1.,low.a);
    gSun=mix(gSun,illumination.r*(1.-.91*flecked)*mattedLight.x,low.a);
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
    // Water is one surface, whatever the ground under it is like.
    gTone=mere.tone;gRough=mere.rough;gCrease=1.;
    gN=normalize(vec3(mere.lean.x,1.,mere.lean.y));
    gAo=sat(illumination.g*(1.-.92*shade));
    if(mere.raft<.5){
      // Between two leaves the water is as smooth as anywhere.
      lumenSurface(normalize(mat3(world)*gN),gTone,min(gRough,.17),.02,clamp(gSun,0.,1.),.25+.75*gAo,5.,0.);
      gl_FragColor=glimpse.a>0.?seenAround():vec4(0.);
      return;
    }
    // Leaves are never a mirror, or their rims would show a bright sky that the
    // trees over them hide.
    gRough=max(gRough,.5);
  }
  grow();gl_FragColor=glimpse.a>0.?seenAround():vec4(0.);`,
      ],
    ]),
  }
})
