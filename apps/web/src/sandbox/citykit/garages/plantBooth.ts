import { formedTube, metal } from '../../port/metalwork'
import { ash, black, both, brass, cold, flax, gun, lamp, nickel, running, seal, steel,
  type Equipment } from './portEquipment'
import { cabinBars, cabinHead, cabinSill, cabinFace } from './plantWindows'
import { dial, strip } from './plantKit'

const felt=metal.elastic(0x4b3d35),larch=metal.satin(0x986e4b)
const liner=metal.ceramic(0xbdac90),screen=metal.glass(0x20393c)

function operatorSeat(b:Equipment,x:number,z:number){
  const {t,box,panel}=b
  t.pipe(steel,[x,1.042,z],[x,1.134,z],.356,17,.286)
  t.pipe(gun,[x,1.116,z],[x,1.521,z],.078,12)
  t.pipe(nickel,[x,1.228,z],[x,1.47,z],.089,12)
  box(gun,x,1.502,z,.507,.113,.47,.046)
  box(felt,x,1.602,z,.595,.148,.568,.068)
  box(steel,x,1.983,z-.241,.184,.963,.087,.031)
  panel(felt,x,2.017,z-.109,.635,.653,.158,.103)
  panel(felt,x,2.453,z-.124,.449,.186,.151,.068)
  if(!b.fine)return
  panel(larch,x,2.29,z-.099,.386,.036,.028,.011)
  for(const s of both){
    box(gun,x+s*.317,1.702,z-.087,.076,.468,.095,.028)
    box(felt,x+s*.318,1.951,z,.105,.089,.357,.039)
  }
}

function desk(b:Equipment){
  const {t,panel,box,dye,fine}=b
  box(larch,4.36,1.905,-11.497,5.472,.134,1.039,.035)
  for(const side of both){
    const x=4.35+side*2.097
    box(dye,x,1.467,-11.514,.779,.846,.844,.055)
    panel(gun,x,1.473,-11.053,.68,.639,.109,.031)
    box(steel,x,2.166,-11.636,.103,.466,.135,.039)
    panel(gun,x,2.423,-11.452,1.14,.641,.168,.039)
    panel(screen,x,2.434,-11.441,1.057,.552,.028,.017)
    panel(cold,x-.31,2.58,-11.434,.323,.038,.014)
    if(!fine)continue
    for(let i=0;i<6;i++){
      const h=[.146,.244,.193,.111,.29,.212][i]
      panel(i<4?running:lamp,x-.397+i*.103,2.23+h*.5,-11.432,.064,h,.013)
    }
    for(let k=0;k<4;k++)panel(k===0?lamp:steel,x+.322,2.536-k*.09,-11.433,.254,.035,.021)
    box(black,x,1.986,-11.149,.599,.045,.199,.012)
  }
  operatorSeat(b,4.481,-12.493)
  if(!fine)return
  // Closed logbook with a wraparound band and an insulated flask.
  box(felt,3.52,1.987,-11.377,.344,.046,.438,.012)
  box(flax,3.52,2.002,-11.372,.338,.029,.435)
  box(felt,3.518,2.021,-11.378,.345,.014,.437)
  box(brass,3.641,2.03,-11.376,.025,.011,.424)
  t.pipe(steel,[5.261,1.963,-11.398],[5.261,2.237,-11.398],.072,12)
  t.pipe(seal,[5.261,2.216,-11.398],[5.261,2.278,-11.398],.078,12,.06)
}

function switchRoom(b:Equipment){
  const {panel,box,mid,fine,coat,dye}=b
  // Rear pressure door and the isolator panel beside the instrument rack.
  panel(liner,4.367,3.171,-15.674,6.37,4.141,.203)
  panel(gun,2.351,2.365,-15.577,1.569,2.785,.167,.094)
  panel(dye,2.351,2.355,-15.535,1.397,2.641,.061,.069)
  panel(black,2.348,2.966,-15.512,1.066,.916,.059,.083)
  panel(steel,5.466,2.697,-15.229,3.474,2.649,.489,.082)
  panel(gun,5.427,2.946,-15.178,3.276,1.862,.127,.044)
  if(!mid)return
  panel(steel,2.79,2.094,-15.469,.105,.386,.132,.035)
  panel(nickel,2.718,2.123,-15.412,.286,.056,.084,.017)
  panel(lamp,2.344,3.986,-15.598,.628,.107,.121)
  // Paired dial banks, independent trip levers and a mains mimic bus.
  dial(b,4.241,3.323,-15.034,.275,.77)
  dial(b,5.023,3.323,-15.028,.275,1.97)
  panel(dye,6.219,3.167,-15.103,1.42,.937,.124,.066)
  panel(cold,6.218,3.425,-15.094,1.103,.032,.024)
  for(let i=0;i<5;i++){
    const x=5.769+.218*i
    panel(coat,x,3.218,-15.09,.036,.407,.032)
    panel(i===2?lamp:running,x,3.002,-15.072,.093,.133,.079)
  }
  for(let i=0;i<6;i++){
    const x=4.123+.517*i
    panel(steel,x,2.456,-15.133,.336,.32,.067)
    panel(i===4?brass:seal,x,2.46,-15.069,.113,.223,.111)
  }
  if(fine)for(const s of both)box(ash,4.364+2.92*s,4.897,-13.193,.211,.329,5.168)
  desk(b)
}

export function cabin(b:Equipment){
  const {t,box,panel,mid,fine,dye,coat}=b
  box(gun,4.367,1.009,-13.022,6.46,.143,5.78)
  box(felt,4.368,5.29,-12.872,6.534,.566,5.917,.077)
  for(const x of [1.053,7.702]){
    box(dye,x,3.195,-12.974,.381,4.609,5.919,.058)
    if(mid)box(liner,x+(x<2?.219:-.219),3.121,-13.228,.104,4.036,5.068)
  }
  box(coat,4.374,1.416,-10.311,6.554,1.061,.524,.071)
  box(dye,4.336,4.813,-10.293,6.617,1.048,.683,.083)
  for(const x of cabinBars){
    box(seal,x,3.12,cabinFace,.123,2.51,.197)
    panel(nickel,x,3.141,-10.084,.076,2.547,.108)
    if(fine)for(const y of [2.077,4.171])b.nut(x,y,-10.084,.037)
  }
  for(const y of [cabinSill-.031,cabinHead+.03])
    box(gun,4.366,y,cabinFace-.021,6.443,.124,.341)
  switchRoom(b)
  if(!mid)return
  strip(b,4.562,5.027,-12.726,4.312)
  strip(b,4.852,5.016,-14.649,2.127)
  // Heated sill, recessed intake under the glass and the water return.
  box(steel,4.391,1.839,-10.126,6.511,.137,.571,.037)
  panel(gun,4.307,1.391,-9.994,5.868,.507,.143,.048)
  for(let i=0;i<3;i++)panel(steel,4.308,1.245+.137*i,-9.939,5.717,.082,.126)
  for(const x of [1.971,3.401,5.339,6.721]){
    box(nickel,x,1.392,-9.937,.055,.476,.094,.017)
    if(fine)b.nut(x,1.531,-9.89,.038)
  }
  panel(coat,4.391,4.514,-9.863,6.883,.198,.772,.054)
  panel(seal,3.386,4.818,-9.897,4.195,.164,.163)
  panel(lamp,3.306,4.811,-9.884,3.729,.061,.038)
  if(fine)formedTube(t,brass,[[7.634,1.753,-10.188],[7.634,1.753,-9.818],
    [7.634,1.131,-9.818],[7.992,1.131,-9.818],[7.992,1.131,-11.284]],.043,.114,10)
}
