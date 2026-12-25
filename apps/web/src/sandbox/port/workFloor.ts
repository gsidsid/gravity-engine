import { docks } from './arcticPlan'

// Coordinates are in metres from a real doorway. Keep drains, paint and
// tread at human scale across hangars with dramatically different spans.
export const serviceFloor = String.raw`
float paintWidth(float delta,float radius,float metres) {
  float w=max(.001,.43*metres);
  return (1.-smoothstep(radius-w,radius+w,abs(delta)))*(1.-smoothstep(radius,5.*radius,metres));
}
vec3 workshopFloor(vec3 base,vec2 q,float lead,float bay,float salt,float film){
  float m=length(fwidth(q));
  float fine=1.-smoothstep(.008,.14,m);
  float close=1.-smoothstep(.055,.4,m);
  float medium=1.-smoothstep(.29,1.54,m);
  float lightness=dot(base,vec3(.29,.631,.079));
  // Individual plates, expansion tape and a raised steel lip.
  vec2 cell=vec2(q.x/4.651,q.y/3.813);
  vec2 f=fract(cell),border=min(f,1.-f)*vec2(4.651,3.813);
  float nearest=min(border.x,border.y);
  float bevel=paintWidth(nearest-.041,.016,m);
  float joint=paintWidth(nearest,.018,m);
  float slab=siteHash(floor(cell)+bay*1.7)-.5;
  float dust=siteNoise(q*.49+bay);
  float drag=siteNoise(q*vec2(.462,5.829)+dust*.733);
  float rubble=siteNoise(q*vec2(11.19,9.42)+bay);
  float paint=siteNoise(q*vec2(33.2,41.7)-.87*drag);
  float scratch=siteHash(floor(q*74.81));
  float grit=fine*(.688*scratch+.312*paint-.5)+.639*close*(rubble-.5);
  float wear=smoothstep(.244,.778,.358*dust+.241*drag+.221*rubble+.18*paint);
  vec3 surface=base*(1.093+.181*slab+.118*(dust-.5)+.09*(drag-.5));
  surface+=vec3(.044,.041,.033)*(.4+.6*wear);
  surface*=1.-.566*joint+.211*bevel+.349*grit;
  // Tyres run parallel through the doors then turn across the loading
  // stalls. Meltwater collects in the ruts and carries a cool skylight.
  float hold=abs(q.y);
  float lane=hold-lead;
  float tyres=abs(abs(lane-1.993)-1.222+.187*sin(q.x*.238+bay));
  float track=edgeFade(tyres,.363+m*.33)*medium;
  float turn=length(q-vec2(lead*1.304,lead*.227));
  float oil=smoothstep(.467,.761,.422*drag+.409*dust+.17*rubble);
  float skid=edgeFade(abs(abs(turn-10.714)-1.109),.286+m*.34);
  skid*=smoothstep(-.33,1.41,q.y)*smoothstep(.6,5.,q.x);
  float tread=edgeFade(abs(fract(4.61*q.x+2.76*tyres)-.5),.13)*fine;
  float tar=min(1.,track+skid*medium)*(.217+.132*tread+.118*drag);
  surface*=1.-tar-.223*oil;
  float wet=clamp(.631*oil+.238*drag+.351*film+.17*salt-.19,0.,1.);
  surface+=vec3(.197,.296,.376)*film*(.237+.472*wet);
  // Flush grated trench at the threshold.
  float grate=paintWidth(q.x-2.56,.273,m);
  float slot=paintWidth(fract(q.y*8.71)-.5,.193,m*8.71);
  float channel=paintWidth(abs(q.x-2.56)-.234,.022,m);
  surface=mix(surface,vec3(.137,.161,.183)*(1.-.72*slot)+.12*channel,grate*.871);
  // Tow line, worker path, parking marks and exclusion chevrons.
  float boundary=paintWidth(lane,.112,m);
  float dash=paintWidth(lane-.436,.061,m)*step(.24,fract(q.x/4.73));
  float threshold=paintWidth(q.x-.641,.123,m);
  float diagonal=step(.496,fract(.81*q.y+.671*q.x));
  float caution=paintWidth(q.x-1.392,.421,m)*diagonal*step(lead,hold);
  float crew=paintWidth(lane-4.079,.093,m);
  float restriction=step(.411,fract(q.x/2.541))*paintWidth(lane-3.714,.053,m);
  float chevron=paintWidth(lane-4.74,.43,m)*step(.41,fract(.67*q.x+lane*.831))*medium;
  float forward=paintWidth(q.y,.137,m)*step(.287,fract(.133*q.x));
  float marks=max(max(boundary,dash),max(threshold,caution));
  float attrition=clamp(.74+.287*wear+.23*grit-.3*dust-.19*joint-.686*tar,.069,.98);
  float illum=clamp(.388+1.72*lightness,.41,.938);
  surface=mix(surface,vec3(.841,.487,.112)*illum,marks*attrition);
  surface=mix(surface,vec3(.881,.881,.793)*illum,max(forward,max(crew,restriction))*attrition);
  surface=mix(surface,vec3(.614,.249,.117)*illum,chevron*attrition);
  // Recessed studs wash across nearby plates and wet patches.
  vec2 d=vec2(7.13*(fract((q.x+.19*bay)/7.13)-.5),lane-.773);
  float lamp=exp(-95.*d.y*d.y-24.*d.x*d.x);
  float glow=exp(-1.11*d.y*d.y-1.44*d.x*d.x);
  surface+=vec3(.862,.357,.077)*(lamp*1.151*medium+glow*(.052+.113*wet));
  vec2 beacon=vec2(q.x-.371,fract((q.y-1.315)/6.47)-.5)*vec2(1.,6.47);
  surface+=vec3(.521,.791,.941)*exp(-dot(beacon,beacon)*39.)*medium;
  float practical=exp(-.043*pow(abs(lane-5.617),2.)-.11*pow(abs(12.22*(fract(.08183*q.x)-.5)),2.));
  surface+=vec3(.126,.082,.041)*practical*(.51+.89*wet);
  return surface;
}
`

// Both banks have distinct offsets and service sequences.
const dock = (side: number) =>
  docks
    .filter(([s]) => s === side)
    .map(([, z], i, rows) => {
      const edge = rows[i + 1] ? (z + rows[i + 1][1]) * 0.5 : 1e4
      return (
        (i ? 'else ' : '') +
        'if(siteP.z<' +
        edge.toFixed(1) +
        '){q.y-=(' +
        z.toFixed(1) +
        '); bay=' +
        i.toFixed(1) +
        ';}'
      )
    })
    .join('\n')
export const polarFloor = String.raw`
  if(abs(siteP.x)>150.&&abs(siteP.x)<442.&&abs(siteP.z)<1438.&&siteP.y<.171&&normalW.y>.87){
    vec2 q=vec2(abs(siteP.x)-156.,siteP.z);
    float bay=0.;
    if(siteP.x>0.){ ${dock(1)} }
    else { ${dock(-1)} }
    float film=pow(1.-clamp(abs(dot(normalW,viewDirectionW)),0.,1.),3.);
    vec3 painted=workshopFloor(color.rgb,q,14.,bay,1.,film);
    float extent=(1.-smoothstep(61.,127.,abs(q.y)))*smoothstep(-6.,1.,q.x);
    color.rgb=mix(color.rgb,painted,extent*(1.-smoothstep(252.,286.,q.x)));
  }
`
