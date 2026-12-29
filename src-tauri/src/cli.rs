//! The command line: files, folders and file:line:column.

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Serialize, Deserialize, Clone)]
pub(crate) struct Arg {
    path: String,
    line: Option<usize>,
    col: Option<usize>,
}

/// `file`, `file:12`, `file:12:5` or `host:/path`.
pub(crate) fn parse_arg(a: &str, cwd: &Path) -> Arg {
    let mut path = a.to_string();
    let mut nums = Vec::new();
    while nums.len() < 2 && !cwd.join(&path).exists() {
        match path.rsplit_once(':').and_then(|(p, n)| Some((p.to_string(), n.parse::<usize>().ok()?))) {
            Some((p, n)) => {
                path = p;
                nums.insert(0, n);
            }
            None => break,
        }
    }
    path = cwd.join(&path).to_string_lossy().into_owned();
    if let Ok(c) = fs::canonicalize(&path) {
        path = c.to_string_lossy().into_owned();
    }
    Arg { path, line: nums.first().copied(), col: nums.get(1).copied() }
}

pub(crate) fn parse_args(args: impl Iterator<Item = String>, cwd: &Path) -> Vec<Arg> {
    args.filter(|a| !a.starts_with('-')).map(|a| parse_arg(&a, cwd)).collect()
}

#[derive(Serialize)]
pub(crate) struct Launch {
    args: Vec<Arg>,
    dirs: Vec<String>,
    home: String,
}

#[tauri::command]
pub(crate) fn launch_args() -> Launch {
    // An AppImage starts in its own folder; OWD is where the user was.
    let cwd = std::env::var_os("OWD").map(PathBuf::from).or_else(|| std::env::current_dir().ok()).unwrap_or_default();
    let args = parse_args(std::env::args().skip(1), &cwd);
    let dirs = args.iter().filter(|a| Path::new(&a.path).is_dir()).map(|a| a.path.clone()).collect();
    Launch { args, dirs, home: std::env::var("HOME").unwrap_or_default() }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn line_and_column_arguments() {
        let a = parse_arg("x.rs:12:5", Path::new("/nowhere"));
        assert_eq!((a.path.as_str(), a.line, a.col), ("/nowhere/x.rs", Some(12), Some(5)));
    }
}
