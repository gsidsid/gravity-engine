//! From what a world is like to the processes that shape its land.
use super::{Impacts, Shape};

/// The few facts that decide which processes matter.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Nature {
    pub radius_m: f64,
    pub gravity_m_s2: f64,
    /// Density of the air at the ground. Zero is none.
    pub air_kg_m3: f64,
    /// Any liquid that rains and flows: water, methane. 0 never, 1 always.
    pub liquid: f64,
    /// How long the surface has been left alone, 0 to 1.
    pub age: f64,
}

impl Shape {
    /// A first shape for a world. An author may change any part of it. The
    /// numbers go into the definition, so a later rule never moves a world.
    pub fn of(nature: Nature) -> Result<Self, String> {
        let Nature {
            radius_m,
            gravity_m_s2,
            air_kg_m3,
            liquid,
            age,
        } = nature;
        if !(1000. ..=1e9).contains(&radius_m)
            || !(1e-4..=1e3).contains(&gravity_m_s2)
            || !(0. ..=1000.).contains(&air_kg_m3)
            || !(0. ..=1.).contains(&liquid)
            || !(0. ..=1.).contains(&age)
        {
            return Err("invalid nature of a world".into());
        }
        // Nothing rains or flows without air above it.
        let flow = if air_kg_m3 > 0. { liquid } else { 0. };
        let wind = air_kg_m3 / (air_kg_m3 + 0.02);
        // Flowing liquid removes craters far faster than wind does.
        let share = age * (1. - flow) * (1. - 0.5 * wind);
        // The mass of air above the ground stops the small bodies: about 200 m
        // on Earth, 30 m on Mars, some kilometres on Titan.
        let smallest_m = (24. + 1600. * air_kg_m3 / gravity_m_s2).min(radius_m * 0.05);
        let impacts = (share > 0.02).then_some(Impacts {
            share,
            largest_m: (radius_m * 0.02).clamp(smallest_m, 60_000.),
            smallest_m,
            simple_m: (30_800. / gravity_m_s2).clamp(100., 1e9),
        });
        Ok(Self {
            wear: (0.1 + 0.5 * age * (0.4 + 0.6 * flow.max(wind))).min(1.),
            erosion: 0.9 * flow,
            gully_m: 2200.,
            strata_m: 0.,
            impacts,
            scarps: None,
            glaciers: None,
            volcanoes: None,
            dunes: None,
            rivers: None,
        })
    }
}
