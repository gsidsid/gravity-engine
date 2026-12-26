//! Reuse the native assembler and event cursor. JS deals only in generated
//! messages, so another game profile can render the same envelope.
use gravity_transport::{
    FRAME_LIMIT,
    foresight::{Foresight, Still},
    replication::Replica,
    wire,
};
use prost::Message;
use wasm_bindgen::prelude::*;

/// The predictions that this build can make.
const RULES: &[&dyn Foresight] = &[
    #[cfg(feature = "foresight")]
    &gravity_foresight::Orbit,
    &Still,
];

#[wasm_bindgen]
pub struct Receiver {
    replica: Replica,
    current: Option<Vec<u8>>,
}
#[wasm_bindgen]
impl Receiver {
    #[wasm_bindgen(constructor)]
    pub fn new(last_event: u64) -> Self {
        Self {
            replica: Replica::resume(last_event),
            current: None,
        }
    }
    /// Name these in Join. A server that knows one of them then sends only what this
    /// client can't predict.
    pub fn foresees() -> Vec<String> {
        RULES.iter().map(|r| r.name().into()).collect()
    }
    /// Call this with the features of Welcome, before the first frame.
    pub fn welcome(&mut self, features: Vec<String>) {
        if let Some(rules) = RULES
            .iter()
            .find(|r| features.iter().any(|f| f == r.name()))
        {
            self.replica = Replica::foreseeing(self.replica.last_event, *rules);
        }
    }
    /// Call this with each later Welcome. The pilot is in another region, whose first frame
    /// is complete and whose clock may be behind.
    pub fn restart(&mut self) {
        self.replica.restart();
    }
    /// Return an encoded Ack only on the last chunk, including on missing
    /// baseline. take() then returns the full replacement projection, if any.
    pub fn receive(&mut self, chunk: &[u8]) -> Result<Option<Vec<u8>>, String> {
        if self.current.is_some() {
            return Err("drain the previous projection first".into());
        }
        if chunk.len() > FRAME_LIMIT {
            return Err("oversize frame".into());
        }
        let frame = wire::Frame::decode(chunk).map_err(|e| e.to_string())?;
        let omitted = frame.omitted;
        let Some(delivery) = self.replica.receive(frame).map_err(|e| e.to_string())? else {
            return Ok(None);
        };
        if !delivery.ack.missing_base {
            let r = &self.replica;
            self.current = Some(
                wire::Frame {
                    id: r.latest,
                    tick: r.tick,
                    at_us: r.at_us,
                    changed: r
                        .visible
                        .iter()
                        .map(|(k, v)| wire::Section {
                            key: k.clone(),
                            value: Some(v.clone()),
                        })
                        .collect(),
                    windows: r.windows.clone(),
                    events: delivery.events,
                    last_event: r.last_event,
                    history_gap: delivery.gap,
                    omitted,
                    speed: r.speed,
                    count: 1,
                    ..Default::default()
                }
                .encode_to_vec(),
            );
        }
        Ok(Some(delivery.ack.encode_to_vec()))
    }
    pub fn take(&mut self) -> Option<Vec<u8>> {
        self.current.take()
    }
    pub fn invalidate(&mut self) {
        self.replica.forget_bases()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn installed_projection_replaces_cached_state_in_batches() {
        let mut r = Receiver::new(0);
        let mut frame = wire::Frame {
            id: 1,
            count: 2,
            changed: vec![wire::Section {
                key: "model".into(),
                value: Some(wire::Payload {
                    feature: "fixture".into(),
                    data: vec![42],
                }),
            }],
            ..Default::default()
        };
        assert!(r.receive(&frame.encode_to_vec()).unwrap().is_none());
        assert!(r.take().is_none());
        frame.chunk = 1;
        frame.changed.clear();
        let ack = r.receive(&frame.encode_to_vec()).unwrap().unwrap();
        assert_eq!(wire::Ack::decode(ack.as_slice()).unwrap().frame, 1);
        assert!(r.receive(&frame.encode_to_vec()).is_err());
        let view = wire::Frame::decode(r.take().unwrap().as_slice()).unwrap();
        assert_eq!(view.changed[0].value.as_ref().unwrap().data, [42]);
        r.invalidate();
        let next = wire::Frame {
            id: 2,
            count: 1,
            base: 1,
            ..Default::default()
        };
        let ack = r.receive(&next.encode_to_vec()).unwrap().unwrap();
        assert!(wire::Ack::decode(ack.as_slice()).unwrap().missing_base);
        assert!(r.take().is_none())
    }
    #[test]
    fn another_region_starts_anew_with_an_older_clock() {
        for rules in [vec![], Receiver::foresees()] {
            let mut r = Receiver::new(0);
            r.welcome(rules);
            let section = |key: &str| wire::Section {
                key: key.into(),
                value: Some(wire::Payload {
                    feature: "fixture".into(),
                    data: vec![7],
                }),
            };
            let frame = |id, tick, base, key| wire::Frame {
                id,
                tick,
                at_us: tick as i64 * 16_667,
                base,
                count: 1,
                speed: 35,
                changed: vec![section(key)],
                ..Default::default()
            };
            r.receive(&frame(1, 900, 0, "sky").encode_to_vec()).unwrap();
            r.take().unwrap();
            // Without a new Welcome, time can't go back.
            let older = frame(2, 600, 0, "region").encode_to_vec();
            assert!(r.receive(&older).is_err());
            // Half a frame from the region that the pilot left is dropped.
            let mut half = frame(2, 903, 1, "lost");
            half.count = 2;
            assert!(r.receive(&half.encode_to_vec()).unwrap().is_none());
            r.restart();
            let ack = r.receive(&frame(3, 600, 0, "region").encode_to_vec());
            assert!(ack.unwrap().is_some());
            let view = wire::Frame::decode(r.take().unwrap().as_slice()).unwrap();
            assert_eq!((view.tick, view.speed, view.changed.len()), (600, 35, 1));
            assert_eq!(view.changed[0].key, "region");
        }
    }
}
