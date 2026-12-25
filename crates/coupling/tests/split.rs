//! Can a fight leave its world while its ships touch? The whole world is copied, solver
//! included, and everybody else is taken out of the copy. Then both run on, and every bit
//! of the ships in the fight is compared.
//!
//! What was found, and what each test here keeps true:
//! - The cut itself moves nothing. Beside ships that touch nobody the course is identical.
//! - Beside another contact it is not. Rapier solves contacts in the order of a list, and
//!   taking one out moves the last one into its place. Joints are kept in such a list too.
//! - With both lists sorted by ship before they are solved, the course is identical again.
//! - A piece that breaks off later takes the first free slot, and the copy has others. That
//!   turns some pairs round. With the same slots free, the course is identical.
//! - The energy of every ship decides how long one stays in the solver. That is a sum over
//!   the whole world, so a copy retires a wreck some ticks earlier.
//! - A burn or a fast impact elsewhere divides the tick of everybody in a world. A copy
//!   without that ship does not divide it, so no order makes these two equal.
use gravity_authority::Domain;
use gravity_contact::{Contact, Island, Placed, Wrench};
use gravity_coupling::rig::{Hardware, Rig};
use gravity_coupling::{Physical, Reference, fixture, traffic::Survey};
use gravity_fleet::{Access, Fleet};
use gravity_flight::{Burn, Plan, Power, Vector};
use gravity_spatial::{Motion, Rotation};
use rapier3d_f64::prelude::*;
use serde::{Deserialize, Serialize, de::DeserializeOwned};
use std::collections::{BTreeMap, BTreeSet};

const E: i64 = 9_007_199_254_740_993;
type World = Domain<Physical>;

fn bytes(value: &impl Serialize) -> Vec<u8> {
    bincode::serialize(value).unwrap()
}
/// Reads the saved form of one type as another with the same layout.
fn recast<T: Serialize + DeserializeOwned>(value: &impl Serialize) -> T {
    let saved = bytes(value);
    let read = bincode::deserialize(&saved).unwrap();
    assert!(bytes(&read) == saved, "the layout has changed");
    read
}

/// The saved form of `Physical`, with the solver in reach.
#[derive(Serialize, Deserialize)]
struct Saved {
    fleet: Fleet,
    reference: Reference,
    definitions: BTreeMap<u64, Hardware>,
    rigs: BTreeMap<u64, Rig>,
    survey: Option<Survey>,
    contacts: u64,
    promotions: u64,
    retirements: u64,
    limit: usize,
    island: Island,
    incident: BTreeSet<[u64; 2]>,
    failures: BTreeMap<u64, String>,
}
/// The saved form of `Island`, down to the lists of contacts and joints.
#[derive(Serialize, Deserialize)]
struct Inside {
    frame: u64,
    at_us: i64,
    islands: IslandManager,
    broad: DefaultBroadPhase,
    contacts: Graph<ColliderHandle, ContactPair>,
    crossings: Graph<ColliderHandle, IntersectionPair>,
    places: Vec<(u32, [u32; 2])>,
    bodies: RigidBodySet,
    shapes: ColliderSet,
    joint_places: Vec<(u32, u32)>,
    joint_ids: Slots,
    joints: Graph<RigidBodyHandle, ImpulseJoint>,
    waking: Vec<RigidBodyHandle>,
    multibody: MultibodyJointSet,
    ccd: CCDSolver,
}
#[derive(Serialize, Deserialize)]
struct Graph<N, E> {
    nodes: Vec<Node<N>>,
    edges: Vec<Edge<E>>,
}
#[derive(Serialize, Deserialize)]
struct Node<N> {
    of: N,
    next: [u32; 2],
}
#[derive(Serialize, Deserialize)]
struct Edge<E> {
    of: E,
    next: [u32; 2],
    ends: [u32; 2],
}
#[derive(Serialize, Deserialize)]
struct Slots {
    items: Vec<Slot>,
    generation: u32,
    free: Option<u32>,
    len: usize,
}
#[derive(Serialize, Deserialize)]
enum Slot {
    Free(Option<u32>),
    Taken(u32, u32),
}
impl<N, E> Graph<N, E> {
    /// Sorts the list and returns the old place of each entry.
    fn sort(&mut self, key: impl Fn(&E) -> [u128; 2]) -> Vec<u32> {
        let old = std::mem::take(&mut self.edges);
        let mut edges: Vec<_> = (0..).zip(old).collect();
        edges.sort_by_key(|(_, e)| {
            let mut ids = key(&e.of);
            ids.sort();
            ids
        });
        for node in &mut self.nodes {
            node.next = [u32::MAX; 2];
        }
        let mut was = Vec::new();
        for (place, (old, mut edge)) in (0..).zip(edges) {
            for k in 0..2 {
                let first = &mut self.nodes[edge.ends[k] as usize].next[k];
                edge.next[k] = std::mem::replace(first, place);
            }
            self.edges.push(edge);
            was.push(old);
        }
        was
    }
}
/// The same solver with its contacts and joints in the order of the ships.
fn sorted(island: &Island) -> Island {
    let mut s: Inside = recast(island);
    // One that was removed stays listed until the next step. It goes last.
    let shape = |h| s.shapes.get(h).map_or(u128::MAX, |c| c.user_data);
    let of = |pair: &ContactPair| [shape(pair.collider1), shape(pair.collider2)];
    s.contacts.sort(of);
    let body = |h: RigidBodyHandle| s.bodies[h].user_data;
    let was = s.joints.sort(|j| [body(j.body1), body(j.body2)]);
    for slot in &mut s.joint_ids.items {
        if let Slot::Taken(_, place) = slot {
            *place = was.iter().position(|old| old == place).unwrap() as u32;
        }
    }
    recast(&s)
}
/// The solver as public parts of Rapier.
type Solver = (
    (u64, i64, IslandManager, DefaultBroadPhase, NarrowPhase),
    (RigidBodySet, ColliderSet, ImpulseJointSet),
    (MultibodyJointSet, CCDSolver),
);
/// Finds the pairs of bodies that came and went since the last step. The step would do it
/// itself, but then solves at once, which leaves no moment to sort them.
fn settled(island: &Island) -> Island {
    let mut s: Solver = recast(island);
    let mut bodies = s.1.0.clone();
    let ((_, _, _, broad, narrow), (_, shapes, _), _) = &mut s;
    let reach = IntegrationParameters::default().prediction_distance();
    let mut pipe = CollisionPipeline::new();
    pipe.step(reach, broad, narrow, &mut bodies, shapes, None, &(), &());
    recast(&s)
}
/// Takes bodies out together with their joints, which `Island::remove` refuses.
fn without(island: &Island, ids: &[u64]) -> Island {
    let mut s: Solver = recast(island);
    let ((_, _, islands, ..), (bodies, shapes, joints), (multibody, _)) = &mut s;
    for &id in ids {
        let is = |b: &RigidBody| b.user_data == id.into();
        let key = bodies.iter().find_map(|(key, b)| is(b).then_some(key));
        let key = key.unwrap();
        bodies.remove(key, islands, shapes, joints, multibody, true);
    }
    recast(&s)
}

/// How far two courses are apart.
#[derive(Default)]
struct Gap {
    /// The first tick with any bit that differs.
    first: Option<u32>,
    /// The farthest that one ship was from itself within 1, 5 and 10 seconds.
    apart_m: [f64; 3],
}
impl Gap {
    fn add(&mut self, tick: u32, same: bool, apart_m: f64) {
        if !same {
            self.first.get_or_insert(tick);
        }
        for (most, until) in self.apart_m.iter_mut().zip([60, 300, 600]) {
            if tick <= until {
                *most = most.max(apart_m);
            }
        }
    }
    fn none(&self) -> bool {
        self.first.is_none() && self.apart_m == [0.; 3]
    }
}
impl std::fmt::Display for Gap {
    fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
        let [a, b, c] = self.apart_m;
        match self.first {
            None => write!(f, "{:>28}", "identical"),
            Some(tick) => write!(f, "{tick:>4} {a:7.0e} {b:7.0e} {c:7.0e}"),
        }
    }
}

// Whole worlds, with gravity, fuel, thrust and wrecks.

#[derive(Clone)]
struct Craft {
    at: Vector,
    v: Vector,
    /// Which way it pushes, and with what part of its thrust.
    push: Vector,
    /// Eight short burns from this time on.
    burns_us: Option<i64>,
}
fn idle(at: Vector) -> Craft {
    Craft {
        at,
        v: Vector::zeros(),
        push: Vector::zeros(),
        burns_us: None,
    }
}
/// Ships side by side. The outer two press the row together until it rests.
fn stack(ships: usize, at: Vector, gap_m: f64) -> Vec<Craft> {
    let place = |i: usize| {
        let x = if i.is_multiple_of(2) { 0.3 } else { -0.4 };
        let i = i as f64;
        idle(at + Vector::new(x + 0.01 * i, (0.5 + gap_m) * i, 0.02 * i))
    };
    let mut row: Vec<_> = (0..ships).map(place).collect();
    row[0].push = Vector::y() * 0.1;
    row[ships - 1].push = Vector::y() * -0.1;
    row
}
/// Evenly spread directions.
fn around(count: usize) -> impl Iterator<Item = Vector> {
    (0..count).map(move |i| {
        let z = 1. - (2 * i + 1) as f64 / count as f64;
        let (s, c) = (i as f64 * 2.399963).sin_cos();
        let r = (1. - z * z).sqrt();
        Vector::new(c * r, s * r, z)
    })
}
/// Ships from all sides that fly at one point and go on pushing.
fn brawl(ships: usize, at: Vector, speed: f64) -> Vec<Craft> {
    let craft = |out: Vector| Craft {
        v: out * -speed,
        push: out * -0.1,
        ..idle(at + out * (1.6 + 1.3 * (ships as f64).sqrt()))
    };
    around(ships).map(craft).collect()
}
/// Two ships that meet at 300 m/s, five seconds from the start.
fn crash(at: Vector) -> Vec<Craft> {
    let half = |side: f64| Craft {
        v: Vector::z() * (-150. * side),
        ..idle(at + Vector::z() * (750. * side))
    };
    [-1., 1.].map(half).into()
}
fn burning(at: Vector) -> Vec<Craft> {
    let burns_us = Some(5_000_123);
    vec![Craft {
        burns_us,
        ..idle(at)
    }]
}
fn world(craft: &[Craft], ticks: u32) -> World {
    let mut p = fixture(E, craft.len() as u32, 0, 4, Access::SharedService).unwrap();
    let o = p.reference.orbit;
    for (c, ship) in craft.iter().zip(p.fleet.ships.values_mut()) {
        let v = &mut ship.vehicle;
        v.set_motion(o.r_m + c.at, o.v_m_s + c.v).unwrap();
        if c.push != Vector::zeros() {
            let power = Power {
                axis: c.push.normalize(),
                throttle_ppm: (c.push.norm() * 1e6).round() as u32,
            };
            assert!(v.set_manual(Some(power)).unwrap());
        }
        if let Some(start) = c.burns_us {
            let burn = |k: i64| Burn {
                id: format!("burn-{k}"),
                start_us: E + start + k * 700_001,
                duration_us: 100_003,
                reserve_mg: 0,
                power: Power {
                    axis: Vector::z(),
                    throttle_ppm: 500_000,
                },
            };
            let plan = Plan {
                id: "plan".into(),
                legs: (0..8).map(burn).collect(),
            };
            v.arm(plan, E + 1).unwrap();
        }
    }
    let start = Domain::new(E, 60, p).unwrap();
    (0..ticks).fold(start, |w, _| step(&w))
}
fn step(world: &World) -> World {
    world.compute(&[]).unwrap().next
}
fn alter(world: &World, change: impl FnOnce(&mut Saved)) -> World {
    let mut saved: Saved = recast(&world.model);
    change(&mut saved);
    let mut next = world.clone();
    next.model = recast(&saved);
    next.validate().unwrap();
    next
}
/// A copy of the world in which these ships never were.
fn split(world: &World, gone: &[u64]) -> World {
    alter(world, |s| {
        for id in gone {
            if s.island.ids().any(|other| other == *id) {
                s.island.remove(*id).unwrap();
            }
            let ship = s.fleet.ships.remove(id).unwrap().vehicle;
            s.fleet.fuel_endowment_mg -= ship.fuel_mg() + ship.spent_mg();
            s.rigs.remove(id);
            s.incident.retain(|pair| !pair.contains(id));
        }
    })
}
/// How a passage moves a ship today: the solver begins anew from the same motion.
fn anew(world: &World) -> World {
    alter(world, |s| {
        s.island = Island::new(s.island.frame(), s.island.at_us());
    })
}
/// A change of one speed by 1e-12 m/s, to see how much a course amplifies.
fn nudged(world: &World) -> World {
    alter(world, |s| {
        let id = s.island.ids().next().unwrap();
        let mut v = s.island.observe(id).unwrap().motion.velocity_m_s;
        v.y += 1e-12;
        s.island.set_velocity(id, v).unwrap();
    })
}
/// Runs both and compares everything about these ships.
fn compare(a: &World, b: &World, ids: &[u64], ticks: u32, sort: bool) -> Gap {
    let (mut a, mut b) = (a.clone(), b.clone());
    let mut gap = Gap::default();
    for tick in 0..=ticks {
        for id in ids {
            let [x, y] = [&a, &b].map(|w| (&w.model.fleet.ships[id], &w.model.rigs[id]));
            let place = |ship: &gravity_fleet::Ship| ship.vehicle.state().unwrap().r_m;
            let same = bytes(&x) == bytes(&y);
            gap.add(tick, same, (place(x.0) - place(y.0)).norm());
        }
        for w in [&mut a, &mut b] {
            if sort {
                *w = alter(w, |s| s.island = sorted(&s.island));
            }
            *w = step(w);
        }
    }
    gap
}
/// A fight and others, at the moment of the split.
struct Scene {
    world: World,
    fight: Vec<u64>,
    others: Vec<u64>,
}
impl Scene {
    fn new(fight: &[Craft], others: &[Craft], ticks: u32) -> Self {
        let world = world(&[fight, others].concat(), ticks);
        let (n, all) = (fight.len() as u64, (fight.len() + others.len()) as u64);
        let mut scene = Self {
            world,
            fight: (1..=n).collect(),
            others: (n + 1..=all).collect(),
        };
        for _ in 0..60 {
            if scene.touching(&scene.fight) >= fight.len() / 2 {
                return scene;
            }
            scene.world = step(&scene.world);
        }
        panic!("the fight has not begun");
    }
    fn touching(&self, ids: &[u64]) -> usize {
        let saved: Saved = recast(&self.world.model);
        let pairs = saved.incident.iter();
        pairs.filter(|p| p.iter().all(|x| ids.contains(x))).count()
    }
    /// How many hulls of the fight have failed, now and some ticks later.
    fn wrecks(&self, ticks: u32) -> [usize; 2] {
        let count = |w: &World| {
            self.fight
                .iter()
                .filter(|id| w.model.rigs[id].failed)
                .count()
        };
        let later = (0..ticks).fold(self.world.clone(), |w, _| step(&w));
        [count(&self.world), count(&later)]
    }
    /// The others from first to last, from last to first, and mixed.
    fn orders(&self) -> [Vec<u64>; 3] {
        let up = self.others.clone();
        let down = up.iter().rev().copied().collect();
        let mut mixed = up.clone();
        mixed.sort_by_key(|id| id.wrapping_mul(0x9e37_79b9_7f4a_7c15));
        [up, down, mixed]
    }
}
fn far() -> Vector {
    Vector::x() * 100.
}
struct Fight {
    name: String,
    craft: Vec<Craft>,
    /// It runs at least this long before the split, and until half of the ships touch.
    ticks: u32,
}
/// Fights of many sizes. In the fast ones some hulls fail before the split and some after.
fn fights(sizes: &[usize]) -> Vec<Fight> {
    let mut all = Vec::new();
    for &n in sizes {
        let mut add = |name, craft, ticks| {
            let name = format!("{n} {name}");
            all.push(Fight { name, craft, ticks });
        };
        add("pressed in a row", stack(n, Vector::zeros(), 0.01), 240);
        if n > 2 {
            add("at one point", brawl(n, Vector::zeros(), 1.), 240);
            add("fast, wrecks", brawl(n, Vector::zeros(), 6.), 45);
        }
    }
    all
}

#[test]
fn beside_ships_that_touch_nobody_a_fight_keeps_every_bit() {
    // Two are in the solver without a contact.
    let others = [far(), far() + Vector::z() * 5.].map(idle);
    for Fight { name, craft, ticks } in fights(&[2, 4]) {
        let scene = Scene::new(&craft, &others, ticks);
        assert!(scene.world.model.is_active(scene.others[0]));
        for order in scene.orders() {
            let gap = compare(
                &scene.world,
                &split(&scene.world, &order),
                &scene.fight,
                200,
                false,
            );
            assert!(gap.none(), "{name}: {gap}");
        }
    }
}

/// `Physical::protect` adds up the energy of all ships to decide how far a push can reach.
/// One that only coasts by keeps a wreck awake for longer, and later that moves it a little.
#[test]
fn energy_elsewhere_changes_when_a_ship_leaves_the_solver() {
    let scene = Scene::new(&brawl(4, Vector::zeros(), 6.), &[idle(far() * 30.)], 45);
    assert!(!scene.world.model.is_active(5));
    let (mut a, mut b) = (scene.world.clone(), split(&scene.world, &scene.others));
    let differs = (0..300).any(|_| {
        (a, b) = (step(&a), step(&b));
        scene.fight.iter().any(|id| {
            let [x, y] = [&a, &b].map(|w| (&w.model.fleet.ships[id], &w.model.rigs[id]));
            assert_eq!(bytes(x.0), bytes(y.0), "the motion changed first");
            x.1.clear_us != y.1.clear_us
        })
    });
    assert!(differs, "the energy no longer matters");
}

#[test]
fn another_contact_changes_the_course_only_through_the_order_of_the_list() {
    let mut changed = 0;
    for Fight { name, craft, ticks } in fights(&[4]) {
        let scene = Scene::new(&craft, &stack(6, far(), 0.01), ticks);
        assert!(scene.touching(&scene.others) > 0);
        let whole = &scene.world;
        for order in scene.orders() {
            let alone = split(whole, &order);
            let gap = compare(whole, &alone, &scene.fight, 45, false);
            changed += usize::from(!gap.none());
            let gap = compare(whole, &alone, &scene.fight, 90, true);
            assert!(gap.none(), "{name}, sorted: {gap}");
        }
        // Those who stay behind lose nothing either.
        let gap = compare(whole, &split(whole, &scene.fight), &scene.others, 90, true);
        assert!(gap.none(), "{name}, the others, sorted: {gap}");
    }
    assert!(changed > 0, "the order no longer matters, so stop sorting");
}

#[test]
fn an_event_elsewhere_divides_the_tick_of_everybody() {
    for others in [burning(far() * 30.), crash(far())] {
        let scene = Scene::new(&stack(4, Vector::zeros(), 0.01), &others, 240);
        let alone = split(&scene.world, &scene.others);
        // Until the event, five seconds after the start, nothing differs.
        let first = compare(&scene.world, &alone, &scene.fight, 90, true).first;
        assert!(first.is_some_and(|t| t.abs_diff(60) <= 2), "{first:?}");
    }
}

// The solver alone, for joints and pieces, which the ships above don't have yet.

/// Others are pulled to another place, far from the fight.
fn other(id: u64) -> bool {
    id >= 1_000
}
/// Bodies that only take a slot.
fn filler(id: u64) -> bool {
    id >= 5_000
}
fn insert(
    island: &mut Island,
    id: u64,
    center: (Vector, Vector),
    turn: (Rotation, Vector),
    half: Vector,
) {
    let hull = SharedShape::cuboid(half.x, half.y, half.z);
    let placed = Placed {
        center: Motion {
            frame: 1,
            at_us: island.at_us(),
            position_m: center.0.into(),
            velocity_m_s: center.1,
        },
        attitude: turn.0,
        spin: turn.1,
        inertia: MassProperties::from_cuboid(125., half),
        shape: SharedShape::compound(vec![(Isometry::identity(), hull)]),
        layers: 1,
        sensor: false,
    };
    island.insert(id, placed).unwrap();
}
/// Bodies from all sides. In a chain each is tied to the next.
fn gather(island: &mut Island, first: u64, count: usize, chain: bool) {
    let middle = if other(first) { far() } else { Vector::zeros() };
    let out = 1. + 0.8 * (count as f64).sqrt();
    let places: Vec<_> = around(count).map(|d| middle + d * out).collect();
    let still = (Rotation::identity(), Vector::zeros());
    for (id, &at) in (first..).zip(&places) {
        insert(
            island,
            id,
            (at, Vector::zeros()),
            still,
            Vector::new(0.8, 0.4, 0.5),
        );
    }
    for (id, pair) in (first..).zip(places.windows(2)).filter(|_| chain) {
        let half = (pair[1] - pair[0]) * 0.5;
        let joint = SphericalJointBuilder::new()
            .local_anchor1(half.into())
            .local_anchor2((-half).into());
        island.constrain(id, id + 1, joint).unwrap();
    }
}
/// One step in which everybody is pulled to the middle of their group.
fn pull(island: &mut Island) -> Vec<Contact> {
    let load = |id| {
        let at = island.observe(id).unwrap().motion.position_m.coords;
        let way = if other(id) { far() } else { Vector::zeros() } - at;
        let force_n = way * (island.mass(id).unwrap() * 3. / (1. + way.norm()));
        let torque_nm = Vector::zeros();
        (id, Wrench { force_n, torque_nm })
    };
    let ids = island.ids().filter(|&id| !filler(id));
    let loads: BTreeMap<_, _> = ids.map(load).collect();
    island.step(16_667, &loads).unwrap()
}
/// Breaks a body into two halves that go on as they moved.
fn shatter(island: &mut Island, id: u64) {
    let was = island.observe(id).unwrap();
    let turn = (island.datum(id).unwrap().rotation, was.omega_rad_s);
    island.remove(id).unwrap();
    for (piece, side) in [(id + 100, -0.4), (id + 200, 0.4)] {
        let arm = turn.0 * (Vector::x() * side);
        let at = was.motion.position_m.coords + arm;
        let v = was.motion.velocity_m_s + turn.1.cross(&arm);
        insert(island, piece, (at, v), turn, Vector::new(0.4, 0.4, 0.5));
    }
}
#[derive(Clone, Copy, PartialEq, Debug)]
enum Breaks {
    Nobody,
    Other,
    Fighter,
}
#[derive(Clone, Copy, PartialEq, Debug)]
enum Fix {
    Nothing,
    Sort,
    /// Sort, and fill the slots of those who left.
    SortAndFill,
}
#[derive(Clone, Copy, Debug)]
struct Run {
    count: usize,
    chain: bool,
    others_first: bool,
    breaks: Breaks,
}
/// Splits a group of `count` from six others and compares it. One body
/// breaks after a second. The others were there first, or came last.
fn group(run: Run, fix: Fix, ticks: u32) -> Gap {
    let Run {
        count,
        chain,
        others_first,
        breaks,
    } = run;
    let mut whole = Island::new(1, 0);
    let mut groups = [(1, count), (1_001, 6)];
    if others_first {
        groups.reverse();
    }
    for (first, count) in groups {
        gather(&mut whole, first, count, chain);
    }
    for _ in 0..240 {
        pull(&mut whole);
    }
    let others: Vec<u64> = whole.ids().filter(|&id| other(id)).collect();
    if chain {
        // The engine has no way yet to take out what is tied.
        whole.clone().remove(others[0]).unwrap_err();
    }
    let mut alone = without(&whole, &others);
    let mut gap = Gap::default();
    for tick in 0..=ticks {
        let met = [&mut whole, &mut alone].map(|island| {
            if tick == 60 && breaks == Breaks::Fighter {
                shatter(island, 2);
            }
            if tick == 60 && breaks == Breaks::Other && island.ids().any(|id| id == 1_002) {
                shatter(island, 1_002);
            }
            if tick == 60 && fix != Fix::Nothing {
                *island = settled(island);
            }
            if fix != Fix::Nothing {
                *island = sorted(island);
            }
            pull(island)
                .into_iter()
                .filter(|c| !other(c.ids[1]))
                .collect::<Vec<_>>()
        });
        if tick == 0 && fix == Fix::SortAndFill {
            // The last slot that came free is the first to be taken.
            for (id, k) in (5_000..).zip(0..others.len()) {
                let at = Vector::new(0., 1_000., 50. * k as f64);
                let still = (Rotation::identity(), Vector::zeros());
                insert(
                    &mut alone,
                    id,
                    (at, Vector::zeros()),
                    still,
                    Vector::repeat(0.5),
                );
            }
        }
        for id in alone.ids().filter(|&id| !filler(id)) {
            let [x, y] = [&whole, &alone].map(|i| i.observe(id).unwrap());
            let same = bytes(&x) == bytes(&y) && met[0] == met[1];
            let apart = x.motion.position_m - y.motion.position_m;
            gap.add(tick, same, apart.norm());
        }
    }
    gap
}

/// Every combination for groups of these sizes.
fn runs(sizes: &[usize], chain: bool, breaks: Breaks) -> impl Iterator<Item = Run> {
    let pairs = sizes.iter().flat_map(|&n| [(n, false), (n, true)]);
    pairs.map(move |(count, others_first)| Run {
        count,
        chain,
        others_first,
        breaks,
    })
}

#[test]
fn chains_under_load_keep_their_course_when_the_lists_are_sorted() {
    let mut changed = 0;
    for run in runs(&[4], true, Breaks::Nobody) {
        changed += usize::from(!group(run, Fix::Nothing, 120).none());
        let gap = group(run, Fix::Sort, 120);
        assert!(gap.none(), "{run:?}: {gap}");
    }
    assert!(changed > 0, "the order no longer matters, so stop sorting");
}

#[test]
fn pieces_keep_their_course_when_they_get_the_same_slots() {
    for run in runs(&[4], false, Breaks::Other) {
        let gap = group(run, Fix::Sort, 120);
        assert!(gap.none(), "{run:?}: {gap}");
    }
    let mut changed = 0;
    for run in runs(&[4], false, Breaks::Fighter) {
        changed += usize::from(!group(run, Fix::Sort, 120).none());
        let gap = group(run, Fix::SortAndFill, 120);
        assert!(gap.none(), "{run:?}: {gap}");
    }
    assert!(changed > 0, "slots no longer matter");
}

/// Prints the tables of the report. The first number is the first tick that differs, the
/// others are how far a ship was from itself within 1, 5 and 10 seconds, in meters. A row
/// that has to be identical is checked for that, up to 16 ships.
#[test]
#[ignore = "a report, about two minutes in a release build"]
fn numbers() {
    println!(
        "fight | others | touching | wrecks | {:28} | {:28} | {:28} | {:28}",
        "split", "split, sorted", "solver anew", "nudged"
    );
    let coasting = vec![idle(far() * 30.)];
    let others = [
        ("coasting", coasting),
        ("6 in a row", stack(6, far(), 0.01)),
        ("6 at one point", brawl(6, far(), 1.)),
        ("burns", burning(far() * 30.)),
        ("crash at 300 m/s", crash(far())),
    ];
    std::thread::scope(|threads| {
        for (name, craft) in &others {
            threads.spawn(move || {
                for Fight {
                    name: fight,
                    craft: ships,
                    ticks,
                } in fights(&[2, 4, 8, 16])
                {
                    let scene = Scene::new(&ships, craft, ticks);
                    let whole = &scene.world;
                    let alone = split(whole, &scene.others);
                    let gaps = [
                        compare(whole, &alone, &scene.fight, 600, false),
                        compare(whole, &alone, &scene.fight, 600, true),
                        compare(whole, &anew(whole), &scene.fight, 600, false),
                        compare(whole, &nudged(whole), &scene.fight, 600, false),
                    ];
                    let [a, b, c, d] = gaps;
                    let wrecks = fight.ends_with("wrecks");
                    if *name == "6 in a row" || *name == "coasting" && !wrecks {
                        assert!(b.none(), "{fight}, {name}: {b}");
                        for order in &scene.orders()[1..] {
                            let gap = compare(whole, &split(whole, order), &scene.fight, 600, true);
                            assert!(gap.none(), "{fight}, {name}, {order:?}: {gap}");
                        }
                    }
                    let pairs = scene.touching(&scene.fight);
                    let [now, later] = scene.wrecks(600);
                    println!(
                        "{fight} | {name} | {pairs} | {now} to {later} | {a} | {b} | {c} | {d}"
                    );
                }
            });
        }
    });
    // A tied body can't be taken out, so none of a chain breaks here.
    let kinds = [
        (false, Breaks::Nobody),
        (false, Breaks::Other),
        (false, Breaks::Fighter),
        (true, Breaks::Nobody),
    ];
    for run in kinds
        .into_iter()
        .flat_map(|(chain, breaks)| runs(&[4, 8, 16], chain, breaks))
    {
        let fixes = [Fix::Nothing, Fix::Sort, Fix::SortAndFill];
        let [a, b, c] = fixes.map(|fix| group(run, fix, 600));
        println!("{run:?} | {a} | {b} | {c}");
        assert!(c.none() && (b.none() || run.breaks == Breaks::Fighter));
    }
}
