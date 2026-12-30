// The instrument faces belong to the particular part intersected by
// the ray. Coverage is specified in metres, including the printed marks.
export const tillPanel=String.raw`
float tillRect(vec2 p,vec2 radius,float px){
  vec2 gap=abs(p)-radius;
  return 1.-smoothstep(-px,px,max(gap.x,gap.y));
}

float tillPrice(vec2 p,int trade,float px){
  // One address per fragment. Four independent seven-segment elements
  // share a face sealed against the lower edge of the customer display.
  if(any(greaterThan(abs(p),vec2(.116,.065))))return 0.;
  float dotMark=goodsDisk(length(p-vec2(0.,-.032)),.0044,px);
  float dx=p.x/.053+2.;
  int k=int(clamp(floor(dx),0.,3.));
  ivec4 price=trade==2?ivec4(4,6,8,0):trade==1?ivec4(1,3,7,5):ivec4(2,8,5,0);
  const int segment[10]=int[10](63,6,91,79,102,109,125,7,127,111);
  int pattern=segment[price[k]];
  p.x=(dx-float(k)-.5)*.053;
  int column=p.x>0.?(p.y>0.?1:2):(p.y>0.?5:4);
  int bar=abs(p.y)<.017?6:(p.y>0.?0:3);
  float u=(pattern&(1<<column))==0?0.:tillRect(abs(p)-vec2(.0155,.017),vec2(.0031,.0131),px);
  float v=(pattern&(1<<bar))==0?0.:tillRect(vec2(p.x,p.y-(bar==6?0.:sign(p.y)*.034)),vec2(.0131,.0033),px);
  return max(dotMark,max(u,v));
}

vec3 tillMonitor(vec2 p,int trade,vec3 eye,float px,inout vec3 lamp){
  vec2 rim=vec2(.343,.191)-abs(p);
  float edge=min(rim.x,rim.y);
  vec3 paint=vec3(.031,.036,.034)*(.83+.38*roomLine(edge-.009,.004,px));
  float screw=goodsDisk(length(abs(p)-vec2(.322,.168)),.005,px);
  paint+=vec3(.21,.192,.146)*screw;
  float bezel=tillRect(p-vec2(.0,.011),vec2(.31,.144),px);
  float lcd=tillRect(p-vec2(.0,.011),vec2(.298,.132),px);
  if(bezel>0.){
    vec3 phosphor=trade==0?vec3(.666,.729,.517):trade==1?vec3(.531,.761,.752):vec3(.927,.672,.357);
    float dotLight=roomLine(p.y-.104,.007,px)*bayStrip(p.x,-.257,-.15,px);
    float key=0.;
    vec2 receipt=p+vec2(.145,.007);
    if(px<.031){
      vec2 cell=vec2(receipt.x,fract(receipt.y/.039)*.039);
      float row=clamp(floor((receipt.y+.078)/.039),0.,3.);
      float lines=tillRect(cell-vec2(.031,.018),vec2(.057+.007*row,.0043),px);
      lines+=tillRect(cell-vec2(-.071,.018),vec2(.013,.008),px);
      key+=min(1.,lines)*bayStrip(receipt.y,-.078,.078,px);
      key+=tillPrice(p-vec2(.136,.026),trade,px);
      dotLight+=roomLine(p.y+.068,.003,px)*bayStrip(p.x,.031,.241,px);
    }
    vec3 glass=vec3(.009,.019,.022)+.054*roomLine(p.y-.18*p.x+.061*eye.x,.024,px);
    paint=mix(paint,vec3(.006),bezel);
    paint=mix(paint,glass,lcd);
    lamp+=lcd*phosphor*(.077+.286*dotLight+.867*key);
  }
  float tell=tillRect(p-vec2(.219,-.161),vec2(.023,.005),px);
  lamp+=vec3(.257,.629,.412)*tell;
  return paint;
}

vec3 tillDial(vec2 p,vec3 d,float px){
  float r=length(p);
  vec3 enamel=vec3(.581,.511,.361),ink=vec3(.015,.021,.018),red=vec3(.394,.072,.038);
  float sine=p.y/max(.001,r);
  vec3 paint=vec3(.314,.326,.313)*(.728+.219*sine);
  paint+=.182*roomLine(r-.202,.004,px);
  paint=mix(paint,ink,goodsDisk(r,.191,px));
  float disk=goodsDisk(r,.179,px);
  if(disk<=.001)return paint;
  float angle=atan(p.x,p.y+.000012);
  float arc=bayStrip(angle,-2.18,2.18,px/.133);
  float stepM=(angle+2.18)/.436;
  float fine=baySpan(stepM*5.+.5,.447,.553,px/.012);
  float broad=baySpan(stepM+.5,.444,.556,px/.061);
  float tick=arc*bayStrip(r,.15-.024*broad,.167,px)*max(broad,fine);
  float limit=arc*bayStrip(r,.153,.167,px)*smoothstep(1.37,1.49,angle);
  enamel=mix(enamel,red,limit);
  enamel=mix(enamel,ink,tick);
  enamel*=.73+.27*smoothstep(.0,.052,.183-r);
  vec2 needle=vec2(.924*p.x-.382*p.y,.382*p.x+.924*p.y);
  float line=roomLine(needle.x,.0046,px)*bayStrip(needle.y,-.04,.151,px);
  enamel=mix(enamel,ink,max(line,goodsDisk(r,.019,px)));
  enamel+=vec3(.54,.36,.154)*goodsDisk(r,.011,px);
  float plate=tillRect(p+vec2(0.,.078),vec2(.038,.013),px);
  enamel=mix(enamel,ink+.323*baySpan(p.x/.017,.197,.691,px/.017),plate);
  float flare=roomLine(p.y-.37*p.x-.096-.136*d.x,.013,px);
  return mix(paint,enamel+vec3(.132,.151,.148)*flare,disk);
}

vec3 tillWheel(vec2 p,vec3 d,float px,bool lens){
  float r=length(p),a=atan(p.x,p.y+.000012);
  vec3 steel=vec3(.332,.357,.336),black=vec3(.018,.019,.021);
  float gleam=sin(3.*a+.71*d.x);
  float shine=.76+.29*gleam;
  if(lens){
    vec3 paint=mix(steel*shine,black,goodsDisk(r,.132,px));
    vec3 glass=mix(vec3(.009,.014,.017),vec3(.041,.147,.175),smoothstep(.041,.109,r));
    glass+=vec3(.179,.217,.213)*roomLine(length(p+vec2(.034+.04*d.x,-.029))-.044,.006,px);
    glass+=.3*goodsDisk(length(p+vec2(.027+.04*d.x,-.041)),.019,px);
    paint+=vec3(.39,.229,.122)*roomLine(r-.118,.006,px);
    return mix(paint,glass,goodsDisk(r,.103,px));
  }
  // A visible ball race between two turned steel retaining lips.
  float run=goodsDisk(r,.151,px)*(1.-goodsDisk(r,.084,px));
  vec2 off=vec2((fract(a*1.4323945+.5)-.5)*.081,r-.116);
  float ball=goodsDisk(length(off),.031,px);
  vec3 race=mix(black,steel*(.646+11.*off.y)+.295*goodsDisk(length(off-vec2(.009,.013)),.011,px),ball);
  vec3 paint=mix(steel*shine,race,run);
  paint+=.193*roomLine(min(abs(r-.078),abs(r-.166)),.004,px);
  return mix(paint,black*.61,goodsDisk(r,.059,px));
}
`
