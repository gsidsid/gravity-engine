/// Centre east and south, width and height above the plain of every stone.
pub fn list(input: &str, low: [f64; 2], size: f64, least: f64) -> Vec<[f64; 4]> {
    let w = read(input).unwrap();
    let patch = w.land.as_ref().unwrap();
    let d = w.planet.definition();
    let land = Land {
        patch,
        buried: (d.climate.humidity / 0.3).clamp(0.25, 1.),
    };
    let mut f = field(&w, patch).unwrap();
    f.rubble
        .lying(&mut f.nest, &land, low, low.map(|v| v + size), least)
        .iter()
        .map(|s| [s.centre[0], s.centre[2], 2. * s.half, s.centre[1]])
        .collect()
}
/// Heights of the ground that is drawn, and of the finer one ships touch.
pub fn soil(input: &str, places: &[[f64; 2]]) -> Vec<[f64; 2]> {
    let w = read(input).unwrap();
    let land = Land {
        patch: w.land.as_ref().unwrap(),
        buried: 1.,
    };
    places
        .iter()
        .map(|p| [land.broad(p[0], p[1]).0, land.height(p[0], p[1])])
        .collect()
}
