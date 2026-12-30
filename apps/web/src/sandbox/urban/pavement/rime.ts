// Deposit only. The thermal inlay, its surface height and the surveyed dry
// routes in access/frostWalks stay authoritative. Work on the cold side
// in the flat metres shared by the pavement and the active roof survey.
export const streetRime = String.raw`
// A fragment of the track left when cutting a corner off the inner walk.
// The heel and forefoot compact separately. A drift can erase either.
float bootScuff(float along,float across,float grit,float px){
  float pace=along*1.45;
  float index_=floor(pace);
  float hand=2.*mod(index_,2.)-1.;
  float j=hash(vec2(index_,34.1));
  vec2 p=vec2((fract(pace)-.5)*.69+.14*(j-.5),across-hand*(.083+.053*j));
  p.y-=p.x*(hand*.091+j*.29-.14);
  float heel=length(vec2(max(0.,abs(p.x+.09)-.011),p.y))-.039;
  float toe=length(vec2(max(0.,abs(p.x-.052)-.043),p.y))-.048;
  float sole=min(heel,toe)+(grit-.5)*.03;
  float feather=.013+1.17*px;
  return (1.-smoothstep(-feather,feather,sole))*(.43+.54*j);
}
// walk.xy = distance to each street axis, z = shop setback; w measures
// distance outside the nearest arcade or its transverse transfer path.
// The cold strip here runs between the outer limits of the two heating
// loops (8.955 and setback - 1.83 m in access/frostWalks).
void trackedSnow(inout Snow o,inout float heat,vec4 walk,float height,
                vec2 siteAt,float distanceM,float px){
  if(walk.z<=0.||walk.x<=5.22||walk.y<8.955||walk.y>walk.z+1.22||
     abs(height)>.088||distanceM>=103.)return;
  float footprint=min(.046,.49*px);
  float fade=(1.-smoothstep(.013+footprint,.042+footprint,abs(height)))
             *(1.-smoothstep(56.,103.,distanceM))*smoothstep(5.22,6.1,walk.x)
             *(1.-smoothstep(.45,1.22,walk.y-walk.z));
  if(fade<=0.)return;
  float sill=walk.z-walk.y;
  float gap=min(walk.w,min(walk.y-8.955,abs(sill-.915)-.915));
  // The 214 mm drip slot between the signed lease and the underside of
  // a porch should read as damp paving, even at maximum snowfall.
  if(gap<=0.){
    o.cover*=1.-fade;
    o.deep*=1.-fade;
    o.ao=mix(o.ao,1.,fade);
    o.sun=mix(o.sun,1.,fade);
    heat=max(heat,fade);
    return;
  }
  // Drift follows the lane; smaller broken lumps and their analytic
  // slope stay anchored in site space, independent of the moving eye.
  vec3 clods=bankSlope(siteAt*3.15);
  float draft=value(siteAt*.71+vec2(.25,-.18)*clods.z);
  float fine=1.-smoothstep(.017,.063,px);
  float grit=.5;
  if(fine>0.){
    vec2 gritAt=mat2(14.7,-8.2,9.8,18.6)*walk.xy;
    grit=mix(.5,value(gritAt+clods.xy*.54+vec2(draft,clods.z)*1.73),fine);
  }
  // The 57 mm expansion drain in kerbs/kerb.apronJoints runs 57% up
  // the cant from the heel of the kerb. Runoff catches here in pockets
  // and fans towards the gutter. Vary both the side and the reach of
  // the overflow with the site, including opposing bays on one street.
  float chase=walk.y-mix(6.199,walk.z,.57);
  float flow=value(vec2(walk.x*.337-chase*.195,chase*.17)+siteAt*.093);
  float run=.69*flow+.15*draft+.16*clods.z;
  float throat=abs(chase+.14*(clods.z-.5)+.04*(grit-.5));
  float cut=(1.-smoothstep(.022,.19+.27*flow,throat))*smoothstep(.41,.74,run);
  float wash=smoothstep(.586,.826,run+.15*(grit-.5));
  float thaw=.48*draft+.34*clods.z+.18*grit;
  float bleed=.069+.43*smoothstep(.18,.87,thaw)+.156*(grit-.5)+.37*wash;
  // The heated cross-connection clears a full cart width. Heat
  // carried out of the passage is strongest in the worn diagonal
  // between the door and the curb walk. The compacted banks on
  // either side melt back different distances. Do not put snow on
  // the raised sill or the heated mesh to soften the boundary.
  float melt=0.;
  if(walk.w<2.94){
    float offset=walk.y-(walk.z-2.93);
    float diagonal=value(vec2((walk.x-.46*offset)*.643,offset*.448)+siteAt*.174);
    float diagonalWear=1.-smoothstep(.116,.748,abs(offset+.241-.371*walk.w+.43*(draft-.5)));
    float marginIn=.027+.14*(clods.z-.5)+.085*(grit-.5);
    float tail=.51+1.06*diagonal+.935*diagonalWear;
    melt=(1.-smoothstep(marginIn,tail,walk.w))*(.75+.25*diagonalWear);
    bleed+=min(.41,.45*melt);
  }
  float margin=smoothstep(bleed,bleed+.132+px*1.78,gap);
  // Broad streaks eroded by passing feet. Avoid an uninterrupted row
  // of prints: the wandering track comes and goes under fresh powder.
  float trail=sill-2.42+(flow-.5)*.92;
  float traffic=smoothstep(.22,.72,draft+.18*(grit-.5));
  float track=0.;
  if(abs(trail)<.31&&fine>0.&&traffic>.02)
    track=bootScuff(walk.x+.38*flow,trail,grit,px)*fine*traffic;
  float rub=(1.-smoothstep(.04,.41,abs(trail)))*traffic;
  float scatter=smoothstep(.56,.86,thaw+.13*rub);
  float slush=min(1.,.84*cut+.67*wash);
  float pressed=clamp(.82*track+.47*rub+.38*scatter+.31*slush,0.,1.);
  pressed=max(pressed,.73*melt);
  float hold=margin*(1.-.76*scatter)*(1.-.78*track)*(1.-.26*rub)*(1.-slush)*(1.-.75*melt);
  float loss=(1.-hold)*fade;
  heat=max(heat,loss);
  o.cover*=1.-loss;
  o.deep*=(1.-loss)*(1.-.78*pressed*fade);
  o.crust=mix(o.crust,1.,.84*pressed*fade);
  float edge=1.-abs(2.*margin-1.);
  o.ao=mix(o.ao,1.,loss)*(1.-(.29*pressed+.12*edge)*fade);
  o.sun=mix(o.sun,1.,loss);
  float pitch=fade*(.039+.102*edge+.063*pressed);
  o.n=normalize(o.n+vec3(clods.x,0.,clods.y)*pitch);
}
`
