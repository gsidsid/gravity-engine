//! What was worked out lately. It only saves time, so what falls out of it is
//! simply worked out again.
use super::Mixer;
use std::collections::HashMap;
use std::hash::{BuildHasherDefault, Hash};

type Map<K, T> = HashMap<K, T, BuildHasherDefault<Mixer>>;

/// A map that never holds more than twice `MOST` answers. Once the younger half
/// is full, the older one is dropped. An answer that is used again is young again.
#[derive(Debug)]
pub(super) struct Recent<K, T, const MOST: usize> {
    young: Map<K, T>,
    old: Map<K, T>,
}
impl<K, T, const MOST: usize> Default for Recent<K, T, MOST> {
    fn default() -> Self {
        Self {
            young: Map::default(),
            old: Map::default(),
        }
    }
}
impl<K: Eq + Hash + Copy, T: Clone, const MOST: usize> Recent<K, T, MOST> {
    // Let the WASM caller read the fields it needs directly from a hit,
    // including the common cached absence of a valley in a nearby cell.
    #[cfg_attr(target_arch = "wasm32", inline(always))]
    pub fn get(&mut self, key: &K) -> Option<T> {
        if let Some(found) = self.young.get(key) {
            return Some(found.clone());
        }
        let found = self.old.remove(key)?;
        self.insert(*key, found.clone());
        Some(found)
    }
    pub fn insert(&mut self, key: K, answer: T) {
        if self.young.len() >= MOST {
            // Both halves keep their room, so memory is not asked for again.
            std::mem::swap(&mut self.young, &mut self.old);
            self.young.clear();
        }
        self.young.insert(key, answer);
    }
    #[cfg(test)]
    pub fn len(&self) -> usize {
        self.young.len() + self.old.len()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn it_never_outgrows_its_room_and_keeps_what_is_used() {
        let mut recent = Recent::<u64, u64, 100>::default();
        recent.insert(7, 49);
        for i in 1000..100_000 {
            recent.insert(i, i * i);
            assert!(recent.len() <= 200);
            assert_eq!(recent.get(&7), Some(49));
            assert_eq!(recent.get(&i), Some(i * i));
        }
        assert_eq!(recent.get(&1000), None);
        assert!(recent.young.capacity() < 400 && recent.old.capacity() < 400);
    }
}
