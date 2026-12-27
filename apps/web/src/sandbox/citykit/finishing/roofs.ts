import { type Outline, amber, bronze, grey, ink, iron, rubber, signs, soot, stop, tarmac, vertical, weathered } from './outline.ts'

export type RoofProfile='exhaust'|'relay'|'beacon'|'vent'|'cistern'|'collector'|'rail'|'pump'

// An outline still has the parts which give it its job: the open throat
// of a vent, a break under a sun collector, a pair of safety stanchions.
export function roofPlant(a:Outline,kind:RoofProfile) {
  const {g,ice,dust,p,housing,glow,bar,deck,cast,pier,duct,brace}=a
  switch(kind) {
    case 'exhaust': {
      pier(iron,0,0,0,.913,.116,.893,.113,.819,.777)
      pier(housing,-.067,.098,.031,.606,.332,.674,.087,.353,.481)
      const x=ice?-.072:-.101
      const r=ice?.263:dust?.19:.211
      g.turn(ice?grey:dust?bronze:iron,[x,0,.006],
        [[.412,.121],[.307,r+.045],[.503,r],[.829,r-.035],[.86,r],[.913,r],[.915,r-.061],[.78,r-.066],[.78,0]],12,vertical)
      if(dust) {
        duct(ink,.267,.062,-.187,.749,.108,.071,10)
        bar(housing,.259,.796,-.151,.233,.086,.394)
        deck(soot,.19,.943,-.021,.516,.047,.523,-.123,.512)
        brace(iron,[.268,.757,-.241],[.07,.929,-.177],.052)
      } else if(ice) {
        bar(iron,.276,.441,.059,.212,.694,.279)
        deck(p.frame,-.011,.963,.002,.777,.057,.676,-.086)
        bar(glow,.198,.433,.208,.286,.055,.023)
      } else {
        for(const s of signs)bar(ink,x+.169*s,.898,.009,.039,.133,.058)
        duct(housing,x,.941,.01,.049,.303,.134)
        bar(p.trim,.252,.246,-.11,.213,.279,.58)
      }
      break
    }
    case 'relay':
    case 'beacon': {
      const large=kind==='relay'
      pier(tarmac,0,0,-.018,.912,.122,.865,.118,.633,.517)
      const x=large?-.078:0
      duct(iron,x,.096,0,large?.862:.578,large?.092:.24,large?.04:.141,10)
      if(large) {
        cast(housing,.232,.199,.147,.322,.288,.386,.044)
        for(const s of signs)brace(iron,[s*.327,.087,s*.114],[x,.592,.01],.05,.05)
        const high=dust?.748:.681
        bar(weathered,x,high,0,.816,.053,.104)
        if (ice)cast(grey,-.336,.754,.006,.241,.408,.251,.068)
        else {
          bar(housing,-.366,high+.052,.007,.133,.328,.249)
          bar(p.rib,-.369,high+.043,.136,.076,.257,.028)
        }
        if (dust)deck(soot,.244,.872,-.019,.321,.043,.663,-.148)
        else bar(ink,.263,.69,-.024,.084,.488,.087)
        bar(stop,x,.958,0,.095,.059,.102)
      } else {
        const radius=ice?.312:dust?.241:.258
        duct(p.frame,x,.61,0,.135,radius+.057,radius)
        duct(stop,x,.729,0,.225,radius*.756,radius*.6)
        if(ice)cast(grey,x,.937,0,.489,.108,.474,.039)
        else if(dust) {
          for(const s of signs)bar(iron,.297*s,.631,0,.061,.578,.094)
          deck(housing,0,.957,0,.737,.052,.616,-.036)
        } else duct(amber,x,.933,0,.06,.129,.079,10)
      }
      break
    }
    case 'vent': {
      for(const s of signs)bar(ink,s*.316,.091,0,.115,.182,.876)
      pier(housing,0,.124,-.023,.926,.494,.821,.082,.887,.861)
      bar(rubber,-.019,.378,.416,.701,.319,.048)
      for(const h of [.312,.429])bar(weathered,-.019,h,.447,.646,.047,.061)
      if(ice) {
        cast(p.rib,0,.733,0,.853,.312,.843,.138)
        for(const s of signs)bar(ink,s*.183,.911,0,.207,.068,.571)
      } else if(dust) {
        for(const s of signs)bar(iron,s*.302,.714,.055,.066,.377,.209)
        deck(soot,0,.945,-.032,.963,.053,.89,-.151,.913)
        bar(ink,.014,.662,-.046,.675,.119,.643)
      } else {
        duct(ink,0,.589,.028,.197,.287,.336,14)
        g.band(weathered,[0,0,.028],.742,.922,.376,.294,0,14,vertical)
        bar(grey,.006,.914,.027,.675,.059,.048)
      }
      break
    }
    case 'cistern': {
      pier(iron,0,0,0,.884,.148,.788,.052)
      const x=dust?-.081:.045
      const r=ice?.39:dust?.307:.344
      g.turn(housing,[x,0,.013],[[.117,0],[.117,r-.127],[.203,r],[.744,r],[.832,r-.109],[.871,0]],14,vertical)
      duct(steelCap(ice),x,.833,.013,.119,.121,.097,10)
      const s=dust?1:-1
      if (ice) {
        cast(grey,x,.367,.396,.392,.311,.146,.061)
        bar(glow,x,.381,.47,.188,.048,.022)
      } else {
        bar(ink,s*.379,.448,.136,.096,.779,.146)
        bar(p.frame,s*.244,.784,.13,.335,.149,.151)
        if(dust)deck(bronze,.016,.969,.017,.896,.047,.748,-.121,.936)
        else g.band(weathered,[x,0,.013],.516,.583,r+.021,r-.016,0,14,vertical)
      }
      break
    }
    case 'collector': {
      pier(iron,0,0,0,.902,.113,.712,.084)
      const z=ice?.18:-.198
      const slope=ice?.572:dust?-.643:-.489
      const y=ice?.283:dust?.894:.856
      const hinge=y+slope*(z+.4295)/.869-.041
      for(const s of signs) {
        bar(p.frame,.292*s,(hinge+.08)/2,z,.076,hinge-.08,.102)
        brace(iron,[.292*s,.104,-z*1.31],[.292*s,hinge-.059,z],.059)
      }

      deck(housing,0,y,.005,.941,.114,.869,slope,.896,.119)
      deck(rubber,0,y+.064+slope*.0558,.005,.821,.031,.772,slope*.889,.799,.041)
      if(ice)bar(p.trim,.015,.252,-.392,.868,.064,.08)
      else if(dust)bar(iron,.01,.919,-.396,.887,.097,.102)
      else brace(grey,[-.407,.699,-.043],[.399,.699,-.043],.044)
      break
    }
    case 'rail':
      for(const s of signs) {
        pier(tarmac,.363*s,0,0,.227,.126,.787,.038,.187,.472)
        bar(iron,.363*s,.523,.056,.081,.89,.133)
        if(ice||s<0)brace(iron,[.363*s,.073,-.258],[.363*s,.647,.056],.051)
      }
      g.pipe(ice?grey:dust?bronze:p.frame,[-.45,.917,.041],[.45,.917,.041],.075,10)
      for(const y of dust?[.397,.569,.738]:[.369,.537])bar(weathered,0,y,.034,.78,.047,.095)
      if(ice)cast(housing,.163,.672,.016,.197,.24,.27,.041)
      break
    case 'pump': {
      pier(ink,0,0,0,.971,.128,.788,.053)
      cast(housing,-.184,.459,.018,.512,.724,.712,ice?.121:.063)
      bar(rubber,-.197,.47,.383,.411,.319,.042)
      bar(glow,-.259,.523,.409,.167,.052,.018)
      const x=dust?.303:.233
      duct(iron,x,.114,-.12,.65,.151,.122)
      bar(steelCap(ice),x-.13,.729,-.08,.362,.126,.223)
      if(ice) {
        deck(p.frame,-.003,.948,-.007,.959,.061,.864,-.126)
        for(const s of signs)bar(iron,.27*s,.774,-.104,.064,.322,.077)
      }
      else if(dust) {
        bar(iron,x,.798,-.119,.129,.384,.119)
        bar(bronze,x,.911,-.12,.274,.061,.267)
      }else {
        g.pipe(weathered,[x,.401,-.09],[x,.401,.381],.128,10)
        bar(ink,x,.805,-.12,.118,.22,.155)
        bar(p.trim,x,.898,-.12,.233,.078,.214)
      }
      break
    }
  }
}

const steelCap=(frozen:boolean)=>frozen?grey:weathered
