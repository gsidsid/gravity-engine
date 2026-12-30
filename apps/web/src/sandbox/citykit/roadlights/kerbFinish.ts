// Only the street cantilevers in urban/lantern. Their two material
// numbers are switched as a group with the corresponding source list.
// Work after the glass/stock split, before any incident city lighting.
export const kerbFinish = /* wgsl */ `
#ifdef PORT_FACE
#ifndef MOTOR_TRACTION
fn kerbLight(source: Finish, fitted: vec4f, n: vec3f, eye: vec3f) -> Finish {
  if (fitted.x<=235.54 || fitted.x>=247.46 || fitted.y<= -158.5 || fitted.y>= -145.5) { return source; }
  let local = fragmentInputs.local;
  let site = fragmentInputs.site;
  var s = source;
  var pigment = sqrt(saturate(source.base));
  let codeLamp = floor(fitted.x+.5);
  let climateLamp = floor(.25*(codeLamp-236.));
  let kit = codeLamp-236.-4.*climateLamp;
  let alpine = climateLamp==0.;
  let north = climateLamp==1.;
  let desert = climateLamp==2.;
  let across = (fitted.x-codeLamp)*3.125;
  let railZ = fitted.y+151.;
  let facing = clamp(dot(n,eye),0.,1.);
  let metres = uniforms.cityPixel/max(1.e-6,fragmentInputs.position.w);
  if (kit!=3. && metres>=.135) { return source; }
  let lodSize = metres/max(.209,facing);
  if (kit==3.) {
    // Glazed apertures. Copper uses linear multi-die slots in
    // silvered channels. Range has a split bank of fluted bowls.
    // The sealed Frost tray shows its three long heater windows.
    let slot = floor(.5-railZ/3.);
    let uv = .5+.5*vec2f(across,railZ+3.*slot);
    var lens = .542;
    var scatter = .26;
    var catchLight = .201;
    if (lodSize<.182) {
      let columns = select(select(1.,3.,desert),2.,alpine);
      let rows = select(select(3.,2.,slot>1.),select(5.,3.,slot>1.),alpine);
      let count = vec2f(columns,rows);
      let here = abs(fract(uv*count)-.5);
      let grainSize = clamp(lodSize*2.78,.009,.306);
      let edge = .5-max(abs(uv.x-.5),abs(uv.y-.5));
      let cut = smoothstep(.007-grainSize*.4,.039+grainSize*.4,edge);
      let m = max(here.x,here.y);
      let aspect = select(select(vec2f(.841,.839),vec2f(.886,.689),desert),vec2f(1.089,.916),alpine);
      let radius = length(here*aspect);
      let bowl = select(max(m,radius),radius,alpine);
      let wall = 1.-smoothstep(.317-grainSize,.477+grainSize,bowl);
      let disk = 1.-smoothstep(.067-grainSize,.221+grainSize,bowl);
      let flute = abs(fract(uv.x*(select(select(14.,11.,desert),19.,north)))-.5);
      let ridge = (1.-smoothstep(.016,.091,flute))*(1.-smoothstep(.004,.019,lodSize));
      let polish = 1.-smoothstep(.021,.057+grainSize,abs(bowl-.328));
      let broad = 1.-smoothstep(.024,.11,lodSize);
      scatter=mix(scatter,wall,broad)*cut;
      lens=mix(lens,.076+.452*wall+.691*disk+.139*polish-.102*ridge,broad)*cut;
      catchLight=mix(catchLight,.16*ridge+.396*polish+.276*disk,broad)*cut;
    }
    let backing = select(select(vec3f(.213,.293,.286),vec3f(.327,.301,.238),desert),vec3f(.285,.333,.359),north);
    if (fitted.z>70.5) {
      // An open relay leaves a passive reflector. Write exact zero
      // to its source channel, before cityLight adds incident light.
      // The glass remains in the daylight and reflection passes.
      s.light=vec3f(0.);
      let seatGlass = backing*(.67+.516*scatter)+vec3f(.52,.483,.419)*catchLight;
      pigment=mix(seatGlass,pigment,.071);
      s.rough=.12+.187*(1.-scatter)-.084*catchLight;
    } else {
      let throwShape = .681+.414*smoothstep(.04,.612,facing);
      s.light *= max(0.,lens)*(.244*throwShape*uniforms.cityGain);
      pigment=mix(.39*backing,.736*pigment,scatter);
      s.rough=.187+.154*(1.-scatter);
    }
  } else {
    let reach = 1.-smoothstep(.038,.135,metres);
    let nearSteel = 1.-smoothstep(.008,.041,lodSize);
    let surfaceNormal = normalize(fragmentInputs.body);
    let wall = vec2f(select(local.x,local.z,abs(surfaceNormal.x)>.57),local.y);
    let pLamp = select(wall,local.zx,abs(surfaceNormal.y)>.62);
    let batch = noise(site.xz*.176+site.y*.026);
    let pattern = noise(pLamp*vec2f(6.631,2.277)+batch);
    let scab = noise(pLamp*vec2f(31.2,6.781)-.461*pattern+batch);
    var drag = .5;
    if (nearSteel>.001) { drag=noise(pLamp*vec2f(117.,26.82)+scab*.651); }
    let fold = smoothstep(.782,.997,abs(across));
    let abrasion = fold*(.32+.506*scab+.173*drag);
    let bracket = select(0.,1.,kit==2.);
    let serviceLamp = railZ < -.225;
    let junction = select(select(select(7.479,6.687,north),6.384,alpine),
                          select(select(4.599,3.949,north),4.109,alpine),serviceLamp);
    let centre = select(select(select(.091,.137,north),.088,alpine),-.101,serviceLamp);
    let r = abs(pLamp.x-centre);
    let run = junction-local.y;
    let trace = (1.-smoothstep(.022,.139,abs(r-.049+.046*(scab-.46))))*
      smoothstep(-.076,.01,run)*(1.-smoothstep(.136,.709,run))*
      (.46+.707*scab)*(1.-bracket)*abs(surfaceNormal.x);
    let d = bracket*.056+.164*pattern+.113*(drag-.337)+.122*scab+.297*trace;
    let exposed = clamp(.231+.594*surfaceNormal.y+.163*fold+.196*pattern,0.,1.);
    var darkSeat = 0.;
    if (bracket>.5) {
      let i = i32(climateLamp);
      let low = select(vec3f(2.44,2.25,2.27),vec3f(-1.33,-1.22,-1.26),railZ<0.);
      let mid = select(low,vec3f(3.83,3.77,3.84),railZ>3.)[i];
      let width = select(vec3f(1.09,1.19,1.1),vec3f(.78,.84,.92),railZ<0.);
      let span = select(width,vec3f(1.22,1.13,1.21),railZ>3.)[i];
      darkSeat=1.-smoothstep(.013,.096,abs(abs(local.z-mid)-.229*span));
    }
    let filmTone = select(select(vec3f(.569,.403,.256),vec3f(.588,.59,.564),north),vec3f(.265,.251,.219),alpine);
    let grit = d*exposed*(select(.297,.632,desert));
    var paintLamp = mix(pigment,filmTone,grit);
    paintLamp*=1.132-.546*d-.316*trace-.267*darkSeat;
    paintLamp+=vec3f(.139,.147,.152)*abrasion*(.42+.58*nearSteel);
    pigment=mix(pigment,saturate(paintLamp),reach);
    s.rough=clamp(s.rough+reach*(.21*d-.231*abrasion-.079),.112,.93);
    s.sky*=1.-reach*min(.438,.11*d+.286*trace);
    if (uniforms.sun.y < -.01745241) {
      // The reflected kerb pool follows the undersides of the rail
      // and its fasteners. Return only the cool sky on the upper fold.
      let openTop = 2.*n.y*facing-eye.y;
      let skyEdge = 1.-smoothstep(.019,.134+s.rough*.32,abs(openTop-.087));
      let lane = 1.-smoothstep(-.628,.243,openTop);
      var grazing = 1.-facing;
      grazing*=grazing;
      let raw = select(.42,1.,fitted.z>64.5 && fitted.z<66.5);
      let reflectance = (.42+.97*abrasion+.732*grazing)*raw;
      let under = max(0.,-surfaceNormal.y);
      let level = clamp((local.y-1.3)*.33,0.,1.);
      let dusk = 1.-smoothstep(-.105,-.01745241,uniforms.sun.y);
      let laneColor = select(select(vec3f(1.,.742,.416),vec3f(.732,.98,.922),alpine),
                           vec3f(1.,.733,.479),serviceLamp);
      let body = pigment*pigment;
      var steelGlow = laneColor*(body*(.014+.034*under)+(.004*lane+.011*bracket)*reflectance);
      steelGlow+=vec3f(.589,.768,1.)*reflectance*(.016*skyEdge+.004*abrasion);
      s.light += steelGlow*(s.sky*dusk*reach*level*uniforms.cityGain);
    }
  }
  s.base = pigment*pigment;
  return s;
}
#endif
#endif
`
