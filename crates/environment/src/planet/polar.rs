//! Ice on water and on land, from warmth alone. Where it lies follows from the
//! star, the distance, the tilt and the air of a planet, never from the word
//! "pole": a world on its side carries it around its equator.
//!
//! All numbers are smooth. Ragged edges, floes and leads are for whoever draws it.

/// Ice that floats on salt water, as a mean over the year.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Pack {
    /// Share of the water under it. Below 1 it is broken into floes.
    pub share: f64,
    pub thick_m: f64,
}

/// Salt water begins to freeze here.
pub const SEA_FREEZES_K: f64 = 271.3;
/// Yearly means where the first floes last, and where the pack is closed.
const PACK_K: [f64; 2] = [263.5, 258.5];
/// Means of the warmest month where snow begins to outlast it, and where it all does.
const SHEET_K: [f64; 2] = [275., 270.];

fn from_to(v: f64, [none, all]: [f64; 2]) -> f64 {
    let t = ((none - v) / (none - all)).clamp(0., 1.);
    t * t * (3. - 2. * t)
}

/// Ice on a sea where the air has this mean over the year.
pub fn pack(yearly_k: f64) -> Pack {
    let share = from_to(yearly_k, PACK_K);
    // It grows until as much heat leaves through it as the sea gives. That is
    // 3 m at the North Pole of the Earth, and kilometres would take a world
    // without any open water.
    let thick_m = (0.21 * (SEA_FREEZES_K - yearly_k)).clamp(0., 300.);
    Pack {
        share,
        thick_m: thick_m * share.sqrt(),
    }
}

/// Share of the land under an ice sheet, from the mean of the year and of the
/// warmest month at the height of that land. Mountains reach higher and so are
/// colder, but steep ground sheds its ice: that is up to the land.
pub fn sheet(yearly_k: f64, warmest_k: f64) -> f64 {
    // Ground that thaws and freezes through the year keeps no old snow.
    from_to(warmest_k, SHEET_K) * from_to(yearly_k, [270., 264.])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ice_lies_where_it_does_on_the_earth() {
        // Tropics, Lisbon, the Norwegian coast: open water.
        for k in [300., 290., 279.] {
            assert_eq!((pack(k).share, sheet(k, k + 5.)), (0., 0.));
        }
        // The edge of the Arctic, then its middle.
        let edge = pack(261.);
        assert!((0.3..0.7).contains(&edge.share) && edge.thick_m < 2.);
        let middle = pack(256.);
        assert!(middle.share == 1. && (2.5..3.5).contains(&middle.thick_m));
        // The inland of Antarctica and of Greenland, and the tundra of Siberia.
        assert_eq!(sheet(220., 243.), 1.);
        assert_eq!(sheet(243., 262.), 1.);
        assert_eq!(sheet(259., 285.), 0.);
    }

    #[test]
    fn colder_never_means_less_ice() {
        let mut last = (0., 0., 0.);
        for i in 0..1000 {
            let k = 290. - 0.2 * f64::from(i);
            let now = (pack(k).share, pack(k).thick_m, sheet(k, k + 15.));
            assert!(now.0 >= last.0 && now.1 >= last.1 && now.2 >= last.2);
            last = now;
        }
    }
}
