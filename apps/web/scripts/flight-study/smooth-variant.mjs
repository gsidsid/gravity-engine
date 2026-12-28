// Study only. Match exactly one occurrence to avoid quietly testing the
// baseline twice if the production shader changes.
export function smoothVariant(source, variant = 'reuse') {
  if (!['reuse','pow','count','zero','badPower','badCount','badTap'].includes(variant))
    throw Error('Unknown smoothing variant '+variant)
  function change(from, to) {
    if (source.split(from).length !== 2) throw Error('Unexpected wavelet source near '+from)
    source = source.replace(from,to)
  }
  const power = 'pow(near,mix(400.,24.,glossy))'
  const count = 'float count=texelFetch(countMap,p,0).a;'
  if (variant === 'badPower') change(power,'pow(near,24.)')
  if (variant === 'badCount') change(count,'float count=b.a;')
  if (variant === 'badTap') change('if(x==0&&y==0)continue;', 'if(x<0||(x==0&&y==0))continue;')
  if (['count','reuse','zero'].includes(variant)) {
    // At level 0 the history is both bounceMap and countMap. Save its
    // alpha before converting it to sunlight for later levels.
    change('if(level<.5)b.a=g.w;', 'float gathered=b.a;\n  if(level<.5)b.a=g.w;')
    change(count,'float count=level<.5?gathered:texelFetch(countMap,p,0).a;')
  }
  if (['pow','reuse','zero'].includes(variant)) {
    change('float e=pow(near,24.)*', 'float aligned=pow(near,24.);\n    float e=aligned*')
    change('float v=k*'+power+'*', 'float lobe=aligned;\n    if(glossy!=1.)lobe='+power+';\n    float v=k*lobe*')
  }
  if (variant === 'zero') {
    change('vec4 c=texelFetch(bounceMap,t,0);', 'if(e==0.)continue;\n    vec4 c=texelFetch(bounceMap,t,0);')
    change('vec4 r=texelFetch(mirrorMap,t,0);', 'if(glossy==0.)continue;\n    vec4 r=texelFetch(mirrorMap,t,0);')
  }
  return source
}
