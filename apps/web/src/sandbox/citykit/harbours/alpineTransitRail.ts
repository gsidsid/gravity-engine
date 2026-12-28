import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { cast, intake, jamb, lamp, pad, rooms, safety, slab, weld } from '../fabric/armour'
import { inland, returnWall } from './reveal'
import { flightLabel as inscription } from '../letterpress/cast'
import { trainEnds } from './alpineTransitEnds'
import { placard } from './carrierStop'

const anodised=metal.satin(0x676d68)
const padlock=metal.amber(0xad6c41)
const tail=metal.optic(0xe86a40)
const hatch=metal.grate(0x2e3537)

// The conveyor terminals have replaceable knuckle stops between the
// shoes. The tips remain below the sliding carriage's swept envelope.
function buffers(d:Yard,z:number){
  const {box,t,mid}=d
  for(const s of sides){
    const x=s>0?1967.94:1263.65
    box(d.service,x,202.393,z,9.977,2.226,26.737,mid?.322:0)
    for(const e of sides){
      const p=z+e*12.71
      box(rib,x,202.814,p,9.457,3.437,6.134,mid?.591:0)
      box(safety,x-s*4.919,203.382,p,2.274,2.881,5.692,mid?.401:0)
      box(ink,x-s*6.164,203.006,p,1.131,2.471,4.627)
      if(mid)for(const q of sides)
        t.pipe(zinc,[x-1,204.394,p+q*2.335],[x-1,204.938,p+q*2.335],.358,6)
    }
    box(ink,x,203.856,z,2.751,1.161,10.012)
    box(tail,x-s*1.342,203.818,z,.433,.639,8.327)
  }
}

// A rail-level transfer chamber, mounted on the north side of the road.
// The raised sill goes right up to the machine bed under the crew car.
// The front doors and service stair open on the protected walking route.
function crew(parent:Yard){
  const d=inland(parent,1415,-661)
  const {box,mid,fine}=d
  pad(d,0,-1.79,76.689,21.138,190.795,192.132,3.24,rib,.298)
  pad(d,0,-.17,74.312,17.799,191.891,202.836,3.861,d.spine,.367)
  pad(d,-2.81,.174,68.571,18.724,202.513,204.693,2.991,d.service,.382)
  slab(d,[-9.206,197.621,46.573,8.837,[.641,.641,2.122,2.122]],8.249,9.526,ink,.341)
  jamb(d,[-9.206,197.621,45.638,8.132,1.173],9.288,1.326,.699,weld)
  // Deep occupied panes behind the sliding wind screen. Both the sill
  // and head land on the outer frame, including the first drawing.
  rooms(d,-9.206,197.636,10.817,44.876,7.275,147)
  for(const s of sides) {
    const p=-9.206+s*7.479
    box(rib,p,197.571,10.647,.676,7.816,1.152)
    if(mid)box(d.dim,p,199.458,11.187,.378,1.446,.302)
  }
  box(d.lip,-9.206,195.214,10.358,43.762,.691,1.281)
  box(cast,-9.206,202.481,9.801,48.03,1.007,2.966)
  box(d.light,-9.206,202.031,11.241,41.624,.316,.453)
  slab(d,[24,197.215,17.67,9.946,1.189],8.172,9.761,rib,.422)
  slab(d,[24,197.121,15.64,8.773,.739],9.657,10.017,ink)
  for(const s of sides){
    box(anodised,24+s*3.731,195.683,10.147,7.249,6.146,.612)
    box(d.glass,24+s*3.731,196.491,10.491,5.47,2.155,.362)
    box(ink,24+s*7.412,195.899,10.522,.619,6.827,1.153)
    if(!mid)continue
    box(weld,24+s*.581,195.351,10.579,.316,3.532,.477)
    box(ink,24+s*3.682,193.714,10.404,5.984,1.11,.521)
    box(rib,24+s*3.68,193.846,10.68,4.427,.424,.196)
    box(d.light,24+s*7.412,196.651,11.117,.318,2.409,.173)
  }
  box(ink,24,200.748,10.311,16.385,3.473,.853)
  placard(d,'CREW',24,200.741,10.763,14.177,2.836)
  // Four independently supported connection pads stop just below
  // the trailer. They sit under its sill, clear of the twin rails.
  for(let i=0;i<4;i++){
    const x=-25.38+i*16.913
    box(cast,x,196.494,-11.587,14.276,8.663,6.444,mid?.424:0)
    box(adaptor,x,201.228,-11.583,12.707,1.292,6.328)
    if(fine)for(const s of sides)
      box(zinc,x+s*4.493,201.97,-11.923,.793,.326,4.347)
  }
  if(mid) {
    for(let j=0;j<5;j++) {
      const top=191.884+j*.207,base=191.419-j*.055
      box(d.lip,24,(top+base)*.5,13.629-j*.689,16.073-j*.162,top-base,1.319)
      if(fine)box(hatch,24,top+.027,13.746-j*.689,14.639,.099,.49)
    }
    for(const s of sides) {
      const p=24+s*7.334
      box(cast,p,192.389,13.712,.46,1.573,.476)
      box(cast,p,193.164,11.058,.468,1.812,.534)
      d.t.beam(weld,[p,193.11,13.872],[p,194.046,10.96],.167,.211)
      box(lamp,p,192.903,13.933,.312,.348,.145)
    }
    if(fine)for(let j=0;j<11;j++)box(hatch,j*5.84-32.63,204.704,2.26,5.15,.181,6.179)
  }
}
const adaptor=metal.enamel(0x546968)

// Freight side. A low exchange chest and three independent shutters
// line up with the service vehicle and its sealed bins opposite.
function handover(d:Yard){
  const {box,mid,fine}=d
  const x=1759
  const f=returnWall(d,1686,-727.412,-1)
  slab(f,[0,197.174,13.266,6.287,1.191],-.638,1.919,adaptor,.383)
  slab(f,[0,197.31,12.723,4.817,.61],1.801,2.278,ink)
  placard(f,'BAGS',0,197.311,2.294,11.996,3.401)
  f.box(weld,0,200.476,1.414,12.103,.759,3.243)
  pad(d,x,-724.645,149,21.176,190.815,193.726,3.4,rib,.417)
  pad(d,x,-727.412,146,17.688,193.477,201.171,2.77,cast,.614)
  pad(d,x,-728.07,128,15.277,200.842,203.594,3.6,d.lip,.687)
  for(let j=-1;j<=1;j++) {
    const q=x+j*42.63
    const load=j!==0
    slab(d,[q,197.274,38.766,7.728,.945],-718.83,-717.417,load?d.service:padlock,mid?.361:0)
    if(!load) {
      slab(d,[q,197.376,34.14,5.79,.785],-717.842,-716.994,ink)
      // A tall return hides the following letters at oblique approach.
      // Set these into the case, and turn a separate arrival plate west.
      inscription(d.g,'BAGGAGE',[q,197.384,-716.964],30.547,4.771,lamp,true,true)
    }else{
      intake(d,q,197.331,-717.359,35.84,5.329,6)
    }
    box(d.spine,q,201.647,-718.523,40.067,1.747,5.876,mid?.257:0)
    box(j?d.dim:lamp,q,201.461,-715.474,35.77,.417,.698)
    if(mid) {
      for(const e of sides) {
        box(ink,q+e*19.717,196.836,-717.556,1.29,7.74,2.813)
        box(safety,q+e*19.717,194.483,-715.991,1.139,2.045,.835)
      }
      for(const e of sides) {
        const u=q+e*11.343
        box(adaptor,u,203.922,-728.6,19.823,1.12,9.692,.408)
        if(fine)for(let k=-2;k<=2;k++)box(weld,u+k*3.8,204.522,-728.563,2.847,.137,8.822)
      }
    }
  }
}

function carriage(d:Yard,x:number,z:number,unit:number){
  const head=unit===0
  const {box,mid,fine}=d
  const top=head?239:247
  pad(d,x-1.82,z,43.567,29.326,top-.111,top+.538,3.66,rib,mid?.116:0)
  if(head){
    pad(d,x+5,z,22.192,26.718,top+.307,top+4.317,2.942,d.service,.592)
    box(hatch,x+5,top+4.345,z,17.226,.538,19)
    if(mid)for(let k=-2;k<=2;k++)box(weld,x+5+k*3.21,top+4.681,z,1.313,.371,17)
  }else appliance(d,x,z,unit)
  for(const s of sides) {
    // Turn the entire drawing to the far side, including lamp normals
    // and punched room sheets. All fronts stop inside the 24 m gauge.
    const f=s>0?d:inland(d,x,z),u=s>0?x:0,v=s>0?z:0
    if(head)cabin(f,u,v,s)
    else load(f,u,v,unit,s)
    const face=z+s*21.498
    box(ink,x,214.118,face,50.321,4.335,1.671)
    box(weld,x,215.745,face+s*.927,49.376,.781,.416)
    box(head?lamp:tail,x+21.673*s,213.847,face+s*.874,5.294,1,.281)
    if(mid)for(let j=-2;j<=2;j++){
      const u=x+j*8.419
      box(j===1?padlock:rib,u,213.649,face+s*.917,6.626,2.087,.434)
      if(fine)box(zinc,u,213.453,face+s*1.198,3.407,.432,.186)
    }
    // Each pull bar lands on the underframe of both adjacent cars.
    if(!head)box(anodised,x-33,208.28,z+s*7.381,4.31,1.92,4.465)
  }
}

export function sorting(d:Yard){
  crew(d)
  handover(d)
  trainEnds(d)
  for(const s of sides){
    const z=-692+66*s
    buffers(d,z)
    for(let j=0;j<(s>0?4:2);j++)carriage(d,(s>0?1413:1728)+66*j,z,j)
  }
}
// Both ends of the train use a wide observation transom, independent
// pressure door and lower rescue step. Keep the glass below the stepped
// jamb and offset it from the coloured back shell in every drawing.
function cabin(d:Yard,x:number,z:number,s:number) {
  const {box,mid,fine}=d
  const q=x+s*6.197,door=x-18.331*s
  slab(d,[q,227.73,38.913,19.363,3.189],z+20.172,z+21.114,d.spine,mid?.484:0)
  jamb(d,[q,230.147,36.927,12.939,2.271],z+21.032,2.741,1.842,rib)
  rooms(d,q,230.173,z+22.553,34.911,10.74,19)
  box(d.lip,q,223.231,z+21.862,37.183,.984,2.619)
  box(cast,q,220.972,z+21.144,31.737,2.766,.792)
  box(lamp,q+8*s,221.253,z+21.63,11.033,.742,.43)
  slab(d,[door,226.381,10.329,18.826,1.23],z+20.211,z+21.575,ink,.331)
  slab(d,[door,226.389,8.812,17.529,1.125],z+21.256,z+22.232,adaptor,.351)
  box(rib,door,230.127,z+22.249,7.231,5.873,.692)
  box(d.sheen,door,230.316,z+22.642,6.317,4.568,.452)
  box(d.dim,door,233.861,z+22.305,6.812,.543,.482)
  box(hatch,door,217.774,z+22.38,9.287,.693,2.892)
  if(!mid)return
  for(const e of sides){
    box(weld,door+e*3.786,223.861,z+22.441,.377,5.871,.61)
    box(rib,door+e*3.851,218.548,z+23.135,.739,1.749,.845)
    box(rib,q+e*13.687,220.932,z+21.596,1.927,2.301,.429)
  }
  box(ink,door,224.112,z+22.336,5.64,3.75,.616)
  for(const e of sides)box(weld,door,224.179+e*.734,z+22.621,4.832,.574,.363)
  if(fine)for(let i=0;i<7;i++)
    box(weld,q+s*(i*1.479-11.711),220.98,z+21.523,.551,2.036,.534)
}

// Refrigerated cargo travels in the first trailer. Next are twin
// luggage lifts. The tail houses the brake compressor and indicator.
// The main section stays interchangeable, including the coupling.
function load(d:Yard,x:number,z:number,unit:number,s:number) {
  const {box,mid,fine}=d
  slab(d,[x,229.183,52.377,23.686,[1.26,1.26,3.218,3.218]],
    z+21.139,z+22.013,unit===2?adaptor:rib,mid?.445:0)
  if(unit===1) {
    intake(d,x,231.815,z+22.107,47.712,13.657,11,adaptor)
    for(const e of sides){
      const u=x+11.281*e
      box(anodised,u,221.233,z+22.17,20.941,4.391,1.434)
      box(e===s?d.dim:ink,u,221.486,z+22.872,12.714,.756,.792)
    }
  } else if(unit===2) {
    for(const e of sides){
      const u=x+e*12.281
      slab(d,[u,228.278,23.568,18.671,1.895],z+21.865,z+22.478,ink)
      box(anodised,u,228.901,z+22.448,21.211,15.618,.664)
      box(e===s?safety:rib,u,235.682,z+22.779,20.748,1.34,.491)
      if(mid)for(const k of sides){
        box(rib,u+k*7.571,226.686,z+22.817,1.656,10.653,.734)
        box(cast,u+k*7.564,221.646,z+23.074,3.293,3.742,.71)
        if(fine)box(zinc,u+k*7.62,222.143,z+23.41,1.728,1.753,.439)
      }
    }
  } else {
    const q=x+5.991*s
    slab(d,[q,229.711,36.321,17.813,2.421],z+21.834,z+22.477,ink)
    for(let k=-2;k<=2;k++){
      const u=q+k*6.153
      box(k===s?adaptor:anodised,u,229.463,z+22.696,4.661,14.775,1.391)
      if(mid)box(weld,u,225.174,z+23.404,3.474,2.129,.633)
    }
    const end=x-s*18.631
    box(cast,end,228.197,z+22.265,9.711,17.474,1.286)
    box(tail,end,232.263,z+22.979,2.658,6.614,.573)
    if(mid)for(let k=-1;k<=1;k++)
      box(d.lip,end,224.388+k*2.347,z+22.887,7.781,1.561,.791)
  }
  if(mid)for(const e of sides) {
    box(rib,x+e*19.384,240.386,z+22.543,6.274,2.48,2.269)
    box(ink,x+e*19.389,240.558,z+23.598,4.731,.882,.463)
    if(fine)box(unit===2?lamp:d.dim,x+e*19.391,240.544,z+23.812,3.235,.434,.245)
  }
}

// Under the live pickup there is less than a metre of free depth.
// Keep the condenser faces, sling slots and rheostats below y=248.
function appliance(d:Yard,x:number,z:number,unit:number) {
  const {box,mid,fine,t}=d
  const q=x-1.82
  box(hatch,q,247.622,z,38.261,.247,22.163)
  if(unit===1) {
    for(const e of sides) {
      const u=q+e*9.676
      t.pipe(anodised,[u,247.642,z],[u,247.819,z],8.717,mid?16:10)
      t.pipe(ink,[u,247.737,z],[u,247.886,z],7.328,mid?16:10)
      if(mid)for(let k=-2;k<=2;k++){
        const length=2*Math.sqrt(57-k*k*7.84)
        box(weld,u,247.899,z+k*2.8,length,.154,1.376)
      }
    }
  } else if(unit===2){
    for(const e of sides) {
      const p=z+e*6.942
      box(weld,q,247.736,p,40.16,.28,6.719)
      box(ink,q,247.881,p,32.934,.137,3.131)
      if(mid)for(const k of sides)
        box(safety,q+k*17,247.835,p,3.138,.295,5.457)
    }
  } else {
    const n=mid?11:6
    for(let k=0;k<n;k++)
      box(k===2?adaptor:weld,q+35.964*((k+.5)/n-.5),247.799,z,20.311/n,.312,19.93)
    if(fine)for(const e of sides)box(zinc,q,247.879,z+e*8.726,36.816,.198,.82)
  }
}
