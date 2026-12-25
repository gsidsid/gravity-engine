//! Private timing probe for the T124 design. Reads nothing, writes nothing.
use gravity_contact::{Island,Placed};
use gravity_environment::{Atmosphere,column::Column,planet::*};
use gravity_spatial::{Motion,Rotation,Vec3};
use rapier3d_f64::prelude::*;
use std::time::Instant;
fn ms(t:Instant)->f64{t.elapsed().as_secs_f64()*1e3}
fn pct(v:&mut Vec<f64>,p:f64)->f64{v.sort_by(f64::total_cmp);v[((v.len()-1) as f64*p) as usize]}
fn mesh(p:&Patch,r:f64,o:Vec3)->SharedShape{
    let a=p.axis_m();let n=a.len() as u32;let mut v=vec![];
    for (j,z) in a.iter().enumerate(){for (i,x) in a.iter().enumerate(){
        v.push(Point::from(p.direction(*x,*z).unwrap()*(r+p.vertices()[i+j*n as usize].height_m)-o))}}
    let mut t=vec![];
    for j in 0..n-1{for i in 0..n-1{let k=i+j*n;t.push([k,k+n,k+1]);t.push([k+n+1,k+1,k+n]);}}
    SharedShape::trimesh(v,t).unwrap()
}

#[derive(Clone,Copy)] struct S{x:Vec3,v:Vec3,q:Rotation,w:Vec3}
fn hull()->SharedShape{let h=0.0625;SharedShape::compound((0..32).map(|i|(Isometry::translation(0.,(i as f64-15.5)*2.*h,0.),SharedShape::cuboid(0.25,h,0.25))).collect())}
fn build(at:i64,m:&SharedShape,h:&SharedShape,all:&[S])->Island{
    let mut w=Island::new(4,at);w.fixed(1,Isometry::identity(),m.clone(),1).unwrap();
    for (k,s) in all.iter().enumerate(){w.insert(10+k as u64,Placed{center:Motion{frame:4,at_us:at,position_m:s.x.into(),velocity_m_s:s.v},attitude:s.q,spin:s.w,
        shape:h.clone(),inertia:MassProperties::new(Point::origin(),1000.,Vec3::new(1400.,100.,1400.)),layers:1,sensor:false}).unwrap();}
    w
}
fn main(){
    // Height grid 17 x 17 at 4 m, tilted. Gravity acts along -X, 1.6 m/s2. Drop at 1 m/s from 0.1 m.
    let h=hull();
    for deg in [0.0_f64,10.]{
        let n=17u32;let a:Vec<f64>=(0..n).map(|i|(i as f64-8.)*4.).collect();let mut v=vec![];
        for z in &a{for y in &a{v.push(Point::new(z*deg.to_radians().tan(),*y,*z))}}
        let mut t=vec![];for j in 0..n-1{for i in 0..n-1{let k=i+j*n;t.push([k,k+1,k+n]);t.push([k+n+1,k+n,k+1]);}}
        let m=SharedShape::trimesh(v,t).unwrap();
        for ships in [1usize,32]{for fresh in [false,true]{for sub in [1i64,4]{
            let start:Vec<S>=(0..ships).map(|k|{let y=(k%4) as f64*6.-9.;let z=(k/4) as f64*3.-10.5;
                let z=if ships==1{0.}else{z};let y=if ships==1{0.}else{y};
                S{x:Vec3::new(z*deg.to_radians().tan()+0.25/deg.to_radians().cos()+0.15,y,z),v:-Vec3::x(),q:Rotation::identity(),w:Vec3::zeros()}}).collect();
            let mut s=start.clone();let mut w=build(0,&m,&h,&s);let mut now=0i64;
            let mut times=vec![];let mut peak:f64=0.;let mut at5=s.clone();let mut settled=None;let mut depth:f64=0.;
            for tick in 0..900{
                let c=Instant::now();
                for part in 0..sub{
                    let dt=16667*(part+1)/sub-16667*part/sub;
                    if fresh{w=build(now,&m,&h,&s);}
                    for k in 0..ships{let id=10+k as u64;let vel=w.observe(id).unwrap().motion.velocity_m_s;w.set_velocity(id,vel-Vec3::x()*(1.6*dt as f64*1e-6)).unwrap();}
                    let hits=w.step(dt,&Default::default()).unwrap();now+=dt;
                    for x in hits{peak=peak.max(x.impulse_ns)}
                    for (k,o) in s.iter_mut().enumerate(){let b=w.observe(10+k as u64).unwrap();
                        *o=S{x:b.motion.position_m.coords,v:b.motion.velocity_m_s,q:gravity_spatial::rotation(b.orientation_xyzw).unwrap(),w:b.omega_rad_s};}
                }
                times.push(ms(c));
                for x in w.manifolds().unwrap(){if tick>300{depth=depth.max(-x.distance_m)}}
                let fast=s.iter().map(|b|b.v.norm().max(b.w.norm())).fold(0.,f64::max);
                if fast>0.005{settled=None}else if settled.is_none(){settled=Some(tick)}
                if tick==300{at5=s.clone()}
            }
            let drift=s.iter().zip(&at5).map(|(a,b)|(a.x-b.x).norm()).fold(0.,f64::max);
            let speed=s.iter().map(|b|b.v.norm()).fold(0.,f64::max);
            println!("slope {deg:>2} ships {ships:>2} {} substeps {sub}: median {:.3} ms p99 {:.3} ms, peak {peak:.0} N s, settled tick {settled:?}, speed {speed:.6} m/s, drift over last 10 s {:.3} mm, depth {:.3} mm",
                if fresh{"rebuilt"}else{"kept   "},pct(&mut times,0.5),pct(&mut times,0.99),drift*1e3,depth*1e3);
        }}}
    }
}
