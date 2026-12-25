//! After a restart a server steps from the last saved state and compares every
//! state digest with the recorded one. This does the same in memory.
#[path = "support/pilots.rs"]
mod pilots;
use gravity_authority::Domain;
use gravity_coupling::Physical;
use pilots::{crowd, pilots};

const SAVE_EVERY: u64 = 300;

/// Returns how often ships met.
fn replay(ships: u32, ticks: u64) -> u64 {
    let mut running = crowd(ships);
    let mut restored: Option<Domain<Physical>> = None;
    for tick in 0..ticks {
        if tick % SAVE_EVERY == 0 {
            let save = bincode::serialize(&running).unwrap();
            restored = Some(bincode::deserialize(&save).unwrap());
        }
        let inputs = pilots(&running);
        let copy = restored.as_ref().unwrap().propose(&inputs).unwrap();
        let next = running.propose(&inputs).unwrap();
        assert_eq!(copy.1, next.1, "{ships} ships, tick {tick}: effects");
        assert!(
            bincode::serialize(&copy.0).unwrap() == bincode::serialize(&next.0).unwrap(),
            "{ships} ships, tick {tick}: a server could not reopen this world"
        );
        (running, restored) = (next.0, Some(copy.0));
    }
    running.model.contacts
}

#[test]
fn a_crowded_world_replays_to_the_same_bytes() {
    assert!(replay(12, 700) > 0, "no ships met");
}

/// About ten seconds in a release build and five minutes without one.
#[test]
#[ignore = "long"]
fn groups_of_every_size_replay_to_the_same_bytes() {
    for ships in [2, 4, 6, 8, 12, 24] {
        println!("{ships} ships met {} times", replay(ships, 1_800));
    }
}
