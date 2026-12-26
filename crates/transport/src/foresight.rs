//! What a client works out for itself. A section is sent only when the client's own
//! prediction of it is wrong enough to notice, so a quiet object costs nothing.
//!
//! Client and server run the same [`Foresight`]. The server keeps what it last sent and
//! asks what the client makes of it now. That question sees only sections of this one
//! recipient, so when something is sent can reveal nothing else.
use super::*;

/// A section as the client holds it, and the time of the frame that brought it.
#[derive(Clone, Debug, PartialEq)]
pub struct Kept {
    pub at_us: i64,
    pub value: wire::Payload,
}
pub type Held = BTreeMap<String, Kept>;

pub trait Foresight: Sync {
    /// Both sides must name the same rules. Change it when a prediction or its limits
    /// change. A client that does not name it gets the older kind of update.
    fn name(&self) -> &'static str;
    /// What the client shows at `now` for everything it holds, with the same keys. It
    /// never fails: a section that it can't predict stays as it is.
    fn foresee(&self, held: &Held, now: i64) -> Sections;
    /// How far `shown` is from `new`, where 1 is as much as may go unnoticed. `shown` is
    /// `None` for something new to the client. The largest are sent first when the
    /// connection can't carry all of them. An infinite error never waits.
    fn error(
        &self,
        key: &str,
        shown: Option<&wire::Payload>,
        new: &wire::Payload,
        view: &Sections,
    ) -> f64;
}
/// Predicts that nothing changes. It is right for any profile.
pub struct Still;
impl Foresight for Still {
    fn name(&self) -> &'static str {
        "foresight.still.1"
    }
    fn foresee(&self, held: &Held, _: i64) -> Sections {
        values(held)
    }
    fn error(
        &self,
        _: &str,
        shown: Option<&wire::Payload>,
        new: &wire::Payload,
        _: &Sections,
    ) -> f64 {
        match shown {
            Some(old) if old == new => 0.,
            Some(_) => 2.,
            None => f64::INFINITY,
        }
    }
}
pub(crate) fn values(held: &Held) -> Sections {
    let copy = |(k, h): (&String, &Kept)| (k.clone(), h.value.clone());
    held.iter().map(copy).collect()
}

/// The oldest section is sent again after this long, one in each frame. It bounds the work
/// of a prediction, and what two processors can make of the same numbers.
const STALE_US: i64 = 10_000_000;

/// Sends each frame as a change to the one before it. The connection must keep order and
/// lose nothing, as a WebSocket does.
#[derive(Default)]
pub struct Forward {
    serial: u64,
    /// The frame that began the present chain. Zero asks for a new one.
    first: u64,
    held: Held,
}
impl Forward {
    /// Another machine sent the frames up to this one.
    pub fn resume(serial: u64) -> Self {
        Self {
            serial,
            ..Self::default()
        }
    }
    /// The next frame begins a new chain, which holds nothing of the last one.
    pub fn restart(&mut self) {
        self.first = 0;
        self.held.clear();
    }
    pub fn ack(&mut self, ack: &wire::Ack) {
        // Later frames of a broken chain report it too. One new start is enough.
        if ack.missing_base && ack.frame >= self.first {
            self.first = 0;
            self.held.clear();
        }
    }
    /// `room` is how many bytes of sections the connection can take now. The section that
    /// needs it most is always sent, so a slow connection still makes progress, and so is
    /// one with an infinite error. Also
    /// returns whether something had to wait.
    pub fn prepare(
        &mut self,
        mut frame: wire::Frame,
        current: Sections,
        rules: &dyn Foresight,
        room: usize,
    ) -> Result<(Vec<wire::Frame>, bool)> {
        replication::admit(&current)?;
        let now = frame.at_us;
        let mut held = self.held.clone();
        held.retain(|key, _| current.contains_key(key));
        let shown = rules.foresee(&held, now);
        let mut due: Vec<_> = current
            .iter()
            .map(|(key, new)| (rules.error(key, shown.get(key), new, &current), key))
            // A comparison that fails counts as wrong.
            .filter(|(error, _)| error.is_nan() || *error > 1.)
            .collect();
        let oldest = held.iter().min_by_key(|(_, h)| h.at_us);
        if let Some((key, h)) = oldest
            && now.saturating_sub(h.at_us) >= STALE_US
            && due.iter().all(|(_, k)| *k != key)
            && let Some((key, _)) = current.get_key_value(key)
        {
            due.push((1., key));
        }
        due.sort_by(|a, b| b.0.total_cmp(&a.0).then(a.1.cmp(b.1)));
        let (mut size, mut full) = (0, false);
        for (error, key) in due {
            let section = wire::Section {
                key: key.clone(),
                value: Some(current[key].clone()),
            };
            size += section.encoded_len() + 8;
            if size > room && !frame.changed.is_empty() && error < f64::INFINITY {
                full = true;
                break;
            }
            let value = current[key].clone();
            held.insert(key.clone(), Kept { at_us: now, value });
            frame.changed.push(section);
        }
        frame.id = self
            .serial
            .checked_add(1)
            .ok_or_else(|| anyhow::anyhow!("stream exhausted"))?;
        if self.first > 0 {
            frame.base = self.serial;
            let gone = |key: &&String| !held.contains_key(*key);
            frame.removed = self.held.keys().filter(gone).cloned().collect();
        }
        let id = frame.id;
        let chunks = replication::chunk(frame)?;
        if self.first == 0 {
            self.first = id;
        }
        self.serial = id;
        self.held = held;
        Ok((chunks, full))
    }
}

/// How many bytes may be on their way to one client. Only the connection decides: this
/// grows until answers begin to queue, and shrinks until they no longer do.
#[derive(Debug)]
pub struct Flow {
    window: f64,
    /// The shortest round trip since the connection was last measured empty.
    best_us: u32,
    trips: u32,
}
impl Default for Flow {
    fn default() -> Self {
        Self {
            window: Self::LEAST,
            best_us: u32::MAX,
            trips: 0,
        }
    }
}
impl Flow {
    /// More waiting than this is a queue and not the client's own rhythm.
    const QUEUE_US: u32 = 100_000;
    const LEAST: f64 = 4_096.;
    const MOST: f64 = 1_048_576.;
    /// `full` means that the last frame left something out for want of room.
    pub fn answered(&mut self, trip_us: u32, full: bool) {
        self.trips += 1;
        if self.trips.is_multiple_of(200) {
            // The route may have changed, and a full connection hides its shortest trip.
            self.best_us = u32::MAX;
            if full {
                self.window = Self::LEAST;
            }
        }
        self.best_us = self.best_us.min(trip_us);
        let limit = self.best_us.saturating_add(Self::QUEUE_US);
        if trip_us > limit {
            self.window *= (f64::from(limit) / f64::from(trip_us)).max(0.7);
        } else if full {
            self.window *= 1.25;
        }
        self.window = self.window.clamp(Self::LEAST, Self::MOST);
    }
    pub fn room(&self, on_the_way: usize) -> usize {
        (self.window as usize).saturating_sub(on_the_way)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::replication::Replica;
    /// Sections hold a position and a speed. Clients move the first by the second.
    struct Line;
    fn line(x: f64, v: f64) -> wire::Payload {
        wire::Payload {
            feature: "line".into(),
            data: [x.to_le_bytes(), v.to_le_bytes()].concat(),
        }
    }
    fn read(p: &wire::Payload) -> (f64, f64) {
        let n = |i: usize| f64::from_le_bytes(p.data[i..i + 8].try_into().unwrap());
        (n(0), n(8))
    }
    impl Foresight for Line {
        fn name(&self) -> &'static str {
            "line.1"
        }
        fn foresee(&self, held: &Held, now: i64) -> Sections {
            held.iter()
                .map(|(k, h)| {
                    let (x, v) = read(&h.value);
                    (k.clone(), line(x + v * (now - h.at_us) as f64, v))
                })
                .collect()
        }
        fn error(
            &self,
            _: &str,
            shown: Option<&wire::Payload>,
            new: &wire::Payload,
            _: &Sections,
        ) -> f64 {
            shown.map_or(f64::INFINITY, |s| (read(s).0 - read(new).0).abs())
        }
    }
    fn at(now: i64) -> wire::Frame {
        wire::Frame {
            at_us: now,
            ..Default::default()
        }
    }
    fn pass(p: &mut Forward, r: &mut Replica, now: i64, s: &Sections, room: usize) -> usize {
        let mut sent = 0;
        for f in p.prepare(at(now), s.clone(), &Line, room).unwrap().0 {
            sent += f.changed.len();
            if let Some(d) = r.receive(f).unwrap() {
                p.ack(&d.ack);
            }
        }
        sent
    }
    #[test]
    fn only_a_surprise_is_sent() {
        let (mut p, mut r) = (Forward::default(), Replica::foreseeing(0, &Line));
        let view = |x: f64, y: f64| -> Sections {
            [("a".into(), line(x, 2.)), ("b".into(), line(y, 0.))].into()
        };
        assert_eq!(pass(&mut p, &mut r, 0, &view(0., 5.), 9999), 2);
        for t in 1..200 {
            assert_eq!(pass(&mut p, &mut r, t, &view(2. * t as f64, 5.), 9999), 0);
            assert_eq!(read(&r.visible["a"]).0, 2. * t as f64);
        }
        // Up to 1 goes unnoticed. More does not, and only that section is sent.
        assert_eq!(pass(&mut p, &mut r, 200, &view(400., 6.), 9999), 0);
        assert_eq!(pass(&mut p, &mut r, 201, &view(402., 6.5), 9999), 1);
        assert_eq!(read(&r.visible["b"]).0, 6.5);
        let left: Sections = [("b".into(), line(6.5, 0.))].into();
        assert_eq!(pass(&mut p, &mut r, 202, &left, 9999), 0);
        assert_eq!(r.visible, left);
    }
    #[test]
    fn a_quiet_view_is_renewed_slowly() {
        let (mut p, mut r) = (Forward::default(), Replica::foreseeing(0, &Line));
        let key = |i: usize| format!("k{i}");
        let still: Sections = (0..20).map(|i| (key(i), line(0., 0.))).collect();
        let sent: Vec<_> = (0..600)
            .map(|t| pass(&mut p, &mut r, t * 50_000, &still, 9999))
            .collect();
        // All at first, then each once in 10 s and never two in one frame.
        assert_eq!((sent[0], sent[1..].iter().max()), (20, Some(&1)));
        assert_eq!(sent[1..].iter().sum::<usize>(), 40);
    }
    #[test]
    fn a_narrow_connection_gets_the_worst_first_and_all_in_time() {
        let (mut p, mut r) = (Forward::default(), Replica::foreseeing(0, &Line));
        let key = |i: usize| format!("k{i}");
        let still: Sections = (0..20).map(|i| (key(i), line(0., 0.))).collect();
        pass(&mut p, &mut r, 0, &still, 9999);
        let moved: Sections = (0..20).map(|i| (key(i), line(2. + i as f64, 0.))).collect();
        for i in (0..20).rev() {
            assert_eq!(pass(&mut p, &mut r, 1, &moved, 0), 1);
            assert_eq!(r.visible[&key(i)], moved[&key(i)]);
        }
        assert_eq!(r.visible, moved);
    }
    #[test]
    fn a_client_that_lost_its_state_gets_one_new_start() {
        let (mut p, mut r) = (Forward::default(), Replica::foreseeing(0, &Line));
        let s: Sections = [("a".into(), line(1., 0.))].into();
        pass(&mut p, &mut r, 0, &s, 9999);
        r.forget_bases();
        // Three frames are on their way before the first complaint is back.
        let lost: Vec<_> = (1..4)
            .flat_map(|t| p.prepare(at(t), s.clone(), &Line, 9999).unwrap().0)
            .map(|f| r.receive(f).unwrap().unwrap().ack)
            .collect();
        assert!(lost.iter().all(|a| a.missing_base));
        p.ack(&lost[0]);
        assert_eq!(pass(&mut p, &mut r, 4, &s, 9999), 1);
        p.ack(&lost[1]);
        p.ack(&lost[2]);
        assert_eq!(pass(&mut p, &mut r, 5, &s, 9999), 0);
        assert_eq!(r.visible, s);
    }
    #[test]
    fn a_client_that_does_not_foresee_refuses_nothing_and_predicts_nothing() {
        // The same replica still reads the older updates of a server without foresight.
        let (mut p, mut r) = (replication::Publisher::default(), Replica::default());
        for (t, x) in [(0, 0.), (1, 2.), (2, 9.)] {
            let s: Sections = [("a".into(), line(x, 2.))].into();
            for f in p.prepare(at(t), s.clone()).unwrap() {
                p.ack(&r.receive(f).unwrap().unwrap().ack);
            }
            assert_eq!(r.visible, s);
        }
    }
    #[test]
    fn room_follows_the_connection() {
        // A line 40 ms long that carries so many bytes a millisecond, and a frame every
        // 50 ms. In the last case it gets ten times narrower on the way.
        for (rate, later) in [(20., 20.), (200., 200.), (2_000., 2_000.), (200., 20.)] {
            let (mut flow, mut free) = (Flow::default(), 0f64);
            let mut way: std::collections::VecDeque<(f64, f64, usize)> = Default::default();
            let (mut worst, mut settled, mut sent) = (0f64, 0f64, 0.);
            for t in (0..60_000).step_by(50).map(f64::from) {
                while way.front().is_some_and(|w| w.1 <= t) {
                    let (from, _, _) = way.pop_front().unwrap();
                    flow.answered(((t - from) * 1000.) as u32, true);
                    worst = worst.max(t - from);
                    if t > 40_000. {
                        settled = settled.max(t - from);
                    }
                }
                let n = flow.room(way.iter().map(|w| w.2).sum());
                if n > 0 {
                    free = free.max(t) + n as f64 / if t < 30_000. { rate } else { later };
                    way.push_back((t, free + 40., n));
                    sent += if t > 40_000. { n as f64 } else { 0. };
                }
            }
            let used = sent / 20_000. / later;
            let seen = format!("{rate} to {later}: {worst} ms, then {settled} ms, {used}");
            // A session ends after 2 s without an answer.
            assert!(worst < 2_000. && settled < 500. && used > 0.5, "{seen}");
        }
    }
}
