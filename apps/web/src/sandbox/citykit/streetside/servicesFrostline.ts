import { formedTube, metal, press } from '../../port/metalwork'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { type Shop, bronze, chrome, ember, frame, gasket, hands, iron, pilot, zinc } from './servicesKit.ts'

const ice=metal.ceramic(0xb4c6ca),dust=metal.grit(0xcdd9db),wet=metal.satin(0x6b8289)
const rubber=metal.elastic(0x2d4147),brine=metal.carbon(0x5c676b)
const coil=metal.enamel(0x9e5335),powder=metal.grit(0xd4dbda)
const heat=metal.optic(0xc7824e),seal=metal.elastic(0x12191e)

// A wind-packed fillet anchored into its host at the toe, both ends
// and across the back edge. A broken crust exposes the wet substrate.
// Stop before the live element, the drain and the teeth of the roller.
function drift(a:Shop,cx:number,y:number,z:number,w:number,d:number,h:number,key:number){
  const {t}=a
  const rand=()=>{key=(Math.imul(1664525,key)+1013904223)>>>0;return key/4294967296}
  const n=Math.max(7,Math.ceil(12*w))
  let before:V[]=[]
  for(let i=0;i<=n;i++){
    const x=cx+w*(i/n-.5),raised=i>0&&i<n
    const peak=raised?h*(.43+rand()*.569):-.006
    const row:V[]=[
      [x,y-.009,z-d*(.764+.218*rand())],
      [x,y+peak*.52,z-d*(.522+.151*rand())],
      [x,y+peak,z-d*(.149+.236*rand())],
      [x,y+peak*(.24+.289*rand()),z-d*(.041+.09*rand())],
      [x,y-.012,z+d*.026*rand()],
    ]
    if(i)for(let j=0;j<4;j++){
      const m=j===3?ice:j===0?wet:rand()>.58?dust:powder
      t.face([before[j],row[j],row[j+1]],m,Y)
      t.face([before[j],row[j+1],before[j+1]],m,Y)
    }
    before=row
  }
}
function teeth(a:Shop,x:number,y:number,z:number,width:number,n:number){
  for(let i=0;i<n;i++){
    const q=x+width*((i+.5)/n-.5),r=.012+i%3*.004
    const length=.034+.069*(.5+.5*Math.sin(i*2.413+x*43.4))
    a.t.pipe(ice,[q,y+.012,z-.009],[q+.004,y-length,z+.006],r,6,.003)
  }
}

export function defrost(a:Shop){
  const {t,box,bolt}=a
  // The winter hood diverts condensate off the isolator. The upper
  // outlet behind the narrow cap stays clear at operating temperature.
  drift(a,-.407,2.6025,.548,1.337,.664,.116,38)
  drift(a,-.864,2.6025,-.307,.452,.298,.064,205)
  drift(a,.716,3.347,-.371,.563,.322,.031,72)
  teeth(a,-.887,2.533,.595,.357,6)
  teeth(a,.126,2.534,.594,.221,3)
  box(iron,.779,2.983,.384,.682,.06,.253)
  box(zinc,.775,2.964,.502,.721,.079,.048)
  for(const s of hands){
    const u=.775+s*.32
    box(frame,u,2.748,.429,.041,.468,.131)
    box(coil,u,2.717,.486,.026,.312,.044)
    bolt(u,2.914,.4945,.014)
    bolt(u,2.55,.4945,.013)
  }
  // The centre of the intake stays dry. Two unequal defrost loops
  // seal the outer frame at the service side and drain to the sill.
  const x=-.377
  for(const s of hands){
    box(iron,x+s*.583,.833,.618,.063,.433,.098)
    box(zinc,x+s*.584,.824,.667,.038,.379,.027)
    for(const y of [.686,.968])bolt(x+s*.584,y,.6805,.011)
  }
  box(blue,x,1.036,.653,1.223,.06,.154)
  box(iron,x,.603,.648,1.226,.057,.136)
  box(heat,x,1.006,.702,1.013,.026,.029)
  for(const side of hands){
    const u=x+side*.434
    formedTube(t,bronze,[[u,.645,.617],[u,.645,.712],[u,.983,.712],[u,.983,.618]],.015,.051,7)
    box(zinc,u,.632,.682,.058,.066,.111)
  }
  for(const y of [.730,.831,.932]){
    box(rubber,x,y,.651,.777,.032,.056)
    box(coil,x,y,.681,.691,.013,.017)
  }
  // Rime is limited to the exposed skid corners.
  drift(a,-1.033,.272,.705,.231,.122,.105,32)
  drift(a,1.102,.272,-.163,.14,.503,.068,661)
  drift(a,-.812,.272,-.657,.474,.119,.063,978)
  box(wet,.222,.221,.766,.193,.104,.041)
  t.pipe(iron,[.22,.216,.703],[.22,.216,.789],.041,10)
  t.pipe(zinc,[.22,.216,.747],[.22,.216,.794],.027,9)
}
const blue=metal.enamel(0x355266)

// Heated parcel tray. The shutter is rolled up to the lower rubber stop
// and the insulated drawer is closed. The roller bed is clear to the
// stop inside. Guides turn the first and last axle into the return.
export function transfer(a:Shop){
  const {box,t,bolt}=a
  drift(a,-.021,2.7785,.682,1.898,.916,.029,951)
  drift(a,-.278,2.7785,-.335,1.324,.362,.022,87)
  drift(a,.714,2.6985,.751,.475,.139,.047,817)
  drift(a,-.852,2.6985,.752,.273,.073,.059,551)
  teeth(a,-.882,2.536,.785,.273,4)
  teeth(a,.913,2.534,.786,.243,4)
  // The thin dark shadow at the back belongs to the interlock wall.
  const x=.338
  box(seal,x,1.281,.378,1.038,.412,.049)
  box(wet,x,1.104,.573,1.116,.084,.428)
  box(iron,x,1.118,.777,1.143,.064,.067)
  box(zinc,x,1.098,.805,1.087,.051,.037)
  box(blue,x,1.437,.554,1.087,.058,.268)
  box(gasket,x,1.42,.666,1.063,.047,.093)
  box(heat,x,1.405,.648,.803,.025,.059)
  for(const s of hands){
    const u=x+s*.502
    box(iron,u,1.243,.573,.089,.308,.421)
    box(anode,u,1.265,.778,.077,.304,.057)
    box(coil,u,1.26,.805,.046,.213,.018)
    box(zinc,x+s*.436,1.256,.498,.068,.347,.176)
    box(iron,x+s*.463,1.108,.704,.071,.103,.161)
    t.pipe(iron,[u,1.337,.794],[u,1.337,.829],.041,10)
    t.pipe(s===1?pilot:ember,[u,1.337,.813],[u,1.337,.837],.019,9)
    for(const y of [1.153,1.396])bolt(u,y,.8065,.013)
  }
  for(let j=0;j<5;j++){
    const z=.433+.076*j
    // Each roller crosses into both steel cheeks. The ends rotate in
    // recessed bearing shoulders. The middle strip is an elastomer belt.
    t.pipe(j%2?brine:zinc,[x-.477,1.129,z],[x+.477,1.129,z],.032,11)
    t.pipe(rubber,[x-.094,1.129,z],[x+.094,1.129,z],.034,11)
    for(const s of hands){
      const u=x+s*.408
      t.pipe(tin,[u-.018,1.129,z],[u+.018,1.129,z],.035,9)
    }
  }
  for(let j=0;j<4;j++)box(frame,x,1.19+.056*j,.407-(j%2)*.003,.676,.019,.029)
  // Warm melt from the lower drive drains via the open return.
  drift(a,-.656,.25,.683,.603,.123,.093,89)
  drift(a,.784,.25,.656,.426,.149,.076,778)
  box(iron,.173,.392,.649,.806,.121,.051)
  for(let i=0;i<8;i++)box(anode,-.171+i*.098,.389,.678,.057,.069,.026)
}
const anode=metal.satin(0x7b8787),tin=metal.satin(0xadb0aa)

// A flared inlet, thermal isolation band and a full-depth reveal into
// the pulper. The throat has open clearance between the sprung rollers.
export function receiver(a:Shop){
  const {t,box,bolt}=a
  const x=-.319,y=1.153
  box(iron,x,y,.627,.981,.347,.029)
  press(t,blue,[x,y,.638],[
    [-.039,.916,.339,.031],[.076,.949,.382,.061],[.13,1.002,.394,.062],
    [.168,1.006,.387,.063,anode],[.178,.976,.355,.051,chrome],
    [.178,.874,.294,.048,rubber],[.162,.847,.282,.041,seal],
    [.013,.821,.227,.031,iron],[-.023,.794,.221,.031,gasket],
  ],4)
  t.pipe(iron,[x-.435,y+.124,.741],[x+.435,y+.124,.741],.036,15)
  t.pipe(anode,[x-.431,y-.123,.742],[x+.431,y-.123,.742],.034,15)
  for(let j=-2;j<=2;j++){
    const q=x+j*.142
    t.pipe(rubber,[q-.041,y+.124,.741],[q+.041,y+.124,.741],.042,13)
    t.pipe(blue,[q-.063,y-.123,.742],[q+.063,y-.123,.742],.039,13)
  }
  for(const s of hands){
    const u=x+s*.463
    for(const v of [y-.079,y+.079])bolt(u,v,.816,.014)
    box(iron,u,y,.819,.049,.071,.039)
    box(s>0?ember:pilot,u,y,.838,.023,.044,.016)
  }
  box(coil,x,.904,.676,.677,.051,.064)
  box(heat,x,.916,.701,.603,.017,.028)
  // A cold annular ledge, warmer at the conditioner and steam line.
  cone(a)
  drift(a,.756,2.0545,.438,.561,.354,.087,852)
  drift(a,.905,.196,.642,.326,.541,.103,442)
  drift(a,-.724,.196,.605,.718,.461,.091,393)
  drift(a,-.591,.196,-.642,.643,.107,.089,5)
  teeth(a,.881,1.951,.459,.216,4)
  for(const s of hands){
    box(frame,.733+s*.246,.805,.408,.033,.589,.092)
    box(oxide,.733+s*.246,.786,.451,.014,.431,.027)
  }
  box(iron,.733,.48,.434,.511,.054,.179)
  box(chrome,.73,.459,.505,.527,.023,.045)
}
const oxide=metal.enamel(0x85503a)
function cone(a:Shop){
  const at=(angle:number,y:number,r:number):V=>[-.319+r*Math.cos(angle),y,-.099+r*Math.sin(angle)]
  let prev:V[]=[]
  for(let i=0;i<=23;i++){
    const angle=.342+i*.146
    const h=Math.min(1,i*.5,(23-i)*.5)*(.03+.033*(.5+.5*Math.sin(i*2.37)))
    const row=[at(angle,2.281,.463),at(angle,2.247+h*.52,.505+h*.17),
      at(angle,2.165+h,.591+h*.313),at(angle,2.119,.648),at(angle,2.081,.654)]
    if(i)for(let j=0;j<4;j++){
      const m:Coating=j===3?wet:j===2?ice:powder
      const out:V=[Math.cos(angle),.86,Math.sin(angle)]
      a.t.face([prev[j],row[j],prev[j+1]],m,out)
      a.t.face([prev[j+1],row[j],row[j+1]],m,out)
    }
    prev=row
  }
}

