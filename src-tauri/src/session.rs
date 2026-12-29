//! Open tabs and unsaved notes, kept across restarts.

use std::fs;
use std::io::Write;
use std::path::PathBuf;
use tauri::Manager;
use crate::{e, R};

pub(crate) fn session_file(app: &tauri::AppHandle) -> R<PathBuf> {
    let dir = match std::env::var_os("KIRI_DATA_DIR") {
        Some(d) => PathBuf::from(d),
        None => app.path().app_data_dir().map_err(e)?,
    };
    fs::create_dir_all(&dir).map_err(e)?;
    Ok(dir.join("session.json"))
}

#[tauri::command]
pub(crate) fn load_session(app: tauri::AppHandle) -> R<String> {
    Ok(fs::read_to_string(session_file(&app)?).unwrap_or_default())
}

/// The open tabs and every unsaved text. Written beside, then renamed over, so a
/// crash leaves the old one or the new one.
#[tauri::command]
pub(crate) fn save_session(app: tauri::AppHandle, data: String) -> R<()> {
    let file = session_file(&app)?;
    let tmp = file.with_extension("tmp");
    let mut f = fs::File::create(&tmp).map_err(e)?;
    f.write_all(data.as_bytes()).map_err(e)?;
    f.sync_all().map_err(e)?;
    fs::rename(tmp, file).map_err(e)
}
