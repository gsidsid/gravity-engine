import { type Outline, amber, bronze, glass, grey, ink, iron, lime, rubber, signs, soot, tarmac, weathered } from './outline.ts'

export type MarketProfile='shop'|'repair'|'stall'|'shelf'|'court'|'forum'|'instrument'

function store(a:Outline,repair:boolean) {
  const {ice,dust,p,g,housing,wood,glow,bar,cast,deck,pier,duct,brace}=a
  // The opening passes under a canopy, with one counter set back and a
  // heavy service shaft. Keep the most readable shapes in silhouette.
  pier(ink,0,0,0,.976,.057,.963,.059)
  const side=repair?1:-1
  pier(housing,side*.333,.052,-.033,.253,.709,.767,.048,.205,.731)
  bar(ink,0,.392,-.309,.768,.701,.218)
  for (const h of [.252,.474])bar(wood,-.112*side,h,-.17,.553,.044,.146)
  bar(iron,-.421*side,.422,.266,.084,.745,.102)
  const stock=ice?p.rib:dust?bronze:wood
  if(repair) {
    bar(iron,-.264,.232,.016,.137,.371,.679)
    g.pipe(iron,[-.16,.663,.109],[-.16,.663,.351],.113,12)
    g.pipe(glow,[-.16,.663,.327],[-.16,.663,.38],.067,10)
    bar(ink,-.254,.667,.097,.368,.04,.117)
    brace(iron,[-.413,.382,.186],[-.207,.677,.102],.047)
  }else {
    pier(stock,.044,.047,.154,.583,.281,.412,.043,.669,.417)
    bar(weathered,.065,.342,.174,.673,.073,.486)
    duct(soot,-.127,.368,.161,.168,.087,.057,10)
    bar(p.rib,.183,.431,.151,.157,.114,.228)
  }
  if(ice) {
    cast(p.rib,0,.771,-.069,.939,.185,.806,.071)
    deck(housing,-.028,.838,.322,.884,.075,.321,-.184,.919)
    bar(iron,.061,.852,-.191,.436,.181,.351)
    bar(ink,.074,.931,-.181,.366,.102,.221)
  } else if (dust) {
    deck(soot,0,.689,-.134,.911,.099,.544,.052)
    for (const s of signs)brace(iron,[.366*s,.656,-.146],[.304*s,.908,.346],.033)
    deck(bronze,0,.817,.008,.921,.053,.86,.121,.98)
    bar(p.frame,.288,.76,.285,.127,.302,.115)
  } else {
    deck(housing,0,.912,-.006,.959,.059,.897,-.164,.982)
    for(const s of signs)bar(iron,s*.33,.826,-.166,.043,.236,.099)
    bar(wood,-.074,.923,-.136,.655,.097,.174)
  }
  // Wraparound service louvres and an outlet at the sheltered corner.
  for(const h of [.247,.48])bar(iron,.452*side,h,-.041,.029,.059,.427)
  if (repair) {
    duct(bronze,.301,.482,-.268,.464,.087,.064,10)
    bar(ink,.299,.933,-.264,.202,.074,.17)
  }
  const y=ice?.619:dust?.784:.693
  bar(rubber,-.013,y,.347,.732,.155,.096)
  bar(glow,-.112,y,.394,.394,.038,.023)
  bar(repair?amber:lime,.255,y,.399,.071,.091,.022)
}

function stall(a:Outline,shelf:boolean) {
  const {g,ice,dust,housing,wood,bar,glow,deck,pier,cast,brace,duct}=a
  pier(tarmac,0,0,0,.966,.084,.921,.047)
  if(shelf) {
    pier(housing,0,.049,-.198,.838,.816,.338,.047,.745,.278)
    for(const y of [.226,.478,.731]) {
      deck(dust?bronze:weathered,0,y,-.013,.883,.056,.766,-.011,.791)
      if (ice)bar(grey,-.117,y+.124,-.015,.467,.177,.306)
      else {
        bar(wood,.179,y+.094,-.028,.256,.162,.28)
        bar(ink,-.187,y+.115,.125,.281,.183,.36)
      }
    }
    if(dust)bar(iron,.312,.519,.302,.047,.907,.072)
    return
  }
  pier(dust?bronze:ice?housing:wood,.003,.06,-.046,.784,.329,.688,.038,.848,.738)
  cast(ice?grey:iron,0,.413,.012,.92,.077,.867,.03)
  bar(glass,.028,.268,.332,.477,.117,.057)
  bar(glow,.039,.269,.362,.334,.024,.023)
  if (ice) {
    cast(housing,-.231,.683,-.066,.391,.549,.509,.082)
    bar(ink,-.21,.649,.21,.297,.179,.096)
    g.pipe(iron,[-.21,.69,.213],[-.21,.69,.349],.121,12)
    deck(grey,.176,.522,-.014,.431,.238,.632,-.024)
  } else if(dust) {
    for (const s of signs)bar(iron,s*.37,.686,-.221,.042,.543,.082)
    deck(soot,.001,.962,-.034,.917,.032,.809,-.077,.933)
    bar(housing,-.031,.785,-.112,.761,.178,.176)
    bar(lime,.056,.802,-.011,.428,.048,.035)
    duct(bronze,-.23,.413,.033,.249,.123,.086)
  } else {
    duct(bronze,-.279,.139,-.002,.621,.172,.124)
    duct(iron,-.279,.735,-.002,.136,.128,.054,10)
    brace(iron,[-.279,.783,-.001],[.344,.751,-.124],.049)
    bar(ink,.104,.858,-.064,.583,.151,.081)
    bar(lime,.108,.852,-.016,.471,.029,.018)
    for(const x of [.073,.243])bar(iron,x,.571,-.003,.041,.293,.042)
  }
  bar(rubber,.292,.506,.116,.167,.15,.212)
  bar(weathered,.287,.545,.226,.137,.062,.047)
}

function pavilion(a:Outline,forum:boolean) {
  const {ice,dust,p,housing,wood,bar,glow,pier,deck,brace}=a
  // This is a free-standing shelter. Open understructure and changes in
  // profile are important on a plaza seen through other street fixtures.
  pier(tarmac,0,0,0,.973,.104,.952,.086)
  pier(housing,.012,.094,-.204,.867,.628,.299,.058,.694,.24,-.075)
  if (forum) {
    bar(ink,0,.493,-.072,.651,.41,.052)
    for(const s of signs) {
      pier(iron,s*.374,.072,.016,.174,.67,.332,.041,.162,.217)
      bar(p.frame,s*.377,.617,.158,.211,.288,.146)
    }
    deck(wood,0,.164,.161,.628,.106,.538,-.026,.81)
  } else {
    for(const s of signs){
      brace(iron,[s*.413,.07,.267],[s*.343,.823,.222],.053,.067)
      bar(s<0?p.frame:wood,.297*s,.192,.042,.202,.211,.457)
    }
    bar(glass,-.143,.427,-.071,.386,.559,.115)
    bar(ink,.199,.386,.031,.231,.239,.241)
  }
  if(forum){
    const x=ice?.312:dust?-.393:.363
    for(const s of signs) {
      brace(iron,[x,.92,-.093],[s*.322,.74,.185],.039)
      bar(p.frame,s*.141,.464,-.037,.074,.299,.086)
    }
    bar(iron,x,.795,-.116,.065,.378,.095)
    deck(ice?grey:dust?bronze:housing,.023,.786,-.057,.862,.052,.651,.064,.924)
    bar(glow,.024,.814,.266,.506,.039,.074)
    return
  }
  if(ice){
    for(const s of signs)deck(p.rib,.222*s,.738,-.222,.443,.116,.45,.196,.41)
    deck(grey,0,.934,.214,.946,.073,.481,-.157,.891)
    bar(iron,0,.929,-.028,.919,.096,.092)
  } else if (dust) {
    for (const s of signs)brace(bronze,[s*.321,.518,-.163],[s*.29,.854,-.101],.049)
    deck(soot,0,.947,-.006,.889,.064,.939,-.207,.97)
    bar(p.frame,0,.744,.393,.952,.082,.093)
  } else {
    deck(housing,0,.722,-.213,.87,.077,.416,.192,.964)
    deck(iron,0,.911,.184,.963,.081,.422,-.186,.844)
    bar(weathered,0,.924,-.024,.915,.094,.084)
  }
  const y=ice?.755:dust?.694:.687
  bar(glow,-.09,y,.322,.501,.044,.165)
}

function instrument(a:Outline) {
  const {ice,dust,bar,glow,pier,deck,g,housing}=a
  for(const s of signs)bar(dust?bronze:iron,s*.292,.27,-.024,.143,.54,.673)
  bar(ink,.026,.486,-.103,.73,.291,.507)
  deck(housing,0,.804,.006,.877,.245,.882,-.181,.916)
  deck(rubber,.001,.929,.026,.747,.081,.573,-.117,.729)
  for (const s of signs) {
    if(dust)bar(iron,.395*s,.829,-.252,.066,.252,.201)
    else if (ice)pier(grey,.414*s,.649,-.104,.123,.31,.497,.038)
    else g.pipe(weathered,[s*.401,.663,-.24],[s*.401,.916,-.217],.046,8)
  }
  bar(glow,-.16,.641,.451,.384,.059,.033)
}

export function markets(a:Outline,kind:MarketProfile) {
  switch (kind) {
    case 'shop':
    case 'repair':return store(a,kind==='repair')
    case 'stall':
    case 'shelf':return stall(a,kind==='shelf')
    case 'court':
    case 'forum':return pavilion(a,kind==='forum')
    case 'instrument':return instrument(a)
  }
}
