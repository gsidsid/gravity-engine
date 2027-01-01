// The drawings and the lens share one schedule. Production motorpool
// instances may be baked with a translation or turned through 180°. Keep
// the aperture coordinates on the glass itself, independent of placement.
function plan(id:number,x:number,y:number,z0:number,z1:number,w:number,h:number,seat:number,behind:number){
  const roof=y+h,front=z1-.151,back=z0+behind,sill=y+seat,head=roof-.101
  const rise=head-sill,span=front-back
  return {id,x,y,z0,z1,w,h,roof,sill,head,rise,span,front,back,
    visor:front-rise,depth:z1-z0,half:w-.046}
}
export const apronCells={
  tanker:plan(0,-.462,2.084,1.47,4.604,.763,.922,-.041,.588),
  tug:plan(1,.453,1.624,-1.498,1.973,.662,.63,.047,.691),
  crane:plan(2,-.786,2.251,-3.752,-.531,.542,.716,.102,.618),
}
// Cab origins can move relative to the monitor and snow blade. Those
// offsets have no effect on the internal depth of each operator cell.
export const responseCells={
  pilot:plan(3,.698,2.185,.434,4.314,.478,.776,-.074,1.177),
  relief:plan(4,.698,2.093,.434,3.519,.449,.563,-.083,.971),
  high:plan(5,.698,2.421,.434,3.722,.449,.675,-.069,.971),
  plow:plan(6,0,2.519,-.419,2.891,1.141,.979,-.036,1.117),
}
export type ApronCell=typeof apronCells.tanker
export const apronU=(c:ApronCell,side:number,u:number)=>
  .75+(4*c.id+(side<0?1:side>0?2:0)+.125+.75*u)/128
