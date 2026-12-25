use gravity_aero::Scenario;
use gravity_spatial::Vec3;
pub fn case(data: &str) -> Scenario {
    serde_json::from_str(data).unwrap()
}
pub fn launch() -> Scenario {
    case(include_str!("../../../../examples/surface/launch.json"))
}

pub fn isolated() -> Scenario {
    let mut sc = launch();
    sc.model.planet.air.layers.clear();
    sc.model.planet.omega_rad_s = Vec3::zeros();
    sc.segments.clear();
    sc.initial.position_m = Vec3::x() * 200000.;
    sc.initial.velocity_m_s = Vec3::zeros();
    sc.initial.spin_rad_s = Vec3::zeros();
    sc.initial.fuel_mg = 100_000_000;
    sc.model.craft.cells[0].radiating_m2 = 0.;
    sc.model.craft.cells[0].conductance_w_k = 0.;
    sc
}
