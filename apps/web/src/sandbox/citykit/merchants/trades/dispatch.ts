import { consignment, mailer, packing } from './airfreightPress'
import { transfer } from './wicketTransfer'
import { scale } from './wicketReader'
import { pool, taskLamp } from './watchTask'
import { latch, stockroom } from './stockCarrier'
import { formedTube, metal } from '../../../port/metalwork'
import type { Coating } from '../../../vessel/geometry'
import { type Rig, ahead, bench, bronze, chalk, edge, ember, flax, glass, grout, gun,
  jade, linen, milk, nickel, oak, oil, pair, pearl, putty, seal, soot, steel, warm,
  zinc } from './kit'

const kraft=metal.cord(0xa47d52), tape=metal.enamel(0xc1ad84), charcoal=metal.grit(0x2e3535)
const marine=metal.enamel(0x32515b), hide=metal.cord(0x654130), canvas=metal.cord(0x5a6352)
const wax=metal.ceramic(0xb85529), red=metal.enamel(0x893423)

// A tied package, waxed cloth in the dry trade and a short pallet tag.
// The two hoops wrap the top and back, with their feet in the table.
function parcel(b:Rig,x:number,y:number,z:number,w:number,h:number,d:number,shell:Coating){
  const {box,fine}=b
  const f=z+d*.5
  box(shell,x,y+h*.5-.002,z,w,h+.009,d,.011)
  box(tape,x,y+h+.001,z,w-.042,.013,.071)
  for(const s of pair){
    const u=x+s*w*.325
    box(oil,u,y+h*.5+.004,z,.028,h+.011,d+.011)
    if(fine){
      box(steel,u,y+.693*h,f+.008,.046,.041,.015)
      box(seal,u,y+.694*h,f+.016,.009,.022,.005)
    }
  }
  box(linen,x+w*.038,y+.576*h,f,.352*w,.378*h,.01)
  if(fine){
    box(soot,x-.041*w,y+.528*h,f+.006,w*.11,h*.12,.004)
    for(let i=0;i<3;i++)box(grout,x+.071*w,y+h*(.48+.077*i),f+.005,w*.112,.007,.003)
  }
}

// Sliding rails disappear into the hard back. Four feet under the
// shell mean a wheel can be changed without opening the luggage.
function luggage(b:Rig,x:number,y:number,z:number,w:number,h:number,shell:Coating,raised=false){
  const {plate,box,rod,fine,bolt}=b
  const f=z+.178
  plate(shell,x,y+h*.5+.027,z,w,h-.049,.355,.057)
  box(seal,x,y+h*.547,z+.086,w+.009,h-.149,.022)
  for(const s of pair){
    const u=x+s*(w*.5-.079)
    box(gun,u,y+.068,z,.099,.093,.239,.012)
    for(const v of pair){
      const q=z+v*.118
      // Both 6 and 12 sides retain the bottom contact vertex.
      rod(seal,[u-.036,y+.034,q],[u+.036,y+.034,q],.038,12)
      if(fine)rod(zinc,[u-.043,y+.034,q],[u+.043,y+.034,q],.017,8)
    }
    box(charcoal,u,y+.559*h,f,.036,h-.296,.019)
    if(fine)for(const j of pair)bolt(u,y+.559*h+j*(h-.346)*.5,f+.0095,.009)
    if(raised)box(nickel,x+s*.102,y+h+.189,z-.113,.029,.443,.034)
  }
  if(raised)box(seal,x,y+h+.414,z-.113,.279,.064,.063,.012)
  else{
    for(const s of pair)box(steel,x+s*.089,y+h+.026,z,.037,.066,.043)
    box(hide,x,y+h+.057,z,.209,.034,.041)
  }
  if(fine){
    box(linen,x+.029,y+h*.706,f,.104,.066,.009)
    box(red,x+.031,y+h*.718,f+.004,.078,.018,.005)
    for(const a of [-.04,.04])box(steel,x+a,y+h*.382,f,.016,h*.38,.013)
  }
}

// The sorter is open from either end. Individual rollers through
// the exposed portion, belt under the weighing head, return below.
// The bridge occupies a short length of belt, not the whole window.
function sorting(b:Rig,x:number){
  const {at,t,box,rod,plate,fine,ice,dry,bolt,p}=b
  const skin=ice?putty:dry?marine:b.field
  const u=x+(p.scheme===1?.247:-.243)
  const plane=.887
  for(const s of pair){
    const a=x+s*1.231
    box(steel,a,.397,.465,.107,.72,.39,.009)
    box(seal,a,.066,.459,.217,.1,.511)
    box(gun,x,.763,.453+s*.274,3.041,.168,.091)
    if(fine){
      box(zinc,x,.834,.46+s*.269,3,.021,.075)
      t.beam(steel,at(a,.388,.313),at(a-s*.405,.723,.316),.069,.036)
    }
  }
  box(steel,x,.699,.471,2.971,.064,.513)
  box(seal,u,.811,.456,1.03,.151,.489,.021)
  const n=fine?19:10
  for(let i=0;i<n;i++){
    const a=x-1.48+(i+.5)*2.96/n
    if(Math.abs(a-u)<.542)continue
    const r=fine?.067:.106
    rod(zinc,[a,plane-r,.212],[a,plane-r,.706],r,12)
    if(fine)rod(nickel,[a,.794,.742],[a,.794,.789],.022,6)
  }
  plate(skin,u,1.38,.211,.89,1.221,.183,.055)
  plate(skin,u,1.858,.471,.917,.32,.65,.061)
  box(gun,u,1.691,.476,.645,.091,.519)
  box(ice?warm:pearl,u,1.649,.485,.423,.037,.384)
  for(const s of pair){
    box(skin,u+s*.358,1.287,.732,.126,.935,.113,.015)
    box(edge,u+s*.354,1.334,.793,.033,.729,.026)
    bolt(u+s*.354,1.642,.806)
  }
  box(glass,u,1.879,.795,.556,.113,.022)
  box(milk,u-.097,1.899,.807,.252,.026,.008)
  box(ember,u+.192,1.859,.808,.056,.032,.009)
  const large=p.scheme===1?-1:1
  const [incoming,outgoing]=packing(p)
  consignment(b,incoming,x+.998*large,plane,.443,1)
  consignment(b,outgoing,x-.997*large,plane,.439,.747)
  mailer(b,u,plane,.459)
  if(fine){
    for(const s of pair){
      box(steel,x+s*1.37,.621,.611,.248,.104,.116)
      bolt(x+s*1.298,.772,.7725,.012)
    }
    for(let j=0;j<6;j++)box(soot,u-.293+j*.042,1.769,.799,.019,.066,.011)
    formedTube(t,seal,[at(u+.414,1.81,.269),at(u+.649,1.81,.269),
      at(u+.649,.749,.269),at(u+.649,.749,.412)],.018,.073,8)
  }
}

// Baggage stock is checked against a physical size gauge before
// loading. The deck stands on four discrete load cells over a curb.
function baggage(b:Rig,x:number){
  const {box,plate,fine,rod,ice,dry,bolt}=b
  box(charcoal,x,.097,.44,2.926,.162,.616,.018)
  for(const s of pair){
    for(const d of pair)rod(zinc,[x+s*1.184,.167,.456+d*.173],
      [x+s*1.184,.286,.456+d*.173],.106,12)
    box(steel,x+s*1.338,1.192,.294,.092,2.212,.138)
    box(b.bead,x+s*1.337,1.396,.368,.04,1.506,.016)
  }
  plate(ice?zinc:b.field,x,2.253,.377,2.911,.266,.421,.047)
  box(soot,x,2.118,.477,2.697,.084,.174)
  box(ice?warm:milk,x,2.101,.561,2.357,.037,.027)
  box(gun,x,.298,.476,2.841,.097,.637,.016)
  box(zinc,x,.367,.466,2.691,.051,.574,.012)
  luggage(b,x-.677,.3925,.506,.813,1.042,dry?hide:canvas,true)
  luggage(b,x+.174,.3925,.481,.533,.614,kraft)
  const a=x+.958
  box(steel,a,1.029,.316,.124,1.29,.152)
  plate(b.field,a,1.73,.431,.491,.476,.256,.024)
  box(glass,a,1.761,.568,.382,.301,.031)
  box(pearl,a-.019,1.815,.588,.244,.037,.019)
  box(steel,a,1.555,.561,.267,.068,.061)
  if(!fine)return
  for(let i=0;i<11;i++){
    const u=x-1.334
    box(nickel,u,.716+i*.126,.377,i%5?.043:.066,.012,.01)
  }
  for(const s of pair){
    bolt(x+s*1.335,2.242,.5875)
    box(steel,x+s*1.127,.297,.797,.178,.029,.012)
  }
  for(let i=0;i<3;i++)box(ice?warm:ember,a-.115+i*.112,1.684,.585,.049,.022,.008)
}

// Armoured night deposit. The single recessed locking ring seats
// behind radial dogs, with a wheel in front and a fixed hinge spine.
function strongroom(b:Rig,x:number){
  const {at,t,box,rod,plate,fine,dry,ice,bolt}=b
  const a=x-.359,y=1.264
  const skin=ice?marine:dry?charcoal:b.field
  box(grout,x,.117,.394,2.928,.202,.554)
  plate(skin,x,1.339,.369,2.871,2.332,.501,.066)
  plate(steel,a,y,.623,1.971,2.038,.086,.066)
  rod(soot,[a,y,.658],[a,y,.688],.883,36)
  rod(zinc,[a,y,.677],[a,y,.707],.773,36)
  t.band(bronze,at(a,y,.682),-.016,.046,.851,.782,fine?.008:0,fine?36:20,ahead)
  rod(skin,[a,y,.696],[a,y,.721],.593,32)
  for(let i=0;i<8;i++){
    const h=Math.PI*(i+.5)/4
    const atR=(r:number,z:number)=>at(a+r*Math.cos(h),y+r*Math.sin(h),z)
    t.beam(gun,atR(.493,.719),atR(.761,.719),.126,.053)
    if(fine){
      t.beam(nickel,atR(.581,.746),atR(.794,.746),.046,.021)
      bolt(a+.531*Math.cos(h),y+.531*Math.sin(h),.7455,.019)
    }
  }
  rod(steel,[a,y,.708],[a,y,.809],.133,22)
  t.band(edge,at(a,y,.777),-.024,.027,.369,.324,fine?.006:0,fine?28:14,ahead)
  for(let i=0;i<3;i++){
    const c=Math.cos(i*2*Math.PI/3),s=Math.sin(i*2*Math.PI/3)
    t.beam(nickel,at(a+.081*c,y+.081*s,.776),at(a+.347*c,y+.347*s,.776),.049,.027)
  }
  for(const s of pair){
    box(steel,a-.919,y+s*.486,.674,.163,.342,.149,.01)
    rod(bronze,[a-.919,y+s*.486-.131,.736],[a-.919,y+s*.486+.131,.736],.076,14)
  }
  const u=x+.994
  box(gun,u,1.428,.638,.601,1.382,.104)
  box(glass,u,1.705,.691,.472,.621,.026)
  box(milk,u-.071,1.884,.707,.181,.028,.018)
  box(steel,u,1.205,.715,.51,.129,.104)
  box(soot,u,1.218,.771,.432,.046,.026)
  box(bronze,u,1.143,.769,.477,.036,.12)
  if(!fine)return
  for(const s of pair){
    bolt(u+s*.249,2.066,.69)
    bolt(u+s*.249,.803,.69)
    box(s>0?ember:pearl,u+s*.163,.929,.692,.056,.019,.019)
  }
  for(let j=0;j<6;j++)box(zinc,u-.166+.067*j,.856,.692,.017,.073,.017)
}

// Pressure-wash depot. Filter sump below the pump, return lance on
// its own stand and a single reeled line going back to the nozzle.
function wash(b:Rig,x:number){
  const {at,t,box,plate,rod,bolt,fine,ice,dry}=b
  const a=x-.64
  box(grout,x,.121,.459,2.861,.21,.61,.013)
  plate(ice?zinc:marine,a,1.321,.426,1.314,2.223,.579,.039)
  box(charcoal,a,1.461,.721,1.203,1.093,.046)
  box(steel,a,.601,.72,1.192,.448,.069)
  for(let i=0;i<(fine?10:5);i++)box(seal,a,.446+i*(fine?.035:.07),.754,1.012,.02,.016)
  const v=x+.671
  box(steel,v,1.746,.209,.647,.541,.218,.021)
  rod(steel,[v,1.739,.295],[v,1.739,.426],.461,24)
  rod(seal,[v,1.739,.397],[v,1.739,.562],.412,24)
  t.band(b.bead,at(v,1.739,.558),-.011,.051,.45,.378,.006,fine?24:14,ahead)
  rod(nickel,[v,1.739,.546],[v,1.739,.651],.118,14)
  for(let i=0;i<4;i++){
    const h=i*Math.PI*.5+.744,c=Math.cos(h),s=Math.sin(h)
    t.beam(b.field,at(v+.076*c,1.739+.076*s,.588),at(v+.414*c,1.739+.414*s,.588),.069,.041)
  }
  const u=x+1.293
  box(steel,u,.765,.392,.089,1.122,.137)
  box(charcoal,u,1.229,.482,.147,.157,.231)
  rod(nickel,[u,.531,.596],[u,2.185,.596],.025,10)
  rod(red,[u,2.163,.596],[u,2.296,.596],.052,12,.035)
  rod(seal,[u,.742,.596],[u,1.011,.596],.057,10)
  formedTube(t,seal,[at(v+.361,1.749,.493),at(v+.371,.395,.493),
    at(u,.395,.596),at(u,.579,.596)],.028,.09,fine?10:6)
  for(const s of pair){
    const c=a+s*.275
    rod(marine,[c,1.026,.651],[c,1.74,.651],.126,14)
    rod(nickel,[c,1.727,.652],[c,1.914,.652],.144,16)
    rod(ice?pearl:ember,[c,1.774,.654],[c,1.809,.654],.152,16)
    if(fine)for(const q of [1.087,1.609])rod(zinc,[c,q,.653],[c,q+.048,.653],.136,18)
  }
  box(dry?bronze:edge,a,2.239,.723,1.085,.104,.052)
  if(fine){
    for(const s of pair)bolt(a+s*.467,2.239,.749)
    for(let i=0;i<3;i++)t.band(gun,at(v,1.739,.551),-.013,.027,.214+i*.063,.177+i*.063,0,24,ahead)
  }
}

// One deposit chute projects. The opposite half is kept open for
// insured deliveries, an outsize bag or the travel counter terminal.
function returns(b:Rig,x:number,w:number,luggageTrade:boolean,bank:boolean,cleaning:boolean){
  const {p,box,plate,rod,fine,ice,dry,bolt,at,t}=b
  const s=p.hand
  const skin=ice?putty:dry?charcoal:b.field
  const top=bank?1.014:.816
  bench(b,x,.454,w,top,.638,bank?grout:steel,skin)
  const c=x-s*(w*.5-.762)
  // Recessed hatch with a broad projecting drip sill and separately
  // sealed interlock. Back cover is a little wider than the door.
  const y=bank?1.838:cleaning?1.702:1.787
  const u=x+s*(w*.5-.726)
  const lift=!bank&&!cleaning&&!luggageTrade
  if(lift)transfer(b,u)
  else{
    plate(skin,u,y,.272,1.253,1.247,.342,.046)
    box(seal,u,y-.031,.441,.922,.927,.036)
    box(steel,u,y+.103,.46,.85,.571,.038)
    if(cleaning){
      rod(edge,[u,y+.022,.446],[u,y+.022,.563],.436,22)
      rod(seal,[u,y+.022,.542],[u,y+.022,.59],.382,22)
      rod(glass,[u,y+.022,.573],[u,y+.022,.601],.338,22)
      t.band(zinc,at(u,y+.022,.58),-.011,.062,.41,.358,.006,fine?23:13,ahead)
      box(gun,u-.395,y-.009,.637,.077,.19,.089,.012)
    }else{
      box(gun,u,y-.226,.477,.754,.177,.046)
      box(nickel,u,y-.313,.553,.974,.051,.301,.007)
      box(dry?bronze:b.bead,u,y+.282,.49,.781,.063,.076)
      box(ice?warm:pearl,u+s*.271,y+.178,.485,.153,.026,.026)
    }
    if(!bank&&!cleaning)latch(b,u,y)
  }
  box(steel,c,1.987,.218,1.24,.173,.223)
  box(milk,c,1.935,.324,1.114,.036,.034)
  if(bank||luggageTrade){
    // Back-office split workstation and open document tray.
    box(charcoal,c,top+.069,.451,.553,.149,.342,.016)
    box(zinc,c,top+.246,.315,.143,.357,.097)
    plate(gun,c,top+.483,.409,.87,.461,.139,.03)
    box(glass,c,top+.483,.481,.784,.387,.021)
    box(milk,c-.211,top+.59,.495,.177,.019,.014)
    box(zinc,c,top+.047,.652,.653,.099,.168)
    if(fine){
      box(soot,c,top+.051,.728,.511,.037,.037)
      box(linen,c-.013,top+.039,.783,.304,.008,.084)
      for(let i=0;i<4;i++)box(steel,c-.19,top+.455-.038*i,.492,.274,.015,.012)
    }
  }else if(cleaning){
    // Dosed concentrate and clean-water canister.
    for(const j of pair){
      const a=c+j*.285,h=j>0?.61:.467
      rod(j>0?zinc:chalk,[a,top-.006,.451],[a,top+h,.451],.206,14)
      rod(steel,[a,top+h-.016,.451],[a,top+h+.078,.451],.106,14,.063)
      rod(j>0?marine:red,[a,top+h+.057,.451],[a,top+h+.132,.451],.068,10)
      box(linen,a,top+.257,.658,.158,.14,.041)
    }
  }else{
    // Lipped wall bin for tube deliveries and a partly readied carton.
    box(zinc,c,1.107,.22,.88,.201,.228)
    box(steel,c,1.186,.321,.979,.275,.29,.027)
    for(let j=0;j<3;j++){
      const a=c-.315+j*.303,h=1.741-[0,.134,.056][j]
      rod(j===1?flax:kraft,[a,1.261,.31],[a,h,.31],.084,12)
      rod(j===2?wax:steel,[a,h-.046,.31],[a,h+.007,.31],.089,12)
    }
    parcel(b,c+.087,top,.611,.702,.314,.255,ice?canvas:hide)
  }
  if(fine){
    for(const j of pair){
      if(!lift)for(const h of [y-.533,y+.521])bolt(u+j*.549,h,.443)
      box(steel,c+j*.531,1.928,.249,.029,.282,.074)
    }
    if(!cleaning&&!lift)box(soot,u,y+.047,.48,.678,.031,.029)
  }
}

// A lofted dispatch bin under a service shelf. The upper return of
// the basket is held by a pair of front-facing lift sockets.
function rack(b:Rig,x:number,w:number,bank:boolean,cleaning:boolean){
  const {at,t,box,rod,ice,dry,fine}=b
  const skin=dry?charcoal:ice?steel:jade
  if(bank){
    box(gun,x,.128,.419,w-.086,.224,.607)
    box(grout,x,1.231,.432,w-.169,2.059,.56)
    const cols=Math.max(1,Math.floor(w/.94)),pitch=(w-.219)/cols
    for(let i=0;i<cols;i++){
      const u=x+(i+.5-cols*.5)*pitch
      for(let j=0;j<3;j++){
        const v=.604+.637*j
        box(skin,u,v,.721,pitch-.031,.596,.075)
        box(bronze,u-.081,v-.122,.761,.2,.033,.031)
        if(fine){
          rod(nickel,[u+.163,v-.108,.741],[u+.163,v-.108,.772],.039,9)
          box(gun,u+.163,v-.109,.774,.014,.039,.009)
        }
      }
    }
    return
  }
  for(const s of pair){
    const u=x+s*(w*.5-.126)
    box(steel,u,.052,.438,.166,.072,.469)
    box(steel,u,1.175,.28,.083,2.243,.108)
    box(zinc,u,1.96,.447,.061,.087,.416)
    t.beam(steel,at(u,1.688,.304),at(u,1.951,.59),.056,.036)
  }
  box(skin,x,2.046,.462,w-.112,.09,.488)
  box(steel,x,.581,.476,w-.157,.077,.588)
  stockroom(b,x,w,cleaning)
  if(cleaning)box(chalk,x,2.207,.456,w*.592,.232,.368,.021)
  else parcel(b,x,2.091,.465,Math.min(.84,w*.581),.35,.372,kraft)
}

// The intake desk is deliberately low. Scale, tag printer and lamp
// sit near the jamb. Most of the pane looks straight past to the rig.
function intake(b:Rig,x:number,w:number,bank:boolean,bags:boolean,washBay:boolean){
  const {box,plate,rod,p,bolt,fine,ice,dry}=b
  const z=p.depth-.464,s=p.hand,first=b.t.pos.length/3
  const h=bank?1.004:bags?.799:.911
  const skin=ice?steel:dry?charcoal:b.field
  bench(b,x,z,w,h,.493,bank?oak:ice?zinc:grout,skin)
  box(gun,x,.489*h,z,w-.356,h-.209,.361)
  box(skin,x,.521*h,z+.179,w-.472,h-.314,.051,.012)
  box(b.bead,x,h-.209,z+.204,w-.52,.045,.019)
  const a=x-s*(w*.5-.362)
  if(!bank&&!washBay)scale(b,a,h,z,bags)
  else{
    box(steel,a,h+.102,z,.376,.221,.264,.017)
    box(seal,a,h+.119,z+.139,.243,.047,.029)
    box(flax,a,h+.109,z+.166,.156,.012,.061)
    box(nickel,a,h+.304,z-.049,.054,.236,.073)
    plate(marine,a,h+.445,z,.391,.25,.121,.029)
    box(glass,a,h+.45,z+.071,.332,.184,.026)
    box(ice?warm:milk,a-.041,h+.466,z+.084,.171,.038,.016)
  }
  const u=x+s*.382
  if(bank){
    box(charcoal,u,h+.065,z,.646,.138,.394)
    box(edge,u,h+.138,z,.55,.03,.342)
    box(hide,u,h+.183,z,.363,.064,.256,.012)
    box(bronze,u,h+.186,z+.132,.064,.034,.03)
    // Teller microphone on a bent gooseneck.
    rod(steel,[u-.178*s,h+.136,z-.139],[u-.307*s,h+.414,z-.151],.014,8)
    rod(soot,[u-.294*s,h+.389,z-.148],[u-.338*s,h+.485,z-.158],.031,12)
  }else if(washBay){
    plate(oil,u,h+.233,z,.681,.477,.364,.048)
    box(gun,u,h+.387,z+.18,.597,.089,.033)
    box(milk,u+.184,h+.389,z+.197,.107,.028,.018)
    for(const j of pair)rod(steel,[u+j*.173,h+.398,z],[u+j*.173,h+.524,z],.032,8)
    rod(seal,[u-.185,h+.506,z],[u+.186,h+.506,z],.034)
  }else{
    box(steel,u,h+.039,z,.978,.087,.452,.014)
    box(seal,u,h+.098,z,.886,.042,.393)
    if(bags)luggage(b,u,h+.119,z,.556,.496,ice?oil:dry?hide:marine)
    else consignment(b,packing(p)[2],u,h+.119,z,.793)
    plate(glass,u,h+.048,z+.231,.261,.072,.016,.006)
    box(pearl,u+.022,h+.053,z+.239,.109,.014,.007)
  }
  if(!bank&&!washBay)pool(b,first,x,h+1.588,z+.349,w-.17)
  if(!fine)return
  for(const j of pair){
    if(bank||washBay)bolt(a+j*.168,h+.355,z+.0605,.008)
    box(nickel,x+j*(w*.5-.274),.438*h,z+.215,.039,.192,.031)
  }
  if(bank||washBay)for(let i=0;i<4;i++)box(soot,a-.126+i*.051,h+.208,z+.046,.029,.019,.045)
}

export function dispatch(b:Rig){
  const {p,span}=b
  const entry=p.hand===1?p.left:p.right
  const near=(d:number)=>entry+p.hand*d
  const bank=p.m.business==='bank',washBay=p.m.business==='wash'
  const bags=/^(TRAVEL|BAGS|BAGGAGE)$/.test(p.word)
  const rig=near(span-1.796),first=b.t.pos.length/3
  if(bank)strongroom(b,rig)
  else if(washBay)wash(b,rig)
  else if(bags)baggage(b,rig)
  else sorting(b,rig)
  const carrier=p.m.business==='courier'
  if(carrier)taskLamp(b,first,rig,2.786,2.719)
  const room=span-3.746
  const width=room<4.484?room:2.913
  const counter=near(.238+width*.5),begin=b.t.pos.length/3
  returns(b,counter,width,bags,bank,washBay)
  if(carrier)taskLamp(b,begin,counter,2.766,width-.163)
  if(room>width){
    const c=near(.238+(room+width)*.5)
    const index=b.t.pos.length/3
    rack(b,c,room-width-.073,bank,washBay)
    if(carrier)pool(b,index,c,1.929,.715,room-width-.27)
  }
  const desk=Math.min(2.706,span*.331)
  intake(b,near(.279+desk*.5),desk,bank,bags,washBay)
}
