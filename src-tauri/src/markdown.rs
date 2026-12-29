//! Markdown to HTML for the preview.


#[tauri::command(async)]
pub(crate) fn markdown(text: String) -> String {
    let mut o = comrak::Options::default();
    o.extension.table = true;
    o.extension.tasklist = true;
    o.extension.strikethrough = true;
    o.extension.autolink = true;
    o.extension.alerts = true;
    o.extension.front_matter_delimiter = Some("---".into());
    // Raw HTML in the file is dropped (comrak's default), so no script of a file can run.
    comrak::markdown_to_html(&text, &o)
}
