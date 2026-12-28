import { type Page, bill, print, wheat, linen, tannin, ash, spruce, midnight, rasp,
  clay, stencil, slate, moss, wine, saffron, pool } from './noticePaper.ts'
import { type Patch, sides, edging, felt, lime } from './vergeKit.ts'

const water=[
  ['LOCK 5','CLOSED','TUE 06-11','USE LOCK 4'],
  ['LAST TRAM','RIVER LINE','23.10','BAY B'],
  ['PIER 6','DECK WORK','12-19 JUL','WALK EAST'],
]
const shifts=[
  ['YARD 4','FREIGHT','05.15','CHECK IN'],
  ['SHIFT BUS','MILL LOOP','04.20','BAY 12'],
  ['TOOL CALL','SOUTH PIT','13.00','SHED 8'],
]
const gigs=[
  ['SOUND','SAT 19.30','THE WEIR'],
  ['BOOKS','SUN 09-12','RIVER HALL'],
  ['ORBIT','THU 20.00','DOCK FM'],
  ['IRON','FRI 21.00','GEAR HALL'],
  ['RADIO','103.2 FM','THE BELT'],
  ['SWAP','SAT 07.00','FOUNDRY'],
]

// Two-colour civic broadsheet. Every edition has a different destination,
// time and illustration. Leave the lower corner empty for the curling edge.
function decree(a:Page){
  const {p,type,bar,disc,die}=a
  const {dry,edition:k,fine}=p
  const ink=dry?stencil:midnight
  const spot=dry?rasp:k===2?wine:spruce
  const [name,job,hour,route]=(dry?shifts:water)[k]
  bar(0,.341,.913,.214,spot,.0014)
  type(name,0,.341,.819,.156,linen,true,.0037)
  if(fine)type(job,0,.158,.868,.096,ink,true,.0027)
  else bar(0,.162,.534,.041,ink)
  if(dry){
    // A freight stencil, the paired stops of the works loop and a
    // mechanic's open spanner over an oxide disc.
    if(k===0){
      die([[-.371,.048],[.144,.048],[.144,-.148],[-.371,-.148]],ink)
      die([[.172,.011],[.291,.011],[.379,-.079],[.379,-.149],[.172,-.149]],spot)
      if(fine){
        for(let i=0;i<5;i++)bar(-.314+i*.1,-.046,.029,.145,saffron,.0031)
        die([[.202,-.011],[.277,-.011],[.317,-.064],[.202,-.064]],wheat,.0035)
      }
      for(const u of [-.241,.237])disc(u,-.153,.058,.025,ink,.0038)
    }else if(k===1){
      bar(0,-.067,.732,.054,ink,.0015)
      for(let i=-1;i<=1;i++){
        disc(i*.252,-.067,.089,0,i?spot:ink,.0026)
        disc(i*.252,-.067,.038,0,wheat,.0037)
      }
      if(fine)bar(0,-.127,.051,.144,ink,.0018)
    }else{
      disc(-.161,-.076,.152,0,spot,.0012)
      die([[-.357,-.12],[.123,.009],[.138,-.043],[-.334,-.172]],ink,.0024)
      die([[.092,.01],[.184,.072],[.33,.067],[.17,-.013],[.103,-.022]],ink,.0031)
      // Fan from the inner elbow so the jaw stays open.
      die([[.235,-.028],[.377,.001],[.323,-.077],[.173,-.081],[.114,-.008]],ink,.0036)
    }
  }else{
    disc(k===1?-.222:.188,-.043,.116,0,clay,.0013)
    if(k===1){
      bar(.033,-.031,.616,.129,ink,.0026)
      bar(.033,.043,.646,.017,spot,.0022)
      if(fine){
        for(let i=0;i<5;i++)bar(-.198+.113*i,-.009,.081,.057,linen,.0033)
        for(const q of sides)disc(.033+.197*q,-.093,.038,0,ink,.0036)
      }
    }else{
      die([[-.422,-.091],[-.129,.065],[.121,-.091]],ink,.0027)
      die([[-.132,-.099],[.012,.012],[.331,-.099]],spot,.0036)
    }
    const rows=fine?3:2
    for(let j=0;j<rows;j++){
      const x=j===1?.037:0
      bar(x,-.139-j*.029,.825-.133*j,.014,j===0?ink:spot,.0027)
    }
  }
  if(fine){
    type(hour,0,-.283,.779,.099,ink,true,.0021)
    bar(-.076,-.358,.694,.009,ink)
    type(route,-.068,-.416,.632,.051,spot,false,.0029)
    for(const s of sides)bar(.414*s,.145,.018,.083,spot,.0024)
  }else bar(-.086,-.314,.564,.051,ink)
}

// A handbill on dyed stock. Ink discs are concentric offset impressions.
// The lower rule has worn through where the paper has been pinched.
function event(a:Page){
  const {p,disc,type,bar,die}=a
  const {edition:k,fine,dry}=p
  const [name,day,place]=gigs[k+(dry?3:0)]
  const light=k===1?wheat:linen,dark=dry?stencil:midnight
  const key=k===2?clay:dry?saffron:pool
  if(fine)type(name,0,.318,.847,.183,light,true)
  else bar(-.008,.327,.744,.073,light)
  if(k===1){
    for(let j=0;j<3;j++){
      const u=(j-1)*.206
      die([[u-.126,.108],[u+.004,.161],[u+.133,-.13],[u+.004,-.176]],j===1?dark:key,.0021+j*.0006)
      if(fine)bar(u,.003,.023,.177,light,.0044)
    }
  }else if(dry&&k===2){
    // Opposing arrows on the exchange bill.
    disc(0,-.009,.253,0,dark,.0017)
    for(const s of sides){
      const m=s<0?key:light
      bar(-.024*s,s*.083,.499,.083,m,.0031)
      die([[s*.175,s*.179],[s*.367,s*.083],[s*.175,-s*.013]],m,.0037)
    }
  }else{
    // The Range broadside is wider for a given height. Keep the
    // grooves completely inside the space between title and dateline.
    const r=Math.min(1,.212*a.h/(.313*Math.min(a.w,a.h)))
    disc(-.049,-.016,.313*r,.21*r,dark,.0017)
    disc(.014,-.021,.221*r,.084*r,key,.0027)
    disc(.007,-.024,.043*r,0,light,.0038)
    if(fine){
      disc(-.049,-.016,.296*r,.284*r,light,.0031)
      die([[.071,-.048],[.348,.151],[.381,.128],[.111,-.067]],light,.0043)
    }
  }
  if(!fine)return
  type(day,0,-.282,.48,.061,light)
  bar(0,-.346,.439,.009,key)
  type(place,0,-.39,.399,.046,light,false)
}

function flyer(a:Page){
  const {p,type,bar,disc}=a
  const title=(p.dry?['BELTS','WELD','HOSE']:['BULBS','LOST','LIFT'])[p.edition]
  type(title,-.006,.313,.867,.134,midnight,true)
  if(p.fine){
    const contact=(p.dry?['CALL 7','BAY 8','RACK C']:['ROOM 3','KEYS','ROOM 5'])[p.edition]
    type(contact,0,.113,.846,.107,wine)
    disc(.252,-.119,.101,.067,rasp)
    bar(-.138,-.078,.451,.022,midnight)
    bar(-.167,-.161,.393,.021,midnight)
    // Perforated tear-off tabs with two missing.
    for(let i=0;i<6;i++){
      if(i===p.edition+2)continue
      bar(-.39+i*.129,-.373,.09,.153,slate)
    }
  }else bar(-.036,-.118,.584,.072,wine)
}

export function wallPaper(p:Patch,x:number,y:number,z:number,w:number,h:number){
  const {dry,edition:k,fine,random}=p
  const hand=k===1?-1:1
  const layer=print(p,x,y,z,w,h)
  if(fine){
    // Different lengths of paste and oxidation remain visible beyond
    // the clean rectangles of this week's bills.
    for(let i=0;i<17;i++){
      const x=-.477+i*.0584
      const hi=.483-.064*random(21+i),lo=.297-.669*random(81+i)
      const r=.003+.008*random(400+i)
      layer.die([[x,hi],[x+r,hi],[x+.6*r,lo]],dry?tannin:ash,.0015+i*.00004)
    }
    const n=dry?7:5
    for(let i=0;i<n;i++){
      const u=-.451+i*(.786/(n-1))
      const b=-.479+.078*random(84+i),l=.087+.037*random(44+i)
      layer.die([[u,b+.177],[u+l*.383,b+.204],[u+l,b+.116],[u+l*.741,b+.061],
        [u+.324*l,b]],(i+k)%2?pool:tannin,.0033+i*.00024)
    }
    for(const s of sides){
      const old=bill(p,x+s*w*.186,y-.027*h,z,.552*w,.846*h,s*.037+.029,
        s===hand?dry?clay:slate:dry?ash:spruce,s<0?.006:.008)
      old.bar(.028,.399,.863,.043,s<0?linen:midnight,.0011)
      old.bar(-.082,-.426,.74,.029,s<0?saffron:midnight,.0016)
    }
  }
  // The torn corner exposes the previous adhesive layer. Both LODs
  // keep the paper colour, mounting angle and place on the cabinet.
  const left=bill(p,x-hand*w*(k===0?.222:.226),y+h*.011,z,.424*w,(k===0?.816:.787)*h,
    hand*(dry?.021:-.008),dry?k===2?tannin:wheat:linen,.014,k===1?.133:.184)
  decree(left)
  const second=bill(p,x+hand*w*.207,y+h*(k===2?.012:.051),z,(k===0?.324:.363)*w,.718*h,
    hand*(k===1?.08:k===2?-.103:.044),dry?k===1?rasp:slate:k===1?moss:wine,.023,k===2?.236:.171,-hand)
  event(second)
  const note=bill(p,x+hand*w*.397,y-h*(k===1?.253:.243),z,w*.154,h*.312,
    hand*(k===2?.17:-.102),k===2?pool:wheat,.032,.091)
  if(fine)flyer(note)
  else note.bar(0,.129,.781,.127,stencil)
  if(!fine)return
  // Rain-stained edges, paper repairs, old staples and the current
  // push pins share the rotation of the sheet they hold.
  for(const [index,page]of [left,second,note].entries()){
    const q=.397*(index===0?-1:1)
    for(const d of sides){
      const n=page.at(q+d*.042,.439,.001)
      p.t.pipe(edging,[n[0],n[1],n[2]-.005],[n[0],n[1],n[2]+.006],index===0?.008:.0055,6)
    }
    if(index!==2){
      page.bar(-q,.457,.152,.038,dry?lime:tannin,.0036)
      page.bar(-q+.021,.453,.015,.062,felt,.0041)
      for(let j=0;j<9;j++){
        const u=index?-.092+j*.025:-.464+j*.081
        const edge=.012+random(53+index*97+j)*.045
        page.die([[u,-.499+edge],[u+.022,-.498],[u,-.498]],index?ash:tannin,.0013+j*.000063)
      }
    }
  }
}

