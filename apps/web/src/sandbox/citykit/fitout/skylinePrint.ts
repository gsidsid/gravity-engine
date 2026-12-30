import type { Works } from '../../port/kit'
import type { Site } from '../../urban/fronts/site'
import { type V, type Coating, type Axes, Y, X, cross } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Merchant, merchant } from '../merchants/shops'
import { signature } from '../merchants/lettering'
import { iron, brass, nickel, steel } from './supportsKit'
import {
  black, boot, carmine, copper, enamel, flex, ice, oxide, pale, rose, scarlet, warm,
} from './skylineRig'

const vermilion=metal.optic(0xfe7545),amber=metal.optic(0xffae4d)
const snow=metal.optic(0xe6f2e5),sea=metal.optic(0x62c2c2)
const ember=metal.enamel(0xc54f29),blue=metal.satin(0x346878),ink=metal.carbon(0x141923)
const haze=metal.enamel(0x4e7984)
type Point=[number,number]

// Each colour is a die-cut piece of the print, back through the plate
// with its own blackened return. The raised enamel casts a shallow
// shadow at the edge. Give the whole lid a single normal and no seams.
function screen(g:Works,c:V,n:V,fine:boolean) {
  const t=g.g,r=cross(Y,n),basis:Axes=[n,r,Y]
  const at=(u:number,v:number,q=0):V=>[c[0]+r[0]*u+n[0]*q,c[1]+v,c[2]+r[2]*u+n[2]*q]
  const z=(i:number)=>.0041+i*.00218
  const plate=(m:Coating,i:number,...p:Point[])=>{
    const area=p.reduce((a,[x,y],j)=>a+x*p[(j+1)%p.length][1]-y*p[(j+1)%p.length][0],0)
    if(area<0)p.reverse()
    const top=p.map(([x,y])=>at(x,y,z(i)))
    const low=p.map(([x,y])=>at(x,y,-.004))
    t.face(top,m,n,top.map(()=>n))
    for(let j=0;j<p.length;j++){
      const k=(j+1)%p.length,a=p[j],b=p[k],u=b[1]-a[1]
      t.face([low[j],low[k],top[k],top[j]],ink,[u*r[0],a[0]-b[0],u*r[2]])
    }
  }
  const oval=(m:Coating,i:number,x:number,y:number,w:number,h:number,count=fine?24:14)=>{
    const path=Array.from({length:count},(_,j):Point=>{
      const a=j*Math.PI*2/count
      return [x+w*Math.cos(a),y+h*Math.sin(a)]
    })
    plate(m,i,...path)
  }
  const stroke=(m:Coating,i:number,l:number,r:number,y:number,d:number,t:number)=>
    plate(m,i,[l,y],[r,d],[r,d+t],[l,y+t])
  return {g,t,n,at,basis,z,plate,oval,stroke,fine}
}

type Poster=ReturnType<typeof screen>

// Sund • The sounding station. Cut the lee slopes out of the aurora,
// then turn a single dish towards it. The stays meet at the feed horn.
function sund(p:Poster) {
  const {fine,plate,stroke,oval}=p
  const night=metal.enamel(0x182736),veil=metal.enamel(0x346b75)
  const dusk=metal.optic(0x6298b2),blush=metal.optic(0xfa91a1)
  plate(night,0,[-1.348,-.529],[1.33,-.537],[1.339,.678],[-1.342,.693])
  plate(veil,1,[-.438,.082],[.336,.72],[.59,.697],[.035,-.106])
  plate(sea,2,[-.33,.149],[.366,.687],[.457,.695],[-.012,.094])
  plate(blue,3,[-.105,.075],[.571,.675],[1.332,.301],[.558,-.081])
  stroke(dusk,4,-.086,.566,.086,.582,.05)
  stroke(dusk,4,.574,1.312,.571,.253,.048)
  plate(ice,5,[.02,.183],[.546,.566],[.427,.433])
  if(fine){
    stroke(ice,3,-.221,.054,.341,.631,.011)
    stroke(sea,5,.605,.984,.498,.286,.018)
    stroke(haze,5,.551,.854,.456,.238,.024)
    stroke(blush,2,-1.302,-1.229,.215,.214,.018)
    stroke(sea,2,-1.183,-.876,.217,.222,.015)
  }
  // Polar star with four unequal points above the second ridge.
  plate(pale,6,[1.048,.388],[1.031,.541],[1.056,.666],[1.076,.538])
  plate(snow,5,[.947,.527],[1.046,.552],[1.159,.541],[1.049,.515])
  plate(haze,6,[-1.295,-.271],[-.343,.122],[.586,-.213])
  plate(blue,7,[-.562,-.245],[.589,.306],[1.322,-.088],[1.338,-.342])
  plate(snow,8,[-.255,-.109],[.587,.31],[.404,.106])
  plate(steel,8,[.606,.289],[.963,.088],[.908,.026])
  plate(ink,9,[.053,-.31],[.397,.062],[1.302,-.153],[1.274,-.464])
  plate(ice,9.5,[-1.315,-.495],[.222,-.32],[1.24,-.491],[.313,-.586])
  plate(veil,11,[-1.046,-.531],[-.687,-.422],[.956,-.456],[.309,-.558])
  // Warm service cabin with the wind mast and a yellow sock.
  plate(ink,10,[-.548,-.427],[-.477,-.24],[.059,-.193],[.193,-.403])
  stroke(oxide,11,-.473,.109,-.387,-.356,.12)
  stroke(warm,12,-.399,.058,-.332,-.31,.047)
  stroke(steel,12,-.056,-.038,-.242,-.237,.411)
  stroke(blush,13,-.044,.173,.144,.096,.041)
  if(fine){
    stroke(black,13,-.222,-.197,-.366,-.372,.12)
    stroke(black,13,-.115,-.093,-.364,-.369,.118)
    stroke(steel,11,.693,1.013,-.192,-.152,.024)
  }
  // The parabolic back and tilted ellipse share a centre and an optical
  // axis. Keep the publisher's line clear above the top edge of the rim.
  const pt=(u:number,v:number):Point=>[-.813+.854*u+.52*v,-.087-.52*u+.854*v]
  const dish=(ink:Coating,layer:number,...q:Point[])=>plate(ink,layer,...q.map(([u,v])=>pt(u,v)))
  const rim=(ink:Coating,layer:number,u:number,v:number)=>{
    const count=fine?20:12
    dish(ink,layer,...Array.from({length:count},(_,j):Point=>{
      const t=2*Math.PI*j/count
      return [u*Math.cos(t),v*Math.sin(t)]
    }))
  }
  plate(ink,12,[-1.176,-.477],[-1.027,-.217],[-.938,-.203],[-.844,-.459])
  plate(nickel,13,[-1.129,-.462],[-1.042,-.341],[-1.018,-.453])
  stroke(ember,14,-1.192,-.802,-.511,-.478,.048)
  dish(steel,13,[-.474,.013],[-.335,-.133],[-.107,-.218],[.149,-.211],[.331,-.121],[.469,.013])
  dish(snow,14,[-.467,.002],[-.338,-.122],[-.179,-.177],[-.223,-.024])
  rim(ice,15,.477,.106)
  rim(night,16,.419,.069)
  dish(nickel,17,[-.361,-.009],[-.003,.324],[.009,.289],[-.303,-.032])
  dish(snow,17,[.034,.28],[.056,.3],[.354,.017],[.288,.009])
  dish(pale,18,[-.027,-.041],[.017,-.048],[.04,.296],[.001,.326])
  dish(blush,19,[-.05,.279],[.072,.27],[.079,.34],[-.043,.35])
  if(fine){
    oval(amber,15,-.965,-.34,.041,.041,9)
    stroke(ice,14,-1.282,-1.179,-.554,-.537,.016)
    stroke(pale,12,-.421,.112,-.512,-.48,.011)
  }
}

// Sola • Shipyard dispatch. The winch under the crane lowers a
// cryogenic vessel into the two bolsters of a multi-axle transporter.
// Behind them the tower and gantry read against a burnished sky.
function sola(p:Poster) {
  const {plate,oval,stroke,fine}=p
  const charcoal=metal.enamel(0x241d2b),rust=metal.enamel(0x9e3822)
  const orange=metal.optic(0xfa833c),paper=metal.optic(0xffdc9b)
  plate(charcoal,0,[-1.337,-.603],[1.346,-.588],[1.339,.696],[-1.338,.689])
  plate(rust,1,[-1.237,-.21],[.083,.426],[1.314,.663],[1.302,-.47])
  plate(ember,2,[-1.316,-.356],[.401,.349],[1.267,.477],[1.304,-.387])
  plate(orange,3,[-1.277,-.391],[.694,.164],[1.26,.199],[1.244,-.407])
  // An upright on pad and a ladder of short gantry bridges.
  plate(charcoal,4,[.665,-.347],[.703,.435],[.805,.437],[.878,-.334])
  plate(paper,5,[.723,-.138],[.735,.429],[.757,.423],[.761,-.166])
  plate(snow,5,[.919,-.302],[.946,.293],[.998,.554],[1.058,.315],[1.087,-.267])
  plate(blue,6,[1.011,-.26],[1.015,.481],[1.054,.315],[1.089,-.29])
  plate(ink,7,[.89,-.277],[.93,.109],[1.071,.099],[1.136,-.251])
  stroke(iron,7,.773,.982,.272,.246,.048)
  if(fine){
    stroke(warm,7,.649,.835,.432,.438,.026)
    stroke(iron,6,.702,.716,.413,.414,.174)
    stroke(ink,8,.839,1.095,.017,.033,.033)
    stroke(black,8,.773,1.036,.173,.163,.029)
    stroke(warm,4,-1.251,-1.039,.211,.214,.026)
    stroke(orange,4,-1.256,-.595,.168,.173,.019)
  }
  // Resolve the truss at the operator's end only. The wire rope
  // returns to the second sheave out beyond the runner.
  plate(ink,6,[.135,-.35],[.262,.548],[.43,.561],[.489,-.341])
  plate(ember,7,[.184,-.123],[.322,.415],[.359,.422],[.305,-.193])
  plate(iron,8,[-.28,.26],[.285,.598],[.56,.579],[-.174,.253])
  stroke(vermilion,9,-.263,.309,.285,.612,.026)
  stroke(steel,9,.311,.59,.607,.578,.025)
  stroke(warm,7,-.264,-.237,.115,.118,.159)
  stroke(ink,8,-.177,-.159,.085,.087,.165)
  plate(black,9,[-.324,.155],[-.203,.159],[-.138,.095],[-.24,.056])
  if(fine){
    stroke(copper,9,.253,.403,.091,.23,.038)
    stroke(copper,9,.25,.387,.277,.403,.032)
    oval(scarlet,10,.288,.66,.032,.025,8)
    stroke(ice,5,-.071,.225,.467,.644,.016)
  }
  // Flatten the apron under all six wheelsets and leave a slash of
  // sunlight visible under the belly between the separated bogies.
  plate(ink,10,[-1.322,-.593],[-1.307,-.484],[1.321,-.185],[1.312,-.595])
  stroke(pale,11,.152,1.254,-.479,-.237,.041)
  stroke(oxide,11,-1.31,.006,-.583,-.496,.049)
  plate(steel,11,[-.928,-.306],[.184,-.18],[.297,-.214],[-.892,-.369])
  plate(ink,12,[-1.267,-.405],[-1.145,-.12],[-.853,-.078],[-.826,-.383])
  plate(orange,13,[-1.248,-.339],[-1.129,-.108],[-.872,-.063],[-.897,-.293])
  plate(ink,14,[-1.192,-.221],[-1.108,-.122],[-.913,-.089],[-.911,-.178])
  stroke(ice,15,-1.146,-1.003,-.194,-.161,.037)
  stroke(snow,14,-1.215,-1.071,-.303,-.289,.028)
  stroke(amber,14,-.861,.218,-.315,-.213,.039)
  // A cold blue tank, detached from the bed by the lifting slings.
  plate(blue,12,[-.809,-.231],[-.779,.021],[-.054,.107],[.012,-.123])
  oval(sea,13,-.769,-.103,.095,.137,fine?16:9)
  oval(ink,14,-.777,-.103,.056,.099,10)
  plate(snow,13,[-.661,-.08],[-.647,.028],[-.046,.102],[-.021,.008])
  stroke(steel,14,-.636,-.138,-.171,-.11,.044)
  plate(oxide,15,[-.631,-.206],[-.589,.061],[-.539,.053],[-.572,-.191])
  plate(carmine,15,[-.243,-.173],[-.269,.085],[-.214,.093],[-.19,-.15])
  stroke(black,16,-.612,-.272,.039,.143,.022)
  stroke(ink,16,-.203,-.029,.115,.071,.018)
  for(const u of [-1.142,-.94,-.661,-.455,-.127,.071]){
    const v=-.441+(u+1.142)*.108
    oval(ink,17,u,v,.087,.089,fine?12:8)
    oval(u<-.8?amber:steel,18,u,v,.041,.044,8)
  }
}

// Programme covers share the measured publisher lockup on the inboard
// edge of the case. Keep the story's subject below it and in view of
// pedestrians approaching from beyond the support column.
export function programme(b:Site,x:number,y:number,z:number) {
  const sheet=screen(b.g,[x-.148,y,z],[-1,0,0],b.fine)
  const {plate,oval,stroke,at,n}=sheet
  const [name,stock]=b.plan.street[1]
  const owner=merchant(b.ice?'ice':b.dry?'badlands':'alpine',name,stock)
  if(b.ice||b.dry){
    if(b.ice)sund(sheet)
    else sola(sheet)
    signature(b.g,owner,at(-.724,.472,.032),1.073,.407,.044,0,'name',n,snow)
    return
  }
  const sky=vermilion,stripe=amber
  // Cut over the dawn disc with a distant ridge and two silhouettes
  // of the lift towers. The small left slit is the publisher's key.
  oval(sky,1,.237,.149,.532,.532,b.fine?32:16)
  plate(haze,2,[-1.267,-.063],[-.121,.226],[.772,-.095])
  plate(blue,3,[-.453,-.204],[.823,.371],[1.364,.177],[1.368,-.284])
  plate(ink,4,[.412,.032],[.623,.058],[.637,.342],[.449,.315])
  plate(ink,4,[.764,.051],[.914,.104],[.917,.496],[.796,.471])
  plate(ink,4,[1.088,.012],[1.145,.137],[1.169,.324],[1.09,.316])
  stroke(sky,5,-1.344,-1.311,.346,.348,.334)
  if(b.fine){
    stroke(pale,6,-1.225,-.488,.221,.257,.014)
    stroke(snow,6,.795,.94,.46,.487,.021)
    stroke(rose,6,1.141,1.337,.515,.55,.019)
    stroke(ink,5,.615,1.122,.29,.361,.028)
    stroke(amber,6,.471,.611,.272,.299,.018)
    stroke(steel,6,.824,.833,.503,.5,.215)
    stroke(snow,7,.812,.852,.696,.696,.023)
    stroke(ink,5,.532,.582,.317,.323,.136)
    stroke(ice,6,-1.203,-.85,.176,.194,.012)
  }
  // Elevated line in foreshortening. The light nose, windscreen and
  // roof edge remain large independent shapes, even one block away.
  plate(ink,7,[-1.296,-.586],[-.638,-.187],[1.319,.141],[.289,-.595])
  plate(steel,8,[-1.204,-.594],[-.838,-.468],[-.513,-.486],[-.891,-.589])
  plate(stripe,8,[-.483,-.584],[1.339,.076],[1.312,.043],[-.246,-.581])
  plate(ink,9,[-.694,-.492],[-.507,.085],[1.288,.222],[1.307,.093])
  plate(steel,10,[-.508,.062],[-.32,.142],[1.303,.242],[1.284,.213])
  plate(stripe,10,[-.533,-.349],[-.522,-.248],[1.301,.146],[1.289,.121])
  plate(haze,11,[-.452,-.065],[-.411,.04],[1.253,.201],[1.262,.172])
  plate(snow,11,[-1.226,-.325],[-1.006,.061],[-.57,.144],[-.423,.076],[-.658,-.379])
  plate(ink,12,[-1.131,-.151],[-.972,.035],[-.504,.084],[-.601,-.157])
  plate(blue,13,[-1.046,-.119],[-.931,.018],[-.764,.041],[-.867,-.126])
  plate(carmine,12,[-1.232,-.311],[-.621,-.327],[-.604,-.411],[-.819,-.531],[-1.154,-.447])
  plate(stripe,14,[-1.153,-.233],[-.598,-.224],[-.632,-.309],[-1.209,-.298])
  stroke(ink,15,-1.173,-.647,-.28,-.287,.049)
  for(const u of [-1.083,-.728])oval(snow,16,u,-.258,.047,.034,8)
  if(b.fine){
    for(const t of [0,.331,.615,.842,1.029,1.181,1.303,1.407]){
      const u=-.381+t,h=.079-.04*t
      stroke(warm,13,u,u+.112-.056*t,-.137+.207*t,-.114+.194*t,h)
    }
    plate(iron,14,[-.928,-.136],[-.803,.062],[-.776,.069],[-.899,-.133])
    stroke(pale,15,-.969,-.863,-.422,-.426,.019)
    stroke(ice,13,-.49,1.214,-.423,.079,.018)
  }
  signature(b.g,owner,at(-.724,.472,.032),1.073,.407,.044,0,'name',n,snow,sky)
}

// A large-scale section of the forge's paired ball race. The interrupted
// cage leaves the last few pockets open. Outer and inner shoulders catch
// separate highlights, ahead of the enamel cut line and dark bore.
export function bearing(g:Works,owner:Merchant,x:number,y:number,z:number,fine:boolean){
  const {t,plate,at,basis,n,stroke}=screen(g,[x+.2345,y,z+.064],X,fine)
  const key=owner.theme==='ice'?ice:owner.theme==='badlands'?amber:vermilion
  const axle=-1.016
  const core=at(axle,.012)
  stroke(oxide,1,-1.761,.351,-.591,.65,.056)
  plate(key,2,[-1.686,-.679],[-1.528,-.684],[.41,.589],[.332,.652])
  // The sectional key runs under the maker's mark. The dark red block
  // carries the polished lower edge and the three bearing cap notches.
  plate(carmine,0,[.041,-.568],[1.71,-.594],[1.727,-.292],[.286,-.369])
  stroke(key,1,.219,1.632,-.444,-.361,.04)
  stroke(copper,2,.247,1.071,-.533,-.484,.033)
  t.band(iron,core,-.008,.017,.686,.189,0,fine?30:16,basis)
  t.band(key,core,.011,.027,.663,.619,0,fine?32:18,basis)
  t.band(steel,core,.012,.083,.593,.511,fine?.014:0,fine?28:16,basis)
  t.band(brass,core,.008,.061,.329,.223,fine?.012:0,fine?24:16,basis)
  t.band(pale,core,.053,.068,.292,.263,0,fine?24:14,basis)
  const count=fine?14:12
  for(let i=0;i<count-2;i++) {
    const angle=(i+.456)*2*Math.PI/count
    const u=axle+.421*Math.cos(angle),v=.012+.421*Math.sin(angle)
    const centre=at(u,v)
    if(!fine)t.band(nickel,centre,.009,.061,.095,0,0,6,basis)
    else {
      t.turn(steel,centre,[[.004,.078],[.051,.089],[.089,.06],[.108,.029],[.108,0]],8,basis)
      t.pipe(i<4?key:pale,at(u-.018,v+.024,.081),at(u-.018,v+.024,.103),.026,6)
    }
  }
  signature(g,owner,at(.706,.064,.047),2.016,.727,.059,0,'name',n,warm,key)
  if(!fine)return
  stroke(iron,3,-1.459,-.917,-.559,-.244,.073)
  for(const u of [1.211,1.37,1.529]){
    plate(nickel,1,[u,-.548],[u+.071,-.544],[u+.129,-.435],[u+.044,-.438])
  }
  stroke(steel,2,.864,1.681,.494,.573,.031)
  stroke(key,3,1.318,1.663,.424,.461,.016)
}

// Cast enamel broth bowl in the round. The rim, steam and steam
// shadow are separate cuts; the cafe's own signature carries the copy.
export function service(b:Site,side:number,x:number,y:number,z:number) {
  const {oval,plate,stroke,at,n}=screen(b.g,[x,y,z-.1235],[0,0,-1],b.fine)
  const [name,stock]=b.plan.hall[side<0?0:1]
  const owner=merchant(b.ice?'ice':b.dry?'badlands':'alpine',name,stock)
  const hot=b.dry?vermilion:b.ice?amber:rose
  const a=-.717
  oval(hot,1,a,.009,.293,.29,b.fine?26:16)
  oval(ink,2,a,-.187,.326,.039,12)
  plate(black,3,[-1.041,.023],[-.392,.026],[-.473,-.103],[-.844,-.145])
  plate(nickel,4,[-1.013,-.017],[-.456,-.028],[-.592,-.187],[-.843,-.182])
  plate(enamel,5,[-1.011,-.024],[-.667,-.078],[-.764,-.182],[-.873,-.143])
  oval(snow,6,a,.002,.328,.066,b.fine?20:12)
  oval(ember,7,a,-.002,.271,.043,b.fine?18:10)
  stroke(brass,7,-.791,-.624,-.194,-.191,.036)
  // Two separate wisps, broader through the turn than at either end.
  // The dark returns hold their shape over the luminous background.
  for(const [u,h] of [[-.815,.033],[-.682,.002]]){
    plate(ink,8,[u-.009,.04],[u+.054,.095],[u+.046,.132],[u+.016,.155])
    plate(ink,9,[u+.015,.144],[u+.046,.137],[u+.004,.224],[u-.039,.191])
    plate(ink,10,[u-.039,.182],[u+.001,.214],[u+.044,.259+h],[u-.031,.221])
    if(b.fine)plate(pale,11,[u+.018,.101],[u+.034,.128],[u-.016,.194],[u-.019,.17])
  }
  if(b.fine){
    oval(pale,11,-.868,-.001,.045,.018,6)
    oval(amber,10,-.57,.006,.049,.014,6)
    stroke(oxide,6,-.153,.948,-.246,-.183,.031)
    stroke(hot,7,.453,1.011,-.205,-.173,.019)
  }
  signature(b.g,owner,at(.35,.046,.031),1.389,.381,.043,0,'name',n,snow,hot)
}

// Status indicator suspended on the clevis under the return. Switchgear
// and protective cage stay dark. The ceramic has a single luminous lens.
export function telltale(b:Site,side:number,y:number,z:number){
  const {t}=b,x=-side*1.855
  const clay=b.id===9
  const scale=clay?.708:1
  const down:Axes=[[0,-1,0],X,[0,0,1]]
  const bead:V=[x,y,z]
  t.turn(carmine,bead,[[-.034,.061],[.012,.094],[.054,.147],[.082,.147],[.082,.091]],
    9,down)
  t.pipe(boot,[x,y+.016,z],[x,y-.106,z],.078,9)
  t.pipe(clay?amber:scarlet,[x,y-.065,z],[x,y-.31*scale,z],.105,10)
  t.band(iron,bead,.287*scale,.334*scale,.121,0,.009,10,down)
  for(const k of [-1,1])
    t.pipe(nickel,[x+k*.109,y-.061,z],[x+k*.109,y-.314*scale,z],.016,5)
  flex(b,[-side*2.127,y+.221,z],[x,y-.021,z],.136,.018,boot)
}
