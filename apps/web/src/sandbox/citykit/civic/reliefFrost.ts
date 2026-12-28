import { metal } from '../../port/metalwork'
import { type Shelter,alloy,bronze,green,hands,ivory,milk,steel,tar } from './reliefFrame.ts'

const shell=metal.ceramic(0xbcc9cd),returnAir=metal.enamel(0x37505b)
const lamp=metal.optic(0xffc38d),rim=metal.satin(0x516571)
const seal=metal.elastic(0x27333b)

// A thick insulated hood slopes up in two courses behind the sign.
// Both jambs return around the two rescue appliances. The central
// channel and the service door behind the phone stay completely open.
export function winter(a:Shelter){
  const {t,b,p,level,fine,cross,stud}=a
  b(shell,0,3.598,-.091,6.936,.437,2.842,.051)
  b(alloy,0,3.84,-.298,6.809,.106,2.323)
  b(ivory,0,3.978,-.329,6.737,.201,2.286,.046)
  b(green,0,4.087,-.815,6.409,.074,1.189)
  b(p.rib,0,4.192,-.793,6.31,.171,1.122,.028)

  for(const s of hands){
    const x=s*3.024
    // Kneeling-height impact guard, a warmed wall and a separate
    // removable filter pack above. The deep eave closes on both sides.
    b(returnAir,x,.164,-.356,.744,.328,2.287,.036)
    b(shell,x,1.809,-.362,.578,3.194,2.199,.042)
    b(seal,x,1.792,.723,.483,2.709,.144,.017)
    b(green,x,2.64,.79,.391,.642,.072,.024)
    b(p.trim,x,1.144,.788,.396,.202,.043,.013)
    b(steel,x,3.238,-.077,.868,.371,2.641,.029)
    b(rim,s*1.261,3.32,-.023,2.392,.21,1.882,.014)
    b(ivory,s*1.261,3.172,-.023,2.309,.129,1.796,.026)
    // One thermal radiator per usable service bay. The luminous
    // ceramic sits behind the grille, not on the bottom of its guard.
    b(tar,s*1.261,3.111,-.187,2.042,.064,.989,.017)
    b(lamp,s*1.261,3.078,-.187,1.878,.025,.762)
    b(returnAir,s*1.261,3.098,.596,1.996,.079,.259)
    b(milk,s*1.261,3.053,.596,1.791,.027,.146)
    if(!level)continue
    for(const k of hands){
      b(rim,x+k*.217,1.418,.796,.038,1.889,.064,.007)
      b(p.flank,x+k*.291,1.804,-.764,.039,2.911,.198)
      b(returnAir,x+k*.227,3.208,1.244,.086,.238,.064,.013)
      for(const y of [1.414,2.047])stud(x+k*.217,y,.828)
      stud(x+k*.207,3.652,1.33,.012)
    }
    for(let j=0;j<7;j++){
      const u=s*1.261+(j-3)*.296
      b(steel,u,3.071,-.187,.041,.053,.901,.004)
    }
    b(shell,x,1.761,.811,.341,.723,.059,.018)
    b(tar,x,1.753,.841,.282,.593,.031)
    for(let j=0;j<6;j++)b(rim,x,1.51+.09*j,.865,.248,.034,.068,.008)
    b(p.trim,x,.231,.792,.557,.081,.065)
    if(!fine)continue
    for(const k of hands){
      b(rim,s*1.261+k*.987,3.09,.585,.087,.137,.282,.015)
      b(tar,x+k*.139,2.621,.824,.016,.488,.043)
      stud(x+.153*k,1.144,.8095,.018)
      t.pipe(steel,[x+.321*k,.297,.593],[x+.321*k,.354,.593],.028,8)
    }
    b(bronze,x,2.741,.827,.131,.028,.019)
    for(let j=0;j<5;j++)b(rim,x,2.472+j*.043,.835,.143,.018,.024)
    for(let j=0;j<6;j++){
      const u=s*(.28+.373*j)
      b(rim,u,3.948,.816,.291,.077,.022)
      b(seal,u,3.952,.829,.217,.021,.014)
    }
  }
  b(returnAir,0,3.22,1.133,5.424,.345,.339,.026)
  b(p.flank,0,3.054,1.146,5.116,.082,.306)
  if(level){
    b(seal,0,3.021,1.133,4.884,.053,.191)
    for(let i=0;i<17;i++){
      b(steel,(i-8)*.283,2.999,1.133,.041,.037,.158)
    }
    for(const s of hands){
      b(p.trim,2.091*s,3.218,1.308,.549,.117,.038)
      for(const k of hands)stud(2.091*s+.228*k,3.218,1.327,.017)
    }
  }
  b(green,1.702,3.755,1.358,.901,.759,.217,.034)
  b(seal,1.702,3.755,1.478,.758,.64,.049)
  cross(1.702,3.755,1.51,.497)
  for(const s of hands){
    b(green,3.399*s,3.967,-.819,.198,.753,.836,.029)
    cross(3.504*s,3.967,-.819,.567,s)
    if(level){
      b(shell,3.39*s,4.384,-.819,.266,.092,.983,.017)
      b(p.trim,3.5*s,3.637,-.819,.023,.056,.527)
    }
  }
}
