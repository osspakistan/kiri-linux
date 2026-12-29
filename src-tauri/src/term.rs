// The terminal: the user's shell on a pseudo-terminal, its output sent to the view.
use portable_pty::{native_pty_system, CommandBuilder, MasterPty, PtySize};
use std::io::{Read, Write};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State};

struct Pty {
    master: Box<dyn MasterPty + Send>,
    input: Box<dyn Write + Send>,
}

#[derive(Default)]
pub struct Terminals(Mutex<Option<Pty>>);

/// An AppImage points library and data paths into itself. The user's programs
/// must not see that, or they load Kiri's libraries.
fn clean_env(vars: impl Iterator<Item = (String, String)>, appdir: Option<&str>) -> Vec<(String, String)> {
    let Some(dir) = appdir.filter(|d| !d.is_empty()) else { return vars.collect() };
    vars.filter(|(k, _)| !matches!(k.as_str(), "APPDIR" | "APPIMAGE" | "ARGV0" | "OWD"))
        .filter_map(|(k, v)| {
            if !v.contains(dir) {
                return Some((k, v));
            }
            let kept: Vec<&str> = v.split(':').filter(|p| !p.starts_with(dir) && !p.is_empty()).collect();
            (!kept.is_empty()).then(|| (k, kept.join(":")))
        })
        .collect()
}

fn size(cols: u16, rows: u16) -> PtySize {
    PtySize { rows: rows.max(2), cols: cols.max(2), pixel_width: 0, pixel_height: 0 }
}

/// The bytes up to the last complete character; the rest waits for the next read.
fn complete(bytes: &[u8]) -> usize {
    match std::str::from_utf8(bytes) {
        Err(x) if x.error_len().is_none() => x.valid_up_to(),
        _ => bytes.len(),
    }
}

#[tauri::command(async)]
pub fn term_open(app: AppHandle, cwd: Option<String>, cols: u16, rows: u16, terms: State<Terminals>) -> Result<(), String> {
    let err = |x: &dyn std::fmt::Display| x.to_string();
    let pair = native_pty_system().openpty(size(cols, rows)).map_err(|x| err(&x))?;
    let shell = std::env::var("SHELL").unwrap_or_else(|_| "/bin/bash".into());
    let mut cmd = CommandBuilder::new(shell);
    cmd.env_clear();
    for (k, v) in clean_env(std::env::vars(), std::env::var("APPDIR").ok().as_deref()) {
        cmd.env(k, v);
    }
    cmd.env("TERM", "xterm-256color");
    if let Some(dir) = cwd.or_else(|| std::env::var("HOME").ok()) {
        cmd.cwd(dir);
    }
    let mut child = pair.slave.spawn_command(cmd).map_err(|x| err(&x))?;
    drop(pair.slave);
    let mut output = pair.master.try_clone_reader().map_err(|x| err(&x))?;
    let input = pair.master.take_writer().map_err(|x| err(&x))?;
    *terms.0.lock().map_err(|x| err(&x))? = Some(Pty { master: pair.master, input });
    std::thread::spawn(move || {
        let mut held = Vec::new();
        let mut buf = [0u8; 16 * 1024];
        while let Ok(n @ 1..) = output.read(&mut buf) {
            held.extend_from_slice(&buf[..n]);
            let end = complete(&held);
            let _ = app.emit("term-data", String::from_utf8_lossy(&held[..end]));
            held.drain(..end);
        }
        let _ = child.wait();
        if let Ok(mut t) = app.state::<Terminals>().0.lock() {
            *t = None;
        }
        let _ = app.emit("term-exit", ());
    });
    Ok(())
}

#[tauri::command]
pub fn term_write(data: String, terms: State<Terminals>) -> Result<(), String> {
    let mut t = terms.0.lock().map_err(|x| x.to_string())?;
    let pty = t.as_mut().ok_or("no terminal")?;
    pty.input.write_all(data.as_bytes()).map_err(|x| x.to_string())
}

#[tauri::command]
pub fn term_resize(cols: u16, rows: u16, terms: State<Terminals>) -> Result<(), String> {
    let t = terms.0.lock().map_err(|x| x.to_string())?;
    t.as_ref().ok_or("no terminal")?.master.resize(size(cols, rows)).map_err(|x| x.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_shell_does_not_see_the_appimage() {
        let vars = [("PATH", "/tmp/app/usr/bin:/usr/bin"), ("GTK_PATH", "/tmp/app/usr/lib"), ("APPDIR", "/tmp/app"), ("A", "b")];
        let out = clean_env(vars.iter().map(|(k, v)| (k.to_string(), v.to_string())), Some("/tmp/app"));
        assert_eq!(out, [("PATH".to_string(), "/usr/bin".to_string()), ("A".into(), "b".into())]);
    }

    #[test]
    fn a_character_split_between_two_reads_waits() {
        assert_eq!(complete("a€".as_bytes()), 4);
        assert_eq!(complete(&"a€".as_bytes()[..3]), 1);
    }
}
