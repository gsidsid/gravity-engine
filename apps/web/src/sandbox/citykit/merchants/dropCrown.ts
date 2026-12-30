import { metal } from '../../port/metalwork'
import { cityPost } from './postal'
import { type Drop,iron,boot,lead,steel,nickel,amber,pair } from './dropGear'

const pine=metal.enamel(0x215348),tin=metal.satin(0x789092)
const ochre=metal.grit(0x99572e),sand=metal.grit(0xb69665)

// The rain diverter discharges beside the electrical boot, never onto
// the customer. A separate letter tower carries the left roof rail.
function rain(d:Drop){
  const {box,pin,g,trim,field,casework,mid,fine,tube,t,theme,lod}=d
  box(lead,.371,1.884,-.059,1.89,.116,.674)
  box(casework,.356,2.057,-.119,1.879,.362,.553)
  box(boot,.368,2.111,.219,1.84,.338,.254)
  box(iron,.368,2.104,.367,1.891,.391,.093,.017)
  box(field,.372,2.108,.414,1.827,.347,.056)
  box(trim,.369,1.945,.433,1.849,.027,.042)
  cityPost(g,theme,lod,.369,2.121,.442,1.639,.253)
  box(pine,.367,2.255,.37,1.974,.041,.322)
  box(iron,.377,2.291,-.106,1.891,.093,.715)
  box(steel,0,2.372,.019,2.764,.096,1.126,.014)
  box(pine,0,2.433,.015,2.738,.063,1.144)
  box(lead,.006,2.349,.57,2.789,.093,.081)
  box(trim,-.026,2.39,.606,2.707,.05,.049)
  const u=1.306
  tube(nickel,[[u,.169,-.414],[u,.169,-.559],[u,2.377,-.559],[u,2.377,-.397]],.049,.061)
  for(const y of [.276,1.52,2.249])box(casework,u,y,-.447,.104,.091,.302)
  if(mid){
    for(let i=0;i<5;i++){
      const x=-1.241+i*.592
      box(i===0?trim:steel,x,2.461,-.008,.024,.036,1.049)
    }
    for(const s of pair){
      pin(.37+s*.881,2.203,.442)
      box(iron,.366+s*.746,2.136,-.373,.144,.297,.086)
    }
  }
  if(fine)for(let j=0;j<8;j++)t.pipe(boot,[1.217-j*.323,2.393,.624],[1.217-j*.323,2.393,.636],.009,8)
}

// Sealed ceramic insulation over the reader, impeller above the right
// locker bank and a heated lip in two replaceable sections.
function snow(d:Drop){
  const {box,t,pin,trim,field,lod,mid,ink,g,theme}=d
  const c=.934
  box(lead,0,1.988,-.094,1.074,.292,.62)
  box(iron,0,2.158,-.079,2.697,.161,.731)
  box(tin,c,2.307,-.092,.745,.292,.617,.036)
  box(lead,c,2.388,.165,.639,.179,.219,.022)
  box(trim,c,2.461,-.037,.827,.112,.884,.017)
  box(iron,-.417,2.278,-.038,1.842,.125,.85)
  box(trim,-.431,2.353,-.01,1.838,.113,.899,.021)
  box(field,-.398,2.27,.397,1.952,.134,.233)
  box(boot,-.263,2.029,.269,1.94,.314,.142)
  box(iron,-.268,2.034,.334,1.936,.352,.157,.023)
  box(field,-.278,2.057,.414,1.874,.289,.053)
  cityPost(g,theme,lod,-.283,2.063,.4405,1.736,.232)
  const n=mid?9:5
  for(let i=0;i<n;i++){
    const x=c-.247+.494*i/(n-1)
    box(i===3?ink:steel,x,2.367,.269,.031,.134,.052)
  }
  for(const s of pair){
    box(trim,-.31+s*.487,2.253,.495,.93,.067,.091)
    box(lead,-.31+s*.487,2.228,.526,.926,.033,.041)
    pin(-.301+s*.842,2.263,.5405)
    if(mid){
      const u=-.245+s*.922
      t.pipe(steel,[u,1.93,.411],[u,2.137,.411],.024,11)
    }
  }
}

// The desert unit uses a freestanding slatted solar screen over the
// mailbag compartment and an old oxide door on a trussed headstock.
// The smaller seal hangs from a second rail over the letter slot.
function sandScreen(d:Drop){
  const {box,pin,g,t,trim,field,casework,theme,lod,mid}=d
  for(const s of pair){
    const x=s*1.18
    box(casework,x,1.953,-.227,.118,.871,.168)
    t.beam(lead,[x,1.808,-.183],[x,2.328,.426],.078,.091)
    box(nickel,x,2.335,.02,.089,.1,1.081)
    box(iron,x,2.394,.015,.066,.07,1.124)
  }
  box(iron,0,2.314,.422,2.617,.101,.128)
  box(trim,0,2.34,.49,2.771,.084,.049)
  for(let i=0;i<6;i++){
    const z=-.467+i*.193
    box(i===1?lead:i===4?sand:ochre,.01,2.442,z,2.827,.067,.157)
    if(mid)for(const s of pair)box(lead,s*1.249,2.466,z,.055,.043,.135)
  }
  box(iron,.324,2.11,.368,1.871,.079,.146)
  box(field,.343,2.079,.459,1.849,.287,.081)
  box(trim,.329,1.949,.498,1.899,.026,.047)
  for(const s of pair){
    const x=.339+s*.843
    box(lead,x,2.173,.409,.068,.326,.134)
    pin(x,2.148,.4995,.013)
  }
  cityPost(g,theme,lod,.349,2.095,.4995,1.474,.181,'name')
  const k=-.974
  box(lead,k,2.206,.363,.189,.229,.146)
  box(field,k,1.982,.432,.524,.564,.101)
  box(iron,k,1.757,.473,.528,.082,.059)
  box(trim,k,2.238,.477,.582,.069,.09)
  cityPost(g,theme,lod,k,1.997,.4825,.451,.366,'seal')
  // Dust traps and filtered pressure chamber just above the sorter.
  box(lead,-.361,1.913,-.151,1.326,.167,.393)
  box(boot,-.361,1.972,-.279,1.257,.131,.177)
  const fins=mid?14:6
  for(let i=0;i<fins;i++)box(i===6?amber:steel,-.937+1.138*i/(fins-1),1.979,-.366,.044,.066,.022)
}

export function top(d:Drop){
  if(d.frost)snow(d)
  else if(d.dry)sandScreen(d)
  else rain(d)
}
