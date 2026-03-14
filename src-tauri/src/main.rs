#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use tauri::Manager;

#[derive(Serialize, Deserialize, Debug, Clone)]
struct Storage {
    projects: serde_json::Value,
    tasks: serde_json::Value,
    settings: serde_json::Value,
}

fn data_file_path(app: &tauri::AppHandle) -> PathBuf {
    let dir = app
        .path()
        .app_data_dir()
        .expect("failed to determine app data dir");
    if !dir.exists() {
        fs::create_dir_all(&dir).expect("failed to create data directory");
    }
    dir.join("storage.json")
}

#[tauri::command]
fn load_storage(app: tauri::AppHandle) -> Result<Storage, String> {
    let path = data_file_path(&app);
    if !path.exists() {
        let initial = Storage {
            projects: serde_json::json!([]),
            tasks: serde_json::json!([]),
            settings: serde_json::json!({}),
        };
        let json =
            serde_json::to_string_pretty(&initial).map_err(|e| format!("serialize error: {e}"))?;
        fs::write(path, json).map_err(|e| format!("write error: {e}"))?;
        return Ok(initial);
    }

    let content = fs::read_to_string(path).map_err(|e| format!("read error: {e}"))?;
    let storage: Storage =
        serde_json::from_str(&content).map_err(|e| format!("parse error: {e}"))?;
    Ok(storage)
}

#[tauri::command]
fn save_storage(app: tauri::AppHandle, storage: Storage) -> Result<(), String> {
    let path = data_file_path(&app);
    let json =
        serde_json::to_string_pretty(&storage).map_err(|e| format!("serialize error: {e}"))?;
    fs::write(path, json).map_err(|e| format!("write error: {e}"))?;
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![load_storage, save_storage])
        .run(tauri::generate_context!())
        .expect("error while running Daily Task Tracking System");
}

