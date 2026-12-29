// preview:// serves a previewed HTML file and what is beside it, and nothing else.
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::http::{Request, Response};
use tauri::{AppHandle, Manager, State};

#[derive(Default)]
pub struct Roots(Mutex<HashSet<PathBuf>>);

#[tauri::command]
pub fn preview_allow(path: String, roots: State<Roots>) -> Result<(), String> {
    let dir = Path::new(&path).parent().ok_or("no folder")?.canonicalize().map_err(|x| x.to_string())?;
    roots.0.lock().map_err(|x| x.to_string())?.insert(dir);
    Ok(())
}

/// The file for a URL path, if it is inside an allowed folder.
fn resolve(url_path: &str, roots: &HashSet<PathBuf>) -> Option<PathBuf> {
    let decoded = percent_encoding::percent_decode_str(url_path).decode_utf8().ok()?;
    let file = Path::new(decoded.as_ref()).canonicalize().ok()?;
    roots.iter().any(|r| file.starts_with(r)).then_some(file)
}

pub fn serve(app: &AppHandle, request: &Request<Vec<u8>>) -> Response<Vec<u8>> {
    let file = app.state::<Roots>().0.lock().ok().and_then(|r| resolve(request.uri().path(), &r));
    let found = file.and_then(|f| Some((std::fs::read(&f).ok()?, f)));
    let response = match found {
        Some((body, f)) => Response::builder()
            .header("Content-Type", mime_guess::from_path(f).first_or_octet_stream().essence_str())
            .header("Cache-Control", "no-store")
            .body(body),
        None => Response::builder().status(404).body(Vec::new()),
    };
    response.unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn nothing_outside_the_folder_is_served() {
        let dir = std::env::temp_dir().join(format!("kiri-preview-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("a b.html"), "x").unwrap();
        let roots = HashSet::from([dir.canonicalize().unwrap()]);
        let inside = format!("{}/a%20b.html", dir.display());
        assert!(resolve(&inside, &roots).is_some());
        assert!(resolve(&format!("{}/../../etc/hostname", dir.display()), &roots).is_none());
        assert!(resolve("/etc/hostname", &roots).is_none());
        std::fs::remove_dir_all(dir).unwrap();
    }
}
