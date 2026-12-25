use gravity_cosmos::{Address, Generator, Probe, System};
use gravity_dynamics::Body;
use gravity_spatial::Vec3;
pub const EPOCH: i64 = 9_007_199_254_740_993;
pub fn flyby(key: i32, offset: f64) -> (System, Body, Probe, i64) {
    let def = Generator::new([8; 32], EPOCH)
        .propose(Address([key, 0, -1]))
        .unwrap();
    let system = System::new(def).unwrap();
    let moon = system.frame(11, EPOCH).unwrap();
    let r = system.definition().body(11).unwrap().reference_m;
    let body = Body {
        r_m: moon.origin.position_m.coords + Vec3::new(2. * r, offset * r, 0.),
        v_m_s: moon.origin.velocity_m_s - Vec3::x() * 1300.,
        mass_kg: 145.,
    };
    let probe = system.enter(EPOCH, body).unwrap();
    (
        system,
        body,
        probe,
        EPOCH + (4e6 * r / 1300.).round() as i64,
    )
}
