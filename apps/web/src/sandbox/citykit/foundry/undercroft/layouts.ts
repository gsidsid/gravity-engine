import type { CityExample } from '../../manifest.ts'

export const undercroftExamples:CityExample[]=[
  {
    name:'Allocation walk at the foot of the housing block',
    host:'Carry the gallery on a continuous service slab. Match the landing height of 420 mm at both ends and leave the utility side open to maintenance.',
    placements:[
      {id:'public-foundry-gallery',at:[0,0,0],yaw:0},
      {id:'public-foundry-draft-monitor',at:[0,0,.8],yaw:0},
      {id:'public-foundry-wage',at:[-1.815,.6695,-.8695],yaw:0},
      {id:'public-foundry-petition',at:[1.815,1.003,-1.079],yaw:0},
    ],
    joins:[{from:[0,'soffit'],to:[1,'drop']},{from:[0,'west-bay'],to:[2,'jamb']},{from:[0,'east-bay'],to:[3,'jamb']}],
  },
]
