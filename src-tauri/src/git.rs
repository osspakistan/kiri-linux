//! Branch, changed files, committed text and blame, from the installed git.

use serde::Serialize;
use std::collections::HashMap;
use std::path::Path;
use std::process::Command;
use std::time::UNIX_EPOCH;
use crate::text::split_eol;

pub(crate) fn git(dir: &Path, args: &[&str]) -> Option<String> {
    let out = Command::new("git").arg("-C").arg(dir).args(args).env("GIT_OPTIONAL_LOCKS", "0").output().ok()?;
    out.status.success().then(|| String::from_utf8_lossy(&out.stdout).into_owned())
}

#[derive(Serialize)]
pub(crate) struct Repo {
    root: String,
    branch: String,
    status: HashMap<String, char>,
}

#[tauri::command(async)]
pub(crate) fn git_status(dir: String) -> Option<Repo> {
    let d = Path::new(&dir);
    let root = git(d, &["rev-parse", "--show-toplevel"])?.trim().to_string();
    let branch = git(d, &["symbolic-ref", "--short", "HEAD"])
        .or_else(|| git(d, &["rev-parse", "--short", "HEAD"]).map(|h| format!("Detached {h}")))
        .unwrap_or_default()
        .trim()
        .to_string();
    let mut status = HashMap::new();
    let raw = git(d, &["status", "--porcelain", "-z", "--untracked-files=all"])?;
    let mut parts = raw.split('\0');
    while let Some(entry) = parts.next() {
        if entry.len() < 4 {
            continue;
        }
        let (code, file) = entry.split_at(3);
        let code = code.trim();
        if code.starts_with('R') || code.starts_with('C') {
            parts.next();
        }
        let mark = match code {
            "??" => 'U',
            "UU" | "AA" | "DD" => '!',
            c if c.starts_with('A') => 'A',
            _ => 'M',
        };
        status.insert(format!("{root}/{file}"), mark);
    }
    Some(Repo { root, branch, status })
}

/// The committed text of a file, for the change marks.
#[tauri::command(async)]
pub(crate) fn git_head(path: String) -> Option<String> {
    let p = Path::new(&path);
    let name = p.file_name()?.to_str()?;
    git(p.parent()?, &["show", &format!("HEAD:./{name}")]).map(|s| split_eol(s).0)
}

/// One "author · date · summary" for each line.
#[tauri::command(async)]
pub(crate) fn git_blame(path: String) -> Option<Vec<String>> {
    let p = Path::new(&path);
    let raw = git(p.parent()?, &["blame", "--line-porcelain", "--", p.file_name()?.to_str()?])?;
    let (mut out, mut author, mut time) = (Vec::new(), String::new(), 0i64);
    let mut summary = String::new();
    for line in raw.lines() {
        if let Some(a) = line.strip_prefix("author ") {
            author = a.into();
        } else if let Some(t) = line.strip_prefix("author-time ") {
            time = t.parse().unwrap_or(0);
        } else if let Some(s) = line.strip_prefix("summary ") {
            summary = s.into();
        } else if line.starts_with('\t') {
            let days = (std::time::SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs() as i64) - time) / 86400;
            out.push(format!("{author} · {days}d · {summary}"));
        }
    }
    Some(out)
}
