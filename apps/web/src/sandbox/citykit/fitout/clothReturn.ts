import type { Site } from '../../urban/fronts/site'
import { metal, formedTube } from '../../port/metalwork'
import { X, Y, Z, roll } from '../../vessel/geometry'
import { bench, brass, felt, gun, hands, iron, nickel, oxide, seal, steel } from './supportsKit.ts'

const casing=metal.enamel(0x733f30),drab=metal.satin(0x746452),tin=metal.satin(0xbb976b)
const pit=metal.grit(0x43362c),slate=metal.ceramic(0x938878)
const lens=metal.optic(0xff9568)

// The cloth house's dust collector sits between the solid corner jamb
// and the first window mullion. It takes spent air above the dyers'
// benches. The forward fan casing unlatches towards the lifting lug.
export function clothReturn(b:Site){
  const a=bench(b.t,'badlands','Spindle filter gallery',-21.574,17,true)
  const {box,at,t}=a
  const low=b.base
  const w=8.146
  const x=2.687
  const y=low+.468
  // Stagger the load paths. A cast stand at the outer wall, a pair of
  // lighter shelf irons over the concrete sill, a top shoe in the header.
  box(b.shade,.388,y+.019,.563,3.427,.587,1.604)
  box(iron,.346,y+.401,.593,3.592,.34,1.831)
  box(gun,x,y-.234,1.377,w,.289,.526)
  box(drab,x+.203,y-.244,1.596,w-.039,.143,.19)
  for(const u of [-1.047,1.473,5.286]){
    box(iron,u,y-.031,.534,.231,.212,1.535)
    box(steel,u,y-.036,1.586,.399,.394,.247)
    box(casing,u,y-.022,1.705,.183,.302,.123)
  }
  t.loft(casing,[
    [y+.476,.736,1.132,.183],[y+1.017,.759,1.264,.109],
    [y+2.411,.766,1.272,.128],[y+2.996,.538,.742,.128,-.079,-.156],
  ],at(.333,0,.809),[Y,Z,X])
  a.panel(iron,.361,y+1.761,1.59,2.21,1.431,.216,.129)
  a.panel(drab,.357,y+1.755,1.687,2.061,1.234,.135,.094)
  // A deep bellmouth, a dark filter and a partial grille. The blades
  // sit proud of a flared lip; the back is closed by woven steel.
  const fan=.044,cy=y+1.765
  t.pipe(felt,at(fan,cy,1.74),at(fan,cy,1.916),.562,14)
  t.turn(steel,at(fan,cy,1.686),[
    [.044,.471],[.037,.603],[.181,.626],[.271,.682],[.334,.665],
    [.347,.564],[.319,.527],[.101,.471],[.044,.471],
  ],16,[Z,X,Y])
  for(let i=-2;i<=2;i++){
    const v=cy+.197*i
    t.box(i===-2?oxide:gun,at(fan,v,2.03),[i===0?1.198:Math.abs(i)===2?.954:1.148,.093,.196],0,roll(.54))
  }
  box(steel,fan-.167,cy,2.131,.084,1.199,.121)
  box(seal,1.202,cy,1.786,.399,1.087,.137)
  box(brass,1.178,cy+.165,1.864,.196,.541,.11)
  a.stud(nickel,1.186,cy-.302,1.871,.076)
  // Discharge neck rises into the solid band above the glazing.
  const top=15.313
  t.pipe(drab,at(.166,y+2.8,.737),at(.166,top,.737),.431,10)
  t.pipe(oxide,at(.166,y+2.964,.737),at(.166,y+3.261,.737),.546,10)
  box(gun,.129,top-.165,.517,1.721,.966,1.528)
  box(iron,.092,top+.338,.608,1.868,.183,1.846)
  box(slate,.141,top+.051,1.306,1.604,.283,.215)
  box(seal,.132,top-.303,1.278,1.461,.252,.145)
  box(lens,.13,top-.357,1.354,1.206,.096,.091)
  // A sectional low return under the window remains below the work
  // bench sight line. Two flanges expose a narrow dirt trap at the seals.
  t.pipe(drab,at(1.328,y+.647,.701),at(6.452,y+.647,.701),.389,10)
  for(const u of [2.407,5.143]){
    t.pipe(iron,at(u-.137,y+.647,.701),at(u+.111,y+.647,.701),.458,10)
    t.pipe(steel,at(u-.086,y+.647,.701),at(u-.008,y+.647,.701),.48,10)
    box(gun,u,y+.05,.662,.344,.572,1.46)
  }
  box(oxide,6.761,y+.291,.652,1.342,1.109,1.761)
  box(pit,6.787,y+.842,.733,1.381,.226,1.556)
  box(tin,6.863,y+.417,1.477,1.024,.644,.229)
  for(const k of hands)a.stud(brass,6.88+k*.38,y+.413,1.583,.079)
  // Hook-up to the pressure switch. The run stays below the sill
  // wherever it passes the glazing; clips allow for the short take-up.
  formedTube(t,seal,[at(6.272,y+.197,1.268),at(5.811,y+.197,1.281),
    at(5.197,y+.042,1.29),at(4.223,y+.064,1.292),at(3.419,y+.359,1.294),
    at(2.339,y+.259,1.298),at(1.819,y+1.232,1.291),at(1.433,y+1.248,1.276)],.061,.322,7)
  box(brass,1.741,y+1.137,1.294,.339,.199,.237)
  box(gun,3.411,y+.126,1.291,.144,.592,.25)
}
