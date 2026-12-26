import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { type Motion, type Yard, type Pose } from '../port/fabrication'
import { metal, captive, formedTube, milled } from '../port/metalwork'
import { label, legend } from '../port/legends'
import type { V } from '../vessel/geometry'
import { aluminium, carbon, steel, up, type Works } from '../port/kit'
import { beaconSites, beamBearing, stands, type receiving, type access } from './operations'
import type { PortTheme } from './reserve'

// The yoke lies on the rotary bearing and the red port glass faces +X.
// Both the reflector and its beam reference this same centre of rotation.
function projector(g:Works, detail:boolean) {
  g.pipe(carbon,[0,-.568,0],[0,-.417,0],.462,20)
  g.pipe(steel,[0,-.42,0],[0,-.32,0],.389,20,.281)
  for(const s of [-1,1]){
    g.beam(steel,[-.08,-.398,.186*s],[-.08,0,.398*s],.127,.1)
    g.pipe(aluminium,[-.08,0,.324*s],[-.08,0,.467*s],.119,12)
  }
  g.pipe(steel,[-.512,0,0],[.022,0,0],.24,20,.378)
  g.pipe(carbon,[.014,0,0],[.36,0,0],.39,24)
  g.pipe(0xb94a26,[.36,0,0],[.45,0,0],.362,24,.289)
  g.pipe(0xee5933,[.445,0,0],[.484,0,0],.29,24,.209)
  if(!detail)return
  for(let i=0;i<5;i++){
    const a=-.49+i*.081, r=.282+i*.022
    g.pipe(0x394345,[a,0,0],[a+.022,0,0],r,24)
  }
  for(const x of [.041,.291])g.pipe(aluminium,[x,0,0],[x+.026,0,0],.398,24)
  for(let i=-4;i<=4;i++){
    const y=.056*i,d=Math.sqrt(.266*.266-y*y)
    g.pipe(0xea5625,[.488,y,-d],[.488,y,d],.011,10)
  }
  for(const s of [-1,1]){
    g.pipe(carbon,[-.08,0,.462*s],[-.08,0,.497*s],.077,6)
    g.pipe(0x908473,[-.08,0,.493*s],[-.08,0,.51*s],.05,12)
  }
}

// Flanged kingpost. A flexible conduit enters a gasketed junction box;
// the feed beyond the slip ring lives inside the shaft. All dimensions
// reference the top surface, not the envelope of the surrounding roof.
function kingpost(g:Works,bed:number,fine:boolean){
  const m=g.g
  const zinc=metal.satin(0x858783), collar=metal.turned(0xa6a39a)
  const shadow=metal.elastic(), graphite=metal.carbon(0x3c484e)
  const finish=metal.enamel(0xb07b38)
  const n=fine?40:16
  m.turn(graphite,[0,bed,0],[
    [-.109,.88],[.089,.88],[.142,.823],[.146,.657],[.192,.654],[.192,0]
  ],n,up)
  m.turn(zinc,[0,bed,0],[
    [.156,.701],[.189,.712],[.246,.712],[.296,.654],[.296,.423],[.333,.411],[.364,.366]
  ],n,up)
  m.turn(finish,[0,0,0],[
    [bed+.341,.336],[bed+.463,.35],[bed+.664,.271],[-1.771,.228],[-1.557,.223]
  ],n,up)
  m.turn(graphite,[0,0,0],[
    [-1.768,.297],[-1.71,.32],[-.943,.32],[-.807,.389],[-.775,.527],
    [-.628,.539],[-.572,.496],[-.572,0]
  ],n,up)
  for(const y of [-1.739,-.78]){
    m.turn(collar,[0,y,0],[[0,.358],[.052,.358],[.069,.312]],n,up)
  }
  const at=Math.min(-2.30,bed+.847)
  milled(m,graphite,[0,at,.357],.584,.712,.287,.064,.018,3)
  milled(m,shadow,[0,at,.501],.576,.699,.036,.058,.008,3)
  milled(m,metal.enamel(0x526065),[0,at,.528],.584,.712,.048,.064,.011,4)
  if(!fine)return
  legend(m,label.isolation,[0,at+.103,.553],.445,.12)
  for(const s of [-1,1]){
    for(const u of [-1,1])captive(m,[s*.24,at+u*.298,.552],.052)
    if(s>0)for(const y of [-1.208,-.963]){
      m.turn(zinc,[0,y,0],[[-.031,.312],[-.021,.342],[.018,.342],[.031,.314]],32,up)
    }
    if(bed < -3)formedTube(m,metal.cord(),[[s*.138,at+.313,.396],[s*.138,at+.541,.396],[s*.094,-1.968,.316],[s*.094,-1.524,.26]],.041,.088,12)
    m.turn(collar,[s*.138,at+.349,.396],[[0,.076],[.063,.076],[.096,.061],[.104,.041]],12,up)
  }
  for(let i=0;i<8;i++){
    const x=.556*Math.cos(i*Math.PI/4),z=.556*Math.sin(i*Math.PI/4)
    const a:V=[x,bed+.295,z]
    m.turn(collar,a,[[0,.062],[.014,.062],[.019,.047],[.019,0]],16,up)
    m.turn(graphite,a,[[.018,.049],[.054,.049],[.061,.04],[.061,0]],6,up)
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,c=Math.cos(a),s=Math.sin(a)
    g.beam(steel,[.318*c,-1.646,.318*s],[.318*c,-1.277,.318*s],.036,.043)
  }
  for(let i=-2;i<=2;i++)m.box(shadow,[0,at-.09+i*.029,.554],[.317,.017,.005],.002)
  for(const y of [bed+.449,bed+.489])g.pipe(steel,[0,y,0],[0,y+.017,0],.359,32)
}

export function sentries(yard:Yard,theme:PortTheme,state:ReturnType<typeof receiving>){
  const bases:Pose[]=[],tall:Pose[]=[],rotors:Motion[]=[]
  for(const bay of stands(theme))if(bay.type==='bay'){
    beaconSites(bay).forEach(([x,y,z],i)=>{
      const scale=bay.capital?2.22:1
      const supports=bay.capital?tall:bases
      supports.push([x,y,z,0,scale,scale,scale])
      rotors.push(()=>{
        const info=state.signal
        const angle=info?.bay.id===bay.id&&info.warning>0?beamBearing(info.seconds,i):i*Math.PI/2
        return [x,y,z,-angle*2/Math.PI,scale,scale,scale]
      })
    })
  }
  if(!rotors.length)return
  const name='Lockout • rotating projector'
  for(const group of [bases,tall])if(group.length){
    const title=group===tall?'Lockout • high lantern':'Lockout • local lantern'
    const seat=group===tall?(15-25.55)/2.22:theme==='ice'?-2.60:-6.695
    yard.order(title,g=>kingpost(g,seat,false),...group)
    yard.detail(title,g=>kingpost(g,seat,true),126)
  }
  yard.motion(name,g=>projector(g,false),...rotors)
  yard.detail(name,g=>projector(g,true),96)
}

// Integrate the projected cone with a series of progressively wider Gaussian
// cross-sections. Each sample has its own scene depth. This keeps the far
// side of the beam hidden by a beamway or shutter, including at grazing angles.
// The denser, transient snow cloud has its own raymarch in extraction/opening.
export function signalOptics(scene:Scene,root:TransformNode) {
  const mesh=new Mesh('Lockout • warning lights',scene)
  mesh.parent=root
  mesh.isPickable=false
  mesh.alwaysSelectAsActiveMesh=true
  mesh.setEnabled(false)
  const p:number[]=[],uv:number[]=[],ix:number[]=[]
  for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    for(let i=0;i<=36;i++){
      const a=p.length/3
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        p.push(x,i,z)
        uv.push(u,v)
      }
      ix.push(a,a+1,a+2,a,a+2,a+3)
    }
  }
  mesh.setVerticesData('position',p)
  mesh.setVerticesData('uv',uv)
  mesh.setIndices(ix)
  const group=new ShaderMaterial('Lockout • forward scatter',scene,{
    vertexSource: `
      precision highp float;
      attribute vec3 position;
      attribute vec2 uv;
      uniform mat4 worldView,projection;
      uniform vec4 bearing,beam;
      varying vec2 q;
      varying vec3 energy;
      void main(){
        vec2 d=bearing.xy;
        if(position.z>0.)d=-d;
        if(position.x*position.z<0.)d=vec2(-d.y,d.x);
        vec3 axis=mat3(worldView)*vec3(d.x,0.,d.y);
        vec2 a=position.xz*beam.xy;
        vec3 bulb=(worldView*vec4(a.x,0.,a.y,1.)).xyz+axis*.51*bearing.z;
        float range=max(1.,length(bulb));
        float alignment=max(.0,dot(normalize(axis),-bulb/range));
        float lens=pow(alignment,39.);
        float haze=exp(-range*beam.w);
        float i=position.y;
        bool lamp=i<.5;
        float offset=lamp?0.:.61*(exp(.132*i)-1.);
        float cone=.293+offset*.132;
        float footprint=max(.314*bearing.z,.0032*range);
        float radius=lamp?footprint*9.:cone*2.35*bearing.z;
        float scatter=.54/(1.+.007*offset*offset);
        float flux=lamp?.43+1.62*alignment+3.9*lens:scatter*(.51+1.27*lens);
        energy=vec3(flux*haze*bearing.w,float(lamp),lens);
        q=uv;
        vec3 at=bulb+offset*axis*bearing.z;
        at.xy+=uv*radius;
        gl_Position=projection*vec4(at,1.);
      }`,
    fragmentSource: `
      precision highp float;
      varying vec2 q;
      varying vec3 energy;
      void main(){
        float r2=dot(q,q);
        float halo=exp(-5.2*r2)*.21;
        float spike=exp(-abs(q.y)*72.-abs(q.x)*3.6)*energy.z;
        float lens=halo+spike+1.32*exp(-42.*r2)+2.8*exp(-126.*r2);
        float strength=mix(exp(-6.18*r2)*.34,lens,energy.y)*energy.x;
        gl_FragColor=vec4(vec3(1.,.095,.018)*strength,1.);
      }`
  },{attributes:['position','uv'],uniforms:['worldView','projection','bearing','beam'],needAlphaBlending:true})
  group.alphaMode=Constants.ALPHA_ONEONE
  group.backFaceCulling=false
  group.disableDepthWrite=true
  mesh.material=group
  return {
    update(sample:ReturnType<typeof access>){
      const active=!!sample&&sample.warning>0
      if(mesh.isEnabled(false)!==active)mesh.setEnabled(active)
      if(!sample||!active)return
      const {bay,warning,seconds}=sample
      const [x,y,z]=beaconSites(bay)[0]
      const a=beamBearing(seconds,0)
      mesh.position.set(bay.x,y,bay.z)
      group.setVector4('beam',new Vector4(bay.x-x,bay.z-z,0,Math.max(.00022,scene.fogDensity)))
      group.setVector4('bearing',new Vector4(Math.cos(a),Math.sin(a),bay.capital?2.22:1,warning))
    },
    dispose(){mesh.dispose();group.dispose()}
  }
}
