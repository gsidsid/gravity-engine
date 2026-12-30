import type { Airframe } from '../../view/airframe'
import { type Axes, type Coating, type V, add, mul, tau, Y } from '../../vessel/geometry'
import { flightPaint as p } from '../../vessel/paint'
import { boot, ceramic, cloth, eroded, forged, hands, keeper, radial, shoe, stencil,
  tangent, vertical, witness } from './tenderTools'

const bearing: V = [-2.4,0,0]
const azimuth = 1.091
const cockpit: Axes = [radial(azimuth),tangent(azimuth),Y]
const smoke: Coating = [0x192b32,.182,.591]
const filter: Coating = [0x234757,.136,.496]
const amber: Coating = [0x814a27,.273,.456]
const fired: Coating = [0xa7a698,.617,.147]
const glassSeal: Coating = [0x111518,.497,.222]
const point = (a: number, r: number, y: number): V =>
  [bearing[0]+Math.sin(a)*r,y,Math.cos(a)*r]
const seat = (r: number, x: number, y: number) =>
  add(point(azimuth,r,y),mul(cockpit[1],x))

// A sealed bearing on a low saddle. Its feet straddle the crown seam of
// the airframe. The axial joint is deliberately recessed between the rain
// lips, with access through the two fixed, screened inspection ports.
function saddle(g: Airframe) {
  const n=g.fine?48:20
  g.loft(cloth,[[1.616,.739,.941,.282],[1.822,.821,1.047,.267],
    [1.914,.809,1.041,.263],[1.972,.732,.926,.284]],bearing,vertical)
  g.turn(forged,bearing,[[1.791,.897],[1.918,.961],[1.973,.932],[2.004,.839],[2.004,.752]],n,vertical)
  g.turn(boot,bearing,[[1.936,.778],[2.119,.798],[2.186,.817]],n,vertical)
  g.turn(shoe,bearing,[[2.097,.768],[2.117,.866],[2.171,.897],[2.201,.879],[2.213,.763]],n,vertical)
  if(!g.fine)return
  g.turn(p.zinc,bearing,[[2.029,.778],[2.034,.804],[2.064,.804],[2.078,.783]],n,vertical)
  for(let j=0;j<12;j++){
    const a=j*tau/12
    const metal=j%3?forged:eroded
    // Removable skirt sectors. The small radial gap exposes the gasket.
    g.turn(metal,bearing,[[1.964,.901],[1.991,.949],[2.013,.944],[2.022,.866],[1.988,.836]],
      4,vertical,a-.241,a+.241)
    if(j%3!==1)keeper(g,point(a,.89,2.019),.025)
    if(j%3===1) {
      const frame:Axes=[radial(a),tangent(a),Y]
      g.box(cloth,point(a,.845,2.057),[.149,.227,.109],.014,frame)
      g.box(boot,point(a,.917,2.057),[.013,.19,.083],0,frame)
      for(const d of [-2,-1,0,1,2])
        g.box(p.tungsten,add(point(a,.924,2.057),mul(frame[1],d*.034)),[.014,.012,.079],0,frame)
    }
  }
  // Azimuth index on the turning half, fixed receiving line below.
  for(const [h,r] of [[2.127,.889],[1.929,.966]]){
    g.turn(witness,bearing,[[h-.027,r-.026],[h-.021,r],[h+.023,r+.007],[h+.031,r-.024]],
      2,vertical,azimuth-.051,azimuth+.051)
  }
  for(const s of hands){
    const a=azimuth+.092*s
    g.turn(ceramic,bearing,[[2.127,.869],[2.133,.887],[2.156,.895],[2.165,.88]],
      1,vertical,a-.012,a+.012)
  }
}

// Range finder and long-wave telescope. The actual lens sits down in the
// conical well, behind the projecting carbon sunshade and two retaining
// lands. None of the windows use a cockpit, light or registration tag.
function optics(g: Airframe, x: number, y: number, r: number, coating: Coating) {
  const base=seat(.628,x,y)
  const turn=(m:Coating,profile:[number,number][],n=g.fine?24:12)=>
    g.turn(m,base,profile.map(([d,t]):[number,number]=>[d*r,t*r]),n,cockpit)
  turn(forged,[[-.166,.92],[.021,1.04],[.37,1.01],[.585,.963],[.616,.834],[.582,.798]])
  turn(glassSeal,[[.582,.798],[.241,.73],[.176,.628],[.166,0]])
  turn(coating,[[.171,.691],[.255,.637],[.333,.429],[.355,0]])
  if(!g.fine)return
  turn(p.zinc,[[.296,1],[.323,1.036],[.438,1.024],[.453,.97]])
  turn(shoe,[[.568,.936],[.619,.933],[.63,.866],[.607,.844]])
  turn(p.tungsten,[[.354,.771],[.31,.714],[.262,.706],[.232,.779]])
  if(r<.119)return
  for(let j=0;j<8;j++){
    const a=tau*j/8
    const u=seat(.628+.624*r,x+.891*r*Math.cos(a),y+.891*r*Math.sin(a))
    g.pipe(boot,add(u,mul(cockpit[0],-.006)),add(u,mul(cockpit[0],.0018)),.0047,6)
  }
}

function receiver(g: Airframe) {
  const a=azimuth+.748,b=azimuth+tau-.748
  const steps=g.fine?36:16
  // Leave an actual angular opening in the drum. The planar cassette
  // enters the cut sides and bolts through the rim on both ends.
  g.turn(boot,bearing,[[2.121,.722],[2.214,.808],[2.243,.802],[2.256,.537],[2.22,0]],
    g.fine?48:20,vertical)
  g.turn(cloth,bearing,[[2.201,.749],[2.249,.796],[2.615,.796],[2.686,.741]],steps,vertical,a,b)
  g.box(forged,seat(.515,0,2.454),[.201,1.146,.493],g.fine?.025:0,cockpit)
  g.box(boot,seat(.608,0,2.446),[.047,1.056,.408],g.fine?.016:0,cockpit)
  optics(g,-.239,2.45,.181,filter)
  optics(g,.099,2.489,.112,smoke)
  g.box(forged,seat(.65,.347,2.501),[.079,.18,.207],g.fine?.012:0,cockpit)
  g.box(glassSeal,seat(.686,.347,2.5),[.026,.149,.166],0,cockpit)
  for(const s of hands){
    const u=seat(.69,.347,2.502+s*.038)
    g.pipe(s<0?amber:filter,u,add(u,mul(cockpit[0],.018)),.029,g.fine?12:7)
  }
  // Rain hood and lip on the lower sill.
  g.loft(cloth,[[.471,.587,.046,.017],[.726,.582,.049,.016],[.817,.537,.029,.013]],
    seat(0,0,2.676),cockpit)
  g.box(eroded,seat(.613,0,2.235),[.184,1.027,.056],g.fine?.015:0,cockpit)
  if(!g.fine)return
  g.box(shoe,seat(.649,.164,2.315),[.052,.432,.097],.006,cockpit)
  stencil(g,seat(.675,.164,2.315),cockpit,'AZ 04',.327,.065,p.carbon)
  for(const s of hands){
    g.box(shoe,seat(.614,.515*s,2.451),[.072,.054,.395],.007,cockpit)
    for(const dy of [-.154,0,.154])keeper(g,seat(.651,.515*s,2.451+dy),.018,cockpit)
    // Narrow dust wipers below the angular window. Keep the lenses clear.
    g.box(forged,seat(.675,.414*s,2.213),[.076,.187,.044],.007,cockpit)
  }
  // Wound composite cases stop beside the heat exchanger in the aft arc.
  for(let j=0;j<6;j++){
    const lo=a+(b-a)*j/6,hi=a+(b-a)*(j+1)/6
    const mat=j===1||j===4?fired:ceramic
    if(j===2||j===3){
      for(let k=0;k<5;k++)
        g.turn(forged,bearing,[[2.267+.071*k,.789],[2.273+.071*k,.83],
          [2.29+.071*k,.847],[2.304+.071*k,.801],[2.298+.071*k,.781]],
          6,vertical,lo+.021,hi-.021)
    }else{
      g.turn(mat,bearing,[[2.233,.771],[2.264,.822],[2.603,.829],[2.641,.778]],6,vertical,lo+.014,hi-.014)
      for(const angle of [lo+.083,hi-.083])
        keeper(g,point(angle,.824,2.393),.022,[radial(angle),tangent(angle),Y])
    }
  }
}

// Weather cap over the electronics, with gasketed quarter panels. It
// projects over the optical cassette, but leaves the alignment axis clear.
function crown(g: Airframe) {
  const n=g.fine?48:20
  g.turn(g.fine?boot:ceramic,bearing,[[2.605,0],[2.612,.754],[2.661,.846],
    [2.699,.839],[2.823,.694],[2.873,.506],[2.877,0]],n,vertical)
  if(g.fine)for(let k=0;k<6;k++){
    const a=azimuth+k*tau/6
    g.turn(k===2?fired:ceramic,bearing,[[2.63,.796],[2.663,.856],[2.726,.851],
      [2.817,.767],[2.887,.6],[2.909,.376],[2.842,.35]],
      8,vertical,a-.511,a+.511)
    keeper(g,point(a,.537,2.891),.019)
  }
  g.turn(forged,bearing,[[2.854,.391],[2.921,.394],[2.939,.358],[2.94,.259],[2.921,.218],[2.916,0]],
    g.fine?32:14,vertical)
  g.turn(fired,bearing,[[2.903,.225],[2.944,.217],[2.965,.091],[2.966,0]],g.fine?28:12,vertical)
  if(g.fine){
    for(let k=0;k<4;k++)keeper(g,point(k*tau/4,.317,2.939),.027)
    // Dissimilar joins and a short top fiducial for optical servicing.
    g.turn(witness,bearing,[[2.92,.364],[2.947,.342],[2.951,.28],[2.927,.261]],
      2,vertical,azimuth-.092,azimuth+.092)
  }
}

function umbilical(g: Airframe) {
  // Sealed feed runs down the fixed side, ahead of the rotary union.
  const block:V=[-1.239,1.815,.075]
  g.box(forged,block,[.312,.221,.529],g.fine?.037:0)
  g.box(boot,[-1.221,1.921,.075],[.305,.044,.478],g.fine?.01:0)
  for(const s of hands){
    const z=.075+s*.139
    g.pipe(p.zinc,[-1.443,1.859,z],[-1.368,1.859,z],.067,10)
    if(g.fine){
      g.hose(s<0?p.copper:boot,[[-1.505,1.864,z],[-1.457,1.954,z],
        [-1.335,1.99,z],[-1.209,1.969,z],[-1.174,1.927,z]],.031)
      g.pipe(shoe,[-1.174,1.914,z],[-1.174,1.965,z],.046,8)
    }
  }
  // Fixed whip on the after spine, outside the rotating skirt.
  const base:V=[-3.691,1.813,0]
  g.loft(forged,[[-.193,.113,.241,.033],[.089,.101,.218,.038],
    [.163,.079,.133,.026]],base,vertical)
  g.band(boot,base,.142,.221,.089,0,.009,g.fine?12:8,vertical)
  g.loft(fired,[[.203,.036,.124,.018],[.31,.039,.126,.016,0,-.021],
    [.793,.021,.066,.013,0,-.108]],base,vertical)
  if(g.fine) {
    g.box(boot,[-3.789,2.598,0],[.153,.049,.052],.008)
    for(const s of hands)
      g.pipe(shoe,add(base,[.176*s,.067,0]),add(base,[.176*s,.123,0]),.029,8)
  }
}

export function scanHead(g: Airframe) {
  saddle(g)
  receiver(g)
  crown(g)
  umbilical(g)
}
