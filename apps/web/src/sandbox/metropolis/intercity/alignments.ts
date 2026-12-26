import type { Point } from './survey'

// The three default world surveys reserve specific rights of way before
// urban lots are built. Only the horizontal alignment is fixed. The rail,
// station levels and pier footings follow the current terrain on every load.
export type Alignment = {points: readonly Point[]; stops:readonly number[]}
const routes:Partial<Record<string,{seed:number;lines:Alignment[]}>> = {"alpine": {"seed": 7, "lines": [{"points": [[-2340, -1980], [-1943.42, -1927.79], [-1543.68, -1913.43], [-1144.38, -1937.06], [-749.12, -1998.46]], "stops": [0, 4]}, {"points": [[-7657.65, 6397.65], [-7353.981, 7109.592], [-7050.312, 7821.534], [-6881.273, 8576.849], [-6852.509, 9350.315], [-6964.981, 10116.099], [-7214.933, 10848.629], [-7594.017, 11523.441], [-7973.101, 12198.253]], "stops": [0, 3, 5, 8]}]}, "badlands": {"seed": 39, "lines": [{"points": [[1860, 2040], [2246.37, 1936.47], [2611.64, 1773.44], [2946.71, 1554.97]], "stops": [0, 3]}, {"points": [[2205, 3780], [2967.241, 3645.596], [3729.482, 3511.193], [4503.455, 3517.746], [5277.427, 3524.299], [6039.668, 3389.896], [6813.64, 3396.449], [7587.613, 3403.003]], "stops": [0, 3, 5, 7]}]}, "ice": {"seed": 50, "lines": [{"points": [[3480, 2880], [3684.41, 3123.6], [3924.6, 3332.01], [4194.59, 3500.03]], "stops": [0, 3]}, {"points": [[8407.35, 4192.65], [9180.217, 4150.793], [9953.085, 4108.936], [10725.952, 4067.079], [11478.297, 3885.274], [12230.642, 3703.47], [12982.987, 3521.665], [13735.332, 3339.86], [14442.03, 3024.179]], "stops": [0, 2, 4, 6, 8]}]}}

export function rightsOfWay(theme:string,seed:number){
 const row=routes[theme]
 return row?.seed===seed?row.lines:undefined
}
