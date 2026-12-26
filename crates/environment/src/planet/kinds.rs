//! Kinds of storm as data. A new one is one more entry in `storms.json`, or in
//! the `kinds` of one planet, and needs no code.
use super::{fade, storm::Chance};
use serde::{Deserialize, Deserializer, Serialize, Serializer, de::Error};
use std::sync::LazyLock;

/// Name of a kind of storm: up to 16 lower case letters, digits or `_`.
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Kind([u8; 16]);

/// Names of the kinds that every planet starts with.
#[allow(non_upper_case_globals)]
impl Kind {
    pub const Rain: Self = Self::fixed("rain");
    pub const Thunder: Self = Self::fixed("thunder");
    pub const Snow: Self = Self::fixed("snow");
    pub const Dust: Self = Self::fixed("dust");
    /// Strong wind without rain or dust.
    pub const Gale: Self = Self::fixed("gale");
}

impl Kind {
    const fn fixed(name: &str) -> Self {
        let (from, mut own, mut i) = (name.as_bytes(), [0; 16], 0);
        while i < from.len() {
            own[i] = from[i];
            i += 1;
        }
        Self(own)
    }
    pub fn new(name: &str) -> Option<Self> {
        let fits = |b: u8| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'_';
        (!name.is_empty() && name.len() <= 16 && name.bytes().all(fits)).then(|| Self::fixed(name))
    }
    pub fn name(&self) -> &str {
        let end = self.0.iter().position(|&b| b == 0).unwrap_or(16);
        std::str::from_utf8(&self.0[..end]).unwrap_or_default()
    }
}
impl std::fmt::Debug for Kind {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(self.name())
    }
}
impl Serialize for Kind {
    fn serialize<S: Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        s.serialize_str(self.name())
    }
}
impl<'de> Deserialize<'de> for Kind {
    fn deserialize<D: Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        let name = String::deserialize(d)?;
        Self::new(&name).ok_or_else(|| D::Error::custom(format!("invalid storm name {name:?}")))
    }
}

/// What a storm can depend on, where and when it could be born.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Cause {
    /// Kelvins above the melting point of what rains there, for water in size.
    Warm,
    /// Water in the climate, 0 to 1.
    Moist,
    /// From a high at -1 to a deep low at 1.
    Low,
    /// Wind near the ground, m/s.
    Wind,
    /// Loose dry ground, 0 to 1.
    Loose,
}

/// The value of each cause, in the order of `Cause`.
pub(super) type Causes = [f64; 5];

/// A factor that runs smoothly from `least` to 1 while its cause runs from
/// `from` to `to`. With `from` above `to` it wants little of the cause.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Need {
    pub of: Cause,
    pub from: f64,
    pub to: f64,
    #[serde(default)]
    pub least: f64,
}

fn all(needs: &[Need], causes: &Causes) -> f64 {
    let one = |n: &Need| {
        let x = (causes[n.of as usize] - n.from) / (n.to - n.from);
        n.least + (1. - n.least) * fade(x)
    };
    needs.iter().map(one).product()
}

/// How the wind of a storm blows.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Blows {
    /// Around the centre, as the planet turns.
    Round,
    /// With the wind of the place.
    Along,
    /// Down in the middle and out over the ground.
    Down,
}

/// One kind of storm. The figures are those at full strength.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct StormKind {
    pub name: Kind,
    pub blows: Blows,
    pub wind_m_s: f64,
    pub gusts_m_s: f64,
    /// Water that falls, as rain where it is warm and as snow where it is not.
    #[serde(default)]
    pub showers_mm_h: f64,
    /// The same for a storm that is made of snow.
    #[serde(default)]
    pub snow_mm_h: f64,
    #[serde(default)]
    pub dust_kg_m3: f64,
    pub cloud: f64,
    /// Height as a share of the layer of weather.
    pub top: f64,
    /// Flashes, against those of a thunderstorm. A storm with any has an anvil.
    #[serde(default)]
    pub lightning: f64,
    /// Chance that one forms in one place in one lifetime where all needs are
    /// met. A planet without a climate map has its own odds by biome.
    #[serde(default)]
    pub odds: f64,
    #[serde(default)]
    pub needs: Vec<Need>,
    /// Lowest and highest severity. `fierce` holds the highest back.
    pub severity: [f64; 2],
    #[serde(default)]
    pub fierce: Vec<Need>,
}

impl StormKind {
    pub(super) fn wet(&self) -> bool {
        self.showers_mm_h + self.snow_mm_h > 0.
    }
    pub(super) fn chance(&self, causes: &Causes) -> Chance {
        let [low, high] = self.severity;
        Chance {
            kind: self.name,
            odds: self.odds * all(&self.needs, causes),
            severity: [low, low.max(high * all(&self.fierce, causes))],
        }
    }
    fn valid(&self) -> bool {
        let need = |n: &Need| {
            n.from.is_finite()
                && n.to.is_finite()
                && n.from != n.to
                && (0. ..=1.).contains(&n.least)
        };
        let within = |v: f64, most: f64| (0. ..=most).contains(&v);
        let [low, high] = self.severity;
        within(self.wind_m_s, 150.)
            && within(self.gusts_m_s, 40.)
            && within(self.showers_mm_h, 500.)
            && within(self.snow_mm_h, 100.)
            && within(self.dust_kg_m3, 0.01)
            && within(self.cloud, 1.)
            && (0.01..=2.).contains(&self.top)
            && within(self.lightning, 2.)
            && within(self.odds, 1.)
            && within(low, high)
            && within(high, 1.)
            && self.needs.iter().chain(&self.fierce).all(need)
    }
}

static USUAL: LazyLock<Vec<StormKind>> = LazyLock::new(|| {
    serde_json::from_str(include_str!("storms.json")).expect("storms.json is checked by a test")
});

/// The kinds that a planet starts with.
pub fn usual() -> Vec<StormKind> {
    USUAL.clone()
}

/// The usual kinds are stored as nothing. The field itself is always there,
/// because binary formats have no names to tell that one is missing.
pub(super) mod stored {
    use super::{StormKind, USUAL, usual};
    use serde::{Deserialize, Deserializer, Serialize, Serializer};

    pub fn serialize<S: Serializer>(kinds: &Vec<StormKind>, s: S) -> Result<S::Ok, S::Error> {
        (*kinds != *USUAL).then_some(kinds).serialize(s)
    }
    pub fn deserialize<'d, D: Deserializer<'d>>(d: D) -> Result<Vec<StormKind>, D::Error> {
        Ok(Option::deserialize(d)?.unwrap_or_else(usual))
    }
}

pub(super) fn validate(kinds: &[StormKind]) -> Result<(), String> {
    for (i, k) in kinds.iter().enumerate() {
        if !k.valid() || kinds[..i].iter().any(|o| o.name == k.name) {
            return Err(format!("invalid or repeated kind of storm: {:?}", k.name));
        }
    }
    if kinds.len() > 32 {
        return Err("too many kinds of storm".into());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_usual_table_is_valid_and_names_are_plain_text() {
        validate(&usual()).unwrap();
        for kind in [
            Kind::Rain,
            Kind::Thunder,
            Kind::Snow,
            Kind::Dust,
            Kind::Gale,
        ] {
            assert!(usual().iter().any(|k| k.name == kind));
        }
        assert_eq!(serde_json::to_string(&Kind::Rain).unwrap(), "\"rain\"");
        assert_eq!(
            serde_json::from_str::<Kind>("\"ice_rain\"").unwrap().name(),
            "ice_rain"
        );
        for bad in ["\"\"", "\"Rain\"", "\"a name that is too long\""] {
            assert!(serde_json::from_str::<Kind>(bad).is_err());
        }
        let twice = [usual(), usual()].concat();
        assert!(validate(&twice).is_err());
    }

    #[test]
    fn a_need_runs_smoothly_both_ways() {
        let need = |from, to, least| Need {
            of: Cause::Warm,
            from,
            to,
            least,
        };
        let at = |n: Need, warm: f64| all(&[n], &[warm, 0., 0., 0., 0.]);
        assert_eq!(at(need(0., 10., 0.), -3.), 0.);
        assert_eq!(at(need(0., 10., 0.2), -3.), 0.2);
        assert_eq!(at(need(0., 10., 0.), 5.), 0.5);
        assert_eq!(at(need(10., 0., 0.), 12.), 0.);
        assert_eq!(at(need(10., 0., 0.), -1.), 1.);
    }
}
