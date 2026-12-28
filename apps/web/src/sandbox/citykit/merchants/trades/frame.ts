import { indoors } from '../shelter'
import { metal } from '../../../port/metalwork'
import {
  type Rig, chalk, ebony, edge, flax, flint, grout, gun, jade, linen, milk,
  nickel, oak, oil, oxide, pair, pearl, putty, seal, soot, steel, warm, zinc,
} from './kit'

// Tile grid stays inside the room, staggered plank ends in the softer
// trades. No skin under the sill or on the public pavement.
function floor(b:Rig){
  const {box,p,fine,dry}=b
  const {w,depth:d,use}=p
  const wood=use==='audio'||use==='cloth'||use==='press'
  const tile=wood?(use==='audio'?ebony:oak):use==='instrument'?flint:dry?oxide:steel
  box(fine?grout:tile,w*.5,.009,d*.49,w-.041,.018,.967*d)
  if(!fine)return
  const n=wood?6:4
  const pitch=(d-.124)/n
  for(let j=0;j<n;j++){
    const z=.061+pitch*(j+.5),interval=wood?2.317:d*.39
    const offset=wood?[0,.45,.79][j%3]:0
    const m=Math.ceil((w-.144)/interval)
    const span=(w-.144)/m
    for(let i=0;i<m+(offset?1:0);i++){
      const a=Math.max(0,i-offset),q=Math.min(m,i+1-offset)
      box(tile,.072+span*(a+q)*.5,.0188,z,(q-a)*span-.012,.009,pitch-.009)
    }
  }
}

// Heated mullions in Frost. Range has timber reveals under a zinc
// cap. The deep sand traps in Copper are removable from the street.
function casements(b:Rig){
  const {box,p,field,bead,wall,bolt,ice,dry,fine}=b
  const {depth:d,use,bays}=p
  const shoe=use==='florist'?jade:use==='instrument'?putty:use==='press'?oak:
    use==='audio'?ebony:use==='cloth'?flax:use==='repair'?steel:field
  const stile=ice?nickel:dry?steel:use==='press'||use==='cloth'?oak:bead
  const r=ice?.077:dry?.068:.055
  for(let i=0;i<=bays.length;i++){
    const x=i?bays[i-1].r:p.left
    const edge=i===0||i===bays.length
    const w=edge?.154:2*r
    box(edge?field:stile,x,1.636,d-.021,w,3.259,edge?.209:.156)
    if(fine){
      box(edge?bead:seal,x,1.632,d+(edge?.086:.055),w*.514,3.119,.033)
      if(ice||edge)for(const y of [.336,2.497])bolt(x,y,d+(edge?.1025:.0715))
    }
  }
  for(const [i,lite] of bays.entries()){
    const {l,r,sill:y,lintel:h}=lite
    const x=(l+r)*.5,w=r-l
    box(shoe,x,y*.5+.004,d-.072,w-.085,y-.003,.213)
    box(ice?steel:bead,x,y-.019,d+.013,w-.089,.062,.185)
    box(wall,x,(3.251+h)*.5,d-.076,w-.086,3.283-h,.199)
    box(stile,x,h+.026,d+.004,w-.084,.069,.139)
    if(y>.295){
      box(seal,x,.097,d+.034,w-.093,.146,.06)
      if(fine){
        box(ice?steel:wall,x,.181,d+.038,w-.115,.064,.044)
        const panel=w-.213
        box(ice?field:shoe,x,(y+.179)*.5,d+.046,panel,y-.257,.037)
        if(ice)for(let j=0;j<3;j++)box(seal,x,y-.099-.033*j,d+.063,panel*.736,.014,.011)
        if(dry){
          const n=Math.ceil(w/.58)
          for(let j=1;j<n;j++)box(oxide,l+w*j/n,y*.51+.067,d+.061,.024,y-.282,.022)
        }
      }
    }
    if(fine){
      box(seal,x,y+.008,d,w-.065,.029,.051)
      box(seal,x,h-.005,d,w-.067,.031,.049)
      for(const sign of pair)bolt(x+sign*(w*.5-.149),y-.018,d+.1055,.01)
    }
    if(ice&&h<2.94){
      box(zinc,x,h+.171,d+.031,w-.122,.167,.101)
      for(const v of fine?[-.041,0,.041]:[0])box(soot,x,h+.169+v,d+.082,w-.285,.019,.014)
      if(fine)box(pearl,x,h+.124,d-.169,w-.361,.046,.057)
    }else if(dry&&i!==p.scheme){
      // Short exterior visors, their returns fold down over the frames.
      box(i%2?field:steel,x,h+.084,d+.082,w-.08,.112,.334,.012)
      if(fine)box(edge,x,h+.065,d+.248,w-.272,.022,.013)
    }
  }
}

// Held-open leaves retract against a solid service pilaster. Keep a
// hand-width of clearance between every handle and adjacent frame.
function entrance(b:Rig){
  const {p,box,plate,rod,bolt,fine,field,wall,bead,letter,ice,dry}=b
  const {door:x,depth:d,entry,hand}=p
  const outside=x-hand*entry*.5
  const w=Math.abs(hand===1?outside:p.w-outside),u=outside-.5*w*hand
  box(wall,u,1.623,d-.17,w+.032,3.232,.408)
  box(field,u,1.546,d+.029,w-.031,2.957,.088)
  box(ice?nickel:steel,x,2.85,d-.097,entry+.141,.79,.323)
  box(soot,x,2.529,d+.053,entry-.044,.228,.097)
  box(ice?warm:milk,x,2.507,d+.105,entry*.706,.039,.019)
  box(grout,x,.023,d-.55,entry-.16,.022,.673)
  box(edge,x,.026,d-.056,entry-.097,.029,.378)
  if(fine){
    for(let j=0;j<8;j++)box(seal,x,.034,d-.853+.081*j,entry-.209,.009,.042)
    for (const s of pair)box(soot,x,.041,d-.044+s*.122,entry-.214,.009,.025)
    plate(gun,x,2.707,d+.081,.241,.102,.081,.031)
    box(letter,x,2.709,d+.124,.093,.021,.015)
  }
  for(const s of pair){
    const v=x+s*entry*.5
    box(s===-hand?field:steel,v,1.213,d-.158,.121,2.411,.141)
    box(bead,v,1.134,d-.238,.087,.994,.124)
    if(!fine)continue
    rod(ice?seal:bead,[v,.742,d-.361],[v,1.524,d-.361],.018)
    for(const y of [.791,1.482])rod(edge,[v,y,d-.365],[v,y,d-.284],.016)
  }
  const a=u+.097*hand
  plate(steel,a,1.281,d+.117,.219,.521,.113,.019)
  plate(soot,a,1.316,d+.173,.171,.349,.034,.017)
  box(letter,a,1.437,d+.189,.118,.018,.011)
  if(fine){
    box(metal.glass(0x1b3739),a,1.341,d+.191,.137,.114,.014)
    box(wall,a,1.116,d+.177,.156,.078,.044)
    bolt(a,1.052,d+.173,.008)
    if(dry)box(steel,a,1.55,d+.107,.284,.049,.199)
  }
}

function lining(b:Rig) {
  const {box,rod,fine,p,ice,dry,wall,field}=b
  const {depth:d,w,scheme,use}=p
  const liner=use==='instrument'?linen:use==='press'?oak:use==='cloth'?chalk:
    use==='florist'?jade:use==='audio'?oil:use==='grocer'?putty:steel
  const cap=ice?steel:dry?oxide:wall
  box(grout,w*.5,2.543,.027,w-.008,5.067,.104)
  box(liner,w*.5,1.592,.089,w-.063,3.131,.044)
  box(cap,w*.5,3.235,d*.5,w+.044,.151,d+.117)
  box(soot,w*.5,3.176,d+.029,w-.011,.085,.122)
  box(ice?flint:dry?oxide:gun,w*.5,4.054,.215,w-.083,1.879,.338)
  for(const v of [0,w]){
    box(cap,v,1.622,d*.491,.132,3.203,d*.974)
    box(field,v,3.97,.31,.146,1.588,.527)
    if(fine)box(wall,v,1.615,d*.467,.185,3.065,d*.906)
  }
  const x=p.door
  // Rear passage and toe plate. Align the threshold with the street
  // entrance on long shops. A pull and return hinge show true scale.
  box(soot,x,1.162,.134,1.337,2.291,.092)
  box(scheme===2?wall:cap,x,1.157,.186,1.223,2.199,.04)
  box(nickel,x,.182,.207,1.183,.252,.029)
  if(fine){
    const q=x+.458*p.hand
    rod(gun,[q,.916,.264],[q,1.307,.264],.018,9)
    for(const y of [.941,1.283])rod(steel,[q,y,.202],[q,y,.271],.015,8)
    for(const y of [.318,2.01])box(steel,x-.59*p.hand,y,.223,.047,.192,.041)
    box(soot,x,1.703,.219,.321,.414,.037)
    box(ice?pearl:warm,x,1.703,.237,.245,.323,.019)
    const panels=Math.floor(w/1.45)
    for(let i=1;i<panels;i++)box(grout,w*i/panels,1.639,.11,.019,3.009,.013)
  }
}

export function frame(b:Rig){
  indoors(b.g,()=>floor(b))
  lining(b)
  casements(b)
  entrance(b)
}
