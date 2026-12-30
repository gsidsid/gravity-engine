// Deposit only. The thermal inlay, its surface height and the surveyed dry
// routes in access/frostWalks stay authoritative. Work on the cold side
// in the flat metres shared by the pavement and the active roof survey.
export const streetRime = String.raw`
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
  // The pavement is warmed from two sides. Pavement joints pitch
  // towards the 57 mm receiving slot at 57% of the kerb apron. Spread
  // melt water down that seam and along the two worn shoulders, rather
  // than measuring an equal retreat from both straight heating loops.
  float chase=walk.y-mix(6.199,walk.z,.57);
  float inboard=abs(sill-.915)-.915,outboard=walk.y-8.955;
  vec3 clods=bankSlope(siteAt*3.15);
  float gust=value(siteAt*.71+vec2(.25,-.18)*clods.z);
  float fine=1.-smoothstep(.017,.063,px);
  float grit=.5;
  if(fine>0.){
    vec2 grain=mat2(13.7,-6.2,7.1,17.6)*walk.xy;
    grit=mix(.5,value(grain+clods.xy*.48+vec2(gust,clods.z)*1.73),fine);
  }

  // Low-frequency runout along a gutter. Opposing banks break at
  // different positions; the two fields cross the path obliquely.
  // Use the real site position to separate mirrored lease fronts.
  float a=value(vec2(.316*walk.x-.243*chase,.21*chase)+siteAt*.093);
  float b=value(vec2(.393*walk.x+.29*chase,-.17*chase)+siteAt*.162+clods.xy*.061);
  float left=smoothstep(.389,.824,.68*a+.236*gust+.084*clods.z);
  float right=smoothstep(.397,.806,.693*b+.222*(1.-gust)+.085*clods.z);
  float crumble=.184*(clods.z-.5)+.115*(grit-.5);
  float apron=min(inboard-1.175*left*left,outboard-1.246*right*right);
  float lip=max(.079,.166+crumble+.116*(gust-.5));

  // The three-metre cleared throat opens into the larger dry area
  // occupied by people turning towards the curb. The exit blends into
  // either bank at a distance governed by its actual setback.
  float turn=0.;
  if(walk.w<2.82&&sill>1.83){
    float field=min(2.8,sill-.21);
    float glide=chase+.381*(a-b)+.298*(gust-.5);
    float fan=1.-smoothstep(.084,.837,abs(glide+.16-.406*walk.w));
    float tail=min(field,.742+.751*b+.367*a+1.106*fan);
    turn=1.-smoothstep(.055,tail,walk.w+crumble);
    apron=min(apron,walk.w-.49*turn);
  }
  float margin=smoothstep(lip,lip+.138+1.64*px,apron);

  // Crest, compressed shoulder and bare patches. Keep the receiving
  // slot visible through groups of broken crust. On a stronger flow
  // the wet edge extends as a shallow fan down the drainage slope.
  float flow=.58*a+.17*b+.17*gust+.08*clods.z;
  float runoff=smoothstep(.306,.741,flow);
  float drain=abs(chase+.086*(clods.z-.5)+.029*(grit-.5));
  float wash=runoff*(1.-smoothstep(.034,.127+.319*flow,drain));
  float flood=smoothstep(.634,.863,flow+.118*(grit-.5));
  // A wandering patch of pressure-polished snow on the shoulder.
  // The cut follows the drain only briefly. It leaves small interrupted
  // remnants instead of a row of identical boot prints.
  float tread=chase-.917*(a-b)-.624*(gust-.5)-.41*turn;
  float worn=1.-smoothstep(.05,.19+.37*gust,abs(tread)+crumble);
  float track=worn*smoothstep(.226,.752,.64*b+.25*gust+.11*grit);
  float gritCut=smoothstep(.468,.91,.55*clods.z+.27*gust+.18*grit);
  float rub=track*mix(.51,1.,gritCut);
  float lossAtSlot=min(1.,.914*wash+.74*flood);
  float pressed=clamp(.61*track+.35*gritCut+.36*lossAtSlot+.63*turn,0.,1.);
  float hold=margin*(1.-.83*rub)*(1.-lossAtSlot)*(1.-.923*turn);
  hold*=1.-.784*gritCut*gritCut;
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
