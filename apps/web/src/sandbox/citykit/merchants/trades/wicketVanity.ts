import { formedTube, metal } from '../../../port/metalwork'
import { type Rig, bronze, ebony, edge, jade, nickel, pair, putty, steel, up } from './kit'
import { aluminium, amber, cream, marine, oxideRed, pool, resin } from './watchTask'

const reed=metal.ceramic(0x829a82),clay=metal.ceramic(0xc99166)
const brass=metal.enamel(0xbc8f56),silver=metal.satin(0xc6cebf)
const bright=metal.optic(0xffebcf),opal=metal.optic(0xc6dfd8)
const gum=metal.elastic(0x403735),ivory=metal.ceramic(0xe2d5b9)
const cool=metal.enamel(0x457277),hot=metal.enamel(0x9b5341)

// A thin safety backing and separate face leave room for demister
// contacts. These are silvered solids with polished edge stock,
// never a type 71 window looking through into the apartment behind.
function mirror(b:Rig,x:number){
  const {box,plate,ice,dry,fine,rod}=b
  const m=ice?putty:dry?brass:jade
  const glass=metal.glass(ice?0x9bb5bc:dry?0xbeb796:0x89a6a0)
  const y=dry?2.023:2.09,h=dry?1.011:1.192
  const cut=ice?.026:dry?.073:.013
  plate(ebony,x,y,.239,1.056,h+.076,.082,cut)
  plate(silver,x,y,.281,.979,h+.014,.053,cut)
  plate(glass,x,y,.308,.904,h-.046,.022,cut)
  for(const s of pair){
    const u=x+s*.506
    box(m,u,y,.29,.076,h+.036,.085)
    if(ice){
      // Frost has replaceable opal tubes in a sprung stainless shoe.
      rod(opal,[u,y-.467,.336],[u,y+.473,.336],.018,9)
      for(const k of pair)box(aluminium,u,y+k*.493,.329,.067,.067,.086)
    }else if(fine){
      box(dry?oxideRed:bronze,u,y,.333,.017,h-.217,.027)
      for(const k of pair)b.bolt(u,y+k*(h*.5-.056),.3325,.013)
    }
  }
  const cap=y+h*.5+.046
  box(resin,x,cap,.337,1.127,.124,.312)
  box(m,x,cap+.038,.459,1.159,.064,.128)
  box(ice?opal:bright,x,cap-.064,.43,.984,.026,.072)
  box(dry?brass:aluminium,x,cap-.03,.488,1.078,.069,.031)
  if(fine){
    // A confined edge reflection, hard clips and the heating contact.
    box(silver,x-.437,y,.319,.009,h-.24,.009)
    box(steel,x+.321,y-h*.5+.076,.323,.117,.048,.024)
    box(ice?amber:cream,x+.325,y-h*.5+.078,.336,.039,.013,.012)
    for(const s of pair)box(m,x+s*.313,y-h*.5+.011,.325,.063,.071,.043)
  }
}

function mixer(b:Rig,u:number){
  const {rod,box,at,t,ice,dry,fine}=b
  const tap=ice?nickel:dry?brass:bronze
  box(ice?marine:dry?resin:reed,u,1.319,.247,.723,.221,.118,.023)
  formedTube(t,tap,[at(u,1.341,.292),at(u,1.341,.531),at(u,1.258,.531)],.024,.042,fine?12:6)
  rod(steel,[u,1.341,.282],[u,1.341,.369],.042,10)
  rod(edge,[u,1.24,.531],[u,1.285,.531],.032,10)
  for(const j of pair){
    const q=u+j*.192
    rod(tap,[q,1.333,.291],[q,1.333,.391],.064,13,.052)
    rod(j<0?hot:cool,[q,1.333,.383],[q,1.333,.417],.041,12)
    rod(putty,[q,1.333,.395],[q+j*.091,1.384,.395],.014,7)
    if(fine){
      rod(tap,[q+j*.066,1.37,.395],[q+j*.107,1.392,.395],.025,8)
      rod(ivory,[q,1.333,.412],[q,1.333,.428],.018,8)
      b.bolt(u+j*.311,1.261,.306,.013)
    }
  }
}

// Two stations in one wet wall. The bright return at each end lights
// a basin and the mixer below it, without bleaching the silvered face.
export function vanity(b:Rig,x:number,w:number){
  const {box,rod,at,t,ice,dry,fine}=b
  const stone=ice?putty:dry?ivory:reed
  const step=w>4.26?w*.201:.629
  for(const s of pair){
    const u=x+step*s
    const first=t.pos.length/3
    mirror(b,u)
    mixer(b,u)
    const c=at(u,.916,.503),n=fine?24:13
    t.turn(stone,c,[[-.008,0],[-.008,.136],[.023,.167],[.158,.261],[.217,.266],
      [.224,.24],[.159,.234],[.051,.124],[.039,.059],[.039,0]],n,up)
    t.band(dry?marine:jade,c,.182,.207,.269,.254,0,n,up)
    rod(steel,[u,.941,.503],[u,.969,.503],.051,12)
    rod(gum,[u,.959,.503],[u,.978,.503],.037,12)
    if(fine){
      t.band(ice?nickel:bronze,c,.031,.053,.181,.163,0,20,up)
      // Hand-glazed ceramic splash border and a folded hand towel.
      for(let j=-3;j<=3;j++)
        box(j===0?ivory:dry?clay:j%2?reed:aluminium,u+j*.151,1.068,.219,.142,.212,.031)
      const side=u+s*.403
      box(ebony,side,.947,.521,.211,.063,.264,.01)
      box(stone,side,.993,.517,.179,.051,.231,.012)
      box(ivory,side,1.036,.532,.174,.048,.219,.012)
    }
    pool(b,first,u,dry?2.56:2.728,.542,1.045)
  }
}
