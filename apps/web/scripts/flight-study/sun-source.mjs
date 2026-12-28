// Study only. Keep the live reference and the replay control byte-for-byte
// unchanged. Only the additional trial program or the timed trial is edited.
export function identifySunPass(text){
  const pass=text.includes('ivec2 pathOffset(float sequence){')?
    text.includes('bounceNow,mirrorNow,guideNow')?'gather':
    text.includes('stride,level,frame')?'smooth':
    text.includes('bouncePast,guidePast')?'trace':null:
    text.includes('uniform sampler2D bounceMap,mirrorMap,guideMap;')&&
    text.includes('int kindAt(ivec2 t)')?'shade':
    text.includes('vec3 pastAt(vec2 uv,vec4 prior){')?'resolve':null
  if(pass)return {pass,text}
}

export function sunSource(text,pass,variant){
  if(!['A','B','C','D','stock'].includes(variant))throw Error('Unknown solar trial')
  if(variant==='stock'||variant==='D')return text
  function one(str,offset=0){
    const a=text.indexOf(str,offset)
    if(a<0||text.indexOf(str,a+str.length)>=0)throw Error('Changed '+pass+' shader near '+str)
    return a
  }
  if(pass==='trace'){
    // Keep the actual path offset, decoding, sun test and guide. The direct
    // visibility bit belongs in the channel that wavelet 4 used for it.
    const begin=one('float far;',one('float sun=0.;',one('void main(){')))
    const end=one('guide=vec4(octEncode(N)',begin)
    const light=variant==='C'?'textureLod(bouncePast,(octEncode(N)*8.+8.5)/17.,0.).rgb':
      'skyward(N,min(max(0.,skyMips-1.),skyMips*.62))*skyGain'
    return text.slice(0,begin)+`
  vec3 light=${light};
  if(kind==5||kind==6)light=mix(light,skyward(N,skyMips-1.)*skyGain,kind==6?.5:.35);
  light=max(light,vec3(0.));light*=min(1.,6./max(.001,luminance(light)));
  bounce=vec4(light,sun);
  vec3 seen=light;
  if(rough<.45||kind==2||kind==5){
    vec3 r=reflect(-V,N);
    seen=skyward(r,rough*skyMips*.8)*1.25;
    if(kind==5&&grounded>.5){
      vec4 near_=mirrored_(P+N*lift,r,min(140.,20.+4.*depth),stratum(gl_FragCoord.xy,7.).x);
      seen=mix(seen*smoothstep(.2,.8,meta.b),near_.rgb,near_.a);
    }
    seen=max(seen,vec3(0.));seen*=min(1.,14./max(.001,luminance(seen)));
  }
  mirror=vec4(seen,60.);
  if(broken(bounce))bounce=vec4(0.,0.,0.,sun);
  if(broken(mirror))mirror=vec4(0.,0.,0.,60.);
  `+text.slice(end)
  }
  if(pass!=='resolve'||variant!=='B')return text
  // B retains the reprojection, depth tags, disocclusion and exposure
  // meter. Approximate the reconstruction only. Depth still uses all nine
  // texels, in the original order even when the nearest depth is tied.
  const begin=one('vec3 pastAt(vec2 uv,vec4 prior){')
  const main=one('void main(){',begin),corner=one('vec4 there=texelFetch(lit,t,0);',main)
  return text.slice(0,begin)+`vec3 pastAt(vec2 uv,vec4 prior){
    vec4 mid=textureLod(past,uv,0.);
    float edge=clamp(abs(mid.a-prior.a)*2048./max(1.,abs(prior.a))-1.,0.,1.);
    return max(mix(mid.rgb,prior.rgb,edge),vec3(0.));
  }
  `+text.slice(main,corner)+`
    if(x!=0&&y!=0){
      float cornerZ=texelFetch(depthMap,t,0).r;
      if(cornerZ<nearest){nearest=cornerZ;front=t;}
      continue;
    }
    `+text.slice(corner)
}

// Same graph rewrite for both timing and images. Use the actual target
// identity so unrelated post, dust and transparent draws cannot be redirected.
export function sunGraph(variant){
  const trial=variant!=='stock'&&variant!=='D',post=variant==='B'
  function mark(frame,key){
    const row=frame.sun??={}
    row[key]=(row[key]??0)+1
  }
  function skip(stage,frame){
    if(variant==='D'&&stage==='smooth'){
      frame.wavelet=(frame.wavelet??0)+1
      if(frame.wavelet<=2)return false
      mark(frame,stage)
      return true
    }
    if(!trial||!(stage==='gather'||stage==='smooth'||stage==='grow'&&post))return false
    mark(frame,stage)
    return true
  }
  function remap(stage,tex,t,frame,raw=x=>x){
    if(!trial)return tex
    if(stage==='shade'){
      for(let i=0;i<2;i++)if(tex===raw(t.wave[1].textures[i])){
        mark(frame,i?'mirror':'bounce')
        return raw(t.paths.textures[i])
      }
      if(t.past.some(p=>tex===raw(p.textures[2]))){
        mark(frame,'guide')
        return raw(t.paths.textures[2])
      }
    }
    if(stage==='film'&&post&&tex===raw(t.wide[0].texture)){
      mark(frame,'glow')
      return raw(t.glow[1].texture)
    }
    return tex
  }
  const edited=stage=>trial&&(stage==='trace'||stage==='resolve'&&post)
  return {skip,remap,edited,mark}
}

export function checkSun(row,{variant}){
  const expected=variant==='stock'?{}:variant==='D'?{smooth:2}:{trace:1,gather:1,smooth:4,bounce:1,mirror:1,guide:1}
  if(variant==='B')Object.assign(expected,{resolve:1,grow:5,glow:1})
  if(!['stock','A','B','C','D'].includes(variant)||!row.sun||
    Object.keys(row.sun).length!==Object.keys(expected).length||
    Object.entries(expected).some(([k,n])=>row.sun[k]!==n))
    throw Error('Incomplete solar graph '+variant+' at '+row.index+' '+JSON.stringify(row.sun))
}
