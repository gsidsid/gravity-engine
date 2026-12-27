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
    for(const lot of stacks){
      const [,,u,v,,h,,,f]=lot
      if(f===61)shot(lot,'nine-yards',[29,210,40],[-6.1,205,19],.95,40)
      else if(f===52)shot(lot,'sluice',[6,78,31],[-16,72,13.4],1.03,41)
      else shot(lot,'residential-'+f,[u*.63,h*.57,v+16],[-u*.2,h*.46,v-6],1.048,38)
    }
    for(const lot of works){
      const [,,u,v,,h,,,f]=lot
      shot(lot,'build-'+f,[u*.89,h+9,v+10],f===110?[-31,92,1]:f===103?[-25,118,12]:[-22,171,-6],1.08,44)
    }
    for(const {loc,name} of notes) {
       const [,,u,v,,h]=loc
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
