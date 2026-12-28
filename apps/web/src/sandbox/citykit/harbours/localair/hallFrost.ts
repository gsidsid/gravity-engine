import { type Yard, ink, rib } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { intake, pad, slab, weld } from '../../fabric/armour'
import { hands, amber, cyan, placard } from './airType'
import { bank, lounges } from './gateSeating'
import type { LocalPad } from './locations'

const ice=metal.ceramic(0xc4cdcc),deep=metal.enamel(0x254954)
const shell=metal.enamel(0x5f7a83),heat=metal.optic(0xe59b53)
const frost=metal.ceramic(0x84969a),graze=metal.optic(0x809da1)

// Recessed heated alcoves. Each row sits beneath its own sealed
// air curtain. The pressure manifold has two accessible shutoffs.
function alcove(d:Yard,y:number,i:number){
  const {box,t,mid,fine}=d
  slab(d,[0,y+6.409,21.866,13.211,2.711],-.721,1.134,deep,.279)
  slab(d,[0,y+3.321,15.841,6.862,.975],.844,1.678,d.lip,.248)
  pad(d,0,3.546,20.027,8.359,y+5.226,y+7.023,1.531,ice,.286)
  slab(d,[0,y+6.027,15.339,1.261,.216],7.547,7.971,deep,.081)
  box(amber,0,y+5.916,7.993,13.996,.168,.112)
  placard(d,['ARRIVALS','WARM ROOM','AIR TAXI'][i],0,y+3.311,1.689,10.091,1.409,amber)
  for(const s of hands){
    const u=s*9.121
    pad(d,u,3.266,3.317,7.442,y-.115,y+12.224,.729,d.hull,.377)
    box(deep,u,y+3.23,6.823,2.116,5.923,.912)
    box(cyan,u,y+2.719,7.323,.192,4.517,.124)
    bank(d,s*3.811,y,2.245,5)
    if(!mid)continue
    intake(d,s*4.272,y+9.336,1.151,7.292,3.323,5,shell)
    t.pipe(weld,[u,y+4.179,7.107],[u,y+4.179,7.614],.585,12)
    t.pipe(d.feature,[u,y+4.179,7.553],[u,y+4.179,7.763],.381,8)
    for(let j=0;j<4;j++)box(j===0?heat:rib,s*4.119,y+5.177,3.716+j*.697,7.114,.209,.447)
    if(fine)box(ink,u,y+4.179,7.762,.632,.121,.092)
  }
}

// A pressure collar, tapered clear of the baggage envelope. The ring
// is split round the air handler rather than passing through its cover.
function collar(d:Yard,x:number,y:number,z:number){
  const {box,t,mid,fine}=d
  for(const s of hands){
    const a=z+s*9.137
    pad(d,x,a,6.241,6.171,y-.22,y+1.274,.97,rib,.244)
    pad(d,x,a,5.087,5.273,y+.652,y+15.107,.823,ice,.616)
    pad(d,x,a,3.147,5.985,y+.773,y+12.162,.616,deep,.54)
    t.beam(ice,[x,y+6.112,a-s*1.492],[x,y+11.446,a-s*6.826],2.368,4.82)
    box(shell,x,y+4.473,a-s*2.967,2.407,5.993,.687)
    box(ink,x,y+4.15,a-s*3.337,1.276,5.317,.291)
    box(amber,x,y+4.177,a-s*3.461,.619,4.756,.205)
    if(!mid)continue
    for(const k of hands){
      const u=x+k*2.219
      t.beam(deep,[u,y+5.713,a-s*1.988],[u,y+11.216,a-s*7.491],.813,.758)
      box(shell,u,y+3.711,a-s*2.489,.724,5.766,.948)
      if(fine)for(let i=0;i<5;i++)box(i===1?cyan:weld,u,y+1.831+i*.493,a-s*2.955,.524,.229,.134)
    }
  }
  box(ice,x,y+13.591,z,5.125,6.359,7.694)
  box(deep,x,y+10.473,z,3.417,.718,7.834)
  box(amber,x,y+10.131,z,2.14,.287,6.32)
}

export function hallFrost(d:Yard,pads:LocalPad[],e:number,w:number){
  const {box,t,mid,fine}=d,{x,y}=pads[1],z=e-31.12
  const n=Math.ceil(w/13.86),step=w/n
  lounges(d,pads,e,alcove)
  for(const p of pads)for(const s of hands)collar(d,p.x+s*46.38,y,z)
  box(deep,x,y+15.399,z,w,5.193,13.063)
  for(const s of hands){
    // The forward trough steps up over the taller pressure door signs.
    const a=z+s*11.835,lift=s>0?1.214:0
    box(shell,x,y+13.857+lift*.5,a,w-.271,8.107-lift,10.899)
    box(rib,x,y+9.932+lift,a,w-.167,.814,8.845)
    box(amber,x,y+9.553+lift,z+s*8.434,w-.413,.314,.789)
    if(mid)t.pipe(weld,[x-w*.5,y+9.53+lift,z+s*12.81],[x+w*.5,y+9.53+lift,z+s*12.81],.527,fine?12:7)
  }
  // Separate the radiant cassettes from the recessed strips. Only the
  // slots between the folded blades should be luminous from the lifts.
  for(let i=0;i<n;i++){
    const u=x+(i+.5-n*.5)*step
    box(ice,u,y+12.386,z,step-.196,1.417,6.779)
    box(ink,u,y+11.683,z,step-.786,.368,5.923)
    box(i%3===0?shell:frost,u,y+11.479,z,step*.829,.175,3.737)
    for(const s of hands){
      box(i%3===0?heat:graze,u,y+11.377,z+1.109*s,step*.774,.101,.298)
      t.beam(ice,[u,y+8.729,z+s*6.867],[u,y+12.412,z+s*3.184],1.341,step-.178)
      t.beam(deep,[u,y+8.197,z+s*6.437],[u,y+11.758,z+s*2.876],.553,step*.747)
      t.beam(frost,[u,y+8.167,z+s*6.046],[u,y+11.511,z+s*2.702],.128,step*.583)
      // The slot follows the actual 45 degree return. Heat exchangers
      // have a separate amber bar at the service end of their cassette.
      for(const k of [0,1,2,3]){
        const a=y+8.384+k*.923,b=z+s*(5.690-k*.923)
        t.beam(i%3===0&&k===0?heat:graze,[u,a,b],[u,a+.132,b-s*.132],.146,step*.537)
        if(mid)t.beam(shell,[u,a+.178,b-s*.277],[u,a+.283,b-s*.382],.317,step*.636)
      }
      if(fine)for(const k of hands){
        const q=u+k*step*.302
        t.beam(rib,[q,y+8.144,z+s*6.005],[q,y+11.291,z+s*2.858],.211,.172)
      }
    }
    if(fine)for(let j=-2;j<=2;j++)box(weld,u+j*step*.146,y+11.348,z,.142,.19,4.243)
  }
}
