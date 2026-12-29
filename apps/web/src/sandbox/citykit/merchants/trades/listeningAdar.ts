import { metal } from '../../../port/metalwork'
import {
  type Rig, ahead, bench, bronze, glass, gun, nickel, oak, pair, seal,
  soot, steel, warm,
} from './kit'
import { listeningPlan } from './listeningPlan'
import { biscuit, ivory, linenLamp, lit, saffron, smoke, track } from './listeningLight'

const cord=metal.elastic(0x231f20),lead=metal.cord(0x97472a),red=metal.enamel(0xad4123)
const slate=metal.enamel(0x41555c),sand=metal.grit(0xb2926d),fibre=metal.cord(0x4e4a39)
const phosphor=metal.optic(0x91cb84),ruby=metal.optic(0xe46431)

// A stripped touring driver held by the magnet on a bench stand. The
// gaps between the basket spokes are real, with the coil former visible
// through the cone removed for repair.
function basket(b:Rig,x:number){
  const {t,box,at,rod,fine}=b
  const y=1.49,n=fine?26:13
  box(smoke,x,.933,.433,.637,.122,.474,.019)
  box(red,x,1.213,.349,.201,.528,.17)
  box(saffron,x,1.322,.354,.23,.099,.224)
  rod(smoke,[x,y,.217],[x,y,.426],.162,17)
  rod(nickel,[x,y,.411],[x,y,.457],.176,17)
  rod(lead,[x,y,.446],[x,y,.593],.102,17)
  rod(gun,[x,y,.577],[x,y,.608],.079,14)
  const face=at(x,y,.628)
  t.band(steel,face,-.044,.024,.356,.303,0,n,ahead)
  t.band(oak,face,.017,.051,.347,.321,0,n,ahead)
  for(let j=0;j<7;j++){
    const a=j*Math.PI*2/7+.053,u=Math.cos(a),v=Math.sin(a)
    t.beam(ivory,at(x+.139*u,y+.139*v,.425),at(x+.321*u,y+.321*v,.622),.056,.029)
    if(fine)b.bolt(x+.331*u,y+.331*v,.679,.012)
  }
  if(fine){
    t.band(bronze,face,-.181,-.139,.151,.115,0,17,ahead)
    for(const e of pair)box(steel,x+e*.248,.987,.442,.067,.102,.282)
  }
}

function scope(b:Rig,x:number){
  const {p,box,plate,rod,fine}=b
  box(steel,x,.976,.427,.908,.196,.527)
  box(smoke,x,.99,.696,.867,.143,.059)
  for(const e of pair){
    const v=x+.331*e
    rod(nickel,[v,.993,.703],[v,.993,.756],.048,12)
    box(e>0?ruby:warm,x+.167*e,.986,.727,.049,.027,.013)
  }
  plate(slate,x,1.344,.399,.839,.561,.514,.055)
  plate(ivory,x,1.342,.656,.788,.49,.048,.023)
  const u=x-.094
  plate(gun,u,1.342,.682,.498,.404,.051,.037)
  plate(glass,u,1.349,.707,.436,.334,.023,.029)
  const n=fine?12:7
  const trace:[number,number,number,number,number][]=[]
  for(let j=0;j<=n;j++)trace.push([.392*(j/n-.5),.0045,.003,0,.087*Math.sin(2.28*Math.PI*j/n+p.scheme)])
  b.t.loft(phosphor,trace,b.at(u,1.335,.719))
  for(let j=0;j<3;j++){
    const y=1.248+.112*j
    rod(j===2?red:smoke,[x+.263,y,.668],[x+.263,y,.718],.043,10)
    if(fine)box(ivory,x+.254,y+.009,.718,.018,.037,.006)
  }
  box(ruby,x+.259,1.151,.683,.057,.024,.013)
  if(fine){
    for(const s of pair)box(steel,x+.396*s,1.336,.617,.053,.413,.061)
    box(gun,x,1.657,.395,.441,.037,.087)
    for(const s of pair)box(steel,x+.196*s,1.624,.4,.031,.094,.099)
  }
}

function repair(b:Rig,x:number,width:number){
  const {t,box,at,rod,fine}=b
  const first=t.pos.length/3
  bench(b,x,.461,width,.883,.667,sand)
  box(slate,x,1.546,.135,width-.057,1.713,.13)
  box(gun,x,2.173,.262,width-.163,.112,.232)
  box(oak,x,1.997,.231,width-.088,.07,.226)
  for(const s of pair){
    const a=x+s*(width*.5-.113)
    box(red,a,1.529,.215,.081,1.477,.135)
    box(steel,a,2.278,.617,.062,.072,1.026)
    if(fine)t.beam(steel,at(a,2.087,.258),at(a,2.265,.906),.039,.034)
    box(smoke,a,1.624,.304,.125,.374,.061)
    rod(saffron,[a,1.718,.324],[a,1.718,.384],.032,9)
  }
  basket(b,x+.472)
  scope(b,x-.526)
  rod(cord,[x-.196,.993,.741],[x-.055,.899,.71],.009,6)
  rod(cord,[x-.055,.899,.71],[x+.471,.905,.65],.009,6)
  box(gun,x,2.248,1.076,width-.044,.118,.207)
  box(saffron,x,2.259,1.176,width+.018,.101,.057)
  box(linenLamp,x,2.183,1.086,width-.211,.026,.113)
  lit(b,first,x,2.171,1.139,width-.191)
}

// Coiled stage cables hang by short webbing straps. Their two distinct
// connector shells dangle below an open centre, away from the mic boom.
function cables(b:Rig,x:number,y:number,r:number,dyed:boolean){
  const {rod,at,t,fine,box}=b
  const a=at(x,y,.427),n=fine?23:12
  const jacket=dyed?lead:cord
  rod(steel,[x,y+r,.19],[x,y+r,.569],.024,9)
  box(dyed?steel:saffron,x,y+r,.453,.084,.144,.142)
  t.band(jacket,a,-.061,.065,r+.04,r-.048,0,n,ahead)
  if(fine){
    t.band(jacket,a,-.046,.074,r+.021,r+.009,0,n,ahead)
    t.band(jacket,a,.059,.076,r-.011,r-.026,0,n,ahead)
  }
  for(const s of pair){
    const u=x+s*(r-.034),v=y-.342+.061*s
    rod(jacket,[u,y-.081,.475],[u+s*.041,v,.482],.012,7)
    const a=u+s*.041
    rod(dyed?smoke:red,[a,v+.014,.482],[a,v-.083,.482],.023,9,.033)
    rod(nickel,[a,v-.074,.482],[a,v-.108,.482],.023,8)
  }
}

function mic(b:Rig,x:number,z:number){
  const {t,at,rod,fine}=b
  rod(gun,[x,.013,z],[x,.065,z],.174,15,.141)
  rod(steel,[x,.04,z],[x,1.294,z],.023,10)
  rod(saffron,[x,.667,z],[x,.79,z],.032,10)
  rod(smoke,[x,1.213,z-.061],[x,1.213,z+.067],.061,12)
  t.beam(nickel,at(x-.46,1.53,z),at(x+.213,1.066,z),.029,.029)
  rod(steel,[x+.147,1.109,z],[x+.24,1.047,z],.051,10)
  rod(gun,[x-.599,1.466,z],[x-.345,1.586,z],.037,12)
  rod(smoke,[x-.655,1.44,z],[x-.557,1.487,z],.068,14,.061)
  if(fine){
    rod(saffron,[x-.566,1.483,z],[x-.543,1.493,z],.051,13)
    rod(cord,[x-.361,1.582,z],[x-.165,1.306,z],.007,7)
    rod(cord,[x-.165,1.306,z],[x,.681,z],.007,7)
  }
}

// Flight cases use a continuous metal angle on the timber shell and a
// recessed butterfly latch. One lid is lifted to expose the folding desk.
function casework(b:Rig,x:number,z:number,open:boolean){
  const {box,t,at,rod,fine}=b,w=open?1.302:1.047
  box(open?slate:red,x,.485,z,w,.631,.443)
  for(const s of pair){
    const a=x+s*(w*.5-.099)
    rod(soot,[a,.095,z+.129],[a,.095,z+.209],.081,12)
    box(steel,a,.15,z+.167,.101,.106,.114)
    box(nickel,x+s*(w*.5-.013),.472,z,.053,.612,.474)
    box(gun,x,.46+s*.257,z+.22,w+.035,.046,.052)
    const u=x+s*w*.285
    box(steel,u,.69,z+.212,.139,.179,.065)
    box(smoke,u,.697,z+.248,.103,.116,.017)
    box(nickel,u,.712,z+.258,.039,.076,.015)
    box(steel,a,.156,z-.148,.085,.24,.093)
    rod(seal,[a,.096,z-.17],[a,.096,z-.108],.082,12)
    if(fine)b.bolt(u,.622,z+.243,.009)
  }
  box(steel,x,.547,z+.223,.292,.142,.065)
  box(gun,x,.548,z+.254,.235,.112,.033)
  box(nickel,x,.569,z+.271,.176,.031,.023)
  box(nickel,x,.813,z,w+.043,.049,.469)
  if(!open){
    box(smoke,x,.862,z,w+.004,.077,.421)
    box(biscuit,x-.175,.364,z+.222,.331,.119,.012)
    if(fine)for(let i=0;i<3;i++)box(steel,x-.192,.39-.023*i,z+.229,.177+.032*i,.008,.005)
    return
  }
  box(steel,x,1.121,z-.187,w+.012,.612,.107)
  box(fibre,x,1.123,z-.134,w-.091,.548,.058)
  for(const s of pair)t.beam(nickel,at(x+s*.562,.86,z+.129),at(x+s*.562,1.183,z-.148),.026,.031)
  box(smoke,x,.891,z+.061,w-.087,.137,.332)
  box(red,x+.426,.928,z+.191,.231,.108,.082)
  for(let i=0;i<(fine?8:4);i++){
    const a=x-.481+i*(fine?.094:.187)
    box(steel,a,1.026,z-.097,.066,.211,.039)
    box(i===1?red:ivory,a,.991+.031*(i%4),z-.069,.047,.036,.043)
  }
  if(fine)for(let j=0;j<4;j++)rod(j===2?ruby:nickel,
    [x+.302+j*.069,1.112,z-.117],[x+.302+j*.069,1.112,z-.06],.025,9)
}

export function adar(b:Rig){
  const {t,box,p}=b
  const {near,far,bench:w,bay,h}=listeningPlan(p)
  repair(b,far,w)
  const k=t.pos.length/3
  box(sand,near,1.503,.145,bay-.319,1.708,.116)
  box(gun,near,2.104,.208,bay-.252,.113,.148)
  cables(b,near-.479,1.743,.292,false)
  cables(b,near+.287,1.614,.195,true)
  mic(b,near+.864,.553)
  track(b,k,near,2.415,1.027,bay-.41)
  const z=p.depth-.491,first=t.pos.length/3
  casework(b,near-.293*h,z,true)
  casework(b,far+.213*h,z,false)
  track(b,first,b.mid,2.472,z+.213,b.span-.717)
}
