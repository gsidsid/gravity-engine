import type { Scene } from '@babylonjs/core/scene'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'

/** Independent short-range sun visibility. The kilometre-scale site pass
 * cannot resolve a wheel or a tow arm even at a 4096 pixel atlas size. */
export type ApronLight={source:ShadowGenerator,active:boolean}
export const apronLight=new WeakMap<Scene,ApronLight>()

export class ApronVisibility extends MaterialPluginBase {
 constructor(material:StandardMaterial){
   super(material,'ApronVisibility',135,{LOCAL_VISIBILITY:false},true,true)
 }
 override prepareDefines(defines:MaterialDefines,scene:Scene){
   Object.assign(defines,{LOCAL_VISIBILITY:apronLight.has(scene)})
 }
 override getSamplers(names:string[]){names.push('apronSun','apronField')}
 override getUniforms(){
   return {
     ubo:[{name:'apronFrame',type:'mat4',size:16},{name:'apronParams',type:'vec2',size:2},{name:'apronOrigin',type:'vec4',size:4}],
     fragment:'uniform mat4 apronFrame; uniform vec2 apronParams; uniform vec4 apronOrigin;',
   }
 }
 override bindForSubMesh(ubo:UniformBuffer,scene:Scene,_engine:AbstractEngine,sub:SubMesh){
   const light=apronLight.get(scene)
   const depth=light?.source.getShadowMap()
   if(!depth||!light)return
   sub.effect?.setDepthStencilTexture('apronSun',depth)
   ubo.updateMatrix('apronFrame',light.source.getTransformMatrix())
   ubo.updateFloat2('apronParams',1/depth.getRenderWidth(),light.active?1:0)
   if(sub.getMesh().isVerticesDataPresent('motorPhase')){
      const from=scene.metadata?.gravityRadianceOrigin
      const field=scene.metadata?.gravityRadiance
      if(field?.isCube&&field.isReady()&&from&&scene.metadata?.gravityRadianceTarget==='vessel'){
        ubo.setTexture('apronField',field)
        ubo.updateFloat4('apronOrigin',from.x,from.y,from.z,1)
      } else {
        sub.effect?._bindTexture('apronField',_engine.emptyCubeTexture)
        ubo.updateFloat4('apronOrigin',0,0,0,0)
      }
   }
 }
 override getCustomCode(stage:string){
   if(stage!=='fragment')return null
   return {
     CUSTOM_FRAGMENT_DEFINITIONS:`
#ifdef LOCAL_VISIBILITY
 uniform highp sampler2DShadow apronSun;
 #if defined(MOTOR_TRACTION) && defined(DIFFUSE)
 uniform highp samplerCube apronField;
 #endif
 float apronShadow(vec3 world) {
    if(apronParams.y<.5)return 0.;
    vec3 delta=vEyePosition.xyz-world;
    float r2=dot(delta,delta);
    if(r2>=2704.)return 0.;
    vec3 uv=(apronFrame*vec4(world,1.)).xyz*.5+.5;
    vec3 edge=abs(uv-.5);
    float f=1.-smoothstep(26.,52.,sqrt(r2));
    f*=1.-smoothstep(.42,.496,max(edge.x,max(edge.y,edge.z)));
    if(f<.001)return 0.;
    vec3 k=vec3(.57*apronParams.x,.57*apronParams.x,0.);
    float p=texture2D(apronSun,uv+k)+texture2D(apronSun,uv-k);
    k.y=-k.y;
    p+=texture2D(apronSun,uv+k)+texture2D(apronSun,uv-k);
    return (1.-.25*p)*f;
 }
#endif
`,
     CUSTOM_FRAGMENT_BEFORE_FOG:`
#ifdef LOCAL_VISIBILITY
 color.rgb*=1.-vec3(.39,.35,.29)*apronShadow(vPositionW);
 #if defined(MOTOR_TRACTION) && defined(DIFFUSE)
 // This lens only covers the tracked motor. Leave the distant vehicles
 // on the analytical sky and never bind a motor during the capture.
 if(apronOrigin.w>.5&&vDiffuseUV.y< -3.5&&vDiffuseUV.y> -23.08){
    float shell=floor(.025-(vDiffuseUV.y+4.)*.5);
    float visor=1.-step(.4,abs(shell-3.));
    float metal=1.-step(.4,abs(shell-1.));
    float porcelain=1.-step(.4,abs(shell));
    vec3 reflected=reflect(-viewDirectionW,normalW);
    float edge=pow(clamp(1.-abs(dot(normalW,viewDirectionW)),0.,1.),4.);
    float rough=3.74-2.39*visor-1.28*metal;
    vec3 site=textureLod(apronField,reflected*vec3(1.,-1.,-1.),rough).rgb;
    float glow=smoothstep(.77,1.,max(site.r,max(site.g,site.b)));
    float contribution=(.096*porcelain+.37*metal+.51*visor)*(.68+.32*edge);
    float nearProbe=1.-smoothstep(19.,65.,distance(apronOrigin.xyz,vPositionW));
    vec3 filtered=site*mix(vec3(.98,.969,.958),vec3(.556,.768,.79),visor);
    color.rgb=mix(color.rgb,filtered*(1.+.68*glow),nearProbe*contribution);
 }
 #endif
#endif
`,
   }
 }
}

