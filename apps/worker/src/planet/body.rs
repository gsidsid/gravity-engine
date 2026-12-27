//! Other bodies as they look in the sky of the home planet. Each has a file in
//! `worlds`, which `cargo run -p gravity-cosmos --example planet` writes.
use super::aloft::{Rgb, View, chart};
use gravity_environment::planet::{Definition, Planet, Soil};
use gravity_spatial::Vec3;
use serde::Deserialize;
use std::{cell::RefCell, rc::Rc};

const BODIES: &[(&str, &str)] = &[("moon", include_str!("../../../../worlds/moon.json"))];

/// The page reads the orbit from the same file.
#[derive(Deserialize)]
struct File {
    definition: Definition,
}

thread_local! {
    static LAST: RefCell<Option<(&'static str, Rc<Planet>)>> = const { RefCell::new(None) };
}

fn planet(name: &str) -> Result<Rc<Planet>, String> {
    let &(name, text) = BODIES
        .iter()
        .find(|b| b.0 == name)
        .ok_or("no body has this name")?;
    LAST.with_borrow_mut(|slot| {
        if let Some((last, planet)) = slot
            && *last == name
        {
            return Ok(planet.clone());
        }
        let file: File = serde_json::from_str(text).map_err(|e| e.to_string())?;
        let made = Rc::new(file.definition.build()?);
        *slot = Some((name, made.clone()));
        Ok(made)
    })
}

/// Grey rock and dust, rust or sulfur, in linear light. Bright ground is dusty,
/// dark ground is bare.
fn colour(soil: &Soil) -> Rgb {
    let tone = (1. - 0.3 * soil.sand) * (0.3 + 1.4 * soil.pale);
    let (grey, rust) = ([0.74, 0.72, 0.7], [0.85, 0.47, 0.27]);
    let sulfur = [0.95, 0.8, 0.38];
    std::array::from_fn(|c| {
        let rock = grey[c] + (rust[c] - grey[c]) * soil.iron;
        let shown = tone * (rock + (sulfur[c] - rock) * soil.sulfur * (1. - soil.iron).max(0.));
        shown * shown
    })
}

pub(super) fn rows(name: &str, width: u32, [from, end]: [u32; 2]) -> Result<Vec<u8>, String> {
    if !(16..=2048).contains(&width) || !width.is_multiple_of(2) {
        return Err("invalid chart resolution".into());
    }
    if from >= end || end > width / 2 {
        return Err("rows outside the chart".into());
    }
    let look = |_: Vec3, s: &gravity_environment::planet::Surface| colour(&s.soil);
    let run = [from.into(), end.into()];
    chart(&*planet(name)?, None, look, View::Whole { width }, run)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_moon_has_dark_plains_and_bright_highlands() {
        let bytes = rows("moon", 64, [0, 32]).unwrap();
        let reds: Vec<_> = bytes
            .chunks(super::super::aloft::SAMPLE)
            .map(|s| s[0])
            .collect();
        assert_eq!(reds.len(), 64 * 32);
        let (low, high) = (reds.iter().min().unwrap(), reds.iter().max().unwrap());
        assert!(*low < 110 && *high > 140, "{low} {high}");
        // In pieces it is the same picture.
        let parts = [
            rows("moon", 64, [0, 9]).unwrap(),
            rows("moon", 64, [9, 32]).unwrap(),
        ];
        assert!(parts.concat() == bytes);
        assert!(rows("sun", 64, [0, 32]).is_err());
    }
}
