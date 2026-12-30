import { metal } from '../../../port/metalwork'
import type { Coating } from '../../../vessel/geometry'
import { type Rig, ahead, bench, bronze, ebony, edge, ember, glass, gun,
  milk, nickel, oil, pair, pearl, seal, soot, steel, up, warm, zinc } from './kit'

const walnut=metal.grit(0x653f2d),steelBlue=metal.enamel(0x384858)
const suede=metal.cord(0x774132),gold=metal.cord(0xa37849),felt=metal.cord(0x302d31)
const red=metal.enamel(0x9a412d),linen=metal.grit(0xc9b087),black=metal.satin(0x282725)

// Ported near-field monitors are fixed to the stage ends. The driver's
// centre is recessed behind a pressed, spun aluminium surround.
function speaker(b:Rig,x:number,s:number){
  const {box,plate,at,t,rod,ice,dry,fine}=b
  const n=fine?23:11
  box(seal,x,1.309,.539,.303,.054,.311)
  plate(ice?steelBlue:dry?walnut:ebony,x,1.604,.532,.31,.566,.376,.016)
  plate(felt,x,1.61,.717,.291,.532,.031,.011)
  const a=at(x,1.536,.727)
  t.band(ice?edge:bronze,a,-.009,.026,.129,.103,0,n,ahead)
  t.turn(seal,a,[[0,.104],[.034,.113],[.039,.094],[.009,.036]],n,ahead)
  t.turn(ice?linen:steel,a,[[.032,.098],[.014,.051],[.001,0]],n,ahead)
  rod(gun,[x,1.536,.73],[x,1.536,.762],.036,13,.028)
  t.band(steel,at(x,1.769,.731),-.011,.022,.062,.032,0,fine?15:8,ahead)
  rod(nickel,[x,1.769,.722],[x,1.769,.76],.036,12,.019)
  box(soot,x,1.378,.737,.192,.031,.026)
  box(ember,x+.109*s,1.803,.733,.017,.011,.013)
  if(fine)for(const k of pair)b.bolt(x+.111*k,1.697,.7325,.007)
}

// Intentionally uneven level positions. The bypass jack and two fuses
// belong to the preamp. The upper deck has a pair of separate VU scales.
function stack(b:Rig,x:number,z:number,y:number){
  const {box,plate,rod,fine,t,at,ice,dry}=b
  const body=dry?walnut:ice?steel:ebony
  box(gun,x,y+.036,z,.954,.087,.397)
  for(const s of pair){
    const v=x+s*.458
    box(body,v,y+.191,z,.058,.366,.427)
    if(fine)box(zinc,v,y+.231,z+.213,.029,.159,.023)
  }
  box(black,x,y+.205,z,.838,.289,.39)
  plate(steel,x,y+.149,z+.196,.876,.119,.038,.011)
  plate(ice?steelBlue:oil,x,y+.29,z+.193,.873,.146,.043,.013)
  for(const s of pair){
    const u=x+s*.102
    box(soot,u,y+.289,z+.217,.182,.109,.019)
    box(ice?pearl:warm,u,y+.288,z+.225,.158,.087,.018)
    t.beam(gun,at(u,y+.25,z+.233),at(u+.036*s,y+.321,z+.234),.009,.011)
    rod(soot,[x+s*.334,y+.284,z+.208],[x+s*.334,y+.284,z+.239],.055,11)
    rod(nickel,[x+s*.334,y+.284,z+.232],[x+s*.334,y+.284,z+.258],.038,13)
    if(fine){
      const v=x+s*.256
      for(let j=-2;j<=2;j++)box(black,u+j*.028,y+.315,z+.236,.005,.017,.008)
      t.band(edge,at(v,y+.15,z+.216),-.011,.013,.027,.015,0,12,ahead)
    }
  }
  const n=fine?7:4
  for(let j=0;j<n;j++){
    const u=x+.361*((j+.5)/n-.5)
    box(gun,u,y+.146,z+.213,.011,.083,.014)
    box(j===n-1?red:edge,u,y+.134+(j*37%6)*.007,z+.225,.037,.022,.023)
  }
}

function reels(b:Rig,x:number,z:number){
  const {t,at,rod,box,plate,fine}=b
  for(const s of pair){
    const a=x+.26*s
    rod(nickel,[a,1.34,z+.08],[a,1.34,z+.209],.029,10)
    rod(steel,[a,1.34,z+.175],[a,1.34,z+.19],.043,12)
    t.beam(soot,at(x+s*.4,1.49,z+.089),at(a,1.343,z+.182),.013,.009)
    if(fine)rod(bronze,[x+s*.281,1.686,z+.123],[x+s*.281,1.686,z+.153],.027,9)
  }
  plate(black,x,1.31,z+.166,.199,.118,.068,.017)
  box(steel,x,1.323,z+.197,.11,.076,.037)
  if(fine){
    for(const s of pair)t.beam(soot,at(x+.254*s,1.311,z+.187),at(x+.064*s,1.317,z+.183),.012,.01)
    box(glass,x,1.317,z+.221,.061,.047,.018)
    box(ember,x+.076,1.339,z+.2,.018,.015,.012)
  }
  // Two brushed film cans on a lower shelf. The edge of the leader
  // is trapped beneath a paper label on the upper one.
  box(walnut,x,.291,z,1.218,.058,.278)
  const u=x-.168
  for(const s of pair){
    const y=.434+s*.072,v=u+.016*s
    rod(steel,[v,y-.061,z],[v,y+.059,z],.159,16)
    rod(s<0?zinc:edge,[v,y+.029,z],[v,y+.088,z],.166,18)
  }
  box(linen,u,.502,z+.16,.108,.046,.019)
  box(steel,x+.258,.374,z,.293,.143,.27)
  box(gun,x+.258,.427,z+.133,.134,.051,.029)
}

function seats(b:Rig,x:number,z:number,cloth:Coating){
  const {box,plate,rod,fine,t,at}=b
  const cover=b.dry?suede:cloth
  box(black,x,.086,z,1.791,.139,.348)
  box(ebony,x,.127,z+.17,1.766,.063,.051)
  for(const s of pair){
    const u=x+s*.362
    box(steel,u,.284,z-.012,.181,.341,.254)
    box(gun,u,.424,z,.602,.122,.443,.023)
    box(cover,u,.522,z-.037,.61,.137,.398,.043)
    plate(cover,u,.794,z+.168,.582,.701,.149,.069)
    plate(b.ice?steelBlue:walnut,u,.802,z+.242,.509,.537,.047,.031)
    box(steel,u,.884,z+.262,.398,.074,.032)
    box(s<0?gold:linen,u,.891,z+.276,.113,.042,.018)
    box(cover,u,1.117,z+.116,.49,.164,.219,.044)
    for(const k of pair){
      const v=u+k*.26
      box(gun,v,.659,z+.217,.049,.396,.108)
      rod(nickel,[v,.511,z+.238],[v,.511,z+.295],.039,11)
      if(fine){
        box(bronze,v,.733,z+.269,.026,.144,.013)
        b.bolt(v,.512,z+.295,.011)
      }
    }
    if(fine)box(ebony,u,.705,z+.269,.319,.124,.019)
  }
  for(let j=-1;j<=1;j++){
    const u=x+j*.727
    plate(steel,u,.409,z,.12,.58,.238,.017)
    box(ebony,u,.71,z-.009,.149,.081,.437,.019)
    t.band(nickel,at(u,.749,z-.127),-.013,.015,.057,.043,0,10,up)
    box(milk,u,.255,z+.116,.053,.014,.018)
  }
}

export function projection(b:Rig,x:number,width:number,z:number,u:number,benchX:number,cloth:Coating,gate=true){
  const {box,span,fine,p,ice,rod}=b
  seats(b,benchX,z,cloth)
  if(gate)reels(b,u,z)
  for(const s of pair){
    speaker(b,x+s*(width*.5+.109),s)
    const v=x+s*(width*.5+.327)
    box(gun,v,2.85,.394,.072,.078,.604)
    box(ice?zinc:bronze,v,2.886,.546,.131,.066,.437)
    if(fine)box(warm,v,2.853,.68,.094,.037,.123)
  }
  box(ebony,x,2.868,.721,width+.777,.084,.118)
  box(steel,x,2.903,.749,width+.608,.065,.103)
  box(ice?pearl:warm,x,2.832,.762,width+.202,.022,.037)
  // Longer bays have a listening console. In the short version the
  // preamp sits on the rear stage between the monitor pair.
  if(p.bays.length>2){
    const a=x+.097*p.hand,v=p.depth-.401
    bench(b,a,v,1.481,.647,.47,b.dry?walnut:gun)
    stack(b,a,v,.647)
    if(fine)box(steel,a,.533,v+.193,.626,.052,.036)
  }else stack(b,x+.319*p.hand,.508,1.296)
  const wing=(span-width)*.5-.857
  if(wing>.844){
    const a=x-p.hand*(span*.5-wing*.5)
    const w=wing-.25
    box(steel,a,1.28,.149,w,2.14,.114)
    for(let i=0;i<2;i++){
      const y=.817+i*.659
      box(ebony,a,y,.418,w-.025,.057,.551)
      const n=i?2:3
      const s=a+(i?.089:-.097)*w
      for(let j=0;j<n;j++){
        const q=s+.013*j,v=.462-.014*j
        rod(j===1?walnut:zinc,[q,y+.024+j*.103,v],[q,y+.139+j*.103,v],.196-.004*j,14)
      }
    }
    box(steel,a,2.309,.383,w-.052,.116,.57)
    box(ice?milk:warm,a,2.264,.486,w*.74,.037,.126)
  }
}
