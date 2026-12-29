// Kiri for Linux: the backend. Everything that touches the disk or git is here; the web view only shows it.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod cli;
mod folder;
mod git;
mod large;
mod markdown;
mod preview;
mod session;
mod term;
mod text;

use std::path::Path;
use tauri::{Emitter, Manager};

pub(crate) type R<T> = Result<T, String>;

pub(crate) fn e<E: std::fmt::Display>(x: E) -> String {
    x.to_string()
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.iter().any(|a| a == "--version" || a == "-v") {
        println!("kiri {}", env!("CARGO_PKG_VERSION"));
        return;
    }
    if args.iter().any(|a| a == "--help" || a == "-h") {
        println!("usage: kiri [file[:line[:column]] | folder]...");
        return;
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, cwd| {
            let parsed = cli::parse_args(args.into_iter().skip(1), Path::new(&cwd));
            let _ = app.emit("open-args", parsed);
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(large::Bigs::default())
        .manage(term::Terminals::default())
        .manage(preview::Roots::default())
        .register_uri_scheme_protocol("preview", |ctx, request| preview::serve(ctx.app_handle(), &request))
        .invoke_handler(tauri::generate_handler![
            text::open_file,
            text::save_file,
            text::file_mtime,
            folder::list_dir,
            folder::walk_files,
            folder::search_folder,
            folder::create_file,
            folder::rename_file,
            large::big_refresh,
            large::big_lines,
            large::big_search,
            markdown::markdown,
            git::git_status,
            git::git_head,
            git::git_blame,
            term::term_open,
            term::term_write,
            term::term_resize,
            preview::preview_allow,
            session::load_session,
            session::save_session,
            cli::launch_args,
        ])
        .run(tauri::generate_context!())
        .expect("Kiri could not start");
}
