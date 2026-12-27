import { asset } from '../asset.ts'
import { metal } from '../../port/metalwork'
import { type V, X, Z, add } from '../../vessel/geometry'
import { type Bench, bench, sides, upright, tin, coal, steel, milk } from './craft.ts'
import { booth, floor, taskLight } from './booth.ts'
import { coaxWorks } from './coaxWorks.ts'
import { coldBench } from './coldBench.ts'
import { pendant } from './structure.ts'
import { aged, iron, nickel, ash, blueing, brass, buff, scuffs, label, latch, bolt, boltSet, caution, vent, plate, bezel, capHook } from './fabrication.ts'
import { encoder, jack, rack, reel } from './radio.ts'
import { strand, cubic } from './tailor.ts'
import { mill, oxide, runoff, scale, harness, power, webbing, tar } from './salvage.ts'
import { letters } from './signs.ts'
import { orderRail, serviceBin } from './orders.ts'

const paint=metal.enamel(0x394548), pcb=metal.enamel(0x405d51)
const test=metal.cord(0x833724), negative=metal.cord(0x252527), braid=metal.cord(0x685843)
const red=metal.enamel(0x8d4131)
const grippy=metal.elastic(0x303336), zinc=metal.turned(0x979d9e)
const top=.986

function table(b:Bench){
  const {g,m,fine}=b
  // Triangulated work frame sized around the return drawer and seat.
  for(const s of sides){
    const x=.383+s*1.201
    for(const t of sides){
      const z=.736+t*.367
      g.band(coal,[x,floor,z],-.002,.044,.097,0,.012,b.n,upright)
      g.box(iron,[x,.538,z],[.123,.826,.139],.018)
      g.box(m.trim,[x,.812,z],[.152,.173,.154],.021)
      if(fine)boltSet(b,[x,.812,z+.077],.092,.102,.017)
    }
    g.beam(steel,[x,.216,.361],[x,.216,1.117],.067,.089)
    g.beam(paint,[x,.296,.361],[x,.844,.931],.062,.071)
    g.beam(m.trim,[x,.816,.361],[x,.497,1.102],.043,.053)
  }
  g.box(blueing,[.383,.888,.746],[2.627,.124,.941],.021)
  g.box(zinc,[.383,.951,.751],[2.711,.07,1.021],.017)
  g.box(m.tread,[.382,.981,.721],[2.489,.026,.887],.009)
  g.box(m.accent,[.381,.904,1.211],[2.571,.029,.039])
  g.box(m.frame,[.382,.247,.389],[2.365,.126,.131],.029)
  for(let j=0;j<2;j++){
    const x=-.318+j*1.398
    g.box(grippy,[x,.551,.741],[.802,.522,.789],.021)
    for(const s of sides){
      const out=j===0&&s===1?.238:0,y=.551+s*.123
      g.box(iron,[x,y-.017,.777+out],[.769,.178,.754],.018)
      plate(b,[x,y,1.153+out],.771,.231,.046,j?m.inlay:paint,.019)
      capHook(b,[x,y,1.174+out],.264,.089)
      if(fine){
        boltSet(b,[x,y,1.176+out],.693,.164,.017)
        runoff(b,[x,y+.081,1.176+out],Z,.65,.151,mill,17.07+j*4.74+s,14)
        scuffs(b,[x-.283,y-.086,1.176+out],X,Z,.561,.012,32+j,scale,11)
        label(b,[x-.233,y+.013,1.176+out],.149,.053,j?'RX':'TX',buff,coal,true)
      }
    }
  }
  // Drawer open into the public-facing recess. Five hand tools remain
  // accessible in the soft return tray.
  g.box(m.tread,[-.317,.742,1.284],[.709,.064,.191],.011)
  if(fine)for(let j=0;j<5;j++){
    const x=-.557+j*.117
    g.pipe(j%2?red:coal,[x,.778,1.221],[x+.039,.778,1.331],.021,8,.032)
    g.pipe(tin,[x-.039,.778,1.112],[x+.006,.778,1.256],.008,6)
  }
  g.box(iron,[.381,.708,.461],[.584,.238,.116],.016)
  g.box(coal,[.381,.717,.521],[.526,.169,.028],.009)
  for(const s of sides)jack(b,[.382+.149*s,.722,.534],.051,s===1?caution:milk)
  runoff(b,[.376,.913,1.2305],Z,2.341,.022,oxide,18,33)
  if(fine)scuffs(b,[-.87,.962,1.2615],X,Z,2.418,.011,71,ash,21)
}

function device(b:Bench,x:number,z:number){
  const {g,fine,m,n}=b
  // Transponder in the open jaw of the test fixture. A separate copper
  // shield and its unseated fasteners sit on the mat to the right.
  g.band(m.frame,[x,top,z],0,.043,.284,0,.012,n*2,upright)
  g.box(nickel,[x,1.081,z],[.579,.121,.404],.027)
  for(const s of sides){
    const u=x+s*.271
    g.box(blueing,[u,1.174,z],[.093,.208,.266],.026)
    g.box(iron,[u-s*.024,1.241,z],[.084,.087,.296],.018)
    g.pipe(brass,[u,1.203,z],[u+s*.131,1.203,z],.026,n)
    g.pipe(m.trim,[u+s*.123,1.166,z],[u+s*.123,1.254,z],.013,8)
  }
  plate(b,[x,1.218,z],.452,.233,.288,paint,.039)
  g.box(pcb,[x,1.332,z],[.384,.027,.242],.008)
  bezel(b,[x,1.213,z+.14],.381,.163,.021,nickel,.017)
  g.box(coal,[x,1.211,z+.144],[.337,.121,.024],.008)
  g.box(m.glass,[x-.063,1.218,z+.154],[.167,.089,.018],.006)
  letters(b,'08',[x-.059,1.219,z+.164],.061,m.signal)
  jack(b,[x+.103,1.21,z+.156],.043,red)
  for(let j=0;j<4;j++){
    const u=x-.133+j*.091
    g.box(coal,[u,1.354,z-.017],[.067,.023,.078],.003)
    g.pipe(j%2?tin:blueing,[u,1.343,z+.071],[u,1.387,z+.071],.019,10)
    if(fine){
      for(const s of sides)for(let p=0;p<5;p++)
        g.box(nickel,[u+(p-2)*.012,1.349,z-.018+s*.042],[.004,.011,.021])
      g.box(aged(ash,1.22),[u,1.367,z-.016],[.049,.004,.042])
      g.pipe(steel,[u,1.344,z-.087],[u,1.41,z-.087],.012,8)
    }
  }
  g.box(brass,[x+.647,.998,z+.018],[.371,.016,.258],.006)
  for(const s of sides){
    g.box(aged(brass,.827),[x+.647,1.026,z+.018+.122*s],[.358,.049,.013],.004)
    if(fine)for(let j=-1;j<=1;j++)g.band(steel,[x+.625+j*.043,.992,z+.221*s],0,.012,.013,.006,0,8,upright)
  }
  if(fine)label(b,[x-.041,1.101,z+.202],.261,.047,'RF04',buff,coal,true)
}

function probe(b:Bench,x:number,z:number){
  const {g,m,n,fine}=b
  // Bench-mounted articulated hot-air tool. Four rods make a parallel
  // linkage that leaves the tip normal to the exposed circuit board.
  const root:V=[x+.752,1.007,z-.197],a:V=[x+.819,1.545,z-.116]
  const c:V=[x+.183,1.735,z-.061],nozzle:V=[x+.124,1.612,z-.017]
  g.band(m.frame,root,-.017,.055,.094,0,.014,n,upright)
  for(const s of sides){
    const offset:V=[s*.028,0,0],shift:V=[0,s*.027,0]
    g.beam(s===1?paint:iron,add(root,offset),add(a,offset),.026,.033)
    g.beam(s===1?steel:blueing,add(a,shift),add(c,shift),.018,.039)
  }
  for(const p of [root,a,c]){
    g.pipe(iron,add(p,[0,0,-.046]),add(p,[0,0,.046]),.062,n)
    g.pipe(tin,add(p,[0,0,.031]),add(p,[0,0,.057]),.039,n)
    bolt(b,add(p,[0,0,.057]),.032)
  }
  g.beam(m.trim,c,nozzle,.068,.053,.011)
  g.turn(m.inlay,nozzle,[[-.222,0],[-.222,.013],[-.171,.025],[-.142,.025],[-.124,.054],[.046,.061],[.097,.046],[.097,0]],n,upright)
  g.band(blueing,nozzle,-.142,-.12,.061,0,.004,n,upright)
  g.band(m.glow,nozzle,-.096,-.071,.059,.052,.003,n,upright)
  if(fine){
    for(let j=0;j<4;j++)g.band(iron,nozzle,.016+j*.018,.025+j*.018,.064,.05,.002,n,upright)
    g.pipe(tin,add(nozzle,[0,-.185,0]),add(nozzle,[0,-.237,0]),.008,8)
  }
  const end=add(nozzle,[0,.078,0])
  strand(b,negative,cubic(add(a,[0,0,-.041]),[x+.617,1.976,z-.177],[x+.083,1.904,z-.187],end,fine?18:8),.013,7)
  strand(b,braid,cubic(a,[x+.672,1.278,z-.219],[x+.864,1.065,z-.26],root,11),.011,7)
}

function caseCart(b:Bench,x:number){
  const {g,m,fine}=b
  // Earthed sidecar. Four handles stay inside the structural jamb.
  g.box(blueing,[x,.607,.579],[.619,1.026,.887],.037)
  g.box(m.panel,[x,.687,.996],[.584,.797,.089],.027)
  vent(b,[x,.472,1.035],.489,.217,iron,6)
  g.box(grippy,[x,.831,1.034],[.431,.317,.043],.014)
  encoder(b,[x,.872,1.053],.083,-.492,red)
  if(fine)label(b,[x,.712,1.0554],.26,.041,'EARTH',caution,coal,true)
  g.box(iron,[x,1.136,.582],[.663,.067,.912],.017)
  g.box(coal,[x,1.221,.757],[.421,.116,.193],.024)
  g.box(paint,[x,1.426,.744],[.448,.363,.237],.032)
  g.box(m.glass,[x,1.43,.864],[.382,.284,.021],.009)
  letters(b,'TEST',[x,1.491,.876],.079,m.signal)
  for(let j=0;j<6;j++)g.box(j===4?m.accent:m.glow,[x+(j-2.5)*.047,1.369,.875],[.026,.073,.007])
  if(fine){
    boltSet(b,[x,1.43,.861],.353,.292,.018)
    latch(b,[x+.217,.617,1.039])
  }
}

// A returned line amplifier hangs from the gantry while the technician
// works on its loose board. The two slings pass under the bottom skids.
function returnLoad(b:Bench){
  const {g,m,n,fine}=b
  const x=-.894,z=1.675
  g.box(aged(paint,.814),[x,1.477,z],[.657,.339,.293],.037)
  g.box(mill,[x,1.486,z+.137],[.601,.297,.059],.021)
  g.box(blueing,[x,1.478,z+.163],[.493,.237,.031],.012)
  g.pipe(steel,[x,1.989,z-.037],[x,1.989,z+.033],.027,n)
  for(const s of sides){
    const u=x+s*.24
    g.box(iron,[u,1.315,z],[.111,.047,.324],.008)
    g.box(m.trim,[u,1.608,z],[.124,.097,.311],.011)
    for(const t of sides){
      const d=z+t*.174
      g.beam(webbing,[u,1.291,d],[u,1.671,d],.042,.019)
      g.beam(webbing,[u,1.656,d],[x,1.982,z+.018*t],.036,.017)
    }
    g.box(aged(caution,.756),[u,1.309,z],[.048,.041,.361],.009)
    jack(b,[x+.114*s,1.523,z+.178],.045,s>0?brass:m.accent)
    bolt(b,[u,1.59,z+.178],.018)
  }
  label(b,[x,1.414,z+.1785],.321,.071,'RETURN',buff,tar,true)
  runoff(b,[x,1.565,z+.1785],Z,.358,.161,oxide,21,11)
  if(fine)scuffs(b,[x-.196,1.38,z+.1785],X,Z,.357,.012,12,nickel,9)
  // Spare patch bay for repaired leads, immediately above the seat.
  g.box(blueing,[.433,1.897,-1.675],[1.23,.451,.167],.023)
  g.box(ash,[.43,1.906,-1.58],[1.142,.359,.053],.013)
  for(let i=0;i<4;i++){
    const u=.039+.261*i
    jack(b,[u,1.927,-1.554],.062,i%2?m.accent:brass)
    label(b,[u,1.799,-1.5535],.131,.041,'P'+(i+1),buff,tar)
  }
  harness(b,[.04,1.927,-1.533],[.302,1.927,-1.537],.472,test,1,.017)
  harness(b,[.562,1.927,-1.542],[.823,1.927,-1.542],.277,power,1,.017)
}

export const relay=asset('shopfront','shopfront-relay-service',[5.658,3.944,4.211],{
  use:'Fit a live radio repair bench under a free sky aperture. Reserve clear roof sweep for the receiver and leave the rear service opening unobstructed.',
  clearance:[.383,1.397,1.257,.672],
  sockets:[
    {name:'roof-mast',at:[-.784,3.071,-.649],normal:[0,1,0]},
    {name:'rear-loading',at:[2.034,.102,-1.853],normal:[0,0,-1]},
    {name:'service-tray',at:[-.318,.774,1.367],normal:[0,1,0]},
  ],
},(w,theme,fine)=>{
  const b=bench(w,theme,fine),{g,m}=b
  booth(b,5.658,3.944,'repair')
  if(theme==='ice')return w.heatedFloor(()=>coldBench(b))
  if(theme==='badlands')return coaxWorks(b)
  returnLoad(b)
  const tap=rack(b,-1.799,floor,.793)
  table(b)
  device(b,.269,.832)
  probe(b,.269,.832)
  caseCart(b,2.081)
  serviceBin(b,[-.42,floor,-.896],'WEEE')
  orderRail(b,[1.796,2.162,.492],.739,['16','19'])
  taskLight(b,[-.685,.994,.421],1)
  pendant(b,[-1.594,2.227,.399],.128,m.inlay)
  // Wall reels, labelled drawer bank and two trails of bright coax.
  g.box(iron,[-1.178,1.282,-1.642],[1.883,1.678,.148],.041)
  for(let j=0;j<3;j++){
    const x=-1.77+j*.596
    reel(b,x,1.743,-1.474,.228,j===0?test:j===1?negative:braid)
    g.box(m.frame,[x,.963,-1.422],[.568,.702,.361],.024)
    for(let k=0;k<3;k++){
      const y=.754+k*.211
      g.box(j===1?paint:m.panel,[x,y,-1.247],[.536,.193,.061],.014)
      if(fine){
        capHook(b,[x+.081,y,-1.217],.191,.07)
        label(b,[x-.144,y,-1.216],.156,.066,'0'+(j*3+k+1),buff,ash)
      }
    }
  }
  strand(b,test,cubic(tap,[-1.035,.957,1.163],[-.649,.903,1.239],[.372,1.21,.999],fine?31:13),.009,8)
  strand(b,negative,cubic([-.028,1.16,.879],[-.36,.976,1.162],[-.58,1.212,1.041],[-.68,1.016,.419],fine?21:10),.011,8)
  if(fine){
    for(const s of sides){
      const x=-.539+s*.071
      g.pipe(s===1?milk:red,[x,1.007,.912],[x+.082,1.007,1.097],.021,9)
      g.pipe(tin,[x,1.007,.912],[x-.059,1.008,.779],.006,7)
    }
  }
})
