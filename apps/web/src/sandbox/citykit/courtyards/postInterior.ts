import { metal } from '../../port/metalwork'
import { type Hall, seal, steel, lock, label, oak, umber } from './postCase'
import { dispatchBoard } from './postBoard'
import { hallFloor } from './postSurvey'

const bands=metal.cord(0x554b42)
const cartons=[metal.grit(0x967b55),metal.grit(0xb19e78),metal.grit(0x8a755e),metal.grit(0xb8aa91)]
const display=metal.optic(0x84cdbb)

// A carton is addressed from its bearing plane. The same two raised
// strapping bands wrap both sides, leaving the dispatch ticket visible.
function parcel(h:Hall,x:number,y:number,z:number,w:number,d:number,a:number,i:number) {
  const {box,fine}=h
  box(cartons[i%4],x,y+a*.5,z,w,a,d,.012)
  if(!fine)return
  const count=i%3===1?1:2
  const b=.047
  for(let j=0;j<count;j++){
    const u=x+(count===1?-.281:j?.318:-.33)*w
    box(bands,u,y+a-.002,z,b,.01,d+.012)
    for(const k of [-1,1])box(bands,u,y+(a-.007)*.5,z+k*d*.5,b,a-.007,.012)
  }
  const l=w*.124,r=d*.214
  box(label,x,y+a+.001,z,l*2,.009,r*2)
  for(let j=0;j<5;j++){
    const u=x+l*(j*.364-.672),v=z+r*.463
    box(seal,u,y+a+.0068,v,.009,.006,.058)
  }
}

// Staff use the continuous space behind the rail. The accessible end has
// a lower counter, undercut knee space, and a face-mounted payment reader.
function desk(h:Hall) {
  const {box,span,front,field,trim,casework,smoked,ice,dry,ink,fine,mid}=h
  const ledge=ice?trim:dry?umber:oak
  span(lock,12.648,18.572,.113,.293,39.956,40.586)
  span(casework,12.561,14.026,.243,.743,39.94,40.259)
  span(field,14.003,18.661,.241,.913,39.91,40.613)
  span(field,18.224,18.598,.197,.917,40.524,41.847)
  box(ledge,13.287,.766,40.268,1.614,.108,.859,.029)
  box(ledge,16.401,.938,40.271,4.667,.132,.848,.028)
  box(ledge,18.451,.957,41.296,.558,.113,1.236,.021)
  box(lock,14.862,1.031,40.119,.513,.073,.384)
  box(casework,14.901,1.174,40.057,.132,.278,.184)
  box(smoked,14.83,1.388,40.136,.713,.423,.111,.024)
  // The scale pan is a separate recessed bearing, at socket Y=1.119.
  box(seal,16.242,1.046,40.269,.858,.117,.689,.024)
  box(steel,16.242,1.098,40.269,.757,.042,.615,.014)
  parcel(h,17.205,1.003,40.304,.727,.51,.489,3)
  if(!mid)return
  front(trim,16.231,.557,40.619,3.813,.064)
  front(ink,14.847,1.401,40.196,.422,.034)
  box(trim,18.278,.557,40.618,.041,.549,.036)
  box(casework,13.578,.873,40.424,.284,.131,.348,.023)
  box(smoked,13.588,.942,40.441,.189,.017,.293)
  box(field,14.818,.792,40.627,1.004,.187,.068)
  if(fine)h.text('01',14.823,.794,40.67,.657,.138)
  if(!fine)return
  for(const x of [14.274,15.474,16.683,17.877])
    box(lock,x,.573,40.612,.019,.594,.031)
  for(const x of [13.489,13.575,13.666])
    box(x<13.5?display:seal,x,.956,40.458,.049,.014,.076)
  for(let j=0;j<3;j++)
    front(j===0?display:steel,14.811-j*.047,1.327-j*.047,40.197,.487-.082*j,.017)
  box(lock,16.396,.931,40.691,.649,.082,.054)
  front(display,16.414,.941,40.724,.331,.019)
  box(steel,17.76,1.109,40.22,.184,.222,.236,.023)
  for(let i=0;i<3;i++)box(seal,17.718+.041*i,1.228+i*.027,40.23,.023,.198,.03)
  h.shaft([12.676,.804,39.969],[12.676,1.627,39.969],.029)
  box(trim,12.678,1.621,39.969,.32,.176,.058,.017)
  h.text('02',12.678,1.622,40.013,.207,.106,field)
}

function service(h:Hall) {
  const {box,front,strip,ink,trim,field,smoked,fine,mid,casework}=h
  const x=8.18
  box(lock,x,.227,37.786,2.187,.237,.961)
  box(casework,x,1.29,37.774,2.233,2.063,1.083,.064)
  box(field,x,1.34,38.274,2.041,1.783,.183)
  box(lock,x,1.483,38.347,1.183,.864,.102,.019)
  box(smoked,x,1.536,38.397,1.008,.622,.024)
  box(trim,x,.921,38.314,1.314,.109,.243)
  box(lock,x,.621,38.369,1.314,.256,.071)
  if(!mid)return
  strip(x,2.318,38.318,2.28,0)
  front(ink,x,1.633,38.416,.751,.046)
  front(trim,x-.087,1.454,38.416,.561,.043)
  // The pickup receiver identifies itself with the split-door icon.
  front(casework,x,2.063,38.382,1.481,.254)
  for(const s of [-1,1]){
    front(trim,x+s*.124,2.072,38.397,.211,.158)
    front(lock,x+s*.086,2.064,38.411,.037,.095)
  }
  for(let j=0;j<3;j++)front(j?seal:ink,x+.409+j*.086,2.054,38.399,.057,.084)
  if(!fine)return
  box(trim,x+.772,1.451,38.376,.231,.378,.073,.021)
  front(ink,x+.772,1.481,38.419,.142,.087)
  for(const a of [-1,1]){
    box(casework,x+a*.925,1.338,38.345,.073,1.708,.089)
    front(steel,x+a*.766,.756,38.375,.106,.079)
  }
  for(let k=0;k<4;k++)
    box(steel,x,.534+k*.059,38.402,1.194,.012,.023)
}

// A public locker bank faces the alcove. The protected shelves behind
// the counter use larger roll-through cells and coded pull handles.
function bank(h:Hall,l:number,r:number,back:number,z:number,count:number,publicBank:boolean){
  const {box,span,front,casework,trim,field,wall,mid,fine}=h
  const d=z-back,top=publicBank?2.374:2.431
  span(lock,l,r,hallFloor-.012,top,back,z-.058)
  if(!mid) {
    span(casework,l+.033,r-.033,.221,top-.122,z-.069,z)
    return
  }
  const spacing=(r-l)/count
  const cut=publicBank?[.213,.926,1.367,1.766,2.236]:[.262,.733,1.182,2.316]
  for(let i=0;i<count;i++){
    const x=l+spacing*(i+.5)
    for(let j=1;j<cut.length;j++){
      const m=(cut[j-1]+cut[j])*.5,u=cut[j]-cut[j-1]-.028
      const skin=(i===1&&j===2)?field:publicBank?(i%3===2?wall:casework):trim
      box(skin,x,m,z-.032,spacing-.026,u,.064)
      if(!fine)continue
      const dx=x+spacing*.31
      box(lock,dx,m+.087,z+.009,.083,.106,.037,.013)
      front(i===1?h.ink:steel,dx,m+.103,z+.032,.046,.029)
      front(label,x-spacing*.239,m+u*.311,z+.006,.169,.079)
      front(seal,x-spacing*.239,m+u*.311,z+.012,.116,.026)
    }
  }
  box(trim,(l+r)*.5,top-.046,z-d*.347,r-l-.033,.125,d*.78)
}

function conveyor(h:Hall){
  const {box,span,front,field,ink,trim,casework,mid,fine,t}=h
  const a=21.722,c=29.937,z=42.762,u=(a+c)*.5
  for(let k=0;k<4;k++){
    const x=a+.258+k*(c-a-.516)/3
    box(casework,x,.511,z,.158,.822,1.237)
    for(const side of [-1,1])
      box(steel,x,.179,z+side*.513,.339,.152,.253)
  }
  for(const s of [-1,1])box(field,u,.892,z+s*.596,c-a,.242,.152)
  box(lock,u,.878,z,c-a-.068,.172,1.064)
  if(!fine)box(steel,u,.997,z,c-a-.234,.119,1.053)
  else {
    const n=45
    for(let i=0;i<n;i++){
      const x=a+(c-a)*(i+.5)/n
      // Separate axles on the parcel conveyor, worn polished on top.
      t.pipe(i%7?steel:trim,[x,.979,z-.547],[x,.979,z+.547],.077,10)
    }
  }
  parcel(h,22.786,1.054,z,1.001,.837,.63,1)
  parcel(h,25.239,1.054,z,.822,.657,.529,2)
  parcel(h,26.19,1.054,z,.692,.724,.718,3)
  if(!mid)return
  // Optical read head straddles the belt without blocking the runway.
  for(const s of [-1,1]){
    box(casework,24.167,1.661,z+s*.63,.262,1.721,.127)
    box(trim,24.167,1.861,z+s*.604,.121,.418,.112)
  }
  box(field,24.167,2.558,z,.462,.344,1.498,.044)
  box(ink,24.167,2.371,z,.173,.056,1.046)
  span(casework,29.26,29.913,.992,1.448,43.327,43.517)
  front(ink,29.644,1.347,43.524,.291,.039)
  if(!fine)return
  for(let i=0;i<8;i++){
    const x=a+.468+i*.826
    box(steel,x,.874,z-.667,.176,.151,.053,.016)
  }
}

export function interior(h:Hall) {
  desk(h)
  service(h)
  bank(h,9.576,12.163,37.219,37.986,4,true)
  bank(h,21.12,30.21,37.224,38.226,9,false)
  conveyor(h)
  if(!h.mid)return
  const {strip}=h
  dispatchBoard(h)
  strip(15.367,3.646,40.248,5.237,3.26)
  strip(10.092,3.362,39.926,3.524,2.246)
  strip(23.743,3.543,40.461,4.967,2.986)
  strip(29.093,3.544,40.392,3.675,2.749)
  for(const [x,z,y] of [[15.367,40.248,3.646],[10.092,39.926,3.362],[23.743,40.461,3.543],[29.093,40.392,3.544]])
    for(const offset of [-.864,.864])h.shaft([x+offset,y+.048,z],[x+offset,4.186,z],.024)
}
