import { type V } from '../../vessel/geometry'
import { type Outline, bronze, compensate, glass, grey, ink, iron, rubber, signs, soot, stop, tarmac, weathered } from './outline.ts'

export type TrafficProfile='wheel'|'trike'|'cycle'|'tug'|'pod'|'rack'|'cart'

// Survey dimensions are anisotropic. A cylinder in normalized space is
// elliptical in the world, so compensate tread diameters before instancing.
function tire(a:Outline,x:number,z:number,r:number,width:number,ratio:number,drop=0) {
  const y=r+drop,g=a.g
  compensate(a,[x,y,z],[1,1,ratio],()=>{
    g.pipe(rubber,[x-width*.5,y,z],[x+width*.5,y,z],r,12)
  })
}

function mono(a:Outline) {
  const {ice,dust,g,p,housing,glow,bar,brace,deck,cast}=a
  const axle:V=[0,ice?.403:.36,-.037]
  compensate(a,axle,[1,1,1.158/.99],()=>{
    g.band(rubber,axle,-.118,.118,.36,.189,0,16)
    g.band(ice?grey:dust?bronze:iron,axle,-.216,.216,.131,0,0,12)
  })
  for(const s of signs){
    brace(p.frame,[s*.18,axle[1],-.073],[s*.149,.706,.237],.098,.077)
    if(ice){
      bar(iron,.341*s,.039,-.043,.113,.078,.807)
      brace(iron,[s*.334,.046,-.168],[s*.186,.412,-.043],.065)
    } else {
      brace(iron,[s*.167,.364,-.048],[s*.347,.071,-.324],.052)
      tire(a,s*.342,-.324,.071,.079,1.158/.99)
    }
  }
  if(ice)cast(housing,0,.586,-.046,.577,.438,.61,.097)
  else deck(housing,0,.653,-.07,.388,.183,.538,.076)
  cast(dust?soot:rubber,0,.793,-.18,.446,.119,.337,.049)
  brace(iron,[0,.607,.276],[0,.953,.221],.097,.147)
  bar(rubber,0,.959,.212,.871,.052,.081)
  if(dust){
    brace(bronze,[-.262,.672,.198],[-.362,.422,-.107],.052)
    brace(iron,[-.362,.422,-.107],[-.182,.363,-.046],.048)
    bar(soot,0,.641,.328,.428,.217,.216)
  }else bar(housing,0,.672,.328,.482,.16,.216)
  bar(glow,0,.697,.442,.223,.068,.031)
}

function trike(a:Outline){
  const {ice,dust,p,housing,glow,bar,pier,brace,deck,cast}=a
  const ratio=1.29/2.06
  const z=dust?-.286:.283
  const r=dust?.207:.182
  for(const s of signs){
    tire(a,.331*s,z,r,dust?.229:.151,ratio,ice?.032:0)
    if(ice)bar(weathered,.334*s,.021,.221,.13,.042,.524)
  }
  tire(a,0,-z,.209,.182,ratio)
  bar(iron,0,r+.014,z,.772,.071,.089)
  bar(ink,0,.242,-.007,.367,.123,.738)
  bar(weathered,0,.499,-.316,.549,.063,.281)
  if(ice) {
    bar(iron,0,.332,-.068,.581,.124,.397)
    cast(housing,0,.532,.029,.711,.402,.651,.154)
    pier(p.frame,0,.625,.169,.626,.276,.289,.078,.462,.166,-.066)
    bar(glass,0,.86,.237,.393,.151,.086)
  } else {
    pier(housing,0,.289,-.114,.581,.457,.285,.088,.493,.317)
    brace(dust?bronze:p.frame,[0,.214,.261],[0,.931,.127],.165,.217)
    deck(housing,0,.79,.154,.418,.152,.228,-.032)
    bar(ink,0,.922,.101,.877,.069,.063)
  }
  cast(rubber,0,.754,-.132,.474,.12,.281,.044)
  bar(stop,0,.467,-.433,.202,.044,.073)
  bar(glow,0,ice?.589:.757,ice?.362:.262,.266,.064,.041)
}

function exchange(a:Outline){
  const {ice,dust,p,g,bar,pier,cast,deck,brace,glow,housing}=a
  pier(tarmac,0,0,0,.977,.116,.937,.064)
  for(const s of signs) {
    const x=.427*s
    bar(iron,x,.417,-.351,.079,.754,.146)
    if(ice)bar(housing,x,.471,-.019,.061,.786,.78)
    else if(!dust)brace(iron,[x,.459,-.334],[x,.734,-.097],.059)
  }
  cast(housing,0,.417,-.227,.203,.69,.34,.062)
  if(dust) {
    deck(soot,0,.846,-.043,.954,.039,.754,.079)
    for(const s of signs)bar(bronze,.431*s,.734,-.334,.048,.364,.102)
  }else if(ice) {
    cast(p.rib,0,.888,-.064,.977,.19,.864,.076)
  }else {
    deck(housing,0,.818,-.157,.934,.062,.461,-.107)
    bar(ink,0,.847,-.151,.26,.196,.12)
  }
  bar(ink,0,.596,-.121,.803,.102,.194)
  bar(glow,-.204,.601,-.019,.157,.04,.031)
  // One occupied clamp. The adjacent lane remains open.
  const p0:V=[.244,.288,.169]
  compensate(a,p0,[1,1,1.286/1.5],()=>g.band(rubber,p0,-.071,.071,.184,.104,0,12))
  brace(iron,[.244,.239,.194],[.24,.626,-.084],.062,.073)
  bar(iron,.223,.571,.165,.309,.041,.063)
  brace(housing,[.227,.305,.164],[.224,.597,.123],.064)
}

function truck(a:Outline,pod:boolean){
  const {g,ice,dust,bar,cast,glow,pier,housing,deck}=a
  const ratio=pod?2.54/3.82:1.978/2.94
  if(ice&&!pod){
    for(const s of signs){
      const x=s*.36
      g.loft(rubber,[[-.097,.164,.406,.096],[.097,.164,.406,.096]],[x,.164,0])
      bar(iron,x,.134,0,.212,.115,.612)
    }
  }else {
    for(const z of [-.304,.304]){
      for(const s of signs)tire(a,s*.361,z,.164,.147,ratio)
      bar(iron,0,.173,z,.809,.079,.089)
    }
  }
  pier(iron,0,.247,.011,.923,.147,.941,.079)
  if(pod){
    pier(housing,0,.369,-.036,.839,.167,.833,.126,.911,.841)
    pier(glass,0,.519,-.034,.89,.339,.822,.092,.787,.741,ice?-.032:dust?-.073:.021)
    cast(ice?grey:dust?bronze:housing,0,.88,-.074,.831,.101,.843,.05)
    bar(ink,.039,.914,-.081,.413,.13,.398)
    for(const s of signs)bar(iron,s*.434,.594,.042,.054,.463,.061)
  } else {
    pier(housing,0,.381,.276,.79,.246,.342,.066,.701,.274)
    if(ice)cast(housing,0,.644,-.151,.889,.56,.536,.088)
    else if(dust){
      g.pipe(bronze,[-.342,.603,-.147],[.342,.603,-.147],.217,12)
      deck(soot,0,.933,-.169,.879,.063,.543,-.039)
      for(const s of signs)bar(iron,.373*s,.628,-.163,.062,.568,.081)
    } else {
      const center:V=[0,.525,-.196]
      compensate(a,center,[1,1,ratio],()=>{
        g.pipe(soot,[-.379,.525,-.196],[.379,.525,-.196],.154,12)
        g.pipe(bronze,[-.326,.784,-.163],[.326,.784,-.163],.128,12)
      })
      for(const s of signs)bar(iron,.292*s,.49,-.352,.041,.35,.109)
    }
    bar(iron,0,.688,.198,.087,.266,.061)
    bar(rubber,0,.785,.213,.679,.046,.08)
  }
  bar(ink,0,.377,.433,.798,.122,.103)
  for(const s of signs)bar(glow,.259*s,.385,.482,.179,.046,.033)
}

function trolley(a:Outline,rack:boolean) {
  const {bar,brace,deck,pier,housing,ice,dust,glow}=a
  if(rack)pier(ink,0,0,.006,.963,.123,.887,.081)
  else {
    for (const s of signs)tire(a,.347*s,.101,.144,.14,1.043)
    bar(iron,0,.152,.104,.774,.081,.104)
    bar(iron,.015,.249,.003,.719,.113,.771)
    bar(ink,0,.129,-.304,.369,.258,.071)
  }
  for(const s of signs){
    const x=s*.347
    bar(iron,x,.53,-.268,.067,.87,.093)
    if (ice||rack)brace(iron,[x,.119,.319],[x,.69,-.263],.044)
  }
  bar(dust?bronze:iron,0,.933,-.271,.728,.089,.093)
  if(rack) {
    for(const h of ice?[.351,.699]:dust?[.466,.629]:[.509])bar(housing,0,h,-.29,.771,.076,.191)
    bar(glow,0,.938,-.227,.338,.041,.022)
  } else {
    pier(housing,0,.241,.023,.693,ice?.525:.357,.597,.064,.612,.606)
    deck(dust?bronze:weathered,0,ice?.74:.596,.043,.733,.078,.633,.023)
    if(dust)for(const s of signs)bar(iron,.234*s,.454,.334,.044,.314,.114)
  }
}

export function traffic(a:Outline,kind:TrafficProfile) {
  switch(kind){
    case 'wheel':return mono(a)
    case 'trike':return trike(a)
    case 'cycle':return exchange(a)
    case 'tug':
    case 'pod':return truck(a,kind==='pod')
    case 'rack':
    case 'cart':return trolley(a,kind==='rack')
  }
}
