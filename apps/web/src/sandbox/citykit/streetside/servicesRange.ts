import { agency } from '../merchants/agency'
import { formedTube, metal } from '../../port/metalwork'
import { X,Y,Z } from '../../vessel/geometry'
import { cartOutline, weirOutline, wharfOutline } from './servicesMid.ts'
import { conservator, pigeonholes, sortingTrim } from './servicesRangeTrim.ts'
import { type Shop, bronze, chrome, chute, cutout, dial, frame, gasket, hands, hose,
  iron, paper, pilot, safety, shoe, slate, white, zinc } from './servicesKit.ts'

const bottle=metal.enamel(0x285449), pine=metal.enamel(0x426c61)
const brick=metal.enamel(0x834838), ochre=metal.satin(0x9f7946)
const curb=metal.grit(0x767369), wet=metal.carbon(0x454c47)

// Distribution transformer with its oil conservator above two saddles.
// The isolator cubicle is on the dry side. The fin cassette can lift
// away from the headers without extracting the transformer itself.
export function weir(a:Shop) {
  const {fine,t,box,cover,grille,label,pull,bolt}=a
  box(curb,0,.078,-.024,3.342,.156,1.512)
  box(wet,0,.203,-.052,3.167,.156,1.301)
  box(bottle,.577,1.037,-.128,1.907,1.612,1.062)
  box(pine,.574,1.809,-.104,1.963,.138,1.197)
  box(frame,-.957,1.128,-.026,1.192,1.761,1.261)
  box(zinc,-.958,2.025,-.012,1.267,.122,1.367)
  cover(paper,-.952,1.149,.672,1.112,1.614,.102,.055)
  label('11 KV',-1.142,1.758,.672,.471,.118)
  cutout(a,-1.146,1.138,.672)
  grille(-.933,.643,.672,.823,.277,6,zinc)
  for(const y of [.491,1.606])box(bottle,.62,y,.511,1.751,.173,.277)
  const n=fine?17:10
  for(let i=0;i<n;i++)
    box(i%4?pine:bottle,.619+(i/(n-1)-.5)*1.531,1.061,.537,fine?.042:.064,1.323,.321)
  for(const x of [.082,1.126])box(frame,x,1.948,-.126,.129,.244,.463)
  t.pipe(pine,[-.201,2.122,-.147],[1.382,2.122,-.147],.232,fine?24:9)
  if(!fine)return weirOutline(a)
  for(const x of [.082,1.126]){
    t.pipe(iron,[x-.042,2.122,-.147],[x+.042,2.122,-.147],.244,24)
    box(steelBand,x,1.949,.061,.104,.123,.209)
    bolt(x,1.946,.1655,.024)
  }
  t.pipe(zinc,[1.311,2.28,-.147],[1.311,2.439,-.147],.061,10)
  t.pipe(frame,[1.311,2.411,-.147],[1.311,2.463,-.147],.093,10)
  formedTube(t,bronze,[[.372,2.131,.061],[.372,2.131,.349],[.372,1.839,.349]],.044,.082,10)
  for(const s of hands) {
    const x=.62+s*.847
    t.pipe(iron,[x,.427,.606],[x,1.656,.606],.052,9)
    for(const y of [.498,1.605]){
      box(steelBand,x,y,.663,.151,.109,.109)
      bolt(x,y,.7175,.027)
    }
    // A separate guard across each pair of headers, outside the fins.
    box(iron,.617,1.05+s*.459,.699,1.757,.033,.039)
    const q=.604+s*.39
    box(frame,q,.217,.564,.269,.141,.143)
    bolt(q,.221,.6355,.031)
  }
  box(pine,-.752,1.222,.686,.278,.402,.041)
  box(iron,-.75,1.274,.708,.205,.159,.028)
  box(dial,-.749,1.276,.722,.177,.119,.018)
  box(pilot,-.763,1.291,.732,.107,.022,.012)
  for(let j=0;j<3;j++)
    box(j?iron:safety,-.821+j*.071,1.102,.704,.039,.041,.027)
  pull(-.697,.924,.672,.219)
  for(const y of [.526,1.137,1.719]){
    box(zinc,-1.508,y,.657,.111,.086,.073)
    t.pipe(chrome,[-1.513,y-.074,.698],[-1.513,y+.074,.698],.019,7)
  }
  box(zinc,-.986,.206,.6,.514,.041,.131)
  for(let i=0;i<9;i++)
    box(frame,.611+(i-4)*.196,1.081,-.661,.121,1.362,.112)
  box(iron,-.97,1.089,-.653,.953,1.309,.079)
  for(const y of [.647,1.517])box(steelBand,-.966,y,-.704,.987,.057,.046)
  conservator(a)
}
const steelBand=metal.satin(0x717a70)

// Wet-weather parcel room. Ten cassettes share the right jamb and
// the left side opens over a protected shelf with a barcode reader.
export function wharf(a:Shop) {
  const {t,fine,box,cover,pull,bolt}=a
  box(shoe,0,.074,-.077,3.142,.148,1.481)
  box(bottle,-.821,.661,-.172,1.314,1.081,1.054)
  box(iron,.656,1.119,-.055,1.721,1.974,1.231)
  box(pine,-.834,1.578,-.45,1.31,1.129,.584)
  box(frame,-1.424,1.546,.074,.152,1.118,1.023)
  box(bronze,-.819,1.118,.074,1.244,.103,1.327)
  box(paper,0,2.115,.031,3.146,.22,1.459)
  box(pine,0,2.281,.007,3.322,.154,1.664)
  box(bottle,-.648,2.14,.762,1.781,.238,.091)
  agency(a)
  box(brick,-.847,.642,.37,1.091,.757,.077)
  const cols=2,rows=5
  for(let k=0;k<cols;k++)for(let j=0;j<rows;j++){
    const x=.659+(k-(cols-1)*.5)*1.594/cols
    const y=1.135+(j-(rows-1)*.5)*1.803/rows
    const w=1.594/cols-.019,h=1.803/rows-.017
    const door=(k+j)%4===2?paper:bottle
    if(!fine){
      box(door,x,y,.58,w,h,.073)
      continue
    }
    t.loft(door,[[-.073,h*.5,w*.5,.011],[-.013,h*.5,w*.5,.011],
      [0,h*.5-.009,w*.5-.009,.01]],[x,y,.6165],[Z,Y,X])
    const q=x+.207
    box(iron,q,y,.626,.234,.148,.037)
    box(zinc,q-.015,y+.009,.648,.127,.066,.031)
    box(j===2&&k===0?pilot:gasket,q+.081,y-.013,.644,.02,.081,.018)
    box(bronze,x-.307,y-.007,.615,.055,h*.672,.024)
  }
  chute(a,-.898,1.631,-.158,.728,.226,bronze)
  t.pipe(bottle,[-1.514,.098,.602],[-1.514,2.275,.602],.058,fine?12:6)
  if(!fine)return wharfOutline(a)
  box(wet,-.833,1.176,.426,1.041,.043,.536)
  for(let i=0;i<9;i++)box(zinc,-.837+(i-4)*.102,1.199,.434,.016,.012,.49)
  cover(frame,-.554,1.404,.511,.33,.418,.207,.053)
  box(dial,-.551,1.473,.516,.257,.177,.019)
  box(white,-.553,1.485,.527,.139,.019,.011)
  box(gasket,-.552,1.322,.513,.248,.061,.023)
  box(pilot,-.536,1.321,.525,.17,.014,.008)
  pull(-.847,.902,.4085,.347)
  for(const s of hands){
    const q=-.854+s*.478
    box(iron,q,.526,.403,.043,.47,.033)
    for(const y of [.358,.711])bolt(q,y,.4195,.013)
    box(bottle,1.474*s,.172,.539,.171,.112,.214)
  }
  for(const y of [.416,1.299,2.018])box(zinc,-1.51,y,.525,.178,.044,.289)
  box(paper,-.868,1.977,.144,.988,.073,.362)
  box(white,-.869,1.939,.138,.823,.026,.147)
  box(iron,0,2.306,.82,3.285,.058,.082)
  box(ochre,.839,2.126,.768,1.253,.071,.056)
  box(gasket,.579,1.102,-.682,1.58,1.597,.076)
  for(let j=0;j<4;j++)box(pine,.607,.497+j*.391,-.723,1.443,.361,.031)
  box(wet,-.819,.714,-.713,1.1,.598,.049)
  pigeonholes(a)
}

// A pair of pull-out sorting cars. The lockable rear beam bridges
// the wheels, leaving the wet bottom pans on the drain side.
export function sorting(a:Shop) {
  const {t,fine,box,cover,label,pull,bolt}=a
  box(curb,0,.057,-.026,3.302,.114,1.558)
  box(iron,0,.941,-.625,3.214,1.746,.306)
  box(pine,0,1.78,-.031,3.384,.149,1.48)
  box(zinc,0,1.867,-.043,3.246,.055,1.416)
  for(const s of hands){
    const x=s*.79,paint=s<0?bottle:brick
    box(frame,x,.29,-.069,1.428,.179,1.157)
    box(paint,x,.827,-.048,1.463,.948,1.212)
    box(paint,x,1.482,-.015,1.477,.461,1.299)
    box(iron,x,1.038,.567,1.26,.329,.054)
    chute(a,x,1.336,.6345,1.003,.199,zinc)
    label(s<0?'GLASS':'METAL',x,1.595,.6345,.549,.116)
    for(const side of hands){
      const u=x+side*.573
      t.pipe(gasket,[u-.066,.235,.432],[u+.066,.235,.432],.128,fine?12:6)
      if(!fine)continue
      t.pipe(zinc,[u-.087,.235,.432],[u+.087,.235,.432],.066,9)
      box(frame,u,.293,.463,.197,.106,.169)
      box(zinc,u,.642,.555,.079,.512,.069)
      for(const y of [.444,.819])bolt(u,y,.5895,.022)
      box(iron,u,1.483,.641,.048,.351,.039)
    }
    if(!fine)continue
    cover(slate,x,.63,.594,.941,.417,.089,.056)
    pull(x,.738,.594,.372)
    for(let j=0;j<7;j++)box(zinc,x+.114*(j-3),.503,.591,.068,.036,.021)
    box(ochre,x,1.047,.6,.868,.103,.039)
    box(iron,x,.123,.618,1.344,.049,.202)
    for(let i=0;i<11;i++)box(zinc,x+.115*(i-5),.151,.623,.048,.025,.162)
    box(frame,x,.85,-.788,1.308,1.109,.067)
    for(const j of hands)box(pine,x+j*.542,.841,-.823,.089,1.145,.026)
  }
  if(!fine)return cartOutline(a)
  box(iron,0,1.033,.501,.108,1.399,.313)
  box(bronze,0,1.063,.648,.073,.801,.044)
  box(iron,0,1.764,.708,3.361,.043,.048)
  for(const x of [-1.588,1.588])box(hose,x,1.371,-.439,.118,.699,.218)
  sortingTrim(a)
}
