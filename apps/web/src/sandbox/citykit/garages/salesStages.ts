// The landing point of the tyres is the origin of the car's own
// drawing. The front glass is at d=.461 measured back from the frontage.
// Both the showroom and the reflection chart use these same stations.
type Stage={id:number,x:number,d:number,y:number,c:number,s:number,u:number,v:number,head:number}

export function salesStages(family:number,programme:boolean,u:number){
  const cars:Stage[]=[]
  const set=(id:number,x:number,d:number,y:number,degrees:number,
    u:number,vv:number,head:number)=>{
    const a=degrees*Math.PI/180
    cars.push({id,x,d,y,c:Math.cos(a),s:Math.sin(a),u,v:vv,head})
  }
  if(family===99){
    set(10,15.513,5.631,.219,-44,3.128,3.128,1.69)
    set(programme?13:4,22.287,5.774,.133,23,2.752,3.207,programme?2.6:2.03)
  }else if(family===100){
    set(programme?17:11,15.089,5.447,.152,-31,2.783,3.077,2.03)
    set(programme?14:6,21.467,5.521,.091,0,2.164,2.756,2.48)
    set(8,28.517,6.338,.102,11,2.657,3.725,2.71)
  }else{
    set(12,16.441,5.42,.29,-63,3.172,2.718,2.05)
    set(1,25.147,5.996,.166,-9,2.532,3.023,2.47)
    set(programme?15:9,34.418,5.859,.147,34,3.026,3.273,programme?2.6:2.04)
  }
  const mullions=[11.577,...cars.slice(1).map((next,i)=>
    (cars[i].x+cars[i].u+next.x-next.u)*.5),u-1.418]
  return {cars,mullions}
}
