// Run from apps/web with Node 24 and Playwright. No game build or live scene.
// node scripts/flight-study/gather.mjs [--webkit]
// Compare every component of the three actual path-history attachments.
// A mismatch is fatal, even if a later tone curve could hide it.
import { parseArgs } from 'node:util'
import { chromium, webkit } from 'playwright'
import { createServer } from 'vite'

// Freeze the old main independently of the revised history and gathering code.
// Both use the production declarations and camera, reprojection and pixel helpers.
const original = String.raw`
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  vec4 g=texelFetch(guideNow,p,0),b=texelFetch(bounceNow,p,0),m=texelFetch(mirrorNow,p,0);
  bool rest=b.a<0.,dull=m.a<0.;
  guide=g;bounce=vec4(b.rgb,1.);mirror=m;
  if(g.z==0.)return;
  vec4 lentB=vec4(0.),lentM=vec4(0.);
  ivec2 o=pathOffset(frame);
  ivec2 q=min(p*2+o,ivec2(full)-1);
  float rough=texelFetch(surfaceBase,q,0).a;
  vec3 P=worldAt((vec2(q)+.5)/full,abs(g.z)),N=octDecode(g.xy);
  vec4 c=before(P,g.z<0.);
  vec2 size=vec2(textureSize(guidePast,0));
  vec2 uv=c.w>0.?c.xy/c.w*.5+.5:vec2(0.);
  // Range of the current neighbourhood, for reflections and the sun.
  vec3 lo=m.rgb,hi=m.rgb;float sLo=g.w,sHi=g.w,sMean=0.,total=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    ivec2 t=clamp(p+ivec2(x,y),ivec2(0),ivec2(size)-1);
    vec4 gg=texelFetch(guideNow,t,0);
    if(gg.z==0.||abs(gg.z-g.z)>.04*abs(g.z))continue;
    vec4 v=texelFetch(mirrorNow,t,0),e=texelFetch(bounceNow,t,0);
    if(e.a>=0.)lentB+=vec4(e.rgb,1.);
    if(v.a>=0.){
      lentM+=vec4(v.rgb,1.);
      if(dull&&lentM.a<1.5){lo=v.rgb;hi=v.rgb;}
      lo=min(lo,v.rgb);hi=max(hi,v.rgb);
    }
    sLo=min(sLo,gg.w);sHi=max(sHi,gg.w);
    sMean+=gg.w;total+=1.;
  }
  vec4 sumB=vec4(0.),sumM=vec4(0.);float sumS=0.,w=0.;
  if(reset<.5&&c.w>0.&&all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))){
    vec2 at=uv*size-.5-(vec2(o)-.5)*.5,f=fract(at);
    ivec2 i=ivec2(floor(at));
    for(int j=0;j<4;j++){
      ivec2 s=ivec2(j&1,j>>1),t=clamp(i+s,ivec2(0),ivec2(size)-1);
      vec4 old=texelFetch(guidePast,t,0);
      if(old.z==0.||(old.z<0.)!=(g.z<0.))continue;
      float gap=abs(abs(old.z)-c.w);
      if(gap>.03*c.w+.05||dot(octDecode(old.xy),N)<.86)continue;
      float a=(s.x==1?f.x:1.-f.x)*(s.y==1?f.y:1.-f.y)+.001;
      vec4 prevB=texelFetch(bouncePast,t,0),prevM=texelFetch(mirrorPast,t,0);
      if(any(isnan(prevB))||any(isinf(prevB))||any(isnan(prevM))||any(isinf(prevM)))continue;
      sumB+=a*prevB;
      sumM+=a*prevM;
      sumS+=a*old.w;w+=a;
    }
  }
  // A resting pixel without a usable past borrows from its neighbours.
  if(rest&&w<=.01)bounce=vec4(lentB.rgb/max(1.,lentB.a),1.);
  if(dull){m=vec4(lentM.rgb/max(1.,lentM.a),60.);mirror=m;}
  if(w>.01){
    sumB/=w;sumM/=w;sumS/=w;
    float n=min(sumB.a+1.,moving>.5?28.:256.);
    if(rest){n=sumB.a;bounce=sumB;}
    else bounce=vec4(mix(sumB.rgb,b.rgb,1./n),n);
    float gloss=moving>.5?mix(.34,.09,smoothstep(.02,.4,rough)):0.;
    vec3 pastM=moving>.5?clamp(sumM.rgb,lo-(hi-lo)*.25,hi+(hi-lo)*.25):sumM.rgb;
    mirror=vec4(mix(pastM,m.rgb,dull&&lentM.a<.5?0.:max(1./n,gloss)),mix(sumM.a,m.a,.2));
    float pastS=moving>.5?clamp(sumS,sLo,sHi):sumS;
    guide.w=mix(pastS,g.w,max(1./n,moving>.5?.12:0.));
  }
}`

function compare({ before, after }) {
  const width = 64, height = 36, pixels = width * height
  const gl = document.createElement('canvas').getContext('webgl2', { antialias: false })
  if (!gl?.getExtension('EXT_color_buffer_float')) throw Error('WebGL2 float MRT required')
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  const renderer = gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
  const check = () => {
    const code = gl.getError()
    if (code || gl.isContextLost()) throw Error('GL error or lost context ' + code)
  }
  function shader(kind, source) {
    const s = gl.createShader(kind)
    gl.shaderSource(s, '#version 300 es\n' + source)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    return s
  }
  const vertex = shader(gl.VERTEX_SHADER, `
    out vec2 vUV;
    void main(){
      vUV=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      gl_Position=vec4(vUV*2.-1.,0.,1.);
    }`)
  function program(text) {
    const p = gl.createProgram()
    gl.attachShader(p, vertex)
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, text))
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
    return p
  }
  const reference = program(before), trial = program(after)
  // Negative controls. The fixture must catch omitted bounce and mirror loans,
  // and disabling the moving clamp must alter both reflections and sunlight.
  const probes = [
    program(before.replace('if(rest&&w<=.01)', 'if(false)')),
    program(before.replace('if(dull){m=', 'if(false){m=')),
    program(before.replaceAll('moving>.5?clamp(', 'false?clamp(')),
  ]
  gl.viewport(0, 0, width, height)
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
  const attachments = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]
  for (const a of attachments) {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, width, height)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, a, gl.TEXTURE_2D, t, 0)
  }
  gl.drawBuffers(attachments)
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('Incomplete MRT')
  const names = ['bounceNow', 'mirrorNow', 'guideNow', 'bouncePast', 'mirrorPast', 'guidePast', 'surfaceBase']
  const data = names.map((_, i) => {
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    if (i === 6) {
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 2*width, 2*height)
      return Uint8Array.from({ length: pixels*16 }, (_, j) => j * 37)
    }
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, width, height)
    return new Float32Array(4*pixels)
  })
  function inputs(mode, frame) {
    const [b, m, g, oldB, oldM, oldG] = data
    for (let i = 0; i < pixels; i++) {
      const x = i % width, y = Math.floor(i / width), j = 4*i
      const k = (i*43 + frame*59) % 101, c = k/100
      const mixed = mode === 'mixed'
      const checker = (x+y+frame) % 2 === 0
      const rest = mode === 'empty' || mode !== 'fresh' && (mixed ? k % 5 < 2 : checker)
      const dull = mode === 'empty' || (mixed ? k % 7 < 3 : rest && x < 40)
      const ship = x < 16, z = ship ? -8 : y < 18 ? 12 : 1200
      // Include sky, a signed ship transition, depth edges and clipped UVs.
      g.set([0, 0, mixed && k < 7 ? 0 : z, c * .3], j)
      b.set(rest ? [0,0,0,-1] : [c+.5, c, 1-c, 40], j)
      m.set(dull ? [0,0,0,-1] : [1-c, c+.25, c, 60], j)
      oldB.set([.3, .5, c, 16+k], j)
      oldM.set([3, 4, 5, 80], j)
      oldG.set([mixed && k < 30 ? 1 : 0, 0,
        mode === 'occluded' ? -z : mixed && k%3 === 0 ? 0 : z, 1], j)
    }
    data.forEach((d, i) => {
      gl.activeTexture(gl.TEXTURE0+i)
      const scale = i === 6 ? 2 : 1
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width*scale, height*scale,
        gl.RGBA, i === 6 ? gl.UNSIGNED_BYTE : gl.FLOAT, d)
    })
    check()
  }
  function draw(p, mode, frame, moving) {
    gl.useProgram(p)
    const loc = name => gl.getUniformLocation(p, name)
    names.forEach((name, i) => gl.uniform1i(loc(name), i))
    gl.uniform2f(loc('full'), 2*width, 2*height)
    gl.uniform1f(loc('frame'), frame)
    gl.uniform1f(loc('reset'), +(mode === 'reset'))
    gl.uniform1f(loc('moving'), moving)
    gl.uniform4f(loc('lens'), 1, .5, 0, 0)
    gl.uniformMatrix4fv(loc('observer'), false, [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1])
    for (const [name, dx] of [['siteBefore', .33], ['shipBefore', -.59]]) {
      gl.uniformMatrix4fv(loc(name), false,
        [1,0,0,0, 0,2,0,0, 0,0,-1,-1, moving*dx, moving*.175,0,0])
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    const result = attachments.map(a => {
      gl.readBuffer(a)
      const channels = new Float32Array(4*pixels)
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, channels)
      if (!channels.every(Number.isFinite)) throw Error('Nonfinite output ' + a)
      return new Uint32Array(channels.buffer)
    })
    check()
    return result
  }
  const diff = (a, b) => a.map((channel, i) =>
    channel.reduce((n, bits, j) => n + (bits !== b[i][j]), 0))
  const modes = ['fresh','checker','mixed','reset','occluded','empty']
  let draws = 0
  const controls = []
  for (const mode of modes) for (let frame=0; frame<4; frame++) for (const moving of [0, 1]) {
    inputs(mode, frame)
    const ref = draw(reference, mode, frame, moving)
    const changes = diff(ref, draw(trial, mode, frame, moving))
    if (changes.some(Boolean)) throw Error(JSON.stringify({ mode, frame, moving, changes }))
    draws++
    if (mode === 'mixed' && moving && frame === 0) {
      for (const p of probes) controls.push(diff(ref, draw(p, mode, frame, moving)))
      if (!controls[0][0] || !controls[1][1] || !controls[2][1] || !controls[2][2])
        throw Error('Insensitive controls ' + JSON.stringify(controls))
    }
  }
  return { renderer, modes, pairs: draws, comparedComponents: 12*pixels*draws,
    changedComponents: 0, controlChanges: controls }
}

const { values } = parseArgs({ options: { webkit: { type: 'boolean' } } })
const server = await createServer({ configFile: false, appType: 'custom', logLevel: 'error',
  server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } })
let after
try {
  after = (await server.ssrLoadModule('/src/sandbox/light/passes.ts')).gatherShader
} finally {
  await server.close()
}
if (!after.includes('bool borrow=') || !after.includes('void main(){')) throw Error('Missing revised gather')
const before = after.slice(0, after.indexOf('void main(){')) + original
const browser = values.webkit ? await webkit.launch() : await chromium.launch({
  channel: process.env.GRAVITY_BROWSER,
  args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  console.log(JSON.stringify(await page.evaluate(compare, { before, after })))
} finally {
  await browser.close()
}
