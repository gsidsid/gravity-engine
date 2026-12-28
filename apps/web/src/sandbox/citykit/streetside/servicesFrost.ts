import { agency } from '../merchants/agency'
import { formedTube, metal } from '../../port/metalwork'
import { pulperOutline, rectifierOutline, rollerOutline } from './servicesMid.ts'
import { exchanger, jacket, rollerTrim } from './servicesFrostTrim.ts'
import { defrost, receiver, transfer } from './servicesFrostline.ts'
import { X, Y, Z } from '../../vessel/geometry'
import { type Shop, bronze, chrome, chute, cutout, dial, ember, frame, gasket,
  hands, hose, iron, pilot, safety, shoe, slate, zinc } from './servicesKit.ts'

const ivory=metal.ceramic(0xc2c8c4), enamel=metal.enamel(0x385f71)
const soot=metal.carbon(0x4b5357), marine=metal.enamel(0x203e50)
const redLead=metal.enamel(0x994f2e), clay=metal.ceramic(0xa1a8a6)
const liner=metal.elastic(0x343b40)

// Dry rectifier with a recirculating warm leg. The hot return on
// the right is deliberately higher than the buried feeder cabinet.
export function glycol(a:Shop){
  const {t,box,fine,grille,cover,bolt,label}=a
  box(shoe,0,.136,-.031,2.412,.272,1.53)
  box(soot,-.017,.356,-.042,2.274,.249,1.378)
  box(ivory,-.378,1.455,-.095,1.48,2.017,1.222)
  box(marine,-.361,2.423,-.077,1.607,.24,1.349)
  box(iron,-.383,2.559,-.074,1.57,.087,1.26)
  cover(enamel,-.392,1.432,.595,1.352,1.846,.111,.074)
  box(ivory,.784,1.802,-.182,.724,2.779,1.083)
  box(slate,.771,3.149,-.171,.855,.284,1.242)
  box(zinc,.76,3.309,-.169,.794,.076,1.213)
  box(gasket,.783,2.772,.341,.641,.456,.161)
  box(soot,.731,1.537,.432,.783,2.072,.289)
  box(redLead,.782,2.429,.537,.763,.297,.267)
  grille(.774,2.763,.4215,.58,.353,6,zinc)
  label('600 V',-.635,2.091,.595,.411,.116)
  cutout(a,-.632,1.476,.595)
  grille(-.377,.835,.595,1.136,.379,6,marine)
  if(!fine)return rectifierOutline(a)
  // The exchange pipes have separate unions and a stand-off hoop.
  for(const s of hands){
    const x=.742+s*.147
    t.pipe(marine,[x,.455,.614],[x,2.417,.614],.101,12)
    for(const y of [.605,1.967,2.216]){
      t.pipe(zinc,[x,y-.057,.614],[x,y+.057,.614],.122,12)
      t.pipe(s===1?redLead:enamel,[x,y-.029,.614],[x,y+.029,.614],.131,12)
    }
    box(frame,x,.439,.544,.261,.238,.343)
    box(iron,x,1.22,.673,.071,.152,.18)
    t.pipe(liner,[x,.614,-.664],[x,2.776,-.664],.107,10)
  }
  box(zinc,.756,1.243,.747,.619,.078,.048)
  for(const x of [.596,.884])bolt(x,1.243,.771,.019)
  box(frame,-.198,1.537,.604,.398,.528,.077)
  box(dial,-.199,1.608,.643,.322,.198,.038)
  box(ember,-.211,1.621,.661,.172,.033,.012)
  for(let i=-1;i<=1;i++){
    box(i?gasket:safety,-.194+.093*i,1.381,.642,.059,.074,.051)
    const y=1.532+.634*i
    box(zinc,-1.066,y,.569,.161,.138,.12)
    t.pipe(iron,[-1.068,y-.081,.636],[-1.068,y+.081,.636],.024,7)
  }
  box(iron,-.367,2.349,.579,1.497,.077,.22)
  box(ember,-.354,2.308,.644,1.069,.017,.044)
  box(clay,-.397,1.408,-.731,1.277,1.732,.119)
  for(const s of hands){
    const q=-.375+.446*s
    box(zinc,q,1.44,-.791,.063,1.819,.057)
    box(iron,.784+s*.304,3.147,.45,.074,.196,.114)
  }
  box(marine,-.058,.223,.733,2.146,.118,.079)
  for(const x of [-.931,-.494,.403,.938])bolt(x,.223,.7725,.021)
  exchanger(a)
  defrost(a)
}

// Cold room with a spring-loaded receiving drawer under a segmented
// roll shutter. The sorter plugs in from the narrow return on the left.
export function mailbox(a:Shop){
  const {t,box,fine,cover,bolt,pull}=a
  box(soot,0,.125,-.064,2.106,.25,1.552)
  box(slate,.019,.371,-.049,1.969,.318,1.386)
  box(marine,-.686,1.475,-.026,.581,2.158,1.329)
  box(enamel,.313,1.502,-.208,1.387,2.101,1.137)
  box(iron,.341,1.765,.354,1.234,.595,.174)
  box(ivory,.311,.807,.391,1.367,.558,.488)
  for(const s of hands)
    box(ivory,.338+.613*s,1.592,.464,.144,1.184,.479)
  box(gasket,.337,1.751,.467,1.082,.606,.096)
  box(ivory,.316,2.245,.439,1.398,.421,.554)
  box(marine,.309,2.054,.664,1.327,.085,.201)
  box(ivory,-.024,2.577,-.014,2.114,.243,1.572)
  box(zinc,-.027,2.722,-.029,2.014,.113,1.462)
  agency(a)
  box(safety,-.673,1.994,.637,.492,.161,.049)
  cover(iron,-.659,1.389,.697,.449,.786,.111,.045)
  const n=6
  for(let j=0;j<n;j++)
    box(j===0?redLead:j%2?soot:frame,.339,1.459+(j+.5)*.534/n,.548,1.054,.531/n-.008,.093)
  if(!fine){
    box(gasket,.337,1.28,.357,1.076,.389,.083)
    box(zinc,.337,1.105,.57,1.107,.096,.447)
    return rollerOutline(a)
  }
  cover(clay,.341,.795,.688,1.239,.422,.104,.054)
  pull(.343,.861,.688,.387,.022)
  for(const s of hands){
    const q=.338+s*.566
    box(slate,q,1.536,.666,.055,.906,.107)
    box(zinc,q,1.199,.709,.037,.116,.036)
    bolt(q,1.188,.727,.012)
    box(frame,.327+s*.509,.783,.692,.106,.169,.039)
    bolt(.327+s*.509,.783,.7115,.027)
    box(soot,s*.838,.293,.674,.156,.173,.199)
    box(iron,s*.844,1.461,-.742,.174,1.855,.159)
  }
  box(zinc,.338,1.501,.616,.523,.044,.074)
  box(ember,.327,2.003,.673,.891,.024,.094)
  box(dial,-.663,1.556,.695,.349,.214,.038)
  box(pilot,-.667,1.552,.717,.192,.032,.014)
  for(let j=0;j<3;j++)for(let i=0;i<3;i++)
    box(i===2&&j===0?safety:chrome,-.67+(i-1)*.082,1.14+.079*j,.701,.067,.054,.03)
  chute(a,-.673,.789,.6385,.435,.129,zinc)
  t.pipe(frame,[-.892,2.365,.593],[-.892,2.365,.689],.059,10)
  t.pipe(ember,[-.892,2.365,.658],[-.892,2.365,.703],.029,9)
  for(let j=0;j<4;j++)box(enamel,-.683,.938+.336*j,-.708,.471,.302,.092)
  box(soot,.252,1.809,-.764,.899,.808,.089)
  for(let i=0;i<7;i++)box(zinc,.248,1.574+.073*i,-.805,.757,.034,.058)
  rollerTrim(a)
  transfer(a)
}

// Insulated fibre pulper. Hoop straps clamp a replaceable vessel to
// the drive. The low square throat keeps the compression head isolated.
export function pulper(a:Shop){
  const {t,box,fine,cover,label,bolt,grille}=a
  const x=-.319,z=-.099
  box(shoe,-.037,.098,-.04,2.187,.196,1.506)
  box(marine,.729,1.066,-.138,.593,1.802,1.066)
  box(iron,.744,1.978,-.12,.646,.153,1.173)
  box(soot,.299,.504,-.162,.848,.437,.541)
  t.turn(clay,[x,0,z],[[.158,0],[.158,.586],[.437,.714],[1.906,.714],[2.094,.598],[2.094,0]],fine?32:12,[Y,Z,X])
  t.pipe(marine,[x,1.963,z],[x,2.128,z],.682,fine?32:12)
  t.pipe(enamel,[x,2.106,z],[x,2.339,z],.665,fine?32:12,.415)
  t.pipe(iron,[x,2.301,z],[x,2.452,z],.382,fine?24:10)
  cover(enamel,x,1.294,.619,1.14,.911,.349,.094)
  cover(enamel,x,1.54,.682,1.137,.411,.102,.082)
  cover(enamel,x,.909,.682,1.123,.137,.104,.048)
  if(!fine){
    box(gasket,x,1.153,.62,.97,.367,.037)
    for(const s of hands){
      box(zinc,x+.452*s,1.153,.703,.102,.394,.202)
      box(zinc,x,1.153+s*.161,.707,.937,.064,.207)
    }
  }
  label('PAPER',x,1.559,.682,.472,.115)
  box(redLead,.729,1.441,.417,.529,.283,.111)
  grille(.73,.791,.395,.433,.545,9,zinc)
  if(!fine)return pulperOutline(a)
  for(const y of [.589,1.847]){
    t.turn(zinc,[x,y,z],[[-.051,.703],[-.051,.738],[.051,.738],[.051,.703]],32,[Y,Z,X])
    for(const s of hands){
      const u=x+s*.387
      box(iron,u,y,.507,.137,.167,.13)
      bolt(u,y,.572,.024)
    }
    box(frame,x,y,-.796,.391,.194,.126)
  }
  t.pipe(zinc,[x,2.398,z],[x,2.503,z],.236,22)
  t.pipe(iron,[x,2.486,z],[x,2.521,z],.129,16)
  for(const s of hands){
    box(slate,x+s*.521,1.253,.659,.064,.684,.081)
    for(const h of [.974,1.525])bolt(x+s*.521,h,.6995,.018)
  }
  t.pipe(frame,[.729,1.447,.438],[.729,1.447,.512],.092,16)
  t.pipe(pilot,[.729,1.447,.491],[.729,1.447,.521],.047,13)
  box(soot,.746,1.492,-.678,.41,.704,.109)
  for(const s of hands){
    const q=.741+s*.101,u=-.23+s*.125
    formedTube(t,hose,[[q,2.018,u],[q,2.309,u],[-.017,2.309,u]],.038,.112,8)
    t.pipe(bronze,[q,2.049,u],[q,2.117,u],.056,9)
  }
  jacket(a)
  receiver(a)
}
