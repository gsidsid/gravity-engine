//! A delta is computed against one acknowledged, immutable keyframe. A client
//! never patches a prior delta in place. Dropping a replaceable update is safe.
use super::{
    foresight::{Foresight, Held, Kept, values},
    *,
};
use std::collections::{BTreeSet, VecDeque};
const CHUNK: usize = FRAME_LIMIT - 1024;
const MAX_CHUNKS: usize = 16;

#[derive(Default)]
pub struct Publisher {
    serial: u64,
    baseline: Option<(u64, Sections)>,
    offered: VecDeque<(u64, Sections)>,
}
impl Publisher {
    /// Another machine sent the frames up to this one.
    pub fn resume(serial: u64) -> Self {
        Self {
            serial,
            ..Self::default()
        }
    }
    /// The next frame is complete, and none before it counts any more.
    pub fn restart(&mut self) {
        self.baseline = None;
        self.offered.clear();
    }
    pub fn ack(&mut self, ack: &wire::Ack) {
        if ack.missing_base {
            self.baseline = None;
            self.offered.clear();
            return;
        }
        if let Some(i) = self.offered.iter().position(|(id, _)| *id == ack.frame) {
            self.baseline = self.offered.remove(i);
            self.offered.drain(..i);
        }
    }
    pub fn prepare(
        &mut self,
        mut frame: wire::Frame,
        current: Sections,
    ) -> Result<Vec<wire::Frame>> {
        self.serial = self
            .serial
            .checked_add(1)
            .ok_or_else(|| anyhow::anyhow!("stream exhausted"))?;
        frame.id = self.serial;
        if self
            .baseline
            .as_ref()
            .is_some_and(|(id, _)| self.serial - *id >= 40)
        {
            self.baseline = None;
            self.offered.clear();
        }
        let base = self.baseline.as_ref();
        frame.base = base.map_or(0, |(id, _)| *id);
        if let Some((_, table)) = base {
            frame.removed = table
                .keys()
                .filter(|key| !current.contains_key(*key))
                .cloned()
                .collect();
        }
        admit(&current)?;
        for (key, value) in &current {
            if base.is_none_or(|(_, s)| s.get(key) != Some(value)) {
                frame.changed.push(wire::Section {
                    key: key.clone(),
                    value: Some(value.clone()),
                });
            }
        }
        let chunks = chunk(frame)?;
        if base.is_none() {
            self.offered.push_back((self.serial, current));
            while self.offered.len() > 12 {
                self.offered.pop_front();
            }
        }
        Ok(chunks)
    }
}
pub(crate) fn admit(current: &Sections) -> Result<()> {
    ensure!(current.len() <= SECTION_LIMIT, "section count");
    let valid = |(key, value): (&String, &wire::Payload)| valid_id(key) && valid_id(&value.feature);
    ensure!(current.iter().all(valid), "invalid projected key");
    Ok(())
}
pub(crate) fn chunk(mut frame: wire::Frame) -> Result<Vec<wire::Frame>> {
    let fields = std::mem::take(&mut frame.changed);
    let removed = std::mem::take(&mut frame.removed);
    let events = std::mem::take(&mut frame.events);
    let windows = std::mem::take(&mut frame.windows);
    let mut list = vec![frame.clone()];
    let mut size = frame.encoded_len() + 16;
    macro_rules! distribute {
        ($collection:expr,$field:ident,$cost:expr) => {
            for item in $collection {
                let n = ($cost)(&item) + 8;
                ensure!(n + 256 <= CHUNK, "one section exceeds transport limit");
                if size + n > CHUNK {
                    ensure!(list.len() < MAX_CHUNKS, "projection byte budget");
                    list.push(frame.clone());
                    size = frame.encoded_len() + 16;
                }
                list.last_mut().unwrap().$field.push(item);
                size += n;
            }
        };
    }
    distribute!(fields, changed, wire::Section::encoded_len);
    distribute!(removed, removed, String::len);
    distribute!(events, events, wire::Event::encoded_len);
    distribute!(windows, windows, wire::Window::encoded_len);
    let count = list.len() as u32;
    for (i, f) in list.iter_mut().enumerate() {
        f.chunk = i as u32;
        f.count = count;
    }
    Ok(list)
}
#[derive(Default)]
pub struct Replica {
    pub visible: Sections,
    pub latest: u64,
    pub last_event: u64,
    pub at_us: i64,
    pub tick: u64,
    /// The speed of the pilot's region in percent of real time. 0 is normal.
    pub speed: u32,
    pub windows: Vec<wire::Window>,
    bases: VecDeque<(u64, Held)>,
    partial: Option<wire::Frame>,
    foresight: Option<&'static dyn Foresight>,
}
#[derive(Debug)]
pub struct Delivery {
    pub ack: wire::Ack,
    pub events: Vec<wire::Event>,
    pub gap: bool,
}
impl Replica {
    pub fn resume(last_event: u64) -> Self {
        Self {
            last_event,
            ..Self::default()
        }
    }
    /// For a server that named the same rules in its welcome. `visible` is then what the
    /// client foresees at `at_us`, from the sections that it was sent.
    pub fn foreseeing(last_event: u64, rules: &'static dyn Foresight) -> Self {
        Self {
            foresight: Some(rules),
            ..Self::resume(last_event)
        }
    }
    /// Another region began to send, whose clock may be behind.
    pub fn restart(&mut self) {
        self.bases.clear();
        self.partial = None;
        self.tick = 0;
    }
    pub fn forget_bases(&mut self) {
        self.bases.clear();
    }
    pub fn receive(&mut self, mut part: wire::Frame) -> Result<Option<Delivery>> {
        ensure!(
            part.id > self.latest
                && part.tick >= self.tick
                && part.count > 0
                && part.count <= MAX_CHUNKS as u32
                && part.chunk < part.count
                && part.encoded_len() <= FRAME_LIMIT,
            "bad frame or stale update"
        );
        if part.chunk == 0 {
            self.partial = Some(part)
        } else {
            let head = self
                .partial
                .as_mut()
                .ok_or_else(|| anyhow::anyhow!("missing first chunk"))?;
            ensure!(
                part.id == head.id
                    && part.chunk == head.chunk + 1
                    && part.count == head.count
                    && part.base == head.base
                    && part.tick == head.tick
                    && part.at_us == head.at_us
                    && part.last_event == head.last_event
                    && part.probe == head.probe
                    && part.history_gap == head.history_gap,
                "mixed snapshot"
            );
            head.changed.append(&mut part.changed);
            head.removed.append(&mut part.removed);
            head.events.append(&mut part.events);
            head.windows.append(&mut part.windows);
            head.chunk = part.chunk;
        }
        let head = self.partial.as_ref().unwrap();
        if head.chunk + 1 < head.count {
            return Ok(None);
        }
        let frame = self.partial.take().unwrap();
        let mut ack = wire::Ack {
            frame: frame.id,
            last_event: self.last_event,
            probe: frame.probe,
            missing_base: false,
        };
        let mut held = if frame.base == 0 {
            Held::new()
        } else if let Some((_, base)) = self.bases.iter().find(|(id, _)| *id == frame.base) {
            base.clone()
        } else {
            ack.missing_base = true;
            return Ok(Some(Delivery {
                ack,
                events: vec![],
                gap: false,
            }));
        };
        let mut keys = BTreeSet::new();
        for removed in frame.removed {
            ensure!(
                keys.insert(removed.clone()) && held.remove(&removed).is_some(),
                "invalid removed key"
            );
        }
        for change in frame.changed {
            ensure!(keys.insert(change.key.clone()), "ambiguous section");
            let value = change
                .value
                .ok_or_else(|| anyhow::anyhow!("empty section"))?;
            let at_us = frame.at_us;
            held.insert(change.key, Kept { at_us, value });
        }
        let mut cursor = if frame.history_gap {
            frame
                .events
                .first()
                .map_or(frame.last_event, |e| e.seq.saturating_sub(1))
        } else {
            self.last_event
        };
        let mut events = vec![];
        for event in frame.events {
            if event.seq <= cursor {
                continue;
            }
            ensure!(
                cursor.checked_add(1) == Some(event.seq),
                "unannounced history gap"
            );
            cursor = event.seq;
            if event.seq > self.last_event || self.last_event > frame.last_event {
                events.push(event)
            }
        }
        ensure!(cursor == frame.last_event, "incomplete history");
        self.visible = match self.foresight {
            Some(rules) => rules.foresee(&held, frame.at_us),
            None => values(&held),
        };
        if self.foresight.is_some() {
            // Each frame changes the one before it.
            self.bases = [(frame.id, held)].into();
        } else if frame.base == 0 {
            self.bases.push_back((frame.id, held));
            while self.bases.len() > 12 {
                self.bases.pop_front();
            }
        }
        self.latest = frame.id;
        self.at_us = frame.at_us;
        self.tick = frame.tick;
        self.speed = frame.speed;
        self.windows = frame.windows;
        self.last_event = cursor;
        ack.last_event = cursor;
        Ok(Some(Delivery {
            ack,
            events,
            gap: frame.history_gap,
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn row(n: u8) -> wire::Payload {
        wire::Payload {
            feature: "gauge".into(),
            data: vec![n; 32_768],
        }
    }
    #[test]
    fn loss_removal_and_missing_base() {
        let mut p = Publisher::default();
        let mut receiver = Replica::default();
        let first = p
            .prepare(
                Default::default(),
                [("a".into(), row(1)), ("b".into(), row(2))].into(),
            )
            .unwrap();
        assert_eq!(first.len(), 2);
        assert!(receiver.receive(first[0].clone()).unwrap().is_none());
        assert!(receiver.visible.is_empty());
        p.ack(&receiver.receive(first[1].clone()).unwrap().unwrap().ack);
        let _dropped = p
            .prepare(Default::default(), [("a".into(), row(3))].into())
            .unwrap();
        let delta = p
            .prepare(Default::default(), [("a".into(), row(1))].into())
            .unwrap();
        assert_eq!(&delta[0].removed, &["b"]);
        assert!(delta[0].changed.is_empty());
        receiver.receive(delta[0].clone()).unwrap();
        assert_eq!(receiver.visible["a"], row(1));
        receiver.forget_bases();
        let unknown = p.prepare(Default::default(), Default::default()).unwrap();
        let ack = receiver.receive(unknown[0].clone()).unwrap().unwrap().ack;
        assert!(ack.missing_base);
        assert_eq!(receiver.visible.len(), 1);
        p.ack(&ack);
        let fresh = p.prepare(Default::default(), Default::default()).unwrap();
        assert_eq!(fresh[0].base, 0);
        receiver.receive(fresh[0].clone()).unwrap();
        assert!(receiver.visible.is_empty());
    }
}
