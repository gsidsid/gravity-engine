// What years of work leave on a vehicle. Shared by the ground fleet, which is
// drawn by the port's own material, and by the lift craft.

/** Uneven cover at three sizes, 0 to 1. Needs `lumenPick` of the port. */
export const cloudyGLSL = String.raw`
float cloudy(vec2 p){return lumenPick(p)*.55+lumenPick(p*2.17+19.)*.3+lumenPick(p*4.61+7.)*.15;}
`

/** How many different vehicles one moving batch can tell apart. */
export const lots = 61
/** A lot from 1 to `lots` + 1 for a vehicle that starts its day at this place.
 * Odd lots carry a body or a load of another make than the cab. */
export function lotOf(x: number, z: number, role: number, loaded = false) {
  let h = 0x9e3779b9
  for (const v of [Math.round(x * 8), Math.round(z * 8), role]) {
    h = Math.imul(h ^ v, 0x85ebca6b)
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
    h ^= h >>> 16
  }
  const lot = 1 + ((h >>> 0) % lots)
  return lot % 2 === Number(loaded) ? lot : lot + 1
}

/** Paint, wear and dirt of one ground vehicle. `p` is in its own metres from
 * the road up, `lot` its number from `lotOf`. */
export const fleetGLSL =
  cloudyGLSL +
  String.raw`
void fleetWear(float lot,vec3 p,vec3 n,float px,bool painted,inout vec3 albedo,inout float rough,inout float metal,inout float ao){
  if(lot<.5)return;
  // Bodies and loads sit behind the cab and have a history of their own.
  if(mod(lot,2.)>.5&&p.z<1.02&&p.y>1.05)lot+=113.;
  float a=lumenHash(vec2(lot,3.1)),b=lumenHash(vec2(lot,8.7)),c=lumenHash(vec2(lot,14.3)),d=lumenHash(vec2(lot,21.9)),e=lumenHash(vec2(lot,33.4));
  float seen=1.-smoothstep(.03,.4,px);
  vec3 w=abs(n);
  vec2 st=(w.x>w.y&&w.x>w.z?p.zy:w.y>w.z?p.xz:p.xy)+lot*3.7;
  float g=dot(albedo,vec3(.3,.6,.1));
  if(painted){
    // Fleets buy used: most of the coloured panels keep their maker's paint,
    // the rest went through somebody else's workshop.
    float hue=max(albedo.r,max(albedo.g,albedo.b));
    float vivid=smoothstep(.35,.6,1.-min(albedo.r,min(albedo.g,albedo.b))/max(.004,hue));
    vec3 coat=b<.17?vec3(.46,.44,.38):b<.33?vec3(.33,.17,.025):b<.47?vec3(.045,.085,.12):b<.6?vec3(.21,.23,.23):b<.72?vec3(.075,.1,.06):b<.84?vec3(.24,.045,.022):vec3(.36,.12,.02);
    albedo=mix(albedo,coat*clamp(g/.09,.6,1.5),vivid*step(.38,a)*.94);
    // Service fleets are painted to be seen: whole cabs in white, red, blue or
    // yellow over a dark frame. The rest stay in their dark works finish.
    float body=smoothstep(.92,1.,p.y)*(1.-vivid)*step(.15,e);
    vec3 whole=e<.56?vec3(.56,.55,.51):e<.67?vec3(.3,.022,.017):e<.78?vec3(.025,.062,.2):e<.9?vec3(.5,.27,.025):vec3(.27,.3,.29);
    albedo=mix(albedo,whole*clamp(.72+g*2.6,.72,1.12),body);
    albedo*=.92+.5*c*(1.-.7*body);
    // Hazard bands across the faces that meet other traffic.
    float band=step(.72,w.z)*step(.3,p.y)*(1.-step(.92,p.y))*step(.3,b);
    float lean=(abs(p.x)+p.y)/.26,edge=clamp(px/.13,.02,1.);
    float bar=smoothstep(.5-edge*.5,.5+edge*.5,abs(fract(lean)*2.-1.));
    bar=mix(bar,.5,smoothstep(.5,1.5,px/.13));
    albedo=mix(albedo,mix(vec3(.022),b<.65?vec3(.5,.24,.012):vec3(.42,.03,.02),bar),band*.92);
    // Sun on the roof takes the colour and the gloss.
    float fade=(.2+.8*max(0.,n.y))*d*(.5+cloudy(st*.7));
    albedo=mix(albedo,vec3(dot(albedo,vec3(.3,.6,.1)))*1.15+.01,.35*fade);
    rough=mix(rough,.62,.55*fade);
    // Scuffs at the height of bumpers, trolleys and boots.
    float rub=smoothstep(.62,.74,lumenPick(st*vec2(2.3,19.)))*lumenPick(st*1.3+5.)*(1.-smoothstep(1.2,1.9,p.y));
    rub*=seen*(.3+.7*a);
    albedo=mix(albedo,vec3(.24,.235,.22),rub*.55);rough=mix(rough,.55,rub);
  }
  // Road film thins out with height. Water draws it down the sides.
  float broken=cloudy(st*2.1);
  float splash=1.-smoothstep(.25,1.15+.9*c,p.y+.7*(broken-.5));
  float streak=smoothstep(.4,.75,cloudy(st*vec2(3.1,.4)))*(1.-w.y);
  float film=clamp((.35+.65*d)*(.95*splash*(.45+.55*broken)+.42*streak*seen+.3*max(0.,n.y)*broken),0.,.88);
  albedo=mix(albedo,vec3(.105,.09,.07),film*.8);
  rough=mix(rough,.9,film*.85);metal*=1.-.75*film;
}
`
