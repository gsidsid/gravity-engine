import { type Station, type Point, tile, plate, rect, offset, rail, marking,
  pocket, guard, beacon, sides, metal } from './sill'

import { hydraulic, docking, coldDock, extractor, gutter } from './hydraulic'

const frost=metal.grit(0xb1b7b8)
const gasket=metal.elastic(0x16222b)
const bronze=metal.turned(0x8d7664)
const cool=metal.optic(0x94bdc5)

// The inner thermal door has unequal stops. Its diagonal seals run
// through the centre at forty-five degrees and terminate in a raised
// safety receiver. Neither door is a projected rectangle.
function door(d:Station,x:number,half:number,y:number,h:number,z:number,code:string){
  const {front:f,seal,dark,steel,edge,leg,mid,fine,glow}=d
  const l=x-half,r=x+half,b=y+.61,t=h-1.92,m=(t+b)*.5
  const k=Math.min(7.721,(t-b)*.246)
  const outline:Point[]=[[l+k,b],[r,b],[r,t-k],[r-k,t],[l,t],[l,b+k]]
  plate(f,outline,z-.166,z+1.262,seal,dark,.561,steel)
  const inner=offset(outline,.984,true)
  plate(f,inner,z+1.083,z+1.816,dark,leg,.313,leg)
  const part:Point[]=[[x-k*.692,b+1.324],[x-k*.692,m-k*.692],[x+k*.692,m+k*.692],[x+k*.692,t-1.173]]
  rail(f,part,2.141,z+1.74,z+2.499,steel,gasket)
  rail(f,part,.398,z+2.499,z+2.684,seal,leg)
  const pad=Math.min((r-l)*.17,11.462)
  for(const s of sides){
    const a=x+s*(half-pad*.69),e=x+s*pad
    const stops:Point[]=[[a,b+k+1.703],[a,t-k-1.816]]
    rail(f,stops,2.78,z+1.72,z+3.149,leg,seal)
    rail(f,stops,.737,z+3.149,z+3.371,s===1?glow:cool,gasket)
    if(!mid)continue
    const w=(half-2.272*pad)*.494
    const q=x+s*(pad+w)
    const g=Math.min(6.762,(t-b)*.212)
    pocket(d,f,q-w,q+w,m-g*.5,m+g*.5,z+1.816,tile.ribbon,1.682,fine?7:3)
    for(let j=0;j<4;j++){
      const p=b+[.12,.26,.74,.88][j]*(t-b)
      const out=e+s*(2.286+(j===1?2.781:0))
      rail(f,[[e,p],[out,p]],.447,z+1.761,z+2.618,j===2?edge:steel,seal)
    }
    if(!fine)continue
    for(let i=0;i<7;i++){
      const p=b+k+2.828+(t-b-2*k-5.699)*i/6
      rail(f,[[a-1.43,p],[a+1.422,p]],.286,z+3.118,z+3.466,dark,edge)
    }
  }
  const w=Math.min(half*.614,46.217)
  if(code)marking(d,x+half*.434,t-3.977,z+1.816,w,5.371,code)
  if(fine){
    const q=x-half*.481
    f.applique(tile.equipment,0x51606a,q-7.38,q+7.425,b+2.04,b+6.327,z+2.185,.519)
  }
}

// A roof trench, with the coolant banks below both wind break copings.
// It stays visibly hollow at flight distance. An individual lamp at
// each end marks the real upper edge of the weather shields.
function cooler(d:Station,x:number,half:number,y:number,z:number,b:number){
  const {top,steel,leg,edge,seal,dark,hull,mid,fine,glow,t}=d
  const a=x-half,c=x+half,l=-z-b,r=-z+b
  plate(top,rect(a,c,l,r,6.441),y-.179,y+1.552,seal,leg,.745,steel)
  const n=half>110?4:3,step=(2*half-16.138)/n
  for(const s of sides){
    const q=-z+s*(b-4.64)
    plate(top,rect(a+1.784,c-1.776,q-4.17,q+4.17,2.419),
      y+1.192,y+9.277,hull,steel,1.369,edge)
    rail(top,[[a+9.671,q],[c-9.357,q]],1.938,y+9.146,y+9.694,dark,leg)
    beacon(d,x+s*(half-12.883),-q,y+9.278,y+11.123,s>0)
  }
  for(let j=0;j<n;j++){
    const q=a+8.069+(j+.5)*step
    const w=step*.5-1.728
    pocket(d,top,q-w,q+w,l+10.753,r-10.817,y+1.552,tile.grating,3.216,mid?3:1)
    if(!mid)continue
    for(let i=-1;i<=1;i++){
      const u=q+i*w*.603
      const h=y+5.471
      t.pipe(i===0?bronze:steel,[u,h,-l-6.291],[u,h,-r+6.291],.786,fine?12:7)
      for(const s of sides){
        const v=-z+s*(b-10.646)
        t.pipe(dark,[u,h,-v-.816],[u,h,-v+.816],1.078,fine?12:7)
      }
    }
    if(!fine)continue
    for(const s of sides){
      const u=q+s*(w-.129)
      rail(top,[[u,l+5.214],[u,r-5.217]],.344,y+5.694,y+7.561,steel,leg,seal)
      rail(top,[[u,l+10.681],[u,r-10.113]],.161,y+7.498,y+7.791,glow,leg)
    }
  }
}

// An insulated collar spans between a closed pressure wall and the
// exterior opening. The transfer lock is 94 metres deep. The larger
// return is on the side facing the prevailing drift.
function lock(d:Station,l:number,r:number,y:number,h:number,back:number,z:number,
  front:number,a:number,b:number,title:string){
  const {front:f,steel,hull,seal,leg,dark,edge,mid,fine}=d
  const transfer=title==='TRANSFER'
  const shell:Point[]=[[l,y-.131],[l,h-a],[l+a,h],[r-b,h],[r,h-b],[r,y-.131]]
  const body=offset(shell,4.916).reverse()
  body[0][1]=body[body.length-1][1]=y-.361
  plate(f,body,back,z,leg,hull,1.18,frost,dark)
  rail(f,shell,11.526,z-.121,front,frost,hull,leg)
  const layer=(inset:number,base:number)=>offset(shell,inset).map(([x,v],i,p):Point=>
    [x,i===0||i===p.length-1?base:v])
  rail(f,layer(-6.477,y-.217),2.289,z-.142,front-1.674,gasket,dark,seal)
  rail(f,layer(-7.639,y-.291),.768,z+.344,front-2.259,edge,steel,leg)
  rail(f,layer(-8.476,y+.119),1.314,z+.131,front-4.112,dark,seal,leg)
  rail(f,layer(-8.459,y+.874),.511,front-4.276,front-3.921,cool,steel)
  const x=(l+r)*.5
  d.g.heatedFloor(()=>{
    if(transfer)hydraulic(d,x,y,z)
    else {
      door(d,x,(r-l)*.5-Math.max(a,b)-13.977,y,h-10.714,z,'SEALED')
      docking(d,x,y,z,front)
    }
  })
  // Shelter panel ribs run across the actual shoulder and soffit.
  if(mid){
    const n=fine?8:4
    for(let j=0;j<n;j++){
      const v=z+3.106+(j+.5)*(front-z-10.245)/n
      rail(f,layer(-8.859,y+.347),1.633,v-1.073,v+.91,j%3?leg:steel,gasket,seal)
      if(fine){
        const path=layer(-9.624,y+1.248)
        rail(f,path,.302,v+.571,v+1.077,edge,dark)
        for(const s of sides){
          const q=s>0?r-9.713:l+9.713
          rail(f,[[q,y+4.966],[q,y+9.921]],.277,v+1.013,v+1.257,cool,gasket)
        }
      }
    }
    const lip=layer(4.681,y-.063)
    rail(f,lip,1.232,front-.103,front+.681,steel,leg)
    const g=layer(2.621,y+1.316)
    rail(f,g,.517,front-.133,front+.158,dark,leg)
  }
  const L=l+a+6.136,R=r-b-6.617
  // Set an expansion rail across the exposed roof of the tunnel.
  const roof=h+5.763
  plate(d.top,rect(L,R,-front+4.438,-z-1.136,3.281),roof-.176,roof+.921,hull,dark,.477,edge)
  for(const s of sides){
    const q=s<0?L+4.89:R-4.89
    rail(d.top,[[q,-front+5.173],[q,-z-4.58]],1.941,roof+.771,roof+1.52,leg,seal)
  }
  if(mid)guard(d,f,L+9.245,R-8.74,roof+.921,front-7.52)
  const start=transfer?L:L+52.662
  d.g.heatedFloor(()=>{
    cooler(d,(start+R)*.5,(R-start)*.5,h+4.916,(back+z)*.5,(z-back)*.5-7.484)
    gutter(d,L,R,roof+.921,front,z)
    if(!transfer)extractor(d,L+25.411,-48.512,h+4.916,true)
  })
  pocket(d,d.back,-R,-L,y+6.331,h-6.114,-back,tile.vent,3.121,mid?8:2)
}
// Recirculation headers visible in the gap between the two roofs.
// The frost rakes run into a protected sump, clear of the main sill.
function drain(d:Station,x:number,y:number,nose:number,last:number,w:number){
  const {top,front:f,mid,fine,t,hull,leg,dark,steel,seal,edge}=d
  const b=-nose,r=-last
  plate(top,rect(x-w,x+w,b,r,5.321),y-.289,y+3.931,seal,steel,.689,leg)
  for(const s of sides){
    const u=x+s*(w-3.401)
    plate(top,rect(u-3.091,u+3.091,b+2.855,r-2.937,1.855),y+3.811,y+17.387,hull,leg,.863,edge)
    rail(top,[[u,b+6.33],[u,r-6.457]],1.635,y+17.23,y+17.621,gasket,dark)
    const j=x+w*.386*s
    t.pipe(steel,[j,y+10.031,nose-13.397],[j,y+10.031,last+14.143],2.471,mid?12:8)
    for(const v of [nose-13.87,last+14.37]){
      t.pipe(dark,[j,y+3.812,v],[j,y+10.101,v],2.398,mid?12:8)
      t.pipe(leg,[j,y+5.319,v],[j,y+6.412,v],2.917,mid?12:8)
    }
  }
  for(let j=1;j<6;j++){
    const v=b+(r-b)*j/6
    rail(top,[[x-w+2.151,v],[x+w-2.156,v]],2.734,y+13.678,y+15.521,leg,seal,dark)
    if(!mid)continue
    const q=rect(x-w+3.16,x+w-3.16,v-.447,v+.447,.248)
    plate(top,q,y+15.459,y+15.846,j%2?steel:edge,dark,.134)
    if(fine)rail(f,[[x-w+7.013,y+14.651],[x+w-7.016,y+14.651]],.341,-v+1.334,-v+1.529,cool,dark)
  }
}

// The cold goods hall is a continuous inspection spine with a deep
// trough behind it. The shorter landside caps have individual doors.
function coldStore(d:Station){
  const {front:f,top,steel,seal,dark,hull,leg,edge,mid,fine}=d
  const base=34,z=19.114
  const crest:Point[]=[[-271,base-.32],[269,base-.32],[269,57.828],
    [245.419,81.409],[-259.247,81.409],[-271,69.656]]
  plate(f,crest,-56.8,z,leg,hull,1.563,edge,dark)
  const skin:Point[]=[[-269.2,base-.206],[-269.2,68.927],[-258.912,79.215],
    [244.317,79.215],[267.327,56.205],[267.327,base-.206]]
  rail(f,skin,4.651,z-.226,47.892,frost,steel,dark)
  rail(f,offset(skin,-2.853).slice(1,-1),1.428,z-.518,46.476,dark,leg,seal)
  // Two insulated walls shield a bank of outdoor condensers. Keep the
  // gap open from above and inset each set of flutes below the rim.
  for(const [left,right] of [[-264.33,-62.1],[1.91,262.52]]){
    const geometry=rect(left,right,65.42,143.249,7.131)
    plate(top,geometry,base-.168,59.548,leg,steel,2.175,hull)
    cooler(d,(left+right)*.5,(right-left)*.5-6.756,59.548,-104.322,32.646)
  }
  drain(d,-30.116,base,-59.514,-141.009,27.055)
  const locks=[[-176,66.16,'GRAIN'],[-4.21,62.499,'MEDICAL'],[159.8,54.08,'VAULT']] as const
  for(const [x,w,label] of locks){
    d.g.heatedFloor(()=>{
      door(d,x,w,base,74.574,z,'')
      coldDock(d,x,w,base,label)
    })
    const q=x-w-9.375,r=x+w+9.375
    for(const s of sides){
      const a=s===1?r:q
      plate(f,rect(a-4.54,a+4.54,base-.256,77.336,2.741),z-.199,44.722,steel,leg,1.029,frost)
      rail(f,[[a,base+4.187],[a,71.661]],2.77,44.551,44.994,dark,gasket)
      rail(f,[[a,base+8.97],[a,70.121]],.687,44.893,45.198,cool,seal)
    }
    if(mid)for(let j=0;j<(fine?6:3);j++){
      const a=q+9.158+(r-q-18.29)*(j+.5)/(fine?6:3)
      rail(top,[[a,-46.201],[a,-17.83]],2.103,76.577,78.274,dark,leg,gasket)
    }
  }
  const t=81.409
  plate(top,rect(-246.417,232.319,-11.923,49.666,6.433),t-.223,t+2.821,hull,steel,.844,frost)
  d.g.heatedFloor(()=>extractor(d,-23.27,-20.173,t+2.821,false))
  for(const x of [-196,143]){
    const cap=rect(x-43.192,x+43.192,-3.158,40.277,5.994)
    plate(top,cap,t+2.711,t+6.944,dark,leg,1.042,steel)
    pocket(d,top,x-36.521,x+36.521,2.176,35.583,t+6.944,tile.vent,2.496,mid?5:1)
  }
  for(const x of [-172,-11,146])pocket(d,d.back,x-62,x+62,42.379,73.57,56.8,tile.vent,2.807,mid?5:2)
  marking(d,114.24,13.56,61,20.18,4.54,'COLD')
}

export function pressure(d:Station,east:boolean){
  if(!east){coldStore(d);return}
  const y=39.62
  lock(d,-262,-58,y,96.12,-123.02,24.328,78.879,17.439,31.813,'AIRLOCK')
  lock(d,16,265,y,112.34,-121.12,-29.907,64.522,27.651,13.197,'TRANSFER')
  d.g.heatedFloor(()=>drain(d,-20.83,y,89.626,-123,27.918))
}
