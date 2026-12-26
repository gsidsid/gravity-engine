//! Places that a survey of a whole planet proposes.
use gravity_cosmos::factory::{Made, Settings};
use gravity_cosmos::interest::{Find, Interest, Purpose, survey};
use gravity_environment::planet;

fn sol() -> Made {
    let text = include_bytes!("../../../examples/systems/sol.json");
    Settings::read(text).unwrap().make().unwrap()
}
fn on(made: &Made, name: &str) -> Vec<Interest> {
    let body = made.bodies.iter().find(|b| b.name == name).unwrap();
    made.interests(body, 3).unwrap()
}
fn of(all: &[Interest], purpose: Purpose) -> Vec<&Interest> {
    all.iter().filter(|i| i.data.purpose == purpose).collect()
}

#[test]
fn worlds_without_air_offer_ports_bases_and_sights_but_no_cities() {
    let made = sol();
    for name in ["Moon", "Mars", "Io", "Europa"] {
        let all = on(&made, name);
        assert_eq!(all, on(&made, name));
        assert!(of(&all, Purpose::City).is_empty());
        for purpose in [Purpose::Spaceport, Purpose::Base, Purpose::Industry] {
            let some = of(&all, purpose);
            assert_eq!(some.len(), 3, "{name} {purpose:?}");
            // Level enough for a ship on legs.
            assert!(some.iter().all(|i| i.data.slope < 0.05), "{name}");
        }
        for port in of(&all, Purpose::Spaceport) {
            assert!(port.at[0].abs() < 35., "{name}: {:?}", port.at);
        }
        for why in ["highest place", "lowest land"] {
            assert!(all.iter().any(|i| i.data.why == Some(why)), "{name}: {why}");
        }
        // Bright rock and sulfur frost are not ice.
        let ice = all.iter().any(|i| i.data.finds.contains(&Find::Ice));
        assert_eq!(ice, matches!(name, "Mars" | "Europa"), "{name}");
        let mut ids: Vec<_> = all.iter().map(|i| &i.id).collect();
        ids.sort();
        ids.dedup();
        assert_eq!(ids.len(), all.len());
    }
    // A base on Mars wants ice in reach.
    let mars = on(&made, "Mars");
    assert!(
        mars.iter()
            .any(|i| { i.data.purpose == Purpose::Base && i.data.finds.contains(&Find::Ice) })
    );
}

#[test]
fn the_home_globe_has_room_for_cities_by_water() {
    let made = sol();
    let earth = made.bodies.iter().find(|b| b.name == "Earth").unwrap();
    let home = planet::globe::terra(2026, made.column(earth, 0.)).unwrap();
    let all = survey(&home.build().unwrap(), false, 3).unwrap();
    let cities = of(&all, Purpose::City);
    for i in &all {
        let d = &i.data;
        println!(
            "{} {:?} {} {:?} {} {}",
            i.id, i.at, d.score, d.finds, d.height_m, d.slope
        );
    }
    assert_eq!(cities.len(), 3);
    for city in cities {
        assert!(city.data.finds.contains(&Find::Water), "{city:?}");
        assert!(city.data.height_m > 3. && city.data.slope < 0.1, "{city:?}");
    }
}
