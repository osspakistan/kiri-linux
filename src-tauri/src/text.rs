//! Reading and writing text files: encodings and line endings survive a save.

use serde::Serialize;
use std::fs;
use std::io::{Read, Write};
use std::path::Path;
use std::time::UNIX_EPOCH;
use tauri::Manager;
use crate::{e, R};

/// Files up to this size open in the editor; larger ones in the read-only viewer.
const EDIT_LIMIT: u64 = 50 * 1024 * 1024;

#[derive(Serialize)]
pub(crate) struct Opened {
    kind: &'static str, // text, large, image, binary
    text: String,
    encoding: String,
    eol: String,
    size: u64,
    mtime: u64,
}

pub(crate) fn mtime(p: &Path) -> u64 {
    fs::metadata(p)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map_or(0, |d| d.as_nanos() as u64 / 1_000_000)
}

pub(crate) fn sniff(head: &[u8], path: &Path) -> &'static str {
    let ext = path.extension().map(|x| x.to_string_lossy().to_lowercase()).unwrap_or_default();
    let ext = ext.as_str();
    if head.starts_with(b"\x89PNG") || head.starts_with(b"\xff\xd8\xff") || head.starts_with(b"GIF8")
        || (head.starts_with(b"RIFF") && head.get(8..12) == Some(b"WEBP")) || head.starts_with(b"BM") && ext == "bmp"
        || ext == "ico" || head.get(4..12) == Some(b"ftypavif")
    {
        return "image";
    }
    if head.starts_with(b"%PDF-") || head.starts_with(b"PK\x03\x04") {
        return "binary";
    }
    let bom = head.starts_with(b"\xff\xfe") || head.starts_with(b"\xfe\xff");
    if !bom && head.contains(&0) {
        return "binary";
    }
    "text"
}

pub(crate) fn decode(bytes: &[u8]) -> (String, String) {
    if let Some((enc, skip)) = encoding_rs::Encoding::for_bom(bytes) {
        let name = if enc == encoding_rs::UTF_8 { "UTF-8 BOM" } else { enc.name() };
        return (enc.decode_without_bom_handling(&bytes[skip..]).0.into_owned(), name.into());
    }
    match std::str::from_utf8(bytes) {
        Ok(s) => (s.into(), "UTF-8".into()),
        // Latin 1 maps every byte to a character, so a save gives back the same bytes.
        Err(_) => (bytes.iter().map(|&b| b as char).collect(), "Latin-1".into()),
    }
}

pub(crate) fn encode(text: &str, encoding: &str) -> R<Vec<u8>> {
    Ok(match encoding {
        "UTF-8 BOM" => [b"\xef\xbb\xbf".as_slice(), text.as_bytes()].concat(),
        "UTF-16LE" => [0xff, 0xfe].into_iter().chain(text.encode_utf16().flat_map(u16::to_le_bytes)).collect(),
        "UTF-16BE" => [0xfe, 0xff].into_iter().chain(text.encode_utf16().flat_map(u16::to_be_bytes)).collect(),
        "Latin-1" => text
            .chars()
            .map(|c| u8::try_from(c as u32).map_err(|_| format!("Latin-1 has no “{c}”. Pick UTF-8 in the status bar.")))
            .collect::<R<Vec<u8>>>()?,
        _ => text.as_bytes().to_vec(),
    })
}

/// The editor works with LF; the file's own line ending goes back on save.
pub(crate) fn split_eol(s: String) -> (String, String) {
    if s.contains("\r\n") {
        (s.replace("\r\n", "\n"), "CRLF".into())
    } else if s.contains('\r') && !s.contains('\n') {
        (s.replace('\r', "\n"), "CR".into())
    } else {
        (s, "LF".into())
    }
}

pub(crate) fn join_eol(s: &str, eol: &str) -> String {
    match eol {
        "CRLF" => s.replace('\n', "\r\n"),
        "CR" => s.replace('\n', "\r"),
        _ => s.into(),
    }
}

#[tauri::command(async)]
pub(crate) fn open_file(app: tauri::AppHandle, path: String) -> R<Opened> {
    let p = Path::new(&path);
    let meta = match fs::metadata(p) {
        Ok(m) => m,
        // A path that does not exist opens empty, and a save creates it.
        Err(x) if x.kind() == std::io::ErrorKind::NotFound => {
            return Ok(Opened { kind: "text", text: String::new(), encoding: "UTF-8".into(), eol: "LF".into(), size: 0, mtime: 0 })
        }
        Err(x) => return Err(e(x)),
    };
    if !meta.is_file() {
        return Err(format!("{path} is not a regular file"));
    }
    let mut head = vec![0u8; 4096];
    let n = fs::File::open(p).and_then(|mut f| f.read(&mut head)).map_err(e)?;
    head.truncate(n);
    let mut kind = sniff(&head, p);
    if kind == "image" {
        app.asset_protocol_scope().allow_file(p).map_err(e)?;
    }
    if kind == "text" && meta.len() > EDIT_LIMIT {
        kind = "large";
    }
    let mut o = Opened { kind, text: String::new(), encoding: String::new(), eol: "LF".into(), size: meta.len(), mtime: mtime(p) };
    if kind == "text" {
        let (text, encoding) = decode(&fs::read(p).map_err(e)?);
        let (text, eol) = split_eol(text);
        (o.text, o.encoding, o.eol) = (text, encoding, eol);
    }
    Ok(o)
}

#[tauri::command(async)]
pub(crate) fn save_file(path: String, text: String, encoding: String, eol: String) -> R<u64> {
    let bytes = encode(&join_eol(&text, &eol), &encoding)?;
    // Writing through the existing file keeps its owner, mode and links.
    let mut f = fs::OpenOptions::new().write(true).create(true).truncate(true).open(&path).map_err(e)?;
    f.write_all(&bytes).map_err(e)?;
    f.sync_all().map_err(e)?;
    Ok(mtime(Path::new(&path)))
}

#[tauri::command]
pub(crate) fn file_mtime(path: String) -> u64 {
    mtime(Path::new(&path))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encodings_and_line_endings_survive_a_round_trip() {
        for bytes in [&b"a\r\nb\r\n"[..], b"caf\xe9\n", b"\xef\xbb\xbfhi\n", b"\xff\xfeh\0i\0\n\0", b"a\rb"] {
            let (text, enc) = decode(bytes);
            let (text, eol) = split_eol(text);
            assert_eq!(encode(&join_eol(&text, &eol), &enc).unwrap(), bytes);
        }
        assert!(encode("π", "Latin-1").is_err());
    }
}
