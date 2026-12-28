// For use on the actual WebGL2 Canopy source, after all production splices.
// 'root' changes only redundant height queries. 'clip' also rejects whole
// cards before the conventional foliage code and its portrait replacement.
export function canopyVariant(source,treatment,feedback=false){
  if(!['stock','root','clip'].includes(treatment))throw Error('Unknown canopy variant')
  const main=/void\s+main\s*\(\s*(?:void)?\s*\)\s*\{/
  const look='landPoint(origin.xyz)',first='vec3 p='+look+';'
  if(!source.includes('crownTree=crownBare')||!main.test(source)||!source.includes(first)||
    source.indexOf(look)!==source.indexOf(first)+7||source.split(look).length!==7)
    throw Error('Canopy root queries changed: '+(source.split(look).length-1))
  if(feedback)source=source.replace(main,'float canopySkipped=0.;\n$&')
  if(treatment==='stock')return source
  // A rooted position is a pure function of this record, the drawn height
  // field, and this draw's transform. The working position p is mutated.
  const at=source.indexOf(first),tail=source.slice(at+first.length).replaceAll(look,'canopyFoot')
  let trial=source.slice(0,at)+'vec3 canopyFoot='+look+';vec3 p=canopyFoot;'
  if(treatment==='clip'){
    // Apply a sphere to all four clip side planes. Only X,Y,W matter.
    // The portrait's depth adjustment changes Z exclusively. Large
    // unusual habits stay on the full path. On a crown: half span <=.95,
    // reach <=1.35, lean <=1 height, extra axis <=.4, so even the sum
    // of half span, half width and half height fits in 6.5 heights.
    // Ordinary cards have at most 12*1.356 spread, with <=.5+.579*.83
    // of that added horizontally, plus vertical rise, bend and lean.
    trial+='\n'+`
    if(layer==0.&&origin.w>=0.&&abs(habit.z)<=1.5&&abs(habit.x)<=6.){
      mat4 plane_=transpose(worldViewProjection);
      vec4 clip_=worldViewProjection*vec4(canopyFoot,1.);
      float radius_=origin.w*(tree_?6.5:20.)+1.;
      vec2 bound_=vec2(length(plane_[0].xyz-(clip_.x>=0.?1.:-1.)*plane_[3].xyz),
                       length(plane_[1].xyz-(clip_.y>=0.?1.:-1.)*plane_[3].xyz));
      if(any(greaterThan(abs(clip_.xy)-clip_.ww,bound_*radius_))){
        `+(feedback?'canopySkipped=1.;':'')+`
        gl_Position=vec4(2.,2.,2.,1.);return;
      }
    }
    `
  }
  return trial+tail
}

// Inject in a separate timing build of the experiment only. Never time
// transform feedback, or combine it with a shader substitution.
export function installCanopy(treatment){
  const key='crownTree=crownBare',proto=WebGL2RenderingContext.prototype
  const compile=proto.shaderSource
  const observed=window.__canopyTreatment={treatment,recognized:0}
  proto.shaderSource=function(shader,text){
    if(text.includes(key)){
      text=canopyVariant(text,treatment)
      observed.recognized++
    }
    return compile.call(this,shader,text)
  }
}
