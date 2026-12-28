// The exact arms leave ray generation, the stochastic phases, tree order,
// intersection tolerances and history taps alone. The two omissions give
// upper bounds with deliberately damaged lighting.
export function raySource(text, mode) {
  const fail = why => { throw Error('Unknown release ray source near ' + why) }
  function once(marker, replacement) {
    if (text.split(marker).length !== 2) fail(marker)
    text = text.replace(marker, () => replacement)
  }
  // In the layered city path the older five-argument entry is only
  // a wrapper. Instrument the body that owns the actual traversal.
  const layered = 'bool walk(int root,vec3 o,vec3 d,bool any,inout Hit hit,float layer){'
  const walk = text.includes(layered)?layered:'bool walk(int root,vec3 o,vec3 d,bool any,inout Hit hit){'
  const nearby = 'bool nearby(vec3 P,vec3 d,float reach,float thick,int steps,float shift){'
  const main = 'void main(){'
  if (!text.includes(walk) || !text.includes(nearby)) fail(walk)
  if (mode === 'control') once(main, main + '\n')
  else if (mode === 'no-bvh') once(walk, walk+'return hit.solid>=0;')
  else if (mode === 'no-screen') once(nearby, nearby+'return false;')
  else if (mode === 'broken') once(main, main+'bounce=vec4(19.);mirror=vec4(7.);guide=vec4(-1.);return;')
  else {
    if (!['gate','reuse','open','census'].includes(mode)) throw Error('Unknown arm '+mode)
    const count = mode === 'census'
    const start = text.indexOf('int stack[40];')
    const end = text.indexOf('{', start)
    const prelude = text.slice(start,end+1)
    if (start < 0 || end < 0 || prelude.replace(/\s/g,'') !==
      'intstack[40];inttop=0,at=root;vec3ro=o,rd=d,inv=inverseDirection(d);intsolid=-1;for(intguard=0;guard<420;guard++){')
      fail('stack '+text.slice(text.indexOf(walk),text.indexOf(walk)+340))
    const root = text.slice(text.indexOf('vec4 a=cell(at)', end), text.indexOf('if(ta<FAR&&tb<FAR)', end))
    if (!root.includes('tb=slab(c.xyz,e.xyz,ro,inv,hit.t);') ||
        !root.includes('rb=int(b.w)+65536*int(e.w);') || /[{}]/.test(root)) fail('root')
    // Peel one iteration *before* the large private array. Return the
    // incoming hit on a miss because movers are tested after static solids.
    // Preserve a negative root, tie order, the pending sibling and guard.
    once(prelude,`int at=root,firstStep_=0,pending_=0;
  vec3 ro=o,rd=d,inv=inverseDirection(d);
  int solid=-1;bool both_=false;
  if(at>=0){
    ${root}
    ${count?'queries_.x+=1.;':''}
    if(!(ta<FAR||tb<FAR)){${count?'queries_.y+=1.;':''}return hit.solid>=0;}
    both_=ta<FAR&&tb<FAR;
    bool swap_=both_?tb<ta:!(ta<FAR);
    pending_=swap_?ra:rb;
    at=swap_?rb:ra;
    firstStep_=1;
  }
  int stack[40];
  int top=0;
  if(both_)stack[top++]=pending_;
  for(int guard=firstStep_;guard<420;guard++){`)
    // A sun map answer of exactly zero already blocks this primary ray.
    // stratum() has no side effects. Never suppress a negative (uncertain)
    // answer, or use a primary pixel's sunlit field to suppress neighbours.
    const marker = 'bool shaded=grounded>.5&&!aboard(code)&&kind!=3&&nearby('
    once(marker,(count?'if(sun==0.&&grounded>.5&&!aboard(code)&&kind!=3)queries_.z+=1.;':'')+
      marker.replace('shaded=', 'shaded=sun!=0.&&'))
    if (mode !== 'gate') {
      // First test often lands on the very pixel we just read. At large
      // depths several successive distances project onto the same texel.
      // Reuse its *exact* depth. Keep testing every step's individual gap.
      once(nearby, nearby.slice(0,-2)+',ivec2 previous_,float seen_){')
      const depth = 'float seen=metres(texelFetch(depthMap,c,0).r),gap=-v.z-seen;'
      const i = text.indexOf(depth), limit = text.indexOf('if(gap>.0025*seen+.015')
      if (i < text.indexOf('bool nearby(') || i >= limit || limit > text.indexOf('vec4 mirrored_(')) fail('nearby')
      text = text.replace(depth,`
    ${count?'queries_.w+=1.;if(all(equal(previous_,c)))repeated_+=1.;':''}
    if(any(notEqual(previous_,c))){
      seen_=metres(texelFetch(depthMap,c,0).r);previous_=c;
    }
    float seen=seen_,gap=-v.z-seen;`)
      for (const k of [5,6]) {
        const shift='stratum(gl_FragCoord.xy,'+k+'.).x)'
        once(shift,shift.slice(0,-1)+',q,depth)')
      }
    }
    if (mode === 'open') {
      // The caller must verify roots.x < 0 on the original program on
      // *every* pose. This leaves all mover intersections in place.
      once('traceStatic=roots.x>=0.&&commissioned(vec2(q));','traceStatic=false;')
    }
    if (count) {
      once(walk,'highp vec4 queries_=vec4(0.);highp float repeated_=0.;\n'+walk)
      once(main,'void countedTrace_(){')
      text+='\nvoid main(){countedTrace_();bounce=queries_;mirror=vec4(repeated_,0.,0.,0.);}\n'
    }
  }
  return text
}
