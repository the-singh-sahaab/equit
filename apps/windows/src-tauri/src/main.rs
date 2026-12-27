#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{AppHandle, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

#[tauri::command]
fn clipboard() -> Result<String, ()> {
    let text = clipboard_win::get_clipboard_string().map_err(|_| ())?;
    if text.trim().is_empty() || text.encode_utf16().count() > 500_000 {
        return Err(());
    }
    Ok(text)
}

#[tauri::command]
fn shortcut(app: AppHandle, keys: String) -> Result<&'static str, ()> {
    let manager = app.global_shortcut();
    if keys.is_empty() {
        manager.unregister_all().map_err(|_| ())?;
        return Ok("Shortcut removed.");
    }
    if !keys.to_lowercase().starts_with("ctrl+") || keys.len() > 48 {
        return Err(());
    }
    let parsed = keys.parse::<Shortcut>().map_err(|_| ())?;
    manager.unregister_all().map_err(|_| ())?;
    manager.register(parsed).map_err(|_| ())?;
    Ok("Shortcut enabled for this session.")
}

fn main() {
    let hotkeys = tauri_plugin_global_shortcut::Builder::new()
        .with_handler(|app, _, event| {
            if event.state == ShortcutState::Pressed {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.unminimize();
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }
        })
        .build();
    tauri::Builder::default()
        .plugin(hotkeys)
        .invoke_handler(tauri::generate_handler![clipboard, shortcut])
        .run(tauri::generate_context!())
        .expect("EchoAgent could not start");
}
