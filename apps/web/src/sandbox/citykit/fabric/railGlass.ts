import type { Works } from '../../port/kit'
import { railCompartment } from './railCompartment.ts'
import { railTrim } from './railTrim.ts'

// R1 and F2 use separate transforms for the two sliding plugs and the car.
// A point on a plug stays in its own closed-door datum. The real opening
// (including its grab rails and floor lamps) is cut through the body mesh.
// Use the high end of the negative-V laminate band, above the apron fleet.
// One affine coordinate pair per plane survives triangulation and clipping.
const frontSum = 3.208 + 10.599 + .041 * Math.SQRT2

export function indexRailGlass(work: Works, start: number, ice: boolean) {
  const { pos, norm, uv } = work.g.content()
  for (let i = start; i * 3 < pos.length; i++) {
    const v = uv[2 * i + 1]
    if (v > -10 || v < -11) continue
    const u = uv[2 * i]
    if (Math.abs(u) > .211 || Math.abs(u) < .017) continue
    const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2]
    const side = Math.abs(x)
    const zone =
      u < 0 && Math.abs(side - 2.474) < .0001 ? 0 :
      Math.abs(side - 2.506) < .0001 ? 1 :
      Math.abs(side - 1.631) < .0001 ? 2 :
      Math.abs(side - 2.406) < .0001 ? 3 :
      norm[3 * i + 2] > .704 && Math.abs(y + z - frontSum) < .0001 ? 4 : -1
    if (zone < 0) continue
    const hand = zone === 4 ? x : norm[3 * i]
    const slot = zone * 2 + (hand < 0 ? 0 : 1)
    const along = .5 + (zone === 4 ? x / 4.2 : z / 24)
    uv[2 * i] = .96875 + (slot + .0625 + .875 * along) / 512
    uv[2 * i + 1] = -10 - (ice ? .5 : 0) - .0625 - .375 * ((y - 1.9) / 2.3)
  }
}

export const intercityPane = String.raw`
    bool intercity=coatId==3.&&vDiffuseUV.x>.96875&&vDiffuseUV.x<.98828125;
    int coachPlane=0;
    float coachSide=1.,polarLine=0.;
    if(intercity){
      float coachCode=(vDiffuseUV.x-.96875)*512.;
      float coachV=-vDiffuseUV.y-10.;
      polarLine=step(.5,coachV);
      float coachRise=coachV-.5*polarLine;
      intercity=fract(coachCode)>.06&&fract(coachCode)<.94&&coachRise>.062&&coachRise<.438;
      if(intercity){
        coachPlane=int(coachCode*.5);
        coachSide=2.*(floor(coachCode)-float(coachPlane)*2.)-1.;
        q.x=(fract(coachCode)-.5)/.875*(coachPlane==4?4.2:24.);
        q.y=1.9+(coachRise-.0625)*(2.3/.375);
      }
    }
`

export const intercityView = String.raw`
        #ifdef LUMEN
          float daylight=smoothstep(-.109,.183,paneSun.y);
        #else
          float daylight=portStar.w>.5?smoothstep(-.109,.183,portStar.y):1.;
        #endif
        bool driving=coachPlane>=3,front=coachPlane==4;
        bool plug=coachPlane==1||coachPlane==2;
        float nearField=1.-smoothstep(.038,.212,pixel);
        float sill=coachPlane==0?2.179:coachPlane==1?2.193:coachPlane==2?2.043:2.339;
        float lintel=coachPlane==0?3.759:coachPlane==1?3.528:coachPlane==2?3.22:3.806;
        float halfPane=coachPlane==0?.771:coachPlane==1?.405:coachPlane==2?.261:.428;
        float pitch=abs(fract(q.x/1.649+.5)-.5)*1.649;
        float plugOffset=q.x-sign(q.x)*7.19;
        float jamb=coachPlane==0?pitch:plug?abs(abs(plugOffset)-(coachPlane==1?.612:.452)):abs(q.x-9.121);
        float rubber=min(min(q.y-sill,lintel-q.y),halfPane-jamb);
        if(front){
          vec2 rim=vec2(.911,.995)-abs(vec2(abs(q.x)-1.016,(q.y-3.236991378)*1.41421356));
          rubber=min(min(rim.x,rim.y),(rim.x+rim.y-.118)*.70710678);
        }
        seal=(1.-smoothstep(.018,.032+min(.024,pixel),rubber))*nearField;
        vec3 transmitted=mix(vec3(.056,.081,.089),vec3(.116,.135,.148),daylight);
        if(driving)transmitted*=.57;
        else{
          // The distant laminate converges on the averaged cabin, with
          // a darker shoulder field under the upper task-light trough.
          float visor=1.-.47*smoothstep(3.119,3.459,q.y);
          transmitted*=mix(vec3(.427,.532,.533),vec3(.417,.499,.617),polarLine)*visor;
        }
        float lamination=.5;
        if(nearField>0.){
          // finalWorld[1] supplies the graded track's perpendicular on
          // moving stock. A static drawing falls back to upright axes.
          vec3 up=componentP.y>.9&&abs(dot(componentP,componentP)-1.)<.01?
            normalize(componentP):vec3(0.,1.,0.);
          vec3 lr=front?normalize(cross(up,normalW)):coachSide*normalW;
          // Recover an orthonormal seat frame from the interpolated
          // unit inputs. A first-order reciprocal-root correction keeps
          // the two pitched side rails the same length through a turn.
          if(!driving){
            up*=1.5-.5*dot(up,up);
            lr-=up*dot(up,lr);
            lr*=1.5-.5*dot(lr,lr);
          }
          vec3 fore=cross(lr,up);
          vec3 travel=-vec3(dot(viewDirectionW,lr),dot(viewDirectionW,up),dot(viewDirectionW,fore));
          if(!driving)travel*=1.5-.5*dot(travel,travel);
          // The buried film is rolled parallel to the car. Its optical
          // axis stays with the laminate through a banked turn. The sky
          // reflection still uses the world normal in the shared pass.
          lamination=.5+.5*sin(8.1*travel.y+.88*travel.z);
          vec3 advance=step(vec3(0.),travel)*2.-1.;
          vec3 invRay=advance/max(abs(travel),vec3(.00001));
          float flank=coachPlane==0?2.474:coachPlane==1?2.506:coachPlane==2?-1.631:2.406;
          vec3 origin=front?vec3(q.x,q.y,${frontSum.toFixed(9)}-q.y):
            vec3(flank*coachSide,q.y,plug?plugOffset:q.x);
          // Last positive intersection with the pressure box. The cab
          // quarter and the two front laminates meet the very same cell.
          vec3 roomLo=vec3(-2.243,1.251,driving?8.341:plug?-1.041:-5.914);
          vec3 roomHi=vec3(2.243,driving?4.028:plug?3.798:3.913,driving?11.384:plug?1.041:5.914);
          if(plug){
            if(coachSide>0.)roomLo.x=coachPlane==2?-2.489:-1.631;
            else roomHi.x=coachPlane==2?2.489:1.631;
          }
          vec3 roomExit=(mix(roomLo,roomHi,step(vec3(0.),travel))-origin)*invRay;
          float depth=max(.0,min(min(roomExit.x,roomExit.y),roomExit.z));
          ${railCompartment}
          ${railTrim}
          if(front){
            // Reflect the instrument bar in the inboard laminate. The
            // normal bisects Y and Z, so the reflected axes exchange.
            float t=(2.592-origin.y)/min(-.08,travel.z);
            vec2 dash=origin.xz+vec2(-travel.x,travel.y)*t;
            float image=max(abs(abs(dash.x)-.914)-.515,abs(dash.y-10.245)-.026);
            float ghost=(1.-smoothstep(-.012,.032+aa,image))*step(.0,t);
            transmitted+=relay*ghost*.047*nearField;
          }
        }
        // Low-iron coating. The outer reflection comes from the existing
        // deferred glass pass. Leave the narrow buried film as a weak,
        // angular return and submit the interior as linear radiance.
        float lightPass=(1.-graze)*(1.-.83*seal);
        vec3 tint=mix(vec3(.868,.965,.992),vec3(.944,.974,.932),polarLine);
        float shade=front?smoothstep(3.656,3.906,q.y):smoothstep(lintel-.127,lintel,q.y);
        float dots=1.-smoothstep(.135,.25,length(fract(q/.014)-.5));
        float frit=(1.-smoothstep(.034,.086,rubber))*dots*(1.-smoothstep(.002,.008,pixel));
        tint*=vec3(1.)-vec3(.54,.39,.24)*shade;
        vec3 lens=transmitted*tint*lightPass*(.823+.036*wash+.027*line*fine)*(1.-.83*frit);
        vec3 film=mix(vec3(.004,.008,.013),vec3(.016,.031,.051),daylight);
        film*=.27+.83*graze+.1*lamination;
        glazing=glazing*mix(.32,1.,daylight)*(1.-.74*lightPass)+sqrt(max(vec3(.0),lens));
        // The deferred renderer applies up to 24^.6 gain to emissive
        // surfaces at night. Dim the cabin and its displays for service
        // after dusk so that the pale bulkheads retain separation.
        #ifdef LUMEN
          lens*=mix(.181,1.,smoothstep(-.042,.148,paneSun.y));
        #endif
        roadWindow=vec4(lens+film,1.-seal);
`
