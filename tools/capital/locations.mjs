// Contact sheets on the remote capture host use the lots the game just
// populated. No fixed map coordinates or substitution of display models.
export function tour({halls,works,prints,stacks,notes,life}){
  const views=[]
  function shot(lot,name,eye,target,fov,wait=60){
    const [x,z,,,base,,c,s]=lot
    const point=([a,y,b])=>[x+a*c+b*s,base+y,z-a*s+b*c]
    const from=point(eye),at=point(target)
    if(![...from,...at].every(Number.isFinite)||Math.hypot(...from.map((a,i)=>a-at[i]))<1)throw Error('Bad position for '+name)
    views.push({name,from,at,fov,wait,metric:true})
  }
  if(life){
    for(const lot of process.env.STREETS?[]:stacks){
      const [,,u,v,,h,,,f]=lot
      if(f===55){
        shot(lot,'casting-foot',[-11,2.1,36.8],[10,103,17.2],1.04)
        shot(lot,'casting-chair',[-6.5,117.5,37],[10.5,106.2,14.9],1.15)
        shot(lot,'casting-works',[38,187,79],[-1,92,14],.884)
      }
      if(f===60){
        shot(lot,'public-step',[48,2.1,39.8],[24.5,82.5,20.1],1.07)
        shot(lot,'portico',[1.9,82.2,40],[24.5,78.2,15.2],1.07)
        shot(lot,'consulate',[71,162,123],[13.3,83.4,9],.947)
      }
      if(f===67){
        shot(lot,'high-step',[-8,2.1,45.8],[51,218,22.2],1.02)
        shot(lot,'watercourt',[65,214,46],[49.5,208.8,16.1],1.16)
        shot(lot,'high-bank',[116,267,93],[36.2,192,11],.916)
      }
      if(f===61)shot(lot,'nine-yards',[29,210,40],[-6.1,205,19],.95,40)
      else if(f===52)shot(lot,'sluice',[6,78,31],[-16,72,13.4],1.03,41)
      else shot(lot,'residential-'+f,[u*.63,h*.57,v+16],[-u*.2,h*.46,v-6],1.048,38)
    }
    for(const lot of process.env.STREETS?[]:works){
      const [,,u,v,,h,,,f]=lot
      if(f===105)shot(lot,'assembly-105',[43,172,19],[7,147,-5],.89,60)
      if(f===103)shot(lot,'assembly-103',[63,143,31],[34,111,-5],.9,60)
      if(f===110)shot(lot,'lift-form',[-9,84,13],[-28,72,-5],.87,56)
      if(f===110)shot(lot,'assembly-110',[17,103,32],[-14,50,-4],1.008,60)
      shot(lot,'build-'+f,[u*.89,h+9,v+10],f===110?[-31,92,1]:f===103?[-25,118,12]:[-22,171,-6],1.08,44)
    }
    for(const {loc,name} of notes) {
       const [,,u,v,,h]=loc
       if(name==='station'){
         shot(loc,'platform',[.35,1.91,v+5.32],[1.8,1.92,-.333],1.047,87)
         shot(loc,'platform-west',[-4.3,1.78,v+4.66],[.417,1.68,.61],.914,73)
         shot(loc,'platform-east',[6.261,1.61,v+2.97],[3.069,1.59,-.616],.96,66)
         shot(loc,'platform-back',[7.79,2.01,-v-8.94],[1.619,1.937,-.73],.812,62)
         shot(loc,'map',[5.695,1.56,v+1.35],[5.693,1.48,-.77],.92,48)
         shot(loc,'publicity',[2.83,1.841,-v-5.18],[2.63,1.33,-.82],.911)
         shot(loc,'crossing',[7.3,2.04,-v-6.9],[-14,2.31,.56],1.072)
       }
       if(name==='platform-stop'){
         shot(loc,'stop-sign',[1.94,2.077,-v-8.67],[.7,1.77,-.72],1.005)
         shot(loc,'stop-travel',[-4.3,1.78,v+4.66],[.417,1.68,.61],.914)
       }
       if(name==='repair'){
         shot(loc,'threshold',[u*.7,1.421,v+1.742],[0,.525,v],1.139,45)
         shot(loc,'instrument',[-u*.34,1.571,v+.682],[.19,1.251,.408],1.065,46)
         shot(loc,'trade',[-u*2.16,1.737,v+6.471],[4.58,1.94,v-1],1.072,40)
       }
       if(name==='bread')shot(loc,'countertop',[-1.24,1.86,v+1.81],[.41,1.51,.628],.92,57)
       if(name==='walk')shot(loc,'footpath',[-.52,1.71,v+3.18],[1.14,1.808,-v],1.07,52)
       if(name==='kiosk')shot(loc,'news',[1.86,1.643,v+2.12],[-.38,1.476,.23],1.013,51)
       const r=Math.max(4,u*1.66,h*1.6)
       shot(loc,'street-'+name,[Math.min(3.17,u*.71),name==='roof'?h+1.92:Math.min(4.17,Math.max(1.78,h*.52)),v+Math.min(15,r)],
         [0,Math.max(1,h*.42),v*.21],.974,42)
    }
    return views
  }
  const names={3:'pelagos',5:'long-arc',6:'solstice'}
  if(halls.length!==3)throw Error('Expected 3 showroom allocations, got '+halls.length)
  for(const {hall,lot} of halls){
    const {x,z,floor,soffit,id}=hall,name=names[id]
    const clear=soffit-floor
    // Front three-quarter, then move through the glass to the clear
    // concourse beyond both the exhibition plinth and the instrument trays.
    shot(lot,name+'-terrace',[-x*.79,floor+clear*.89,z+1.52*x],[0,floor+.24*clear,0],.886)
    const [sx,sy,sz,ax,ay,az,fov]=id===3?[-20.3,10.9,31.6,-.8,5.9,1.1,.93]:id===5?[21.7,9.8,41.9,1.3,6.4,.8,.82]:[-23.4,10.1,32.9,-1.4,6.6,.1,.93]
    shot(lot,name+'-gallery',[sx,floor+sy,sz],[ax,floor+ay,az],fov,76)
    shot(lot,name+'-prospect',[x*.445,floor+4.73,-z+6],[-8,floor+7.8,z*.21],1.07,35)
  }
  for(const lot of works){
    const [,,u,v,,h,,,f]=lot
    const b=Math.max(u,v)
    shot(lot,'construction-'+f,[-u*.67,h+49,v+1.83*b],[0,h*.72,0],.898)
  }
  for(const [i,{lot,slot}] of prints.entries()){
    const [x,y,z,w,h]=slot
    const scale=Math.max(h,w*.59)
    shot(lot,'display-'+(i+1),[x+.44*scale,y-.28*scale,z-1.36*scale],[x,y,z],1.02)
  }
  return views
}
