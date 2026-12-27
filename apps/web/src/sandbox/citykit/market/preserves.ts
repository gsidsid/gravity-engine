// Preserves and salt goods. The open pot shows the floating brine weight,
// the cured roots around its edge and a bowl being prepared for closing.
import { type V, type Coating, X, Z, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, upright, web } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, capHook, iron, label, latch, nickel, noise, scuffs } from './fabrication.ts'
import { cutout, harness, haze, linen, mesh, mill, oxide, patch, pewter, runoff, tar } from './salvage.ts'
import { dial } from './service.ts'
import { jobs, signCase, sill, workBar } from './trade.ts'
import { register } from './orders.ts'
import { arch } from './architecture.ts'
import { cheek } from './machinery.ts'
import { strand } from './tailor.ts'

const vinegar=metal.glass(0x514629),olive=metal.grit(0x6c643e),plum=metal.grit(0x69372e)
const earthen=metal.ceramic(0x77513b)
const tops=[aged(oxide,1.12),aged(haze,.744),aged(ash,.822)]

function jar(b:Bench,[x,y,z]:V,h:number,seed:number){
  const {g,n,fine}=b
  const c:V=[x,y,z],r=.077
  const index=Math.floor(noise(seed)*3)
  g.turn(aged(vinegar,.767+.429*noise(seed+.391)),c,[
    [0,0],[0,.063],[.013,r],[.78*h,r],[.857*h,.071],[.886*h,.058],[.934*h,.058],[.934*h,0],
  ],n,upright)
  g.band(tops[index],c,h*.892,h,.071,0,.004,n,upright)
  g.band(aged(linen,.791),c,h*.213,h*.571,.079,.073,0,n,upright)
  if(!fine)return
  g.box(linen,[x,y+h*.406,z+.073],[.102,h*.31,.023],.004)
  label(b,[x,y+h*.406,z+.0845],.088,h*.206,['R2','S3','A5'][index],linen,tar,true)
  g.band(aged(iron,.886),c,h*.873,h*.921,.072,.065,.002,n,upright)
}

function pot(b:Bench,c:V,r:number,h:number,finish:Coating){
  const {g,n,fine}=b,[x,y,z]=c
  g.turn(finish,c,[[0,0],[0,.694*r],[.077*h,.851*r],[.457*h,r],[.789*h,.941*r],[.866*h,.758*r],[.96*h,.771*r],[h,.839*r],[h,.742*r],[.92*h,.723*r],[.889*h,.646*r],[.742*h,.887*r],[.312*h,.791*r],[.132*h,0]],n*2,upright)
  g.band(aged(pewter,.771),c,h*.709,h*.77,.979*r,.89*r,.007,n*2,upright)
  g.band(vinegar,c,h*.746,h*.89,.707*r,0,0,n,upright)
  g.band(ash,c,h*.874,h*.947,.414*r,0,.011,n,upright)
  for(let j=0;j<9;j++){
    const a=j*tau/9
    const u=x+Math.sin(a)*.573*r,d=z+Math.cos(a)*.573*r
    g.pipe(j%2?olive:plum,[u,y+.861*h,d],[u+.017*Math.sin(a+1),y+h*(.943+.091*noise(j)),d],r*.109,8,r*.084)
  }
  if(fine){
    g.box(aged(ash,.767),[x,y+h*.476,z+.971*r],[r*1.123,h*.256,r*.209],.013)
    label(b,[x,y+h*.489,z+r*1.0755],r*.967,h*.187,'BRINE',linen,tar,true)
    for(const s of sides){
      b.tube(iron,[[x+s*r*.873,y+h*.639,z-.068],[x+s*r*1.166,y+h*.639,z-.068],[x+s*r*1.166,y+h*.639,z+.068],[x+s*r*.873,y+h*.639,z+.068]],.014,.031)
    }
  }
}

function cooper(b:Bench){
  const {g,m,n,fine,tube}=b
  // Two staved brine barrels carry a front rail. Loading stays open
  // between them. The working shelf is bolted to the inner hoops.
  g.box(mill,[0,.054,-.021],[3.116,.108,1.119],.023)
  for(const s of sides){
    const x=s*1.029,c:V=[x,.101,-.049]
    g.turn(aged(m.inlay,.546),c,[[0,0],[0,.299],[.397,.381],[.774,.327],[.774,0]],n*2,upright)
    const count=fine?19:10
    for(let j=0;j<count;j++)g.turn(aged(m.inlay,.641+.331*noise(x+j)),c,[[.019,.326],[.371,.394],[.761,.356]],2,upright,tau*j/count,tau*(j+.931)/count)
    for(const y of [.097,.349,.617])g.band(aged(iron,.771),c,y,y+.063,y>.6?.387:y<.2?.369:.407,y>.6?.322:.309,.006,n*2,upright)
    g.box(iron,[x,.526,.346],[.303,.187,.061],.012)
    label(b,[x,.526,.3765],.223,.094,s>0?'V2':'V1',linen,tar,true)
    g.box(ash,[x,.843,-.069],[.538,.129,.61],.009)
    tube(mill,[[x,.273,-.303],[x,1.901,-.349],[s*.851,1.963,-.321]],.04,.069)
  }
  const y=.991
  sill(b,[0,y,.001],3.268,1.087,aged(m.inlay,.692))
  g.box(aged(m.panel,.596),[0,.718,.412],[2.978,.329,.135],.017)
  signCase(b,[-.044,.712,.455],1.212,.226,'BRINE',mill,linen)
  pot(b,[-1.106,y,-.023],.387,.726,earthen)
  pot(b,[-.431,y,.176],.227,.369,aged(m.panel,.844))
  register(b,[1.094,y,.159],'6 25')
  for(let i=0;i<4;i++)for(let j=0;j<2;j++)jar(b,[-.053+i*.199,y,.132+.214*j],.187+.079*noise(i+j*.418),j+3*i)
  g.box(iron,[0,1.93,-.284],[2.421,.097,.277],.013)
  workBar(b,[-.04,1.763,-.165],1.323,.177)
  jobs(b,[.436,y,-.358],.829,['31','32','38'],.639)
  if(fine){
    g.box(aged(m.trim,.746),[-.56,1.972,-.235],[1.213,.083,.187],.011)
    harness(b,[-.872,1.918,-.312],[.969,1.908,-.343],.129,oxide,2,.012)
    g.box(mill,[.138,.283,-.218],[.571,.367,.455],.014)
    scuffs(b,[.672,.713,.4795],X,Z,.451,.036,63,nickel,11)
  }
}

function chill(b:Bench){
  const {g,m,fine}=b
  g.box(blueing,[0,.074,-.048],[2.876,.148,1.201],.028)
  g.box(aged(m.inlay,.789),[.447,.438,-.007],[1.946,.651,1.001],.044)
  for(const s of sides){
    const x=.416+s*.944
    cheek(b,aged(m.panel,.891),x,.209,[[.128,-.546],[.144,.514],[.581,.612],[1.189,-.071],[1.389,-.414],[1.276,-.587]])
    g.beam(iron,[x,.661,.541],[x,1.348,-.261],.083,.129,.013)
  }
  // Raked shelves support rows of jars, following the height and depth
  // of the gasket behind each removable display tray.
  for(let j=0;j<3;j++){
    const y=.709+.161*j,z=.368-.241*j
    g.box(ash,[.39,y,z],[1.807,.076,.244],.011)
    for(const s of sides)g.box(iron,[.39+s*.641,y-.231,z],[.066,.451,.137],.011)
    g.box(aged(nickel,.795),[.392,y+.037,z+.117],[1.773,.093,.044],.007)
    for(let i=-3;i<=3;i++)if(i!==j-1||j===1)jar(b,[.333+i*.207,y+.037,z],.19+.047*noise(i+j*.379),i+j*17)
    label(b,[.221+j*.247,y+.034,z+.139],.187,.067,'0'+(3-j),linen,tar,true)
  }
  g.box(aged(m.panel,.863),[-.986,.683,-.149],[.841,1.182,.916],.083)
  g.box(m.frame,[-.982,1.111,.039],[.903,.189,.858],.039)
  g.box(aged(m.inlay,.731),[-.971,1.581,-.313],[.789,.831,.443],.083)
  dial(b,[-.972,1.682,-.083],.207)
  cutout(b,[-.981,.576,.31],.613,.56,'ICE',aged(m.inlay,.833))
  register(b,[-.946,1.204,.238],'7 40')
  signCase(b,[.227,.388,.487],1.197,.238,'BRINE',blueing,m.signal)
  arch(b,iron,[[-1.202,1.067],[-1.074,1.591],[-.702,1.977]],-.451,.117,.104)
  if(fine){
    patch(b,[-1.4065,.612,-.106],[-1,0,0],.436,.549,ash)
    g.box(mill,[.228,.912,-.409],[1.754,.586,.209],.027)
    g.box(m.glow,[.241,1.174,-.306],[1.513,.026,.019])
    boltSet(b,[.398,.385,.4935],1.401,.402,.024)
    latch(b,[1.133,.403,.4935])
  }
}

function dry(b:Bench){
  const {g,m,fine,n,tube}=b
  g.box(aged(oxide,.741),[0,.071,-.054],[3.11,.142,1.034],.019)
  const y=.901
  for(const x of [-1.242,-.507,.341,1.218]){
    g.box(mill,[x,.499,-.142],[.093,.748,.624],.013)
    g.beam(iron,[x,.347,-.272],[x,.844,.407],.047,.091)
  }
  sill(b,[0,y,.017],2.993,1.073,aged(m.trim,.742))
  mesh(b,[0,.476,.312],Z,2.566,.642,.097,ash)
  for(const x of [-.803,.793])g.pipe(aged(m.panel,.587),[x,.137,-.019],[x,.689,-.019],.259,n)
  pot(b,[.712,y,.113],.283,.518,aged(m.panel,.821))
  pot(b,[1.246,y,.033],.183,.399,haze)
  register(b,[-1.046,y,.144],'4 10')
  for(let j=-2;j<=1;j++)jar(b,[.039+.17*j,y,.348],.186+.031*(j+2),j+31)
  for(const s of sides){
    const x=s*1.356
    tube(iron,[[x,.077,-.381],[x,2.021,-.427],[x,2.138,.407]],.033,.108)
    g.beam(mill,[x,2.043,-.437],[x,2.165,.477],.058,.074)
    g.beam(aged(m.trim,.874),[x,1.541,-.42],[x,2.113,.264],.047,.049)
    g.box(mill,[x,.987,-.377],[.118,.253,.114],.013)
  }
  for(let j=0;j<7;j++){
    const z=j*.136-.379
    web(b,j%3?aged(haze,.741):oxide,0,2.931,.017,[[2.053+.017*j,z-.066],[2.114+.017*j,z+.058]])
  }
  g.pipe(iron,[-1.369,1.958,-.39],[1.373,1.958,-.395],.037,11)
  for(const x of [-1.231,-.533])g.pipe(iron,[x,2.009,-.419],[x,2.063,.41],.021,8)
  signCase(b,[-.861,1.951,.417],.971,.192,'SALT',aged(m.inlay,.677),linen)
  for(let j=0;j<5;j++){
    const x=-.111+j*.261,h=.496-.079*noise(j)
    const line=Array.from({length:9},(_,k):V=>[x+.023*Math.sin(k*.684+j),1.974-h*k/8,-.381+.017*Math.cos(k)])
    strand(b,aged(linen,.647),line,.011,6)
    for(let i=1;i<8;i++){
      const c=line[i]
      g.band(i%3?aged(olive,.719+.274*noise(j+i*.73)):aged(plum,.777),c,-.021,.023,.06+.033*noise(.493*j+i),.007,.006,fine?9:6,upright)
    }
  }
  if(fine){
    g.box(iron,[.054,.542,.316],[.587,.219,.067],.011)
    capHook(b,[.054,.553,.3495],.369,.081)
    for(const s of sides)bolt(b,[.054+s*.249,.574,.3495],.028)
    g.box(aged(oxide,.812),[-.168,.943,-.118],[.731,.086,.339],.017)
    g.box(ash,[-.174,.976,-.114],[.667,.034,.286],.011)
    for(let i=0;i<5;i++)for(let j=0;j<2;j++){
      const u=-.417+i*.119,z=-.179+.119*j
      g.pipe(i%2?plum:olive,[u,.988,z],[u+.008*j,1.047,z],.052,9,.018)
    }
    g.beam(pewter,[.087,1.017,-.16],[.391,1.136,-.071],.018,.027)
    g.pipe(aged(m.trim,.821),[.278,1.085,-.108],[.44,1.154,-.057],.024,10)
    runoff(b,[.697,.855,.5655],Z,.396,.031,tar,41,16)
    label(b,[.667,.843,.5655],.373,.041,'07',linen,tar,true)
  }
}

export function brine(b:Bench){
  if(b.theme==='alpine')cooper(b)
  else if(b.theme==='ice')chill(b)
  else dry(b)
}
