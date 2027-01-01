//! Fuel stays on the tank that carried it through the break. The hulls
//! and support vertices are shared across burns in the dry design frame.
use super::*;

impl Outlet {
    pub(super) fn valid_tanks(&self, contains: impl Fn(usize) -> bool) -> bool {
        let Some(tanks) = &self.tanks else {
            return true;
        };
        let mut mask = 0_u32;
        let mut sum = 0.;
        for &(i, share) in tanks {
            if i >= 32 || mask & (1 << i) != 0 || !contains(i) || share <= 0. {
                return false;
            }
            mask |= 1 << i;
            sum += share;
        }
        (sum - 1.).abs() < 1e-9
    }
}

impl Group {
    /// Keep the rigid pose and velocity of every point when the reference
    /// centre changes, including the last gram leaving a spinning assembly.
    pub(super) fn rebase(&mut self, dry_kg: f64) -> Result<(), String> {
        let row = &mut self.row;
        let shape = &mut self.shape;
        if shape.hull.parts.len() > 1 {
            let mut kg = 0.;
            for o in &row.outlets {
                if o.tanks.is_some() {
                    kg += o.fuel_kg;
                }
            }
            if kg != shape.located_kg {
                let mut bulk = shape.hull.dry;
                let distributed = row
                    .outlets
                    .iter()
                    .filter(|o| o.tanks.is_none())
                    .map(|o| o.fuel_kg)
                    .sum::<f64>();
                bulk.set_mass(dry_kg * shape.share + distributed, true);
                let mut stores = [0.; 32];
                for o in &row.outlets {
                    if let Some(tanks) = &o.tanks {
                        for &(i, f) in tanks {
                            stores[i] += o.fuel_kg * f;
                        }
                    }
                }
                for (part, &unit) in shape.hull.parts.iter().zip(&shape.hull.weights) {
                    if stores[part.id] > 0. {
                        let mut added = unit;
                        added.set_mass(stores[part.id], true);
                        bulk += added;
                    }
                }
                let loaded = Shape::weighed(shape.hull.clone(), bulk, kg)?;
                *Rc::make_mut(shape) = loaded;
            }
        }
        if shape.center != row.center_m {
            let turn = rotation(row.turn)?;
            let shift = shape.center - row.center_m;
            row.at_m += turn * shift;
            row.velocity_m_s += turn * row.spin_rad_s.cross(&shift);
            row.center_m = shape.center;
        }
        Ok(())
    }
}

impl Shape {
    /// The cast reads dry-centred vertices. The response uses the actual
    /// centre of mass and inertia, so the same off-axis hit turns a full
    /// tank less than an empty one.
    pub(super) fn hull_path(&self, leg: &Leg) -> Option<Path> {
        if self.located_kg == 0. {
            return None;
        }
        let mut path = leg.path;
        let a = path.from.rotation * self.offset;
        let b = path.to.rotation * self.offset;
        path.from.translation.vector += a;
        path.to.translation.vector += b;
        path.velocity[0] += path.spin.cross(&a);
        path.velocity[1] += leg.spin_end.cross(&b);
        Some(path)
    }
}
