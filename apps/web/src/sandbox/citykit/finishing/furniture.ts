import { type Outline, compensate, amber, bronze, front, glass, grey, ink, iron, lime, rubber, signs, soot, tarmac, weathered } from './outline.ts'

export type FurnitureProfile='bin'|'return'|'bench'|'table'|'counter'|'post'|'clock'|'machine'|'drum'

function refuse(a:Outline,reclaim:boolean) {
  const {ice,dust,housing,bar,deck,pier,glow}=a
  // The return line has a shallow basket on the discharge side.
  const width=reclaim?.352:.417
  const center=reclaim?-.109:0
  for (const s of signs) {
    const x=center+s*(width*.5+.019)
    bar(rubber,x,.058,-.037,width*.77,.116,.62)
    pier(s===1?housing:iron,x,.073,-.031,width*.89,.696,.723,.048,width,.837,.043)
    const m=ice?grey:dust?s===1?bronze:soot:s===1?weathered:housing
    deck(m,x,.88,-.007,width+.023,ice?.212:.171,.877,ice?-.143:dust?.026:-.058,width,.146)
    bar(ink,x,.695,.415,width*.737,.132,.08)
    bar(s>0?lime:glow,x,.596,.416,width*.545,.039,.026)
    if (ice)bar(iron,x,.827,.339,width*.782,.051,.124)
    if (dust)bar(ink,x,.836,-.384,width*.722,.15,.147)
  }
  if (reclaim) {
    bar(ink,.379,.064,.004,.214,.128,.763)
    bar(weathered,.377,.218,-.341,.185,.356,.084)
    deck(lime,.351,.131,.051,.144,.068,.317,.058)
  }
}

function bench(a:Outline) {
  const {ice,dust,bar,wood,deck,pier,p,brace,housing}=a
  for(const s of signs) {
    const x=.334*s
    if(dust) {
      pier(soot,x,0,-.007,.248,.481,.881,.057,.151,.712)
      brace(bronze,[x,.212,-.218],[x,.838,-.381],.067,.054)
    } else if(ice) {
      pier(iron,x,0,-.043,.19,.531,.662,.064,.111,.781)
      bar(p.frame,x,.635,-.294,.089,.51,.108)
      bar(weathered,x,.58,.278,.066,.32,.114)
    } else {
      for(const q of signs)brace(iron,[x,.034,q*.318],[x,.464,q*.154],.079,.073)
      bar(tarmac,x,.032,0,.151,.064,.772)
      brace(p.frame,[x,.332,-.111],[x,.84,-.396],.052,.08)
    }
    bar(ink,x,.491,-.021,.139,.102,.862)
  }
  if(ice) {
    deck(housing,0,.582,.03,.936,.149,.841,-.026)
    bar(grey,0,.839,-.283,.93,.307,.168)
    bar(p.trim,0,.747,-.181,.689,.049,.073)
  }else {
    for(let i=0;i<3;i++)bar(i===0?soot:wood,0,.571,-.224+i*.267,.958,.094,.237)
    deck(dust?bronze:wood,0,.887,-.335,.927,.19,.145,-.083)
  }
}

function counter(a:Outline,service:boolean) {
  const {p,g,ice,dust,housing,bar,cast,deck,pier,duct,wood}=a
  const h=service?.577:.644
  if(ice) {
    pier(housing,.018,0,-.082,.768,h,.719,.061,.823,.786)
    bar(ink,.037,.311,.311,.545,.226,.068)
    bar(grey,-.034,.333,.347,.352,.041,.026)
  }else {
    for(const s of signs) {
      const x=s*.328
      pier(dust?bronze:p.frame,x,0,-.008,.126,h,.796,.034,.092,.678)
      if(dust)bar(iron,x,.218,.047,.17,.123,.719)
    }
    bar(ink,0,.238,-.164,.714,.111,.244)
  }
  cast(service?weathered:wood,0,h,.021,.957,.094,.927,.029)
  if(service) {
    const x=dust?.112:-.121
    deck(p.frame,x,h+.136,.053,.471,.248,.487,-.038,.505,.191)
    cast(housing,x,h+.286,-.047,.485,.24,.236,.046)
    bar(glass,x,h+.303,.078,.384,.135,.037)
    bar(a.glow,x-.04,h+.297,.102,.208,.037,.019)
  } else {
    const x=dust?-.18:.133
    duct(ice?grey:dust?soot:bronze,x,h+.034,-.012,.264,.18,.139)
    duct(ink,x,h+.282,-.012,.056,.161,.102,10)
    g.pipe(tarmac,[-x*.94,h+.034,.168],[-x*.94,h+.178,.168],.091,10,.112)
  }
}

function column(a:Outline,clock:boolean) {
  const {ice,dust,p,g,housing,bar,cast,deck,pier,glow,duct}=a
  pier(iron,0,0,0,.74,.122,.78,.095,.528,.56)
  if (ice) {
    pier(housing,0,.089,-.077,.372,.619,.436,.055,.197,.31,.047)
    bar(ink,0,.344,.118,.137,.395,.107)
  } else if(dust) {
    for(const s of signs)bar(s===1?weathered:bronze,.161*s,.437,-.027,.079,.751,.267)
    for(const h of [.185,.477])bar(iron,0,h,-.065,.407,.064,.283)
  } else duct(p.frame,0,.095,0,.685,.137,.085,10)
  if(clock) {
    // The actual clock is 1.67 m across by 3.78 m tall. Carry its
    // round dial and shift times through the aerial outline as well.
    const y=.783
    compensate(a,[0,y,0],[3.78/1.67,1,1],()=>{
      g.turn(ice?grey:dust?bronze:p.frame,[0,y,0],
        [[-.267,.123],[-.267,.183],[-.183,.204],[.176,.204],[.267,.182],[.267,.123]],16,front)
      g.pipe(glass,[0,y,-.24],[0,y,.24],.167,16)
      const hand=(t:number,r:number,s:number)=>{
        const rad=t*Math.PI*2
        a.brace(glow,[0,y,.253*s],[Math.sin(rad)*r,y+Math.cos(rad)*r,.253*s],.018,.038)
      }
      hand(52/60,.14,1)
      hand((5+52/60)/12,.107,1)
      bar(glow,0,y+.023,-.248,.018,.232,.031)
      bar(amber,0,.925,.251,.031,.021,.042)
    })
  } else {
    cast(housing,0,.784,-.025,.793,.353,.657,.071)
    bar(glass,0,.793,.309,.719,.228,.06)
    for(const [i,y] of [.837,.77].entries())bar(i?glow:grey,i?-.141:-.016,y,.342,i?.303:.552,.031,.025)
    deck(p.frame,0,.954,.034,.838,.069,.827,-.046,.943,.052)
  }
}

function kiosk(a:Outline,round:boolean) {
  const {ice,dust,p,glow,housing,bar,pier,deck,cast,duct}=a
  pier(ink,0,0,0,.93,.099,.909,.092,.841,.882)
  if(round){
    const x=dust?-.099:.077
    duct(housing,x,.066,-.052,.246,.276,.348)
    duct(ice?p.frame:weathered,x,.302,-.052,.454,.343,.313)
    duct(ice?grey:dust?bronze:iron,x,.738,-.052,.211,.319,.184)
    bar(glass,x,.528,.271,.457,.273,.137)
    bar(glow,x,.568,.351,.356,.054,.03)
    if(ice)cast(p.rib,-.366,.444,.041,.217,.764,.513,.063)
    else if(dust) {
      bar(ink,.347,.491,-.054,.081,.86,.203)
      deck(soot,.008,.964,.016,.931,.047,.854,-.051,.954)
    }else bar(p.trim,-.134,.852,-.211,.497,.171,.145)
    return
  }
  if(ice) {
    pier(p.frame,0,.069,-.034,.848,.76,.81,.122,.618,.696,.013)
    cast(housing,-.08,.751,.072,.747,.403,.671,.093)
    bar(grey,.324,.542,.051,.183,.608,.533)
  } else if(dust) {
    for (const s of signs) bar(iron,.317*s,.488,-.11,.103,.848,.447)
    pier(bronze,0,.101,-.021,.658,.386,.647,.09,.714,.752)
    deck(soot,0,.961,-.012,.851,.067,.877,-.081,.977)
    cast(housing,0,.682,.059,.722,.329,.693,.058)
  } else {
    pier(p.frame,0,.078,-.019,.61,.833,.621,.081,.766,.694,-.045)
    cast(housing,0,.728,.139,.817,.447,.543,.063)
    bar(bronze,.024,.941,-.008,.911,.081,.863)
  }
  const x=ice?-.094:.025,y=dust?.703:.759
  bar(glass,x,y,.411,.592,.199,.061)
  bar(glow,x-.073,y+.026,.449,.364,.041,.022)
  bar(ink,0,.455,.36,.598,.091,.245)
  if(!ice)bar(amber,.18,.459,.488,.109,.022,.015)
}

export function furniture(a:Outline,kind:FurnitureProfile) {
  switch(kind) {
    case 'bin':
    case 'return':return refuse(a,kind==='return')
    case 'bench':return bench(a)
    case 'counter':
    case 'table':return counter(a,kind==='counter')
    case 'post':
    case 'clock':return column(a,kind==='clock')
    case 'machine':
    case 'drum':return kiosk(a,kind==='drum')
  }
}
