// Only interior full-size pieces on a straight run can receive a
// repair rack. The overlay never changes a merge or a terminal edge.
// The phase belongs to the road, not to the viewer or the current LOD.
export function workSide(owner:number,i:number,k:number,n:number,span:number){
  if(k<1||k+1>=n||span<31||span>44)return 0
  const hash=(Math.imul(owner,0x5b1d9143)^Math.imul(i,0x45d9f3b))>>>0
  if((k+hash%29)%29!==0)return 0
  return (hash>>>9^Math.floor(k/29))&1?1:-1
}
