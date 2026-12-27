import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { X, Z, type V } from '../../vessel/geometry'
import { type Bench, bench, edge, ember, glass, hood, linen, oxide, pair, seal, soot, strip, zinc } from './workbench'

// Tool Hire. A returned component is held in a bench fixture on the dry
// side of the fume arm. Nothing projects below y=1.96 over the feed bench.
function repair(b: Bench) {
  const { t,view,box,at,pan,stamp,bolt,wear,coat,lamp,accent,lod,fine,ice,dry }=b
  const title=ice?'SEALS':dry?'PURGE':'REWIND'
  pan(soot,0,3.037,.049,1.06,2.052,.121,.116)
  pan(zinc,0,3.042,.117,.989,1.864,.039,.093)
  pan(seal,0,3.053,.144,.86,1.711,.032,.069)
  hood(b,0,4.131,.049,1.198,ice?.501:dry?.63:.562)
  // Below the trapped lamp a worn jaw drawer bridges the two vertical ways.
  pan(coat,0,2.194,.272,1.115,.357,.457,.054)
  box(zinc,0,2.383,.291,1.087,.049,.443)
  box(soot,0,2.206,.509,.882,.209,.038)
  stamp(title,linen,0,2.206,.528,.118)
  for (const s of pair) {
    box(coat,s*.455,3.159,.201,.074,1.513,.109)
    if (lod) {
      box(edge,s*.457,3.108,.262,.032,1.26,.027)
      box(accent,s*.454,2.547,.276,.086,.127,.063)
      bolt(s*.456,2.55,.3075)
      bolt(s*.467,2.185,.5005,.019)
    }
  }
  if (ice) {
    // Insulated two-post test stand. A seal carrier sits between the
    // heated platens. The high-pressure dial faces the service aisle.
    for (const s of pair) {
      const x=s*.252
      t.pipe(zinc,at(x,2.399,.308),at(x,3.478,.308),.042,lod?10:6)
      box(soot,x,2.573,.308,.137,.29,.124)
      box(accent,x,2.911,.308,.118,.26,.125)
      if (fine) for (const y of [2.476,2.548,2.62]) box(edge,x,y,.37,.109,.032,.012)
    }
    pan(coat,0,3.431,.282,.714,.273,.286,.042)
    pan(zinc,0,2.878,.302,.647,.127,.213,.036)
    t.band(seal,at(0,2.648,.315),-.061,.057,.195,.114,0,lod?18:10,view)
    t.band(edge,at(0,3.422,.427),-.013,.036,.117,0,0,lod?16:8,view)
    if (lod) {
      t.pipe(glass,at(0,3.422,.45),at(0,3.422,.464),.106,16)
      t.beam(lamp,at(-.025,3.401,.465),at(.066,3.476,.465),.011,.009)
      box(zinc,0,3.136,.313,.157,.388,.113)
    }
  } else if (dry) {
    // The open filter rack has one partly withdrawn pleated insert.
    box(zinc,0,3.127,.206,.727,1.064,.109)
    for (let i=0;i<3;i++) {
      const y=2.753+i*.344, z=i===1?.424:.283
      pan(i===1?accent:coat,0,y,z,.714,.313,z*2-.348,.044)
      box(soot,0,y,z*2-.166,.593,.207,.034)
      if (!lod) continue
      const n=fine?12:7
      for (let j=0;j<n;j++) {
        const x=.52*(j/(n-1)-.5)
        t.beam(j%4?zinc:oxide,at(x-.034,y-.088,z*2-.15),at(x+.034,y+.088,z*2-.14),.027,.024)
      }
      box(lamp,.326,y,z*2-.173,.023,.066,.017)
    }
  } else {
    // A grooved take-up reel and a spare conductor tail, held in the
    // lower vise. The dim glass centre leaves the hollow hub visible.
    const c=at(-.057,3.126,.162), n=lod?18:10
    t.band(zinc,c,-.014,.061,.374,.127,0,n,view)
    t.band(accent,c,.038,.229,.322,.139,0,n,view)
    t.band(soot,c,.197,.241,.373,.21,0,n,view)
    t.band(edge,c,.161,.26,.151,.103,0,n,view)
    if (lod) {
      for (let i=0;i<5;i++) {
        const a=i*2*Math.PI/5+.29
        const dot=(r:number):V=>at(-.057+r*Math.cos(a),3.126+r*Math.sin(a),.402)
        t.beam(i?zinc:coat,dot(.133),dot(.313),.051,.047)
      }
      t.pipe(accent,at(.244,3.019,.306),at(.189,2.47,.311),.024,7)
      box(soot,.191,2.475,.302,.215,.157,.17)
      box(zinc,.185,2.526,.365,.116,.077,.087)
    }
    if (fine) for (let i=0;i<5;i++)
      t.band(i===1?oxide:edge,c,.061+.026*i,.07+.026*i,.33,.314,0,16,view)
  }
  if (fine) {
    wear(0,2.115,.5005,.871,.076,9,3.04)
    wear(-.09,2.369,.5005,.721,.044,6,9.42)
  }
}

// Charge. The lockout is on the mounting side of the parked trike. The
// collector passes over it with 280 mm to spare. Only two narrow feeds
// climb on the outside of the full swing envelope of the pantograph.
function breaker(b: Bench) {
  const { t,at,pan,box,stamp,wear,bolt,lod,fine,ice,dry,coat,accent,lamp }=b
  box(soot,0,.103,.358,1.974,.206,.618)
  pan(zinc,0,.251,.339,1.871,.177,.611,.044)
  const back=ice?.223:dry?.165:.188
  pan(coat,0,1.297,back,1.77,2.054,back*2,.138)
  hood(b,0,2.475,.017,2.043,ice?.676:dry?.746:.629)
  for (const s of pair) {
    const x=s*.571
    t.pipe(seal,at(x,2.006,.235),at(x,5.88,.235),ice?.066:.044,lod?9:6)
    if (lod) {
      box(zinc,x,5.782,.228,.198,.202,.171)
      for (const y of [2.693,4.653]) box(coat,x,y,.233,.149,.115,.151)
      if (fine) for (const y of [2.735,4.695]) bolt(x,y,.3085)
    }
  }
  const cover=back*2
  pan(soot,0,1.786,cover+.011,1.586,.689,.081,.098)
  pan(glass,-.142,1.794,cover+.057,1.142,.47,.028,.044)
  stamp('ISOLATE',linen,-.137,1.872,cover+.071,.147)
  strip(b,-.137,1.69,cover+.071,.916,lamp)
  pan(ice?accent:oxide,.61,1.783,cover+.091,.191,.509,.117,.038)
  if (lod) {
    box(edge,.61,1.813,cover+.164,.056,.209,.05)
    box(soot,.61,1.916,cover+.208,.146,.089,.058)
  }
  if (ice) {
    // Insulated breaker doors with tall, mitten-sized over-centre pulls.
    for (const s of pair) {
      const x=.398*s
      pan(soot,x,.875,.467,.75,.969,.072,.089)
      pan(coat,x,.876,.518,.692,.914,.049,.078)
      const a=x-s*.211
      for (const k of pair) box(zinc,a,.878+k*.202,.572,.117,.056,.109)
      box(accent,a,.878,.635,.051,.475,.055)
      if (lod) {
        for (const k of pair) box(zinc,x+s*.324,.883+k*.316,.534,.087,.118,.052)
        wear(x,.569,.5425,.453,.121,7,x*6)
      }
    }
  } else if (dry) {
    // Sand drop-out and an angled intake hidden beneath an upper lip.
    pan(seal,0,.881,.391,1.513,.951,.14,.076)
    for (let i=0;i<(lod?6:3);i++) {
      const y=.624+i*(lod?.119:.238)
      const a=Math.SQRT1_2
      t.loft(i===0?accent:zinc,[[-.668,.023,.116,.012],[.668,.023,.116,.012]],
        at(0,y,.537),[b.across[0],[a,a,0],[a,-a,0]])
    }
    box(oxide,0,.458,.52,1.322,.123,.154)
  } else {
    // Disconnect sockets above a sloped drip tray.
    const n=lod?14:8
    for (const s of pair) {
      const x=s*.386
      pan(soot,x,.921,.403,.66,.739,.127,.068)
      t.band(zinc,at(x,.956,.457),-.011,.096,.244,.167,0,n,b.view)
      t.band(seal,at(x,.956,.442),.012,.041,.168,0,0,n,b.view)
      if (lod) {
        for (const k of pair)
          t.pipe(edge,at(x+k*.062,.959,.481),at(x+k*.062,.959,.548),.023,7)
        box(ember,x,.632,.472,.155,.028,.014)
      }
    }
    pan(accent,0,.451,.498,1.593,.123,.289,.044)
  }
  if (fine) wear(0,.318,.6445,1.69,.103,13,1.03)
}
// Fleet Wash. Reinforced backplate and a low sump form a free-standing
// water return. Its wet face looks across the wash lane. The overhead
// feeds are inboard of the existing side lights and outside the spray run.
function returnPlant(b: Bench) {
  const {t,at,pan,box,stamp,bolt,wear,lod,fine,ice,dry,coat,accent,lamp,view}=b
  const count=fine?16:lod?10:6
  pan(soot,0,.143,.524,2.17,.286,.911,.074)
  pan(zinc,0,.297,.536,2.127,.097,.847,.034)
  pan(coat,0,1.511,.191,2.017,2.612,.309,.174)
  pan(soot,0,1.339,.36,1.808,1.86,.078,.155)
  hood(b,0,2.837,.035,2.306,dry?1.204:ice?1.078:1.123)
  pan(seal,0,2.39,.4,1.691,.361,.194,.036)
  stamp(ice?'HEAT RETURN':dry?'GRIT TRAP':'GREYWATER',lamp,-.132,2.394,.497,.135)
  if (lod) {
    box(accent,.631,2.392,.513,.198,.219,.056)
    box(soot,.631,2.393,.541,.139,.161,.021)
    box(lamp,.632,2.436,.552,.079,.031,.006)
    wear(0,.323,.9595,1.91,.058,14,8)
    wear(-.183,2.253,.497,1.125,.031,8,.58)
  }
  for (const s of pair) {
    const x=s*.742
    t.pipe(ice?coat:dry?oxide:zinc,at(x,2.586,.219),at(x,4.6,.219),ice?.099:.073,count)
    if (lod) {
      box(soot,x,4.512,.22,.314,.188,.31)
      for (const y of [3.089,4.202]) {
        t.pipe(accent,at(x,y-.051,.219),at(x,y+.051,.219),.118,count)
        if (fine) t.pipe(edge,at(x,y-.012,.219),at(x,y+.012,.219),.126,count)
      }
      box(zinc,x,1.297,.427,.102,1.67,.105)
      for (const y of [.599,2.038]) bolt(x,y,.4795,.023)
    }
  }
  if (ice) {
    // Two insulated return headers with split blankets and ceramic saddles.
    for (const s of pair) {
      const x=s*.366
      pan(zinc,x,1.279,.534,.613,1.579,.381,.131)
      pan(coat,x,1.304,.711,.543,1.398,.252,.094)
      for (const j of pair) box(soot,x,1.288+j*.449,.802,.625,.107,.153)
      box(seal,x,1.303,.847,.163,.671,.052)
      box(ember,x,1.286,.869,.047,.419,.023)
      if (!lod) continue
      for (const k of pair) {
        box(accent,x+k*.202,1.299,.834,.052,.786,.067)
        box(zinc,x,1.288+k*.452,.879,.196,.089,.044)
      }
      if (fine) for (let j=0;j<7;j++) box(edge,x+.055,1.104+.067*j,.873,.041,.008,.009)
    }
  } else if (dry) {
    // Removable grit separator. Wide upper throat, long taper, short
    // dump collar and an ochre drawer that can be pulled across the aisle.
    pan(oxide,0,.521,.631,1.286,.374,.613,.052)
    pan(zinc,0,.544,.955,.654,.134,.058,.038)
    const c=at(0,0,.716)
    t.turn(coat,c,[[.691,0],[.691,.124],[.881,.124],[1.311,.375],
      [1.834,.375],[2.056,.181],[2.056,0]],count,[[0,1,0],b.across[2],b.across[0]])
    t.pipe(soot,at(0,2.03,.716),at(0,2.168,.716),.119,count)
    t.pipe(zinc,at(0,2.126,.713),at(0,2.126,.363),.094,count)
    for (const y of [1.359,1.811])
      t.pipe(accent,at(0,y-.029,.716),at(0,y+.029,.716),.399,count)
    if (lod) {
      for (const s of pair) {
        const x=.554*s
        t.beam(zinc,at(.28*s,1.785,.791),at(x,1.785,.383),.09,.086)
        t.pipe(soot,at(x,.697,.567),at(x,1.765,.567),.072,count)
        t.pipe(edge,at(x,1.759,.565),at(x,1.759,.336),.066,count)
      }
      wear(.013,.473,.9375,.833,.093,7,4.98)
    }
  } else {
    // Alpine return strainer. The sight port is dark below the ring, with
    // a graduated sample column and a mechanical bypass on the right.
    const o=at(-.209,1.278,.378)
    t.band(coat,o,-.071,.333,.568,0,0,count*2,view)
    t.band(zinc,o,.311,.429,.477,.343,0,count*2,view)
    t.band(glass,o,.316,.406,.36,0,0,count*2,view)
    t.pipe(accent,at(.587,.326,.614),at(.587,2.227,.614),.091,count)
    box(soot,.587,2.129,.484,.275,.172,.279)
    if (lod) {
      for (let i=0;i<8;i++) {
        const a=i*Math.PI/4+.13
        bolt(-.209+.411*Math.cos(a),1.278+.411*Math.sin(a),.807,.033)
      }
      box(edge,.586,1.418,.722,.189,.782,.103)
      box(seal,.587,1.406,.781,.102,.634,.041)
      box(lamp,.587,1.267,.803,.046,.276,.009)
      for (const y of [.841,1.99]) t.pipe(soot,at(.314,y,.591),at(.63,y,.591),.069,count)
      t.pipe(accent,at(.309,1.992,.593),at(.309,.843,.593),.042,count)
      for (let i=0;i<5;i++) {
        const x=-.209+.113*(i-2)
        box(zinc,x,1.278,.783,.019,i%4===0?.505:.661,.043)
      }
    }
  }
  if (fine) for (let j=0;j<16;j++) {
    const x=.121*(j-7.5)
    box(soot,x,.222,.981,.068,.058,.009)
  }
}

const west: V=[-1,0,0]

export function serviceBay(g: Works, theme: PortTheme, name: string, lod: number) {
  if (name==='TOOL HIRE') repair(bench(g,theme,lod,[3.414,0,-1.24],Z))
  if (name==='CHARGE') breaker(bench(g,theme,lod,[-2.33,0,0],X))
  if (name==='FLEET WASH') returnPlant(bench(g,theme,lod,[3.81,0,1.628],west))
}
