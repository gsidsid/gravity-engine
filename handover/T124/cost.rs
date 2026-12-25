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
fn main(){
    let r=100_000.;
    let l=|h,d,t,c|gravity_environment::column::Layer{height_m:h,density_kg_m3:d,temperature_k:t,sound_m_s:c,wind_m_s:Vec3::zeros()};
    let air=Column{layers:vec![l(0.,0.85,300.,345.),l(8000.,0.2,240.,310.),l(16000.,0.,220.,300.)]};
    let d=Definition{version:VERSION,seed:7,radius_m:r,spin_rad_s:2e-4,relief_m:3000.,range_m:9000.,sea_fraction:0.2,
        climate:Climate{seed:3,equator_k:300.,pole_k:250.,lapse_k_per_km:6.,humidity:0.5,wind_east_m_s:5.,wind_north_m_s:1.,gust_m_s:2.,cell_m:20000.,mixing_height_m:3000.},
        air,grades:vec![Grade{id:1,priority:0,direction:[1.,0.,0.],yaw_rad:0.,half_extent_m:[60.,60.],shoulder_m:60.,elevation_m:500.}]};
    let p=d.build().unwrap();
    let t=Instant::now();let mut s=0.;for i in 0..20000{let q=Vec3::new(1.,i as f64*1e-5,0.3).normalize();s+=p.surface(q).unwrap().height_m}
    println!("ground sample {:.2} us ({s:.0})",ms(t)/20.);
    let t=Instant::now();let mut s=0.;for i in 0..20000{let q=Vec3::new(r+1000.,i as f64,3.);s+=p.sample(q,9007199254740993+i).unwrap().density_kg_m3}
    println!("air sample {:.2} us ({s:.0})",ms(t)/20.);
    let rot=Rotation::identity();
    for n in [17usize,33,65]{
        let axis:Vec<f64>=(0..n).map(|i|(i as f64-(n-1) as f64/2.)*4.).collect();
        let o=Vec3::x()*(r+500.);
        let t=Instant::now();let q=p.patch(Vec3::x(),&axis).unwrap();let a=ms(t);
        let t=Instant::now();let m=mesh(&q,r,o);let b=ms(t);
        // Ships of 32 boxes rest in one group on a shared patch, or each on its own.
        for (label,groups,each) in [("32 separate sites",32,1),("32 on one site",1,32)]{
            let mut all=vec![];
            for _ in 0..groups{
                let mut w=Island::new(4,0);
                w.fixed(1,Isometry::identity(),m.clone(),1).unwrap();
                for k in 0..each{
                    let h=0.0625;
                    let hull=SharedShape::compound((0..32).map(|i|(Isometry::translation(0.,(i as f64-15.5)*2.*h,0.),SharedShape::cuboid(0.25,h,0.25))).collect());
                    let y=(k%4) as f64*6.-9.;let z=(k/4) as f64*3.-10.5;
                    w.insert(10+k,Placed{center:Motion{frame:4,at_us:0,position_m:[0.26,y,z].into(),velocity_m_s:Vec3::zeros()},attitude:rot,spin:Vec3::zeros(),
                        shape:hull,inertia:MassProperties::new(Point::origin(),1000.,Vec3::new(1400.,100.,1400.)),layers:1,sensor:false}).unwrap();
                }
                all.push(w);
            }
            let mut times=vec![];let mut far:f64=0.;
            for tick in 0..900{
                let t=Instant::now();
                for w in &mut all{
                    for id in w.ids().filter(|i|*i>=10).collect::<Vec<_>>(){
                        let v=w.observe(id).unwrap().motion.velocity_m_s;w.set_velocity(id,v-Vec3::x()*(1.6*0.016667)).unwrap();
                    }
                    w.step(16667,&Default::default()).unwrap();
                }
                if tick>=300{times.push(ms(t))}
            }
            for w in &all{for id in w.ids().filter(|i|*i>=10){far=far.max(w.observe(id).unwrap().motion.velocity_m_s.norm())}}
            let bytes:usize=all.iter().map(|w|bincode::serialize(w).unwrap().len()).sum();
            println!("grid {n}: heights {a:.2} ms, shape {b:.2} ms | {label}: median {:.2} ms, p99 {:.2} ms, saved {:.0} KiB, fastest at end {far:.4} m/s",pct(&mut times,0.5),pct(&mut times,0.99),bytes as f64/1024.);
        }
    }
}
