import { X, Y, Z } from '../../vessel/geometry'
import { signs } from '../../motorpool/shop'
import { metal } from '../../port/metalwork'
import { rail, channel } from './expressFixtures'
import { type Pilot, rim, edge, inside, rubber, sill, ironwork, plate } from './pilot'

// The windscreen clamps end at y+z=13.98. The lower drip rail and
// washer feeds sit in front of that fold, clear of both pane charts.
// Keep a dark leading edge on all three cowls to limit reflections.
export function weatherhead(p:Pilot){
  const {r,t,ice,sand,body,shell}=p
  const enamel=ice?metal.enamel(0x88989e):sand?metal.ceramic(0x96836c):body
  // Load-carrying margin under the removable tops. The inboard scarf
  // keys into the roof over the pressure diaphragm at station 8.372.
  t.loft(sill,[
    [7.649,2.19,.397,.162,0,4.085],
    [8.415,2.352,.373,.209,0,4.165],
    [9.323,2.266,.28,.134,0,4.188],
    [9.963,2.183,.109,.091,0,4.052],
  ],[0,0,0],[Z,X,Y])
  for(const s of signs){
    // Shingled flashing. The lower edge buries in the return of the
    // base along the whole length. Centre dark gap is a drained chase.
    const x=1.083*s,bend=r.near?1:0
    t.loft(enamel,[
      [7.893,.953,.057,.037*bend,0,4.469],
      [8.412,.989,.062,.041*bend,0,4.538],
      [9.323,.987,.064,.041*bend,0,4.469],
      [9.978,.972,.063,.04*bend,0,4.158],
    ],[x,0,0],[Z,X,Y])
    // Distinct route appliances share the same anchor bed at the side
    // stile. The polar blower is continuous, the desert intake is dry.
    if(!r.near){
      if(ice)plate(p,shell,s*1.162,4.138,1.764,.151,0,9.918,10.049)
      else if(sand)plate(p,inside,s*1.114,4.134,1.67,.179,0,9.927,10.035)
      else plate(p,rail,s*1.138,4.118,1.758,.132,0,9.942,10.063)
      continue
    }
    if(ice){
      plate(p,shell,s*1.162,4.138,1.764,.151,0,9.918,10.028)
      t.box(ironwork,[s*1.154,4.109,10.032],[1.413,.041,.031])
      // Recessed edge heaters with a shoe for each half-cover.
      t.box(rim,[s*1.155,4.107,10.046],[1.351,.012,.021])
      for(const u of [.424,1.338,1.921]){
        t.box(body,[s*u,4.162,10.012],[.066,.124,.092])
        t.pipe(edge,[s*u,4.153,10.052],[s*u,4.153,10.073],.019,6)
      }
    }else if(sand){
      plate(p,inside,s*1.114,4.134,1.67,.179,0,9.927,10.035)
      for(const y of [4.095,4.159])
        t.box(rail,[s*1.111,y,10.041],[1.467,.019,.043])
      for(const u of [.366,.922,1.407,1.868])
        t.box(rim,[s*u,4.128,10.047],[.037,.155,.082])
    }else{
      channel({t},rail,[s*1.138,4.118,9.942],Z,1.758,.132,.121,.026)
      // Water drops outward through the last section, off the glass.
      t.box(body,[s*1.065,4.116,10.019],[1.517,.049,.092])
      t.box(rim,[s*1.92,4.093,10.009],[.081,.102,.143])
      t.pipe(sill,[s*1.92,4.082,10.009],[s*1.92,4.009,10.009],.029,10)
    }
    // Replaceable top rails follow the actual bend in the flashing.
    for(const u of [.196,1.892]){
      t.beam(rubber,[s*u,4.557,8.603],[s*u,4.531,9.311],.066,.053)
      t.beam(rail,[s*u,4.529,9.299],[s*u,4.237,9.919],.058,.046)
    }
    // Cam locks close on the shoulder. Each has a captive hex.
    t.box(rail,[s*2.296,4.181,8.728],[.10,.259,.424])
    t.box(rubber,[s*2.343,4.173,8.729],[.056,.163,.334])
    for(const z of [8.619,8.837])
      t.pipe(edge,[s*2.358,4.176,z],[s*2.396,4.176,z],.031,6)
  }
  // Passive inspection camera. A matte shroud shades the lens, with
  // no additional emitter or unsupported status lamps above the glass.
  plate(p,ironwork,0,4.121,.421,.217,.052,9.871,10.026)
  if(r.near){
    plate(p,rubber,0,4.114,.319,.151,0,10.006,10.047)
    t.box(rail,[0,4.212,10.039],[.361,.041,.118])
    t.pipe(rim,[0,4.118,10.042],[0,4.118,10.076],.062,12)
    t.pipe(metal.turned(0x162534),[0,4.118,10.072],[0,4.118,10.091],.045,12)
    for(const s of signs)t.box(inside,[s*.111,4.107,10.047],[.036,.053,.033])
  }
}
