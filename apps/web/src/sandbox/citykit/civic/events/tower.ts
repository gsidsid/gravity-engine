// Constant-angle changes between linked cabinets determine vertical
// coverage. The rear bail holds the tilt while the side pins carry weight.
import { type V, type Axes, tau } from '../../../vessel/geometry'
import { type Yard, nose, pair } from '../../mobility/coachwork.ts'
import { at, back, cast, charcoal, clock, gun, nickel, rivet, screw, side, steel, top } from '../../mobility/machining.ts'
import { bleed, chip, fretting } from '../../mobility/yardwear.ts'
import { stamp } from '../../mobility/waybill.ts'
import { docket, feet } from '../../mobility/fleet.ts'
import { cover, journal, slideWear, winding } from '../../workshop/tooling.ts'
import { cone, horn } from './drivers.ts'
import { basalt, belt, brassplate, cable, hasp, ivory, led, oxide, pull, shell, slate, socket, stage, tilt, timber, trim, wire } from './stock.ts'

const head=2.4385, post=-.293

function cabinet(a:Yard,w:number,h:number,i:number) {
  const {g,fine,ice,dust}=a
  const wood=ice?shell(a):dust?basalt:slate
  // Tapered cheeks keep adjacent cabinets apart through the tilt sweep.
  g.loft(wood,[[-.193,.394*w,.341*h,.026],[-.134,.449*w,.384*h,.016],
    [.089,.497*w,.499*h,.027],[.156,.5*w,.485*h,.021]],
    [0,0,0],nose)
  cover(a,gun,[0,0,.163],nose,w-.039,h-.021,.016,.017)
  if(ice){
    cone(a,[0,0,.163],.147,true,true)
    for(const s of pair) {
      horn(a,[s*.198,0,.163],.074,.235)
      cover(a,trim(a),[s*.248,0,.196],nose,.025,h*.893,.046,.01)
      if(fine)for(let j=0;j<8;j++)g.box(j===1?brassplate:cast,[s*.247,-.103+j*.029,.196],[.033,.011,.009],.001)
    }
  } else if(dust){
    horn(a,[0,0,.163],w-.211,h-.038)
    for(const s of pair) {
      cone(a,[s*(.5*w-.06),0,.163],.047,true,true)
      g.box(brassplate,[s*(.5*w-.122),0,.194],[.029,.157,.049],.004)
    }
  } else {
    for(const s of pair)cone(a,[s*.196,0,.163],.096,true,true)
    horn(a,[0,0,.163],.172,.174)
  }
  for(const s of pair) {
    const x=w*.5*s
    g.pipe(nickel,[x*.77,0,0],[x+s*.032,0,0],.025,fine?14:6)
    cover(a,trim(a),[x,0,.011],side(s),.221,.134,.029,.019)
    if(!fine)continue
    // Downward folded edge protects the gasket and takes the wear when
    // cabinets are struck from the rack.
    const lip:V=[s*.244*w,.471*h,.149]
    g.box(steel,lip,[.286*w,.015,.041],.003)
    fretting(a,at(lip,nose,0,0,.0205),nose,.238*w,.008,7,s+i+63)
    for(const k of pair){
      const q:V=[x,0,k*.065]
      rivet(a,q,side(s),.009,steel)
      bleed(a,q,side(s),.038,.018,110+i+k)
    }
    fretting(a,[x,-.053,.013],side(s),.154,.013,7,i+s+89)
    g.box(steel,[x*.93,.406*h,.153],[.036,.032,.032],.005)
    screw(a,[x*.93,.406*h,.169],nose,.014)
  }
  // Daisy-chain inputs and a replaceable rear attenuator module.
  cover(a,frameStock(a),[0,0,-.201],back,w*.667,h*.547,.022,.019)
  socket(a,[.131,0,-.201],back,.019,true)
  if(!fine)return
  socket(a,[.061,0,-.201],back,.019)
  stamp(a,[-.117,.006,-.201],back,'A'+(i+1),.034,ivory)
  for(const s of pair)screw(a,[s*.169,h*.175,-.201],back,.013)
  g.box(led,[w*.362,-.391*h,.164],[.023,.007,.003])
}

const frameStock=(a:Yard)=>a.ice?slate:a.dust?belt:gun

function hang(a:Yard) {
  const {g,ice,dust,tube,fine}=a
  const count=ice?3:dust?5:4, w=ice?.566:dust?.675:.692, h=ice?.351:dust?.199:.257
  const spacing=ice?.418:dust?.258:.322
  const centres:V[]=Array.from({length:count},(_,j)=>[0,2.303-h*.5-spacing*j,.092-.025*j])
  for(const [i,c] of centres.entries()) {
    const angle=.025+i*(ice?.148:dust?.089:.104)
    const frame:Axes=[[0,-Math.sin(angle),Math.cos(angle)],[1,0,0],[0,Math.cos(angle),Math.sin(angle)]]
    cabinet(tilt(a,c,frame),w,h,i)
    for(const s of pair) {
      const x=s*(w/2+.031),q:V=[x,c[1],c[2]]
      const upper:V=i?[x,centres[i-1][1],centres[i-1][2]]:[x,2.401,.094]
      g.beam(dust?brassplate:cast,q,upper,.047,i?.027:.031,fine?.004:0)
      journal(a,[x+.013*s,c[1],c[2]],side(s),.049,i===count-1?oxide:steel)
      const pin=at(c,frame,s*w*.411,0,-.151)
      g.beam(slate,pin,[s*.173,c[1],post],.035,.036,fine?.003:0)
      if(!fine)continue
      g.pipe(steel,pin,at(pin,side(s),0,0,.028),.018,12)
      screw(a,at(pin,side(s),0,0,.028),side(s),.016)
      for(let k=0;k<4;k++){
        const y=.074+.023*k,pt=at(q,nose,.001,y,i?.025*y/spacing:0)
        g.pipe(k===0?brassplate:gun,[pt[0]+.008*s,pt[1],pt[2]],[pt[0]+.018*s,pt[1],pt[2]],.005,8)
      }
    }
    const socket=at(c,frame,.131,0,-.232)
    tube(i===0?wire(a):cable,[socket,[.129,c[1]+.023,-.262],[.244,c[1]-.043,-.321],
      [.191,c[1]-.111,-.381],[.085,c[1]-.066,-.352]],.009,.031)
  }
  // Square truss on a central hoisting plate. The head surface stays
  // exactly on the host socket datum in every climate.
  const width=w+.153
  cover(a,shell(a),[0,head,-.024],top,width,.373,.063,.048)
  g.box(slate,[0,2.382,.073],[width-.041,.052,.138],.011)
  cover(a,gun,[0,2.389,post],top,.382,.249,.088,.031)
  for(const s of pair) {
    const x=s*(w/2+.031)
    g.beam(cast,[x,2.394,.094],[s*.081,2.351,post],.059,.061,fine?.004:0)
    if(!fine)continue
    for(const k of pair)screw(a,[x,head,.113*k-.03],top,.021)
    chip(a,[x*.87,head,.11],top,.079,.037,109+s)
  }
  if(!fine)return
  // The four fixing holes at the crown remain clear of the central
  // rigging eye. A shackle folds sideways into the keeper channel.
  cover(a,gun,[0,2.448,-.133],top,.393,.105,.019,.02)
  g.pipe(nickel,[-.117,2.457,-.133],[.128,2.457,-.133],.019,16)
  tube(cast,[[-.082,2.455,-.133],[-.082,2.504,-.133],[.082,2.504,-.133],[.082,2.455,-.133]],.012,.024)
  for(const s of pair){
    cover(a,steel,[s*.102,2.478,-.133],top,.034,.076,.033,.009)
    screw(a,[s*.102,2.478,-.133],top,.014)
  }
  docket(a,[0,2.402,.174],nose,.278,.052,ice?'LINE 3':dust?'STACK 5':'BANK 4')
  fretting(a,[0,head,.133],top,w*.93,.019,16,49)
}

function pole(a:Yard) {
  const {g,fine,tube}=a
  const p:V=[0,0,post]
  g.band(slate,p,.242,2.392,.063,0,.006,fine?18:8,top)
  for(const s of pair)g.pipe(steel,[.098*s,.308,post],[s*.098,2.357,post],.023,fine?14:7)
  tube(wire(a),[[0,.133,-.176],[.067,.339,-.279],[.092,.651,-.359],[.091,2.292,-.354],[.025,2.371,-.309]],.015,.054)
  for(const y of [.381,.803,1.081,1.41,1.744,2.119,2.315]){
    cover(a,cast,[0,y,-.373],back,.263,.065,.125,.013)
    if(!fine)continue
    for(const s of pair)screw(a,[s*.104,y,-.373],back,.017)
    g.band(gun,p,y+.028,y+.047,.07,.051,.002,16,top)
  }
}

function bass(a:Yard) {
  const {g,fine,tube}=a
  // A sprung sub cabinet ballasts the touring rack. Both ports and
  // the tone control are reachable with the array still assembled.
  for(const s of pair)feet(a,[s*.342,.074,-.015],.184,.733,.074,.024)
  cover(a,slate,[0,.851,-.014],top,.786,.71,.791,.053)
  cover(a,basalt,[0,.458,.349],nose,.691,.687,.043,.043)
  cone(a,[0,.486,.349],.261)
  horn(a,[0,.183,.349],.507,.071)
  cover(a,timber,[0,.845,.007],top,.809,.728,.069,.039)
  for(const s of pair) {
    const x=s*.402
    cover(a,timber,[x,.43,0],side(s),.633,.617,.038,.017)
    tube(steel,[[s*.437,.087,.293],[s*.434,.831,.293],[s*.43,.858,-.313],[s*.437,.072,-.315]],.019,.044)
    pull(a,[x,.504,0],side(s),.294)
    hasp(a,[s*.313,.771,.355],nose,.81)
    g.beam(gun,[s*.311,.763,-.227],[s*.083,1.091,-.302],.051,.049,.005)
    if(!fine)continue
    for(const k of pair) {
      screw(a,[x,.212,k*.231],side(s),.022)
      bleed(a,[x,.208,k*.231],side(s),.067,.016,s+k+134)
      chip(a,[x,.676,.217*k],side(s),.087,.028,513+s+k)
    }
    slideWear(a,[x,.306,.018],side(s),.451,.086,314+s)
    gasketCorner(a,s)
  }
  if(!fine)return
  cover(a,gun,[0,.405,-.382],back,.534,.289,.068,.027)
  for(let i=0;i<5;i++)socket(a,[-.188+i*.094,.342,-.382],back,.024)
  for(let i=0;i<12;i++)g.box(cast,[-.218+.04*i,.474,-.398],[.021,.115,.038],.003)
  for(const s of pair) {
    g.box(slate,[s*.221,.849,.057],[.046,.019,.491],.005)
    for(let i=0;i<5;i++)g.box(steel,[s*.221,.859,-.107+i*.07],[.041,.006,.015],.001)
    slideWear(a,[s*.121,.845,.134],top,.143,.109,s+330)
  }
  docket(a,[0,.765,.38],nose,.285,.048,'LOW 18')
}

function gasketCorner(a:Yard,s:number) {
  const p:V=[s*.34,.188,.337]
  cover(a,steel,p,nose,.069,.184,.032,.017)
  for(const k of pair)screw(a,at(p,nose,0,.054*k),nose,.018)
}

function heated(a:Yard) {
  const {g,fine,m,tube}=a
  const c:V=[0,0,-.037], n=fine?32:12
  g.band(charcoal,c,0,.041,.389,0,.012,n,top)
  g.turn(shell(a),c,[[.027,.249],[.033,.388],[.082,.411],[.151,.405],[.264,.353],
    [.346,.244],[.604,.173],[.787,.155],[.836,.144],[.851,0]],n,top)
  g.band(trim(a),c,.111,.169,.409,.36,.009,n,top)
  g.band(steel,c,.302,.34,.315,.22,.006,n,top)
  g.band(slate,c,.692,.82,.188,.099,.007,n,top)
  g.beam(steel,[0,.691,-.031],[0,.927,-.303],.156,.197,.013)
  for(const s of pair){
    tube(trim(a),[[s*.252,.188,-.193],[s*.266,.579,-.225],[s*.213,.845,-.261],
      [s*.159,1.231,-.282],[s*.099,1.792,-.277]],.036,.075)
    tube(wire(a),[[s*.16,.227,-.076],[s*.164,.713,-.124],[s*.059,.872,-.205]],.013,.058)
  }
  cover(a,gun,[0,.58,.19],nose,.238,.232,.128,.031)
  socket(a,[-.058,.604,.19],nose,.029)
  socket(a,[.058,.604,.19],nose,.029)
  if(!fine)return
  for(let j=0;j<24;j++){
    const b=clock(top,j*tau/24)
    g.beam(j%5?cast:trim(a),at(c,b,.355,0,.239),at(c,b,.294,0,.32),.032,.019,.002)
    rivet(a,at(c,b,.307,0,.34),top,.007)
  }
  for(let j=0;j<5;j++)g.box(j===2?m.glow:cast,[0,.494+j*.014,.192],[.151,.009,.014],.001)
  for(const s of pair) {
    tube(cast,[[s*.216,.268,-.151],[s*.158,.409,.096],[s*.099,.603,.113]],.013,.046)
    g.band(nickel,[s*.264,.569,-.225],-.029,.029,.041,.019,.003,18,top)
  }
  docket(a,[0,.753,.162],nose,.181,.064,'48 V')
}

function derrick(a:Yard) {
  const {g,tube,fine}=a
  // Counterweighted bipod with replaceable foot rollers and cable drum.
  for(const s of pair) {
    const x=.443*s
    feet(a,[x,.075,0],.161,.836,.075,.023)
    g.beam(shell(a),[x,.062,.292],[s*.124,1.283,post],.071,.081,.009)
    g.pipe(cast,[x,.074,-.334],[s*.068,2.359,post],.029,fine?14:7)
    g.beam(brassplate,[x,.072,-.311],[x,.114,.324],.092,.074,.008)
    cover(a,slate,[s*.372,.391,.049],top,.225,.477,.234,.031)
    cover(a,shell(a),[s*.372,.396,.049],top,.234,.481,.051,.022)
    tube(brassplate,[[s*.442,.133,.264],[s*.441,.459,.248],[s*.435,.449,-.198],[s*.439,.09,-.257]],.022,.052)
    hasp(a,[s*.377,.302,.296],nose)
    g.beam(steel,[s*.402,.122,-.214],[s*.158,.918,post],.023,.019)
    if(!fine)continue
    for(const z of [-.129,.197])screw(a,[s*.327,.396,z],top,.024)
    slideWear(a,[s*.342,.396,.024],top,.083,.193,s+77)
  }
  g.beam(slate,[-.442,.098,-.182],[.442,.098,-.182],.114,.101,.008)
  cover(a,gun,[0,.136,-.176],top,.328,.211,.136,.023)
  const reel:V=[0,.551,-.097]
  g.pipe(steel,[0,.549,-.328],[0,.549,.13],.043,fine?14:7)
  g.band(gun,reel,-.156,.159,.147,.034,.007,fine?28:10,nose)
  if(fine)winding(a,reel,nose,-.116,.119,.162,.017,5.5,cable)
  else g.band(belt,reel,-.122,.12,.18,.14,0,12,nose)
  for(const s of pair) {
    const q=at(reel,nose,0,0,.144*s)
    g.band(steel,q,-.013,.011,.215,.171,.004,fine?32:10,nose)
    for(let j=0;j<6;j++) {
      const b=clock(nose,j*tau/6)
      g.beam(brassplate,at(q,b,.036,0),at(q,b,.198,0),.026,.029,.003)
      if(fine)rivet(a,at(q,b,.184,0,.014),b,.007)
    }
  }
  journal(a,[0,.549,.121],nose,.056)
}

export const array=stage(a=>{
  if(a.ice)heated(a)
  else if(a.dust)derrick(a)
  else bass(a)
  pole(a)
  hang(a)
})
