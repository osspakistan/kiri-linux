//! Files too large for the editor: mapped into memory, read a screen at a time.

use memmap2::Mmap;
use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use std::sync::{Arc, Mutex};
use tauri::State;
use crate::folder::pattern;
use crate::{e, R};

const LINE_SHOWN: usize = 10_000;

/// Line starts of a file that is mapped into memory. A file that grew is indexed
/// from where the last count got to.
pub(crate) struct Big {
    map: Mmap,
    starts: Vec<usize>,
}

impl Big {
    fn open(path: &str, mut starts: Vec<usize>, done: usize) -> R<Big> {
        let f = fs::File::open(path).map_err(e)?;
        // SAFETY: read-only. A file that is truncated while mapped is re-checked before each use.
        let map = unsafe { Mmap::map(&f) }.map_err(e)?;
        if starts.is_empty() {
            starts.push(0);
        }
        for i in memchr::memchr_iter(b'\n', &map[done.min(map.len())..]) {
            starts.push(done + i + 1);
        }
        Ok(Big { map, starts })
    }
    fn lines(&self) -> usize {
        self.starts.len() - usize::from(self.starts.last() == Some(&self.map.len()) && self.starts.len() > 1)
    }
    fn line(&self, i: usize) -> String {
        let a = self.starts[i];
        let b = self.starts.get(i + 1).map_or(self.map.len(), |&n| n - 1);
        let b = b.min(a + LINE_SHOWN);
        String::from_utf8_lossy(&self.map[a..b]).trim_end_matches('\r').to_string()
    }
}

#[derive(Default)]
pub(crate) struct Bigs(Mutex<HashMap<String, Arc<Big>>>);

/// Opens or follows a large file and returns its number of lines.
#[tauri::command(async)]
pub(crate) fn big_refresh(path: String, bigs: State<Bigs>) -> R<usize> {
    let len = fs::metadata(&path).map_err(e)?.len() as usize;
    let old = bigs.0.lock().map_err(e)?.get(&path).cloned();
    let big = match old {
        Some(b) if b.map.len() == len => b,
        Some(b) if b.map.len() < len => Arc::new(Big::open(&path, b.starts.clone(), b.map.len())?),
        _ => Arc::new(Big::open(&path, Vec::new(), 0)?),
    };
    let n = big.lines();
    bigs.0.lock().map_err(e)?.insert(path, big);
    Ok(n)
}

pub(crate) fn big(path: &str, bigs: &State<Bigs>) -> R<Arc<Big>> {
    let b = bigs.0.lock().map_err(e)?.get(path).cloned().ok_or("not open")?;
    if (fs::metadata(path).map_err(e)?.len() as usize) < b.map.len() {
        return Err("The file became shorter.".into());
    }
    Ok(b)
}

#[tauri::command(async)]
pub(crate) fn big_lines(path: String, from: usize, count: usize, bigs: State<Bigs>) -> R<Vec<String>> {
    let b = big(&path, &bigs)?;
    Ok((from.min(b.lines())..(from + count).min(b.lines())).map(|i| b.line(i)).collect())
}

#[derive(Serialize)]
pub(crate) struct Found {
    count: usize,
    lines: Vec<usize>,
}

#[tauri::command(async)]
pub(crate) fn big_search(path: String, query: String, case: bool, regex: bool, bigs: State<Bigs>) -> R<Found> {
    let re = pattern(&query, case, regex)?;
    let b = big(&path, &bigs)?;
    let (mut count, mut lines) = (0, Vec::new());
    let mut line = 0;
    for m in re.find_iter(&b.map) {
        count += 1;
        while line + 1 < b.starts.len() && b.starts[line + 1] <= m.start() {
            line += 1;
        }
        if lines.len() < 10_000 && lines.last() != Some(&line) {
            lines.push(line);
        }
    }
    Ok(Found { count, lines })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    #[test]
    fn a_growing_file_is_indexed_from_where_it_got_to() {
        let p = std::env::temp_dir().join(format!("kiri-big-{}", std::process::id()));
        fs::write(&p, "one\ntwo\n").unwrap();
        let path = p.to_str().unwrap();
        let a = Big::open(path, Vec::new(), 0).unwrap();
        assert_eq!((a.lines(), a.line(1)), (2, "two".into()));
        fs::OpenOptions::new().append(true).open(&p).unwrap().write_all(b"three").unwrap();
        let b = Big::open(path, a.starts.clone(), a.map.len()).unwrap();
        assert_eq!((b.lines(), b.line(2)), (3, "three".into()));
        fs::remove_file(p).unwrap();
    }
}
