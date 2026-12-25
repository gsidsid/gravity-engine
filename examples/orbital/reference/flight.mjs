// SI units. No DOM, network, random numbers or wall clock in the physics.
// This small oracle covers isolated point masses, fixed inertial burns and
// one conservative encounter query. It is deliberately not a full game server.
export const add=(a,b)=>a.map((v,i)=>v+b[i]);
export const mul=(a,s)=>a.map(v=>v*s);
export const sub=(a,b)=>add(a,mul(b,-1));
export const dot=(a,b)=>a.reduce((t,x,i)=>t+x*b[i],0);
export const norm=a=>Math.hypot(...a);
export const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
export const energy=({r,v},mu)=>dot(v,v)/2-mu/norm(r);
const check=(flag,text)=>{if(!flag)throw Error(text)};
function stumpff(z) {
  if (Math.abs(z)<0.1) {
    let c=.5,s=1/6,tc=c,ts=s;
    for(let i=1;i<=9;i++){
      tc*=-z/((2*i+1)*(2*i+2)); ts*=-z/((2*i+2)*(2*i+3)); c+=tc;s+=ts;
    }
    return [c,s];
  }
  const u=Math.sqrt(Math.abs(z));
  return z>0?[(1-Math.cos(u))/z,(u-Math.sin(u))/u**3]:
             [(Math.cosh(u)-1)/(-z),(Math.sinh(u)-u)/u**3];
}
// Bisection on the universal Kepler equation. Closed-form state transition
// with a scalar numerical root. Designed for bounded intervals, nonradial
// orbits and noncolliding bodies. This call alone does NOT check obstacles.
export function coast(state,dt,mu) {
  const {r,v}=state, R=norm(r), sm=Math.sqrt(mu);
  check(Number.isFinite(dt)&&R>0&&sm>0&&norm(cross(r,v))>0,'bad orbit or radial trajectory');
  if(dt===0)return {...state,r:[...r],v:[...v]};
  const alpha=2/R-dot(v,v)/mu, sig=dot(r,v)/sm;
  const F=x=>{
    const [C,S]=stumpff(alpha*x*x);
    const y=sig*x*x*C+(1-alpha*R)*x*x*x*S+R*x-sm*dt;
    check(Number.isFinite(y),'universal anomaly out of range');
    return y;
  };
  let bound=Math.max(1,Math.min(Math.sqrt(R),sm*Math.abs(dt)/R)),dir=Math.sign(dt);
  for(let i=0;dir*F(dir*bound)<0;i++){
    check(i<70,'cannot bracket anomaly');bound*=2;
  }
  let lo=Math.min(0,dir*bound),hi=Math.max(0,dir*bound);
  for(let i=0;i<72;i++){
    const x=(lo+hi)/2;
    if(x===lo||x===hi)break;
    if(F(x)<0)lo=x;else hi=x;
  }
  const x=(lo+hi)/2,[C,S]=stumpff(alpha*x*x);
  const f=1-x*x*C/R,g=dt-x*x*x*S/sm;
  const r1=add(mul(r,f),mul(v,g)),R1=norm(r1);
  check(R1>0,'central singularity');
  const fd=sm*(alpha*x*x*x*S-x)/(R1*R),gd=1-x*x*C/R1;
  return {...state,r:r1,v:add(mul(r,fd),mul(v,gd))};
}

// RK4 on position, velocity and total mass. The flight computer supplies a
// constant inertial direction. Gimbal dynamics and torque are out of scope.
export function burn(s,seconds,mu,{force,ve,dir},hz=60) {
  check(seconds>0&&hz>0&&force>0&&ve>0&&Math.abs(norm(dir)-1)<1e-10,'bad burn');
  check(s.mass-seconds*force/ve>0,'invalid mass');
  const derivative=z=>{
    const r=z.slice(0,3);
    return [...z.slice(3,6),...add(mul(r,-mu/norm(r)**3),mul(dir,force/z[6])),-force/ve];
  };
  let z=[...s.r,...s.v,s.mass];
  for(let i=0;i<Math.ceil(seconds*hz);i++){
    const h=Math.min(1/hz,seconds-i/hz);
    if(h<=0)break;
    const a=derivative(z),b=derivative(add(z,mul(a,h/2)));
    const c=derivative(add(z,mul(b,h/2))),d=derivative(add(z,mul(c,h)));
    z=z.map((v,j)=>v+h*(a[j]+2*b[j]+2*c[j]+d[j])/6);
  }
  return {...s,r:z.slice(0,3),v:z.slice(3,6),mass:s.mass-seconds*force/ve};
}

// Experimental drive. Rates are constant within an interval. The returned v
// is the ordinary ballistic velocity, never the amplified track derivative.
export function track(state,mu,k=1) {
  check(k>=1&&Number.isFinite(k),'invalid rate');
  const h=norm(cross(state.r,state.v)),p=h*h/mu;
  const e=norm(sub(mul(cross(state.v,cross(state.r,state.v)),1/mu),mul(state.r,1/norm(state.r))));
  const peri=p/(1+e);
  check(peri>0,'missing global radius bound');
  return {at:t=>coast(state,k*t,mu),accelBound:k*k*mu/(peri*peri)};
}

// For |p''| <= A the chord error is <= A*(b-a)^2/8. An uncertain
// leaf forces an early safety drop. NEVER award damage from this predicate.
// One segment only: split on every burn, rate change or other discontinuity.
export function firstGuard(A,B,seconds,range,{tol=1e-6,pad=.001,budget=32768}={}) {
  check(seconds>=0&&range>=0&&tol>0&&pad>=0&&budget>0,'bad guard');
  const accel=A.accelBound+B.accelBound;
  check(Number.isFinite(accel)&&accel>=0,'missing acceleration bound');
  const rel=t=>sub(A.at(t).r,B.at(t).r);
  let nodes=0;
  function search(a,b,p,q) {
    if(++nodes>budget)return {time:a,until:b,kind:'budget',nodes};
    if(norm(p)<=range)return {time:a,until:a,kind:'inside',nodes};
    const d=sub(q,p),dd=dot(d,d),u=dd?Math.max(0,Math.min(1,-dot(p,d)/dd)):0;
    const lower=norm(add(p,mul(d,u)))-accel*(b-a)**2/8-pad;
    if(lower>range)return null;
    if(b-a<=tol)return {time:a,until:b,kind:'possible',nodes};
    const mid=(a+b)/2,z=rel(mid);
    return search(a,mid,p,z)??search(mid,b,z,q);
  }
  return search(0,seconds,rel(0),rel(seconds));
}
