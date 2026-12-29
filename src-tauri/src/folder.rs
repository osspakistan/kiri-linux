//! The sidebar, the file list of the palette and search in a folder.

use regex::bytes::RegexBuilder;
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use crate::{e, R};

#[derive(Serialize)]
pub(crate) struct Entry {
    name: String,
    path: String,
    dir: bool,
}

#[tauri::command(async)]
pub(crate) fn list_dir(path: String) -> R<Vec<Entry>> {
    let mut v: Vec<Entry> = fs::read_dir(&path)
        .map_err(e)?
        .flatten()
        .filter(|d| d.file_name() != ".git")
        .map(|d| Entry {
            name: d.file_name().to_string_lossy().into_owned(),
            path: d.path().to_string_lossy().into_owned(),
            dir: d.path().is_dir(),
        })
        .collect();
    // Folders first, then by name, "file2" before "file10".
    v.sort_by(|a, b| b.dir.cmp(&a.dir).then_with(|| natord::compare_ignore_case(&a.name, &b.name)));
    Ok(v)
}

pub(crate) fn walker(root: &str) -> impl Iterator<Item = PathBuf> {
    ignore::WalkBuilder::new(root)
        .hidden(false)
        .filter_entry(|d| !matches!(d.file_name().to_str(), Some(".git" | "node_modules" | "target" | ".build" | "dist")))
        .build()
        .flatten()
        .filter(|d| d.file_type().is_some_and(|t| t.is_file()))
        .map(|d| d.into_path())
}

#[tauri::command(async)]
pub(crate) fn walk_files(root: String) -> Vec<String> {
    walker(&root).take(20_000).map(|p| p.to_string_lossy().into_owned()).collect()
}

#[derive(Serialize)]
pub(crate) struct Hit {
    path: String,
    line: usize,
    text: String,
}

#[tauri::command(async)]
pub(crate) fn search_folder(root: String, query: String, case: bool, regex: bool) -> R<Vec<Hit>> {
    let re = pattern(&query, case, regex)?;
    let mut hits = Vec::new();
    for p in walker(&root) {
        if fs::metadata(&p).map_or(true, |m| m.len() > 5 * 1024 * 1024) {
            continue;
        }
        let Ok(data) = fs::read(&p) else { continue };
        if data.iter().take(4096).any(|&b| b == 0) {
            continue;
        }
        for (i, line) in data.split(|&b| b == b'\n').enumerate() {
            if re.is_match(line) {
                let text = String::from_utf8_lossy(&line[..line.len().min(300)]).into_owned();
                hits.push(Hit { path: p.to_string_lossy().into_owned(), line: i + 1, text });
                if hits.len() >= 1000 {
                    return Ok(hits);
                }
            }
        }
    }
    Ok(hits)
}

pub(crate) fn pattern(query: &str, case: bool, regex: bool) -> R<regex::bytes::Regex> {
    let q = if regex { query.into() } else { regex::escape(query) };
    RegexBuilder::new(&q).case_insensitive(!case).build().map_err(e)
}

#[tauri::command]
pub(crate) fn create_file(path: String) -> R<()> {
    fs::OpenOptions::new().write(true).create_new(true).open(path).map(drop).map_err(e)
}

#[tauri::command]
pub(crate) fn rename_file(from: String, to: String) -> R<()> {
    if Path::new(&to).exists() {
        return Err("A file with that name already exists.".into());
    }
    fs::rename(from, to).map_err(e)
}
