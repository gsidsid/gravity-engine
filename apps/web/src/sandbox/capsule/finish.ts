import { coverageGLSL } from '../vessel/reveal'
import type { Scene } from '@babylonjs/core/scene'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3 } from '@babylonjs/core/Maths/math.color'

const vertexSource = `
  precision highp float;
  attribute vec3 position,normal;
  attribute vec4 color;
  attribute vec2 uv,uv2;
  uniform mat4 world,worldViewProjection;
  varying vec3 point,local,n;
  varying vec4 finish,paint;
  void main(){
    point=(world*vec4(position,1.)).xyz;
    n=mat3(world)*normal;
    local=position;
    finish=vec4(uv,uv2);paint=color;
    gl_Position=worldViewProjection*vec4(position,1.);
  }`

const fragmentSource = `
  precision highp float;
  uniform vec3 cameraPosition,lightA,lightB,tintA,tintB;
  uniform float heat,skin,shield,failed,fill;
  uniform sampler2D stencil;
  ${coverageGLSL}
  varying vec3 point,local,n;
  varying vec4 finish,paint;

  float grain(vec3 p){
    p=fract(p*.1031);
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }

  // Hexagonal tile coordinates in the heat shield's local tangent plane.
  vec3 tile(vec2 p){
    vec2 grid=vec2(1.,1.7320508),h=grid*.5;
    vec2 a=mod(p,grid)-h,b=mod(p+h,grid)-h;
    vec2 q=dot(a,a)<dot(b,b)?a:b;
    vec2 side=abs(q);
    float edge=max(side.x,dot(side,vec2(.5,.8660254)));
    return vec3(floor((p-q)*5.),edge);
  }
  vec3 light(vec3 N,vec3 V,vec3 L,vec3 tint,vec3 base,float rough,float metal){
    vec3 H=normalize(V+L);
    float nl=max(dot(N,L),0.),nh=max(dot(N,H),0.);
    float f=rough*rough;
    float gloss=f*f/pow(max(.005,1.-nh*nh*(1.-f*f)),2.);
    return tint*nl*(base*(1.-.63*metal)+gloss*mix(vec3(.008),base*.21,metal));
  }
  void main(){
    testHullCoverage();
    vec3 N=normalize(n),V=normalize(cameraPosition-point);
    float kind=finish.w,rough=finish.z;
    vec3 base=paint.rgb;
    if(finish.x>=0.){
      vec4 print=texture2D(stencil,vec2(finish.x,finish.y*8.));
      if(print.a<.36)discard;
      base=print.rgb;rough=.51;
    }
    float face=clamp(dot(N,V),0.,1.);
    float fres=pow(1.-face,3.);
    float fleck=grain(floor(local*520.));
    vec3 sootPos=floor(local*vec3(19.,32.,32.)+1.3*sin(local.yzx*61.));
    float soot=grain(sootPos);
    float lead=smoothstep(-1.44,1.24,local.x);
    float metal=min(.95,kind);
    vec3 emission=vec3(0.);
    float hot=smoothstep(570.,1630.,skin);
    if(kind>6.5){
      vec3 cell=tile(local.yz*10.6);
      float gap=smoothstep(.473,.498,cell.z);
      float variance=grain(vec3(cell.xy,1.));
      float erosion=smoothstep(.12,.98,1.-shield+.21*(variance-.5)+.062*(soot-.5));
      float exposed=1.-smoothstep(.004,.11,shield);
      base=mix(vec3(.219,.199,.192),vec3(.069,.055,.052),erosion);
      base=mix(base,vec3(.46,.318,.172),exposed);
      base*=mix(.74,1.23,variance)*(.74+fleck*.48)*(1.-.69*gap);
      metal=.13+exposed*.62;
      float glow=max(hot,.74*heat)*(.76+.48*variance+.41*gap+.16*fleck);
      emission+=vec3(1.,.173,.017)*glow*glow+vec3(.62,.58,.25)*pow(glow,5.);
    }else if(kind>3.5){
      base*=.23;
      emission+=paint.rgb*(1.-failed);
    }else if(kind>1.5&&kind<2.5){
      vec3 crease=floor(local*46.+sin(local.yzx*36.));
      N=normalize(N+.57*(vec3(grain(crease),grain(crease.yzx),grain(crease.zxy))-.5));
    }
    float charred=clamp(failed*.84+(1.-shield)*lead*.49,0.,1.);
    base*=1.-charred*(.68+.23*soot);
    base=pow(base,vec3(2.2))*(.94+.12*fleck);
    vec3 direct=light(N,V,normalize(lightA),tintA,base,rough,metal)+
      light(N,V,normalize(lightB),tintB,base,rough,metal);
    vec3 sky=mix(vec3(.059,.084,.126),vec3(.48,.62,.84),N.y*.5+.5);
    vec3 R=reflect(-V,N);
    vec3 reflection=mix(vec3(.016,.026,.043),vec3(.46,.64,.905),smoothstep(-.4,.61,R.y));
    reflection*=kind>2.5&&kind<3.5?.114+.68*fres:.014+.28*fres+metal*.19;
    if(kind>2.5&&kind<3.5)reflection+=vec3(.009,.058,.127)*exp(-3.*abs(R.y+.21));
    vec3 c=(base*sky*fill+.79*direct+reflection)*paint.a;
    c+=vec3(1.,.211,.024)*(heat*.38+hot*.22)*lead*(.12+fres*1.25+lead*.45);
    c+=vec3(.89,.176,.01)*hot*failed*smoothstep(.77,.97,soot)*(.2+fleck*.34);
    c+=emission;
    c=max(vec3(.001),c-.004);
    gl_FragColor=vec4(pow(c/(1.+max(c-.78,vec3(0.))),vec3(.455)),1.);
  }`

export function finish(scene: Scene) {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 80
  const c = canvas.getContext('2d', { willReadFrequently: true })!
  c.fillStyle = '#121d29'
  c.font = '900 74px Arial, sans-serif'
  c.fillText('RV 04', 3, 66)
  for (let j = 0; j < 15; j++) c.fillRect(240 + j * 9, 15, j % 3 === 0 ? 6 : 3, 52)
  const decal = RawTexture.CreateRGBATexture(
    new Uint8Array(c.getImageData(0, 0, 384, 80).data.buffer),
    384,
    80,
    scene,
    true,
    false,
  )
  const m = new ShaderMaterial(
    'Return article • thermal skin',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'normal', 'color', 'uv', 'uv2'],
      uniforms: [
        'world',
        'worldViewProjection',
        'cameraPosition',
        'lightA',
        'lightB',
        'tintA',
        'tintB',
        'heat',
        'skin',
        'shield',
        'failed',
        'fill',
        'hullReveal',
      ],
      samplers: ['stencil'],
    },
  )
  m.setTexture('stencil', decal).setFloat('hullReveal', 1)
  const key = new Vector3(),
    rim = new Vector3()
  const warm = new Color3(),
    cool = new Color3()
  function update(heat: number, k: number, shield: number, failed: boolean) {
    let fill = 0.58,
      count = 0
    for (const lamp of scene.lights) {
      if (!lamp.isEnabled()) continue
      if (lamp.getTypeID() === 3) fill = lamp.intensity
      if (lamp.getTypeID() !== 1 || count >= 2) continue
      const direct = lamp as DirectionalLight
      direct.direction.negateToRef(count ? rim : key)
      direct.diffuse.scaleToRef(direct.intensity, count++ ? cool : warm)
    }
    if (!count) {
      key.set(0.4, 0.74, -0.5)
      warm.set(1.65, 1.56, 1.39)
    }
    if (count < 2) {
      rim.set(-0.84, 0.06, 0.43)
      cool.set(0.35, 0.49, 0.68)
    }
    m.setVector3('lightA', key)
      .setVector3('lightB', rim)
      .setColor3('tintA', warm)
      .setColor3('tintB', cool)
      .setFloat('heat', heat)
      .setFloat('skin', k)
      .setFloat('shield', shield)
      .setFloat('failed', Number(failed))
      .setFloat('fill', fill)
  }
  return {
    material: m,
    update,
    dispose() {
      m.dispose()
      decal.dispose()
    },
  }
}
