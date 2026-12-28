import { X, Y, Z, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Car, sides, steel, seal, iron } from '../../../urban/fleet/schedule'
import { black, casting, cheek, hem, obsidian, panel, red, sheet } from './die'
import { roll } from './pressingDie'
import { estateSocket } from './pressingEstate'

const anodised = metal.turned(0xd1ba91)
const nickel = metal.satin(0x968c7a)
const privacy = metal.glass(0x22333c)
const lacquer = metal.enamel(0x22282b)

// Executive longroof. The electrochromic centre is held between the two
// longitudinal aluminium rails. Stations give the outside edge, curb,
// metal/glass joint and glass crown measured independently of the roof skin.
const canopy = [
  [-1.879,.622,1.621,.439,1.652],
  [-1.738,.718,1.619,.497,1.698],
  [-1.469,.758,1.674,.579,1.771],
  [-1.127,.768,1.704,.611,1.816],
  [-.681,.771,1.717,.628,1.837],
  [-.273,.778,1.731,.639,1.841],
  [.181,.755,1.725,.613,1.811],
  [.484,.724,1.696,.577,1.771],
  [.658,.684,1.637,.491,1.709],
  [.754,.639,1.615,.427,1.682],
]
export function landau(b:Car) {
  const {t,mid,fine}=b
  for(const s of sides){
    const section=([z,x,y,w,h]:number[]):V[]=>[
      [s*(x-.091),y-.048,z],[s*(x-.013),y-.026,z],
      [s*x,y-.013,z],[s*x,y,z],[s*(x-.027),y+.022,z],
      [s*(w+.027),h-.033,z],[s*(w+.012),h-.029,z],
      [s*w,h-.037,z],[s*(w-.015),h-.033,z],
      [s*(w*.742),h-.015,z],[s*(w*.39),h-.004,z],[0,h,z],
    ]
    const coats=[black,seal,anodised,lacquer,b.ink,nickel,seal,black,privacy,privacy,privacy]
    const side:V=[s,0,0]
    const rings=canopy.map(section)
    const keys=mid?[0,1,2,3,4,5,6,7,8,9,10,11]:[0,2,3,4,6,8,9,11]
    for(let j=1;j<rings.length;j++){
      const u=rings[j-1],v=rings[j]
      for(let i=1;i<keys.length;i++){
        const a=keys[i-1],c=keys[i]
        const dir:V=c===1?[0,-1,0]:c<4?side:c===7?[-s,1,0]:Y
        sheet(b,coats[c-1],u[a],u[c],v[c],v[a],dir)
      }
    }
    for(const j of [0,rings.length-1]){
      const row=rings[j],out:V=[0,0,j?1:-1]
      const pin:V=[row[6][0],row[0][1],row[0][2]]
      for(let i=1;i<keys.length;i++)
        t.face([pin,row[keys[i-1]],row[keys[i]]],lacquer,out)
      t.face([pin,row[11],[0,pin[1],pin[2]]],lacquer,out)
    }
    // Cast rear sail carrying the hinge of a frameless liftback. Its
    // rising waist masks only the luggage compartment behind the seats.
    cheek(b,s,.856,b.ink,[[-2.114,1.017],[-2.052,1.139],[-1.764,1.524],
      [-1.568,1.627],[-1.395,1.621],[-1.307,1.483],[-1.021,1.016],[-1.132,.932],[-2.026,.929]],.193,.022)
    cheek(b,s,.862,lacquer,[[-2.046,1.071],[-1.726,1.491],[-1.573,1.553],
      [-1.433,1.528],[-1.331,1.378],[-1.191,1.073]],.067,.012)
    // Inlaid reveal. A narrow opaque return behind the inlay reads as
    // a separate cassette from above as well as in a side elevation.
    cheek(b,s,.868,privacy,[[-1.967,1.117],[-1.691,1.453],[-1.566,1.496],
      [-1.492,1.472],[-1.285,1.117]],.026,.006)
    hem(b,anodised,[[s*.861,1.048,-2.042],[s*.862,1.045,-1.172],
      [s*.858,1.014,-1.059],[s*.847,.942,-.829],[s*.841,.914,-.158],
      [s*.84,.909,.743],[s*.846,.926,.974]],.017,.026)
    if(!mid) continue
    // The cant rail sits on the liftback and lower sill, never through
    // the glazing. Short bright returns follow the tail lamp shoulder.
    roll(b,b.ink,[
      [-2.329,.047,.041,.019,s*.706,1.002],
      [-2.107,.091,.073,.023,s*.788,1.064],
      [-1.907,.083,.098,.041,s*.778,1.364],
      [-1.781,.079,.076,.033,s*.745,1.558],
      [-1.569,.069,.047,.021,s*.685,1.662],
      [-1.321,.059,.039,.019,s*.694,1.679],
    ])
    hem(b,nickel,[[s*.761,1.033,-2.312],[s*.858,1.09,-2.085],
      [s*.834,1.423,-1.918],[s*.777,1.604,-1.779],[s*.718,1.672,-1.586]],.019,.025)
    const a:V=[s*.746,1.059,-2.204],c:V=[s*.768,1.409,-1.985]
    t.beam(black,a,c,.048,.087,.009)
    t.beam(red,[s*.741,1.066,-2.237],[s*.762,1.389,-2.031],.021,.038,.005)
    if(fine){
      for(const z of [-1.517,-1.449,-1.381]){
        const y=1.21-(z+1.45)*.668
        t.beam(nickel,[s*.868,y,z],[s*.869,y+.078,z-.049],.011,.023,.002)
      }
      // Separate adhesive edge and the conductive track of the rear
      // heater. Its end tabs are captured in the metal/glass joint.
      for(const j of [2,3,4]){
        const a=rings[j][8],c=rings[j+1][8]
        t.beam(nickel,a,c,.005,.016)
      }
    }
  }
}

// Understated split cooling shutters with a narrow longitudinal blade
// through the bonnet. The two lacquer returns follow the changing setback
// of the bonnet edges rather than standing upright on the paint.
export function prow(b:Car){
  const {t,mid,fine}=b
  casting(b,1,black,[[.358,.914,.369,.155,.044],[.119,1.204,.367,.145,.051],
    [.066,1.166,.361,.127,.046],[.037,1.082,.352,.078,.031]])
  casting(b,1,nickel,[[.153,1.149,.296,.051,.023],[.055,1.172,.301,.047,.016],
    [.034,1.094,.315,.019,.008]])
  t.loft(lacquer,[
    [1.394,.092,.019,.011,0,.985],[1.559,.097,.021,.014,0,1.005],
    [1.92,.072,.022,.011,0,.968],[2.163,.051,.018,.01,0,.895],
    [2.276,.033,.013,.007,0,.861],
  ],[0,0,0],[Z,X,Y])
  if(!mid)return
  t.loft(anodised,[
    [1.454,.021,.012,.007,0,1.002],[1.562,.019,.011,.006,0,1.021],
    [1.913,.021,.009,.005,0,.986],[2.158,.015,.01,.005,0,.909],
    [2.269,.012,.009,.004,0,.872],
  ],[0,0,0],[Z,X,Y])
  // Flush forward scan housing between the inner lamp tips.
  casting(b,1,obsidian,[[.124,.188,.76,.096,.018],[.046,.153,.751,.061,.016]])
  t.pipe(anodised,[0,.753,2.391],[0,.753,2.414],.024,fine?16:8)
  t.pipe(black,[0,.753,2.406],[0,.753,2.419],.018,fine?16:8)
  for(const s of sides){
    roll(b,b.ink,[
      [1.476,.068,.025,.011,s*.498,.986],
      [1.633,.097,.043,.027,s*.541,.983],
      [1.926,.119,.044,.031,s*.557,.947],
      [2.141,.094,.036,.021,s*.526,.897],
      [2.289,.072,.025,.017,s*.449,.84],
    ])
    hem(b,nickel,[[s*.491,1.004,1.48],[s*.525,1.024,1.632],
      [s*.539,.989,1.926],[s*.512,.932,2.141],[s*.431,.862,2.288]],.009,.016)
    for(const y of [.348,.384])
      t.beam(iron,[s*.026,y,2.411],[s*.507,y+.003,2.409],.017,.032,.003)
    if(!fine)continue
    for(let i=0;i<8;i++){
      const x=s*(.034+i*.063)
      t.beam(nickel,[x,.326,2.416],[x+s*.026,.398,2.412],.008,.014)
    }
  }
}

export function estateHardware(b:Car){
  const {t,mid,fine}=b
  estateSocket(b)
  // An inverted airfoil and two fans of longitudinal fences form a
  // three-channel undertray. The aft edge nests beneath the reg plate.
  casting(b,-1,black,[[.452,1.498,.301,.154,.042],[.236,1.632,.278,.132,.041],
    [.117,1.568,.289,.103,.031],[.044,1.378,.327,.073,.019]])
  for(const s of sides){
    t.loft(lacquer,[
      [-1.088,.033,.056,.016,s*.891,.336],
      [-.942,.062,.079,.027,s*.896,.323],
      [.453,.069,.065,.021,s*.894,.295],
      [.927,.072,.094,.033,s*.892,.331],
      [1.019,.053,.055,.021,s*.881,.349],
    ],[0,0,0],[Z,X,Y])
    if(!mid)continue
    cheek(b,s,.952,seal,[[-.991,.398],[-.844,.431],[.771,.435],[.927,.417],
      [.858,.378],[-.823,.348]],.088,.013)
    hem(b,anodised,[[s*.927,.395,-1.033],[s*.951,.366,-.824],
      [s*.957,.347,.714],[s*.956,.397,.871],[s*.946,.474,.925]],.021,.018)
    // Flush rear tie-down and outlet bezel in machined metal, separate
    // from the protected radar and the parking sensors above the bumper.
    casting(b,-1,nickel,[[.183,.371,.381,.097,.019,s*.539],
      [.052,.353,.372,.091,.026,s*.527],[.031,.318,.361,.074,.021,s*.517]])
    casting(b,-1,black,[[.091,.301,.364,.066,.019,s*.521],[.023,.293,.36,.051,.015,s*.511]])
    t.beam(red,[s*.379,.374,-2.429],[s*.637,.374,-2.426],.009,.011)
    for(const x of [.127,.351,.677]){
      t.loft(iron,[
        [-2.393,.012,.043,.007,s*x,.309],[-2.275,.018,.069,.011,s*x,.258],
        [-2.111,.021,.053,.012,s*x*.911,.258],[-2.016,.014,.041,.009,s*x*.911,.27],
      ],[0,0,0],[Z,X,Y])
    }
    if(!fine)continue
    t.pipe(panel,[s*.303,.932,-2.354],[s*.303,.932,-2.393],.022,12)
    t.pipe(steel,[s*.303,.932,-2.385],[s*.303,.932,-2.399],.009,8)
    for(let i=0;i<3;i++)
      t.beam(steel,[s*(.838+i*.023),.442,-2.249],[s*(.75+i*.024),.434,-2.354],.008,.011)
  }
}
