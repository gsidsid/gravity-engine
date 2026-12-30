/** Material raised by opening shutters, in moving lift coordinates. */
export const spindrift = /* wgsl */ `
uniform seams: vec4f;
uniform rails: vec4f;
uniform drift: vec4f;
uniform warning: array<vec4f,4>;

// Only the nearest warning beacon reaches this quadrant. Amber strips
// move with the panels. A short shutter and a dry dock use different rails.
fn glare(q: vec3f) -> vec3f {
  let i = select(select(2,1,q.z<0.),select(3,0,q.z<0.),q.x<0.);
  let b = uniforms.warning[i];
  let offset = q.xz-b.xy;
  let along = dot(b.zw,offset);
  let side = dot(vec2f(-b.w,b.z),offset);
  let h = q.y-uniforms.drift.w;
  let r = .54+max(0.,along)*.133;
  let halo = 1./(1.+.03*(dot(offset,offset)+h*h));
  let arc = exp(-(.84*side*side+2.4*h*h)/(r*r))*smoothstep(-.5,.5,along);
  let red = vec3f(1.,.135,.036)*(halo*.83+arc*1.91/(1.+.002*along*along));
  let seams = uniforms.seams;
  let rails = uniforms.rails;
  let tall = rails.w > 1.;
  let leaf = clamp(floor((abs(q.x)-seams.x)/max(.01,seams.y)),0.,seams.z);
  let halfWidth = .5*(seams.w-seams.x-seams.z*seams.y);
  let x = abs(q.x)-seams.x-leaf*seams.y-halfWidth;
  let dx = abs(x)-halfWidth+select(2.28,11.,tall);
  let y = q.y-leaf*rails.y-select(0.,.894,tall);
  var dz = abs(abs(q.z)-min(2.,floor(abs(q.z)/24.+.5))*24.)-6.;
  if (tall) {
    let length = uniforms.shutter.z;
    dz = abs((fract(q.z/length)-.5)*length)-9.5;
  }
  let gap = dx*dx+y*y+max(0.,dz)*max(0.,dz);
  return red+vec3f(.79,.366,.083)/(1.+gap*select(.21,.041,tall));
}

// Backtrace to a narrow strip of snow or dust on the moving seal.
fn sheet(dx: f32, h: f32, rise: f32, width: f32, travel: f32) -> f32 {
  if (h <= 0.) { return 0.; }
  let age = h/(rise+1.);
  let x = (dx+travel*min(1.21,age))/(width+h*.63);
  return smoothstep(0.,.49,h)*exp(-x*x-1.3*age*age);
}

fn ejecta(p: vec3f) -> vec2f {
  let seams = uniforms.seams;
  let rails = uniforms.rails;
  let flow = uniforms.airflow;
  let scale = rails.w;
  let y = p.y/scale;
  let top = seams.z*rails.y/scale;
  if (y <= 0. || y > top+29.) { return vec2f(0.); }
  // Scale the speed with the square root of length without scaling weather.
  let root = sqrt(scale);
  let clock = uniforms.thrust.x/root;
  var drifted = (p.xz-.62*uniforms.advection.xy)/scale;
  let current = flow.xy/root;
  drifted -= current*dot(current,drifted)/(.79*dot(current,current)+51.)*.41;
  let at = vec3f(drifted.x+.417*drifted.y,.34*y-clock*1.27,drifted.y-.237*drifted.x);
  let wind = turbulenceAt(at*vec3f(.0059,.0183,.0073));
  let gust = .53+.65*uniforms.advection.z;
  let eddy = wind.g-.5;
  let above = max(0.,y-top*.49);
  let age = root*min(2.32,y*.083+above*.114)*(.76+.37*wind.a);
  let q = (p.xz-flow.xy*(age*.823))/scale;
  let jitter = vec2f(eddy,wind.b-.5)*gust*(2.28+.655*above);
  let origin = q+jitter;
  var rim = abs(origin)-vec2f(seams.x,rails.z)/scale;
  let spacing = seams.y/scale;
  let rise = rails.y/scale;
  var tail = abs(origin.x)-seams.w/scale;
  let lag = min(11.,flow.w/root*.83);
  // A dry aperture below the seal can receive dust drifting above the rail.
  let dry = max(rim.x+lag,rim.y);
  if (dry < -5.-y || rim.y > 8.+y || tail > 8.+y) { return vec2f(0.); }
  let filaments = vec3f(at.x+.37*at.z,at.y-.31*clock+1.03*y,at.z-.27*at.x);
  let curl = turbulenceAt(filaments*vec3f(.019,.033,.023)+.263*wind.brg);
  let noise = (curl.ga-.5)*(1.81+.234*above)*gust;
  rim += noise;
  tail += noise.x;
  let riseWind = 1.+.064*flow.z+.28*eddy;
  let height = (4.64+10.74*wind.r+3.79*curl.b)*(.45+.55*uniforms.drift.z)*riseWind;
  let apron = sheet(rim.x,y,height,2.78,lag);
  var overlaps = sheet(rim.x-spacing,y-rise,.71*height,2.29,.45*lag);
  if (seams.z > 1.) { overlaps += sheet(rim.x-2.*spacing,y-2.*rise,.62*height,2.1,.29*lag); }
  let rear = sheet(tail,y-rise*seams.z,.63*height,2.17,.31*lag);
  let edge = (apron+.61*overlaps+.48*rear)*(1.-smoothstep(-1.,5.,rim.y));
  let track = sheet(rim.y,y,height*1.29,3.5,0.)*smoothstep(-7.,3.,rim.x)*(1.-smoothstep(0.,9.,tail));
  let grains = .54*wind.a+.27*wind.r+.37*curl.r-.12;
  let released = mix(.197,1.18,smoothstep(.17,.878,grains));
  let stream = 1.+.32*dot(flow.xy/max(1.,length(flow.xy)),vec2f(eddy,curl.g-.5));
  let sweep = sheet(rim.x+.62*lag,y,height*1.26,5.3,.7*lag);
  let mantle = sweep*(1.-smoothstep(-2.,8.,rim.y));
  let plume = (edge+.49*mantle+1.39*track)*released*stream*(.57+.78*curl.a);
  let density = plume*smoothstep(-5.-y,-.43*y,dry)*(1.-smoothstep(19.,29.,y-top));
  let skylight = .61+.26*smoothstep(0.,8.,y)+.25*(wind.g-.4)-.11*min(1.,density);
  return vec2f(max(0.,density)*uniforms.advection.w,skylight);
}

fn outside(ray: vec3f, stopM: f32, jitter: f32) -> vec4f {
  let rails = uniforms.rails;
  let seams = uniforms.seams;
  let sun = uniforms.sun;
  let scale = rails.w;
  let origin = uniforms.eye-vec3f(0.,rails.x,0.);
  // Only the opening and a short downwind runout can contain material.
  let margin = scale*vec2f(24.)+min(abs(uniforms.airflow.xy),vec2f(35.))*sqrt(scale)*1.74;
  let dimensions = vec3f(seams.w+margin.x,14.5*scale+seams.z*rails.y*.5,rails.z+margin.y);
  let interval = segment(origin-vec3f(0.,dimensions.y,0.),ray,dimensions);
  let start = max(interval.x,0.);
  let end = min(stopM,interval.y);
  if (end <= start) { return vec4f(0.,0.,0.,1.); }
  let steps = select(14,22,end-start>98.*scale);
  let dt = (end-start)/f32(steps);
  let sunlit = smoothstep(-.04,.17,sun.y);
  let mu = max(0.,dot(ray,sun));
  let phase = .1*pow(mu,3.)+.329*pow(mu,19.);
  let mineral = mix(vec3f(.863,.652,.481),vec3f(.871,.933,.974),uniforms.room.w);
  let light = mineral*mix(vec3f(.183,.24,.321),vec3f(.927,.913,.892),sunlit);
  let receiver = origin+ray*stopM;
  var shadow = 0.;
  if (sunlit > 0. && receiver.y >= -.6 && receiver.y <= rails.y*seams.z+8.) {
    shadow = ejecta(receiver+sun*(3.3*scale)).x+.46*ejecta(receiver+sun*(8.*scale)).x;
  }
  var glow = vec3f(0.);
  var trans = 1.;
  for (var i=0; i<steps; i++) {
    let q = origin+ray*(start+(f32(i)+jitter)*dt);
    let amount = ejecta(q);
    if (amount.x < .0007) { continue; }
    let opacity = 1.-exp(-.124*dt*amount.x*uniforms.drift.z/scale);
    let color = light*amount.y+vec3f(1.,.881,.731)*phase*sunlit+glare(q)*(.71-.36*sunlit);
    glow += trans*opacity*color;
    trans *= 1.-opacity;
    if (trans < .044) { break; }
  }
  return vec4f(glow,trans*exp(-.104*shadow*sunlit*uniforms.drift.z));
}
`
