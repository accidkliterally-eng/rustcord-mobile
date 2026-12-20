use crate::error::{AppError, AppResult};
use serde_json::Value;
use tauri::AppHandle;
use tauri_plugin_store::StoreExt;

const STORE_FILE: &str = "rustcord_store.json";
const KEY_PREFS: &str = "user_preferences";

#[tauri::command]
pub async fn save_preferences(app: AppHandle, prefs: Value) -> AppResult<()> {
    let store = app
        .store(STORE_FILE)
        .map_err(|e| AppError::Store(e.to_string()))?;
    store.set(KEY_PREFS, prefs);
    store.save().map_err(|e| AppError::Store(e.to_string()))?;
    Ok(())
}

#[tauri::command]
pub async fn load_preferences(app: AppHandle) -> AppResult<Option<Value>> {
    let store = app
        .store(STORE_FILE)
        .map_err(|e| AppError::Store(e.to_string()))?;
    Ok(store.get(KEY_PREFS))
}
