import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { metal, formedTube } from '../../port/metalwork'
import { Y, Z, X } from '../../vessel/geometry'
import { equipment, type Equipment, both, gun, seal, nickel, concrete, steel, black,
  brass, ash, yellow, running, lamp, cold } from './portEquipment'

// Range. A transverse trough takes the runoff from the daylight roof
// into a high cistern at the west corner. Three parallel pairs of ribs
// continue from the pump room through the depth of the collector.
function rain(b:Equipment){
  const {t,mid,fine,box,panel,fan,bay,emblem,coat,dye,barrel,nut}=b
  box(ash,0,.34,-13.381,28.74,.68,6.918,.221)
  box(concrete,0,2.939,-13.467,28.171,4.928,6.601,.268)
  box(seal,0,5.258,-13.414,28.583,.273,6.953,.076)
  box(dye,0,5.425,-13.423,28.817,.222,7.189,.087)
  // Rainwater reclaim drum, two isolation bands and removable hatch.
  box(gun,-11.624,5.719,-13.788,5.024,.818,5.497,.09)
  barrel(coat,-11.624,6.092,-13.811,2.386,4.548)
  barrel(steel,-11.624,10.599,-13.811,1.138,.41)
  panel(gun,-11.618,9.561,-11.405,1.958,1.693,.485,.099)
  emblem('seal',-11.618,9.547,-11.341,1.496,1.421,running)
  for(const s of both){
    const x=s<0?-11.891:12.886
    box(ash,x,.327,3.025,3.111,.654,2.979,.191)
    box(concrete,x,3.212,3.025,2.131,5.829,2.399,.079)
    panel(coat,x,3.419,4.306,1.802,4.596,.237,.093)
    panel(steel,x,5.824,4.436,2.785,.481,2.819,.046)
    panel(black,x,2.133,4.392,1.291,1.954,.113,.039)
    panel(running,x,2.538,4.409,1.036,.123,.029)
    if(mid)for(const hand of both){
      const a=x+hand*1.025
      t.pipe(steel,[a,.512,4.199],[a,5.99,4.199],.117,fine?16:8)
      for(const y of [.87,2.971,4.881]){
        box(dye,a,y,4.143,.329,.133,.456,.021)
        nut(a,y,4.371)
      }
    }
  }
  box(steel,0,6.226,3.261,28.037,.917,1.227,.123)
  box(gun,0,6.185,-10.258,28.328,1.318,1.033,.088)
  const panelGlass=metal.glass(0x234247)
  for(let i=0;i<7;i++){
    const x=(i-3)*4.036
    box(dye,x,6.794,-1.296,4.001,.503,18.411,.117)
    for(const side of both){
      const q=x+side*1.665
      box(steel,q,6.481,-1.053,.224,1.157,17.839,.045)
      if(mid){
        box(nickel,q,7.183,-1.024,.369,.29,17.934,.073)
        box(gun,q,5.921,-1.059,.398,.141,17.967)
        for(const z of [-7.696,1.52,5.741])
          box(brass,q,6.289,z,.319,.787,.161)
      }
    }
    for(let j=0;j<(mid?5:1);j++){
      const z=mid?5.887-j*3.433:-.979
      box(panelGlass,x,7.045,z,3.014,.209,mid?3.323:17.091,.065)
      if(fine)for(let k=0;k<4;k++)
        box(steel,x+(k-1.5)*.735,7.16,z,.023,.034,3.162)
    }
    if(mid)for(const z of [-4.21,5.981]){
      box(gun,x,6.457,z,2.875,.231,.643,.051)
      box(lamp,x,6.334,z,2.701,.032,.332)
    }
  }
  panel(gun,0,6.795,7.995,28.678,.874,.411,.083)
  panel(coat,-8.207,6.895,8.022,9.585,1.549,.457,.073)
  emblem('signature',-8.206,6.893,8.083,6.48,1.175,running)
  if(mid){
    // Scupper from the collector terminates inside the tower casing.
    formedTube(t,brass,[[-9.593,7.177,-12.25],[-8.295,7.177,-12.25],
      [-8.295,6.371,-12.25],[-8.295,6.371,-9.971]],.159,.323,fine?14:8)
    for(let i=0;i<7;i++)bay(-7.824+3.264*i,.669,-10.024,2.906,4.121,i)
    for(const x of [-12.249,-10.617]){
      t.pipe(brass,[x,.621,-10.07],[x,4.939,-10.07],.169,14)
      for(const y of [1.19,3.927])box(dye,x,y,-10.242,.552,.24,.953,.027)
    }
    for(const x of [1.458,6.14,10.825])fan(x,5.551,-13.97,1.785)
    for(let j=0;j<10;j++){
      const x=-2.671+j*1.72
      panel(steel,x,6.823,8.052,1.66,.452,.104)
      if(fine)for(const s of both)nut(x+.69*s,6.83,8.052)
    }
  }
}

// Frost. Solid lateral air curtains direct the jet across the ceiling,
// not into the return lane. Separate upstream and downstream heater
// banks lift vertically through sealed openings in the snow shed.
function thaw(b:Equipment){
  const {mid,fine,box,panel,emblem,bay,coat,dye,nut,barrel,fan,t}=b
  box(steel,0,3.937,-13.517,28.517,7.122,6.807,.241)
  box(dye,0,.476,-13.417,28.992,.952,7.317,.193)
  for(const s of both){
    const x=s===1?13.079:-12.344
    const w=s===1?2.851:4.007
    box(gun,x,3.456,-1.121,w,6.912,17.024,.117)
    for(let i=0;i<4;i++){
      const z=5.104-i*4.219
      box(coat,x,3.371,z,w+.081,6.728,4.124,.097)
      if(mid){
        box(dye,x,1.106,z,w+.153,1.962,3.996,.053)
        box(ash,x,4.397,z,w+.158,3.711,3.689,.089)
        for(let j=0;j<6;j++)
          box(j===2?steel:gun,x,3.148+.511*j,z,w+.196,.374,3.478)
      }
    }
    panel(dye,x,3.783,7.46,w-.025,6.413,.327,.119)
    panel(nickel,x,3.915,7.508,w-.481,5.54,.112,.112)
    panel(black,x,3.931,7.541,w-.707,5.108,.075,.091)
    panel(cold,x,3.748,7.55,.303,3.159,.031)
    box(gun,7.621*s,9.109,-13.774,5.899,.78,5.991,.16)
    box(coat,7.62*s,10.611,-13.732,5.786,2.431,5.824,.167)
    box(steel,7.61*s,11.819,-13.786,5.954,.526,5.965,.128)
    barrel(dye,7.62*s,12.019,-13.736,2.368,.837)
    if(mid){
      fan(7.62*s,12.915,-13.736,2.188)
      for(let j=0;j<4;j++)
        panel(dye,7.607*s,9.765+j*.462,-10.767,5.108,.329,.289)
      for(const k of both)for(let i=0;i<11;i++){
        const y=1.778+i*.433
        panel(steel,x+.577*k,y,7.595,.483,.266,.139)
        if(fine)nut(x+.665*k,y,7.595,.051)
      }
    }
  }
  box(dye,0,6.675,-4.235,29.122,2.375,24.428,.18)
  box(gun,0,7.834,-4.221,29.349,.521,24.514,.12)
  for(let i=0;i<6;i++){
    const x=(i-2.5)*4.814
    box(coat,x,8.393,-4.179,4.763,.873,24.492,.149)
    if(mid)for(const z of [-9.128,-3.434,2.292,6.213]){
      box(gun,x,5.346,z,4.063,.532,.86,.077)
      box(i%3===0?lamp:cold,x,5.071,z,3.317,.058,.537)
      if(fine)for(let j=0;j<4;j++)box(steel,x+(j-1.5)*.777,5.083,z,.039,.132,.613)
    }
  }
  panel(coat,0,6.837,8.178,28.866,1.94,.516,.197)
  panel(dye,1.201,6.855,8.211,12.946,1.732,.362,.117)
  emblem('name',1.142,6.863,8.272,8.478,1.161,cold)
  emblem('seal',-3.961,6.862,8.272,1.451,1.162,cold)
  if(mid){
    for(let i=0;i<6;i++)bay(-8.442+3.41*i,1.028,-9.958,3.15,3.756,i)
    for(const s of both)for(let i=0;i<6;i++){
      const x=s===1?8.27+i*.999:-6.501-i*.974
      panel(gun,x,6.754,8.199,.814,1.103,.098)
      if(fine)for(let j=0;j<5;j++)
        panel(j===1?nickel:steel,x,6.356+j*.191,8.256,.741,.117,.116)
    }
    for(const s of both)
      formedTube(t,metal.enamel(0xb87936),[[s*4.5,8.606,-8.975],[s*4.5,9.012,-8.975],
        [s*7.831,9.012,-8.975],[s*7.831,9.012,-11.743]],.152,.29,fine?16:9)
  }
}

// Copper. Dry coolers between two pylons, with one forward bank of
// slatted sun screens hanging over the charging stand. The return lane
// remains open to the yard and the screened fans are visible from above.
function dust(b:Equipment){
  const {t,box,panel,emblem,coat,dye,mid,fine,bay,barrel,nut,fan}=b
  box(concrete,0,.504,-13.529,28.744,1.008,6.778,.153)
  box(gun,0,2.633,-13.589,28.157,3.842,6.331,.175)
  box(ash,0,4.636,-13.513,28.764,.619,7.042,.142)
  box(dye,-10.898,7.207,-13.578,5.756,4.687,6.28,.143)
  barrel(coat,-10.839,9.474,-13.659,2.699,3.569)
  barrel(ash,-10.839,13.015,-13.659,2.29,.617)
  barrel(steel,-10.834,13.558,-13.643,1.981,.352)
  box(dye,9.679,5.41,-13.701,8.242,1.096,5.936,.067)
  for(const x of [7.721,11.676])barrel(steel,x,5.836,-13.651,1.742,4.876)
  for(let i=0;i<3;i++){
    const x=-4.917+2.999*i
    box(coat,x,6.794,-13.674,2.773,3.916,5.62,.119)
    if(mid){
      fan(x,8.886,-13.622,1.273)
      for(let j=0;j<8;j++)panel(gun,x,5.439+j*.387,-10.76,2.362,.254,.19)
    }
  }
  for(const s of both){
    const x=s>0?12.847:-12.151
    box(steel,x,.599,-5.903,2.88,1.198,3.832,.155)
    box(coat,x,4.162,-5.781,2.092,6.962,3.467,.187)
    panel(gun,x,4.513,-3.999,1.682,5.443,.336,.031)
    panel(yellow,x,3.733,-3.964,.46,2.923,.11)
    box(dye,x,7.226,-.368,1.11,1.364,14.81,.11)
    t.beam(steel,[x,6.152,-5.775],[x,6.654,3.442],.441,.52,.043)
    if(mid)for(const k of both){
      const a=x+.921*k
      t.pipe(steel,[a,.956,-4.22],[a,7.087,-4.22],.144,fine?18:8)
      for(let j=0;j<4;j++){
        const y=1.564+1.291*j
        box(gun,a,y,-4.324,.453,.24,.722,.032)
        nut(a,y,-3.963,.11)
      }
    }
  }
  box(gun,0,7.611,-5.737,28.815,1.103,1.056,.072)
  box(dye,0,7.003,6.577,28.986,1.562,1.034,.111)
  // A solid radiator cover on the west, replaceable slats to the east.
  for(let i=0;i<5;i++){
    const x=-11.446+i*5.732
    box(steel,x,7.249,.33,.278,.618,13.574,.036)
    if(i<2)box(dye,x,7.632,.31,5.607,.221,11.235,.05)
    else {
      const count=mid?13:8
      for(let j=0;j<count;j++){
        const z=-5.49+11.514*(j+.5)/count
        box(j%4?ash:coat,x,7.827,z,5.622,.737,7.435/count,.052)
      }
    }
  }
  panel(coat,7.203,7.064,7.558,11.538,1.986,.66,.106)
  emblem('name',8.456,7.086,7.61,6.488,1.332,gun)
  emblem('seal',3.12,7.086,7.612,1.397,1.432,lamp)
  if(mid){
    for(let i=0;i<9;i++)bay(-11.902+2.97*i,1.126,-10.213,2.835,3.052,i+1)
    for(let j=0;j<7;j++)panel(j===0?lamp:brass,-12.749+1.783*j,6.885,7.157,1.507,.757,.114)
    for(const s of both){
      const x=-10.884+1.538*s
      t.pipe(nickel,[x,4.699,-10.582],[x,9.711,-10.582],.138,16)
      for(const y of [5.841,7.439,8.894])
        box(ash,x,y,-10.661,.455,.314,.746,.057)
    }
    if(fine)for(let i=0;i<2;i++){
      const x=-10.838,y=13.599+i*.126
      t.turn(coat,[x,y,-13.655],[[-.094,1.803],[-.078,2.119],[.023,2.112],[.036,1.853]],36,[Y,Z,X])
    }
  }
}

export function portHouse(g:Works,theme:PortTheme,detail:number){
  const floor=equipment(g,theme,detail)
  if(theme==='ice')thaw(floor)
  else if(theme==='badlands')dust(floor)
  else rain(floor)
}
