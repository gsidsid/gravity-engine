//! Regional interchanges. Reserve the station and turning apron *before*
//! any private leases. Work inwards by radius so that each town has
//! exactly one inbound service and no circular dependency on a neighbour.
use super::Block;
use super::super::{Capital, Land, Point, Rect, Town};
use std::collections::HashSet;

const BAY: Point = [59., -46.];
fn platform(q: Rect) -> Point {
    q.point(BAY[0], BAY[1])
}
fn ward([x,z,u,v,_,_,c,s,..]: [f64;12]) -> Rect {
    Rect {x,z,u,v,c,s}
}
fn span([x,z]: Point, [a,b]: Point) -> f64 {
    (x-a).hypot(z-b)
}
// Closest centreline distance to the port. The orbital approach and
// launch corridor are kept clear even on the far side of the valley.
fn closest([x,z]: Point, [a,b]: Point) -> f64 {
    let (dx,dz) = (a-x,b-z);
    let t = (-(x*dx+z*dz)/(dx*dx+dz*dz).max(1.)).clamp(0.,1.);
    (x+t*dx).hypot(z+t*dz)
}

pub(in super::super) fn reserve(city: &mut Capital, blocks: &[Block]) {
    let Some(&[_,first,..]) = city.districts.first() else { return; };
    let start = city.wards.len();
    let mut rows = city.districts.clone();
    rows.sort_unstable_by_key(|d| blocks[d[3]-start].reach as i32);
    let mut occupied: HashSet<_> = rows.iter().map(|d| d[3]).collect();
    let mut options = vec![(start,first,0)];
    for [_,base,n,from,purpose,mode] in rows {
        let at = blocks[from-start];
        let origin = platform(at.fit.lot);
        let mut best = None;
        let mut cost = f64::INFINITY;
        for &(lo,hi,kind) in &options {
            // Direct rail into the capital. Feeders can buy a frontage
            // at a previously connected town and share its onward line.
            if mode == 2 && kind != 0 { continue; }
            for to in lo..hi {
                let stop = blocks[to-start];
                let q = stop.fit.lot;
                if stop.reach < 11300. || q.u < 112. || q.v < 78. || occupied.contains(&to) {
                    continue;
                }
                let target = platform(q);
                let km = span(origin,target);
                if km < 1570. || km > cost || closest(origin,target) < 10600. { continue; }
                let vertical = (at.fit.level-stop.fit.level).abs();
                let access = if stop.front { 0. } else { 295. };
                let transfer = if kind == 0 { 0. } else { 1860. };
                let price = km + access + transfer + (vertical-km*0.041).max(0.)*3.2;
                if price < cost {
                    cost = price;
                    best = Some(to);
                }
            }
        }
        if let Some(to) = best {
            occupied.insert(to);
            city.trunks.push((from,to,mode,purpose,Vec::new()));
            options.push((base,base+n,purpose));
        }
    }
}

// A continuous grade envelope propagated both ways. Neither end of
// the bridge needs a flat world or a step in its running surface.
pub(in super::super) fn survey(town: &mut Town, land: &mut Land<'_>) -> Result<(),String> {
    for i in 0..town.capital.trunks.len() {
        let (from,to,mode,..) = town.capital.trunks[i];
        let a = town.capital.wards[from];
        let b = town.capital.wards[to];
        let p = platform(ward(a));
        let q = platform(ward(b));
        let d = span(p,q);
        let n = (d/110.).ceil() as usize;
        let pitch = d/n as f64;
        let radius = if mode == 3 { 8.25 } else { 16. };
        let drop = if mode == 2 { 18. } else { 8. };
        let head = if mode == 3 { 11. } else { 16. };
        let (c,s) = ((q[0]-p[0])/d,(p[1]-q[1])/d);
        let strip = |k: f64, u, v| Rect {
            x:p[0]+k*pitch*c, z:p[1]-k*pitch*s, u,v,c,s
        };
        let mut profile: Vec<[i32;3]> = Vec::with_capacity(n+1);
        for j in 0..=n {
            let axis = strip(j as f64, pitch*0.54, radius+7.);
            let ground = land.at([axis.x,axis.z])?;
            let top = town.bins.top(axis);
            let foot = strip(j as f64,17.,radius+4.);
            let free = i32::from(!town.bins.blocked(foot));
            let h = (ground+48.).max(top+12.) + drop;
            profile.push([h.ceil() as i32,ground.floor() as i32,free]);
        }
        let grade = if mode==2 { 0.031 } else if mode==1 { 0.046 } else { 0.056 };
        let rise = (pitch*grade).floor() as i32;
        for j in 1..=n {
            let delta = if j==1 || j==n { 0 } else { rise };
            profile[j][0] = profile[j][0].max(profile[j-1][0]-delta);
        }
        for j in (0..n).rev() {
            let delta = if j==0 || j==n-1 { 0 } else { rise };
            profile[j][0] = profile[j][0].max(profile[j+1][0]-delta);
        }
        for (k,h) in [(0,profile[0][0]), (n,profile[n][0])] {
            town.add(strip(k as f64,21.,23.), h as f64 + head);
        }
        for j in 0..n {
            let top = profile[j][0].max(profile[j+1][0]);
            town.add(strip(j as f64+0.5,pitch*0.5,radius),top as f64+3.);
        }
        town.capital.trunks[i].4 = profile;
    }
    Ok(())
}
