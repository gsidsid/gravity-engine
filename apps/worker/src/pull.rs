//! Size, gravity and day of the planet that a flight is on. The globe has its
//! own. Every older world, and so every older save, stays on one like the Earth.
#[cfg(feature = "surface")]
use gravity_environment::planet::globe;

#[derive(Clone, Copy)]
pub(crate) struct Pull {
    /// Radius of the sphere that heights are measured from, in metres.
    pub r: f64,
    pub mu: f64,
    /// Radians in a second, eastwards. Only air and ground turn with it.
    #[cfg_attr(not(feature = "surface"), allow(dead_code))]
    pub spin: f64,
}
impl Pull {
    pub const OLDER: Self = Self {
        r: 6_371_000.,
        mu: 3.986_004_418e14,
        spin: 7.292_115e-5,
    };
    #[cfg(feature = "surface")]
    pub const GLOBE: Self = Self {
        r: globe::RADIUS_M,
        mu: globe::GRAVITY_M_S2 * globe::RADIUS_M * globe::RADIUS_M,
        spin: globe::SPIN_RAD_S,
    };
    pub fn of(globe: bool) -> Self {
        #[cfg(feature = "surface")]
        if globe {
            return Self::GLOBE;
        }
        // Without the surface there is no globe to fly over.
        let _ = globe;
        Self::OLDER
    }
    #[cfg(feature = "surface")]
    pub fn turn(self) -> gravity_spatial::Vec3 {
        gravity_spatial::Vec3::z() * self.spin
    }
}
