import { finish } from '../../frontage/stock'
import { sides } from '../../urban/admiralty/works'
import type { Jig } from './plating'

// The Alpine stand sheds water across the slope into two longitudinal
// catch rails. Inspection covers stop before the edge of the bearing.
export function stormRails({d,p,bar,run,socket,first}:Jig){
  for(const s of sides){
    bar(s*76,0,49,178,p.bed,finish.drainage,16)
    bar(s*76,0,45,174,p.road,finish.carrier,15)
    if(first){
      bar(s*74,0,28,163,p.band,finish.refractory,12)
      bar(s*71,0,7.4,148,p.plate,finish.machined,3)
      bar(s*71,0,2.6,145,p.rubber,finish.mooring)
      bar(s*60,0,3.6,121,p.foot,finish.edge)
    }else{
      // Split runners let a lateral tug pass between the two shoes.
      bar(s*78,0,63,28,p.field,finish.carrier,7)
      bar(s*78,0,54,19,p.plate,finish.machined)
      for(const q of sides){
        bar(s*74,q*48,35,65,p.band,finish.refractory,9.5)
        bar(s*72,q*47,12,53,p.road,finish.mooring,5)
        bar(s*72,q*47,4,48,p.plate,finish.machined)
        bar(s*77,q*10,43,1.42,p.gold)
      }
    }
    for(const q of sides){
      // White stop shoes follow the two milled cuts at 45 degrees.
      bar(s*93,q*41,4.4,39,p.bone)
      run(s*93,q*59,s*71,q*81,4.4,p.bone)
      bar(s*62,q*81,20,4.4,p.bone)
      run(s*60,q*55,s*82,q*77,2.64,p.rubber,finish.drainage)
      bar(s*87,q*35,2.23,50,p.rubber,finish.drainage)
      socket(s*77,q*(first?42:51),false)
      bar(s*63,q*24,5.8,13.4,p.gold)
      if(d.mid){
        bar(s*100,q*24,4.69,39.8,p.bed,finish.drainage)
        for(let i=0;i<5;i++)bar(s*100,q*(8+i*7.9),4.7,1.75,p.foot,finish.extrusion)
        for(const k of sides)bar(s*(82+k*1.2),q*39,.34,54,p.plate,finish.machined)
        if(d.fine)for(let i=0;i<9;i++){
          bar(s*87,q*(14+i*5.21),2.24,.53,p.foot,finish.extrusion)
          bar(s*63,q*(19+i*1.28),3.6,.28,p.plate,finish.machined)
        }
      }
    }
    bar(s*46,74,17.7,12.4,p.band,finish.edge,3)
    bar(s*46,74,13.1,2.34,p.bone)
  }
}

// Heated graphite plates carry windblown snow into warm trench drains.
// The first berth has four diagonal return trunks. The second has
// interleaved cross-flow heater banks for a longer parked duty cycle.
export function meltCollectors({d,p,bar,run,socket,first}:Jig){
  bar(0,0,147,209,p.bed,finish.thermal,26)
  for(const s of sides){
    bar(s*60,0,15.4,144,p.rubber,finish.drainage,6)
    bar(s*61,0,5.3,130,p.gold)
    if(first){
      bar(s*77,0,37,76,p.band,finish.refractory,10)
      bar(s*80,0,14,55,p.plate,finish.machined,5)
      bar(s*80,0,7,48,p.bed,finish.thermal,2)
      for(const q of sides){
        run(54*s,27*q,94*s,67*q,32,p.road,finish.thermal)
        run(57*s,30*q,92*s,65*q,23,p.rubber,finish.drainage)
        run(61*s,34*q,91*s,64*q,17,p.plate,finish.machined)
        run(63*s,36*q,90*s,63*q,5.41,p.gold)
        run(57*s,52*q,77*s,72*q,3.52,p.bone)
        socket(80*s,19*q,false)
        if(d.mid){
          run(69*s,35*q,94*s,60*q,1.1,p.bed,finish.drainage)
          run(61*s,43*q,86*s,68*q,1.1,p.bed,finish.drainage)
          if(d.fine)for(let i=0;i<6;i++){
            const t=3.4*i
            run((68+t)*s,(43+t)*q,(72+t)*s,(39+t)*q,.53,p.rubber,finish.extrusion)
          }
        }
      }
    }else{
      for(let i=-2;i<=2;i++){
        const v=i*26+s*5,u=79-Math.abs(i)*2
        const w=54-Math.abs(i)*4
        bar(s*u,v,w,24,p.rubber,finish.drainage,7)
        bar(s*u,v,w-3,20,p.band,finish.thermal,6)
        bar(s*(u+5),v,w-15,11,p.plate,finish.machined,3)
        bar(s*(u+1),v,w-17,3.4,p.gold)
        bar(s*(u-w*.5+9),v,5.86,14,p.foot,finish.edge)
        if(d.mid)for(const h of sides){
          bar(s*(u+4),v+h*6.41,w-21,.81,p.rubber,finish.drainage)
          if(d.fine)for(let k=-2;k<=2;k++)
            bar(s*(u+5+k*5.9),v+h*3.74,2.31,.76,p.bed,finish.extrusion)
        }
      }
      for(const q of sides)socket(s*72,q*72,true)
    }
    for(const q of sides){
      // Pipe chases turn at the ends of the heating loop. The gap above
      // each collector is occupied by a flush, insulated service shoe.
      bar(s*46,q*74,16.4,11,p.bed,finish.thermal,3)
      bar(s*46,q*74,9.5,2.5,p.gold)
      run(s*56,q*82,s*34,q*104,3.67,p.bone)
      if(d.mid)bar(s*61,q*89,4.11,16,p.road,finish.drainage,1.3)
    }
  }
}

// The ore port changes refractory shoes across the stand. A single
// through-beam takes light deliveries. Independent left and right jaws
// on U2 take the axle spread of the heavy carriers.
export function blastJaws({d,p,bar,run,socket,first}:Jig){
  if(!first){
    // Broad individual saddles seat diagonally against the thrust
    // stops. Leave a transverse wheel path between their inner ends.
    for(const s of sides){
      bar(87*s,0,51,34,p.road,finish.carrier,9)
      bar(87*s,0,39,18,p.field,finish.nonslip,5)
      for(const q of sides){
        bar(59*s,79*q,63,41,p.bed,finish.thermal,11)
        bar(53*s,77*q,42,31,p.band,finish.refractory,7)
        run(100*s,23*q,52*s,71*q,25,p.rubber,finish.edge)
        run(100*s,23*q,52*s,71*q,20,p.band,finish.refractory)
        run(95*s,28*q,57*s,66*q,10,p.bed,finish.mooring)
        run(96*s,27*q,57*s,66*q,3.8,p.gold)
        bar(77*s,24*q,17,18,p.plate,finish.machined,4)
        bar(77*s,24*q,4.36,14,p.foot,finish.extrusion)
        bar(96*s,61*q,9.5,30.8,p.road,finish.drainage,4)
        bar(96*s,61*q,4,21,p.bone)
        bar(51*s,85*q,22,3.6,p.gold)
        socket(73*s,84*q,true)
        if(d.mid){
          for(let i=0;i<4;i++)bar((94+i*3.63)*s,16*q,1.88,11.1,p.foot,finish.extrusion)
          if(d.fine)for(let i=0;i<6;i++){
            const k=i*3.36
            run((92-k)*s,(36+k)*q,(87-k)*s,(31+k)*q,.58,p.plate,finish.machined)
          }
        }
      }
    }
    return
  }
  for(const q of sides){
    bar(0,q*78,194,47,p.rubber,finish.drainage,16)
    bar(0,q*78,188,43,p.road,finish.refractory,14)
    bar(0,q*69,162,19,p.band,finish.refractory,7)
    bar(0,q*62,142,3.17,p.gold)
    bar(0,q*73,170,2.52,p.rubber,finish.extrusion)
    for(const s of sides){
      bar(s*81,q*27,28,55,p.rubber,finish.drainage,6)
      bar(s*81,q*27,25,51,p.band,finish.refractory,5)
      bar(s*81,q*27,18,40,p.road,finish.refractory,3)
      // Dust rejection slots slant away from the hot exhaust.
      for(let i=0;i<3;i++){
        const z=8+i*10
        run(s*74,q*z,s*88,q*(z+14),4.86,p.rubber,finish.drainage)
        run(s*74,q*z,s*88,q*(z+14),2.7,p.gold)
      }
      bar(s*97,q*30,3.4,40,p.bone)
      run(s*97,q*49,s*73,q*73,3.4,p.bone)
      socket(s*72,q*83,true)
      if(d.mid){
        bar(s*102,q*21,.81,36.5,p.rubber,finish.drainage)
        bar(s*81,q*53,15.2,2.82,p.bed,finish.machined)
        for(let i=0;i<5;i++)bar(s*(44+i*5.6),q*65,1.21,9.7,p.plate,finish.extrusion)
        if(d.fine)for(let i=0;i<9;i++)bar(s*91.7,q*(9+i*4.6),1.4,.84,p.foot,finish.machined)
      }
    }
  }
}
