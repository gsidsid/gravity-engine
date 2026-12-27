import {readFileSync} from 'node:fs'
const name=process.argv[2]
const plans=['legacy','contours'].map(root=>JSON.parse(readFileSync(root+'/'+name+'.json')))
const regions={
snowport:[[-1940,-252,-1776,-832,-258],[-1852,-1410,-832,-88,-242],[-1250,-870,-832,-342,-242],[-732,-374,-832,-420,-242],[-374,-190,-890,-215,-232],[870,1700,-1510,-122,-134]],
spaceport:[[-1430,880,-1100,-538,22],[-1370,-652,-1400,-923,-1],[-1370,-652,-636,-233,-12],[906,2138,-935,-400,61],[904,1610,-450,71,98],[-280,304,-619,-215,-81]],
dustport:[[-2085,-971,-640,412,-301],[-1950,-985,-614,386,-387],[-980,-635,-644,-217,-128],[1014,1700,-502,312,-77],[-980,335,-576,-232,-50]]}
for(const [l,r,b,f,y]of regions[name]){
 console.log([l,r,b,f,y])
 const groups=plans.map(q=>q.mass.filter(([x,z,u,v,a,t])=>x+u>l&&x-u<r&&z+v>b&&z-v<f).sort((a,b)=>b[5]-a[5]))
 for(const group of groups)console.log('peak',group.length,group.filter(p=>p[5]>y).length,JSON.stringify(group.slice(0,4)))
}
