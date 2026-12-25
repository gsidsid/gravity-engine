//! Cost of a real authority proposal, including the other pilots, power,
//! heat and fuel. Compare this target on a quiet machine before admission.
use gravity_authority::Domain;
use gravity_coupling::fixture;
use gravity_fleet::Access;
use gravity_landing::{Landing,example::{EPOCH,RADIUS,SPIN,primary}};
use gravity_spatial::{Vec3,Rotation};
use std::time::Instant;

fn crowd(count:u64,separate:bool)->Result<Domain<Landing>,String>{
    let mut space=fixture(EPOCH,32,0,4,Access::Isolated)?;
    for id in 1..=count{
        let i=(id-1) as f64;
        let gap=if separate{34.}else{5.45};
        let p=Vec3::new(RADIUS+2.25,(i%8.-3.5)*gap,((i/8.).floor()-1.5)*gap).normalize()*(RADIUS+2.25);
        let omega=Vec3::z()*SPIN;
        let rig=space.rigs.get_mut(&id).unwrap();
        rig.orientation=Rotation::from_axis_angle(&Vec3::z_axis(),std::f64::consts::FRAC_PI_2);
        rig.spin=omega;
        space.fleet.ships.get_mut(&id).unwrap().vehicle.set_motion(p,omega.cross(&p))?;
    }
    Domain::new(EPOCH,60,Landing::new(space,primary())?)
}

fn measure(name:&str,count:u64,separate:bool)->Result<(),String>{
    let mut w=crowd(count,separate)?;
    for (stage,steps) in [("moving",110),("settle",70),("parked",128)]{
        let mut times=Vec::new();
        for _ in 0..steps{
            let start=Instant::now();
            let (next,_)=w.propose(&[])?;
            times.push(start.elapsed().as_secs_f64()*1e3);
            w=next;
        }
        let parked=(1..=32).filter(|&id|w.model.landed(id)).count();
        let lost=(1..=32).filter(|&id|w.model.space.is_grounded(id)).count();
        if stage!="settle"{
            let cold=times[0];
            times.sort_by(f64::total_cmp);
            println!("{name} {stage}: first {cold:.3} ms, median {:.3} ms, p99 {:.3} ms, {parked} anchored, {lost} lost. {} bytes",times[steps/2],times[(steps*99).div_ceil(100)-1],bincode::serialized_size(&w).unwrap());
        }
        if stage=="parked"{assert_eq!(parked,count as usize)}
    }
    Ok(())
}

fn main()->Result<(),String>{
    measure("32 orbit",0,false)?;
    measure("one site, one pilot",1,false)?;
    measure("one site, 32 pilots",32,false)?;
    measure("32 sites",32,true)?;
    Ok(())
}
