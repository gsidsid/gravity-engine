import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { Y, type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { cityPost } from '../merchants/postal'
import { hall, type Hall, steel, seal, lock, label } from './postCase'
import { dispatchBay } from './postDispatch'
import { postEntry } from './postEntry'
import { windows } from './postGlass'
import { interior } from './postInterior'
import { terrazzo, rainScreen, fitting } from './postFit'
import { hallFloor as floor, postApron } from './postSurvey'

// The counter hall has two separate step-free thresholds. A van stops
// outside the loading shutter. The document cart rolls straight from
// there into the back of the public counter and never enters the queue.
function slab(h:Hall){
  const {span,t,tile,casework,ice,dry}=h
  const y=floor
  if(h.mid)terrazzo(h)
  else span(casework,6.25,31.26,.014,y,36.94,44.31)
  const mat=metal.grate(ice?0x657580:dry?0x715c47:0x415350)
  const shape=(p:V[],m=tile)=>t.face(p,m,Y)
  for(const sign of [-1,1]) {
    const x=11+sign*1.667,z=40.25+sign*1.392
    const a=11+sign*1.896
    t.face([[x,.041,44.297],[x,y,44.297],[a,0,46]],casework,[sign,0,0])
    t.face([[31.238,.038,z],[31.238,y,z],[33.25,postApron,z]],casework,[0,0,sign])
  }
  const front=(z:number)=>floor*(46-z)/(46-44.297)
  const lane=(z:number)=>{
    const a=1.667+(z-44.297)*.229/(46-44.297)
    return [[11-a,front(z),z],[11+a,front(z),z]] as [V,V]
  }
  const grades=[44.297,44.623,45.104,46]
  for(let j=1;j<grades.length;j++){
    const [l,r]=lane(grades[j-1]),[a,b]=lane(grades[j])
    shape([l,r,b,a],j===2?mat:tile)
  }
  const ramp=(x:number)=>floor+(postApron-floor)*(x-31.238)/(33.25-31.238)
  for(const [a,b] of [[38.858,39.072],[39.072,41.428],[41.428,41.642]]){
    shape([[31.238,ramp(31.238),a],[33.25,ramp(33.25),a],[33.25,ramp(33.25),b],[31.238,ramp(31.238),b]],
      a===39.072?mat:h.trim)
  }
  if(!h.fine)return
  // A closed heel strip on either side of the tray protects fingers
  // from the pocket. The actual opening remains level across its width.
  for(const sign of [-1,1]){
    h.box(steel,11+sign*1.563,.13,44.117,.084,.041,.396)
    h.box(seal,31.111,.135,40.25+sign*1.354,.336,.041,.089)
  }
}

function shutters(h:Hall) {
  const {box,span,p,mid,fine,trim,field,wall,casework,smoked,dry,ice}=h
  span(wall,6.25,31.26,floor,4.17,36.94,37.23)
  span(casework,6.25,6.57,floor,4.189,37.23,44.284)
  // The entry slides into the two ventilated pockets. The transfer
  // shutter retracts vertically under the fascia on the +X return.
  span(field,6.57,9.34,floor,3.083,44,44.31)
  span(casework,12.66,31.054,.103,.981,43.989,44.288)
  span(casework,12.66,31.23,2.878,3.271,43.957,44.294)
  span(wall,19.819,31.061,.957,2.897,43.999,44.237)
  span(field,6.34,31.086,2.934,4.175,43.983,44.303)
  // Three shutter boxes leave a genuine open serving window, protected
  // by a recessed handrail and connected mullions instead of a false
  // second room pasted into the external wall.
  const fingers=windows
  for(const x of fingers)box(casework,x,1.908,44.123,.128,1.998,.359)
  box(trim,16.226,1.083,44.168,7.272,.122,.331)
  for(const [a,b] of [[37.23,38.86],[41.64,44.302]]) {
    span(field,30.94,31.26,floor,3.43,a,b)
    box(seal,31.295,.766,(a+b)*.5,.167,1.266,.427,.048)
    if(mid)for(const k of [-1,1])box(trim,31.33,.8+k*.389,(a+b)*.5,.119,.114,.44)
  }
  span(casework,30.946,31.247,3.086,4.194,37.211,44.251)
  box(p.frame,20,2.139,42.007,.246,4.084,4.03)
  if(!mid)return
  for(const x of [9.339,12.661]){
    box(trim,x,1.551,44.173,.183,2.933,.354)
    const k=x<11?-1:1
    box(seal,x-k*.054,1.536,44.111,.162,2.893,.132)
    box(casework,x-k*.114,1.484,44.087,.096,2.769,.123)
    if(fine){
      box(trim,x-k*.152,1.308,44.168,.062,.416,.064)
      for(const y of [.342,2.614])box(steel,x, y,44.344,.112,.147,.037)
    }
  }
  // Heated return in Frost, replaceable filters in Copper. Range has
  // a drained sill and a continuous brass rail at the delivery window.
  for(let i=1;i<fingers.length;i++){
    const l=fingers[i-1],r=fingers[i],x=(l+r)*.5
    if(ice) {
      box(smoked,x,2.511,44.123,r-l-.102,.784,.087)
      box(trim,x,2.102,44.122,r-l-.089,.078,.107)
    } else if(dry) {
      for(let k=0;k<3;k++)box(trim,x,2.486+k*.153,44.124,r-l-.031,.063,.372)
    } else {
      box(p.frame,x,2.713,44.127,r-l-.017,.383,.243)
      if(fine)h.shaft([l+.047,1.274,44.127],[r-.048,1.274,44.127],.052)
    }
  }
  box(lock,31.168,3.241,40.25,.592,.482,2.932,.088)
  for(const s of [-1,1]){
    const z=40.25+s*1.381
    box(steel,31.225,1.556,z,.214,2.955,.192)
    box(lock,31.339,1.551,z,.062,2.917,.111)
    if(fine)for(let i=0;i<4;i++)box(trim,31.378,.537+i*.193,z,.034,.083,.097)
  }
  if(fine)for(let j=0;j<4;j++)
    box(p.rib,31.451,3.073+j*.103,40.25,.068,.071,2.619)
}

function plant(h:Hall){
  const {box,t,p,ice,dry,trim,field,casework,mid,fine}=h
  if(ice){
    // A covered twin recovery spine returns the heat of the sort line
    // to the public threshold. Steel clips allow for thermal movement.
    for(const z of [39.32,41.17]){
      box(p.rib,18.512,4.577,z,22.694,.283,1.143)
      box(p.shell,18.612,4.875,z,22.366,.516,.912,.084)
      if(mid)for(let j=0;j<6;j++)
        box(trim,8.796+j*3.978,4.882,z,.173,.604,.976,.071)
    }
    box(field,26.811,5.212,40.232,2.012,.313,3.274,.053)
    if(fine)for(let j=0;j<9;j++)
      box(lock,26.071+j*.188,5.359,40.242,.089,.056,2.672)
  }else if(dry){
    // Raised dust filters with a separate leeward baffle bank.
    box(casework,24.109,4.578,39.317,10.091,.253,2.838)
    box(field,24.11,4.917,39.317,9.796,.638,2.726,.063)
    box(lock,24.084,5.238,39.311,8.973,.074,2.383)
    if(mid)for(let j=0;j<13;j++)box(trim,19.818+j*.709,5.328,39.321,.223,.195,2.583)
    for(let i=0;i<3;i++){
      const z=41.551+i*.493
      box(p.frame,12.442,4.817,z,10.149,.766,.181)
    }
  }else{
    // Low rain hood with an open vent curb. Four chamfered glazed
    // lights sit on the secondary roof by the covered public way.
    box(field,21.86,4.702,39.406,12.267,.483,2.996,.081)
    if(mid)for(let i=0;i<4;i++){
      const x=17.253+i*3.059
      box(casework,x,4.974,39.412,2.941,.279,2.684,.087)
      box(h.smoked,x,5.096,39.398,2.74,.195,2.503,.083)
    }
    box(p.rib,10.461,4.74,40.815,6.065,.526,3.164,.091)
    if(mid)for(let j=0;j<2;j++){
      const x=9.119+j*2.711
      t.pipe(seal,[x,4.981,40.841],[x,5.098,40.841],1.134,fine?36:14)
      t.pipe(trim,[x,5.091,40.841],[x,5.261,40.841],.325,fine?24:12)
      if(fine)for(let n=0;n<12;n++){
        const a=n*Math.PI/6,u=Math.sin(a),v=Math.cos(a)
        t.beam(steel,[x+.308*u,5.124,40.841+.308*v],
          [x+1.067*u,5.124,40.841+1.067*v],.042,.036)
      }
    }
  }
}

function canopy(h:Hall){
  const {g,t,theme,p,level,mid,fine,box,span,strip,text,field,casework,trim}=h
  span(h.ceiling,6.11,31.42,4.17,4.492,36.8,45.737)
  box(field,13.027,4.343,45.523,13.431,1.198,.446)
  box(trim,13.089,3.743,45.532,13.624,.061,.463)
  dispatchBay(h)
  if(!mid)return
  cityPost(g,theme,level,12.704,4.347,45.746,9.31,.849)
  if(!h.ice)strip(11,3.566,44.831,3.714,3.46)
  box(p.frame,11,3.532,44.306,3.897,.454,.573,.056)
  for(const x of [9.747,12.253])h.shaft([x,3.618,44.868],[x,4.207,44.868],.038)
  box(field,22.547,2.181,44.34,3.843,1.162,.291)
  // Bag chute in the former blind panel. The two ceramic guides
  // protect the hinged lip and the delivery scan window.
  box(lock,22.541,2.181,44.477,3.671,1.014,.137,.032)
  box(casework,22.158,2.143,44.541,2.537,.918,.106,.028)
  for(const a of [-1,1])box(trim,22.158+a*1.179,2.148,44.581,.087,.757,.114,.014)
  box(seal,22.145,2.289,44.596,2.224,.314,.064)
  box(steel,22.151,2.175,44.644,2.204,.092,.209,.024)
  box(field,22.146,1.961,44.605,1.364,.323,.052)
  h.front(h.ink,22.163,2.013,44.642,.582,.024)
  box(p.rib,23.827,2.219,44.556,.606,.775,.166,.048)
  h.front(h.smoked,23.837,2.312,44.654,.478,.349)
  if(fine){
    for(let j=0;j<3;j++)h.front(j?trim:h.ink,23.814-j*.05,2.39-j*.069,44.663,.335-j*.099,.026)
    for(let i=0;i<4;i++)h.front(i===1?h.ink:seal,23.662+i*.111,1.987,44.651,.08,.113)
  }
  for(const x of [20.115,25.107,29.388]) {
    box(field,x,1.864,44.374,.177,3.548,.367)
    t.beam(casework,[x,2.973,44.524],[x,4.199,45.401],.133,.166)
    box(p.rib,x,.307,44.441,.318,.406,.235)
  }
  if(!fine)return
  // Door controls and local hours remain below the illuminated fascia.
  box(casework,13.182,1.473,44.273,.491,.687,.305,.028)
  h.front(h.ink,13.182,1.662,44.435,.341,.112)
  box(seal,13.187,1.362,44.428,.292,.164,.049)
  box(field,17.078,3.367,44.326,3.541,.521,.089)
  text('06 00   -   22 00',17.083,3.369,44.382,3.119,.191,label)
  box(p.rib,9.612,2.993,44.259,.408,.177,.279,.034)
  h.front(h.ink,9.613,3.001,44.408,.216,.051)
}

export function postOffice(g:Works,theme:PortTheme,level:number) {
  const h=hall(g,theme,level)
  if(h.ice)g.heatedFloor(()=>slab(h))
  else slab(h)
  shutters(h)
  canopy(h)
  plant(h)
  interior(h)
  fitting(h)
  rainScreen(h)
  postEntry(h)
}
