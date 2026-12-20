use crate::discord::{gateway, rest};
use crate::error::{AppError, AppResult};
use crate::models::discord::{DiscordUser, LoginOutcome};
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::path::PathBuf;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_store::StoreExt;

const STORE_FILE: &str = "rustcord_store.json";
const BACKUP_FILE: &str = "session_backup.json";
const KEY_TOKEN: &str = "auth_token";
const KEY_TOKEN_TYPE: &str = "auth_token_type";
const KEY_USER: &str = "auth_user";

#[derive(Debug, Clone, Serialize, Deserialize)]
struct SessionBackup {
    token: String,
    token_type: String,
    #[serde(default)]
    user: Option<DiscordUser>,
}

fn backup_path(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_data_dir()
        .ok()
        .map(|dir| dir.join(BACKUP_FILE))
}

fn format_auth_header(token: &str, token_type: &str) -> String {
    if token_type == "bot" {
        if token.starts_with("Bot ") {
            token.to_string()
        } else {
            format!("Bot {}", token)
        }
    } else {
        token.to_string()
    }
}

fn save_auth_to_store(
    app: &AppHandle,
    token: &str,
    token_type: &str,
    user: Option<&DiscordUser>,
) -> AppResult<()> {
    // 1. Save to tauri-plugin-store
    if let Ok(store) = app.store(STORE_FILE) {
        store.set(KEY_TOKEN, json!(token));
        store.set(KEY_TOKEN_TYPE, json!(token_type));
        if let Some(u) = user {
            if let Ok(val) = serde_json::to_value(u) {
                store.set(KEY_USER, val);
            }
        }
        let _ = store.save();
    }

    // 2. Write a direct atomic backup inside app_data_dir so Android cold restarts never lose it
    if let Some(path) = backup_path(app) {
        if let Some(parent) = path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let payload = SessionBackup {
            token: token.to_string(),
            token_type: token_type.to_string(),
            user: user.cloned(),
        };
        if let Ok(bytes) = serde_json::to_vec(&payload) {
            std::fs::write(&path, bytes).map_err(|e| AppError::Store(e.to_string()))?;
        }
    }

    Ok(())
}

fn load_auth_from_store(app: &AppHandle) -> Option<SessionBackup> {
    // Try direct backup file first (most reliable on Android)
    if let Some(path) = backup_path(app) {
        if let Ok(bytes) = std::fs::read(&path) {
            if let Ok(parsed) = serde_json::from_slice::<SessionBackup>(&bytes) {
                if !parsed.token.trim().is_empty() {
                    return Some(parsed);
                }
            }
        }
    }

    // Fallback to tauri-plugin-store
    let store = app.store(STORE_FILE).ok()?;
    let token = store
        .get(KEY_TOKEN)
        .and_then(|v| v.as_str().map(str::to_string))
        .filter(|t| !t.trim().is_empty())?;
    let token_type = store
        .get(KEY_TOKEN_TYPE)
        .and_then(|v| v.as_str().map(str::to_string))
        .unwrap_or_else(|| "user".to_string());
    let user = store
        .get(KEY_USER)
        .and_then(|v| serde_json::from_value::<DiscordUser>(v).ok());

    Some(SessionBackup {
        token,
        token_type,
        user,
    })
}

fn clear_auth_from_store(app: &AppHandle) -> AppResult<()> {
    if let Ok(store) = app.store(STORE_FILE) {
        store.delete(KEY_TOKEN);
        store.delete(KEY_TOKEN_TYPE);
        store.delete(KEY_USER);
        let _ = store.save();
    }
    if let Some(path) = backup_path(app) {
        let _ = std::fs::remove_file(path);
    }
    Ok(())
}

#[tauri::command]
pub async fn login_with_token(
    app: AppHandle,
    state: State<'_, AppState>,
    token: String,
    is_bot: bool,
    remember: bool,
) -> AppResult<DiscordUser> {
    let trimmed = token
        .trim()
        .trim_matches('"')
        .trim_start_matches("Bot ")
        .trim()
        .to_string();
    if trimmed.is_empty() {
        return Err(AppError::InvalidInput("Token cannot be empty.".to_string()));
    }

    let token_type = if is_bot { "bot" } else { "user" }.to_string();
    let auth_header = format_auth_header(&trimmed, &token_type);
    let user = rest::get_current_user(&state.http, &auth_header).await?;

    state
        .set_credentials(trimmed.clone(), token_type.clone())
        .await;

    if remember {
        let _ = save_auth_to_store(&app, &trimmed, &token_type, Some(&user));
    } else {
        let _ = clear_auth_from_store(&app);
    }

    gateway::start_gateway(app, state.inner().clone(), trimmed, token_type).await;
    Ok(user)
}

#[tauri::command]
pub async fn login_with_credentials(
    app: AppHandle,
    state: State<'_, AppState>,
    email: String,
    password: String,
) -> AppResult<LoginOutcome> {
    let trimmed_email = email.trim();
    if trimmed_email.is_empty() || password.is_empty() {
        return Err(AppError::InvalidInput(
            "Email and password are required.".to_string(),
        ));
    }

    let res = match rest::login(&state.http, trimmed_email, &password).await {
        Ok(v) => v,
        Err(AppError::CaptchaRequired) => {
            return Ok(LoginOutcome::CaptchaRequired {
                message: "Discord requested a CAPTCHA challenge. Tap 'Sign in with Discord (In-App)' to complete it directly on discord.com, or use Token Login.".to_string(),
            });
        }
        Err(e) => return Err(e),
    };

    if res.get("mfa").and_then(|v| v.as_bool()).unwrap_or(false) {
        if let Some(ticket) = res.get("ticket").and_then(|v| v.as_str()) {
            return Ok(LoginOutcome::MfaRequired {
                ticket: ticket.to_string(),
            });
        }
    }

    if let Some(token) = res.get("token").and_then(|v| v.as_str()) {
        let token_str = token.to_string();
        let token_type = "user".to_string();
        let user = rest::get_current_user(&state.http, &token_str).await?;
        state
            .set_credentials(token_str.clone(), token_type.clone())
            .await;
        let _ = save_auth_to_store(&app, &token_str, &token_type, Some(&user));
        gateway::start_gateway(app, state.inner().clone(), token_str, token_type.clone()).await;
        return Ok(LoginOutcome::Authenticated { user, token_type });
    }

    Err(AppError::DiscordApi {
        status: 400,
        message: "Unexpected login response from Discord.".to_string(),
    })
}

#[tauri::command]
pub async fn submit_mfa(
    app: AppHandle,
    state: State<'_, AppState>,
    ticket: String,
    code: String,
    remember: bool,
) -> AppResult<DiscordUser> {
    let trimmed_code = code.trim();
    if trimmed_code.is_empty() {
        return Err(AppError::InvalidInput(
            "2FA code cannot be empty.".to_string(),
        ));
    }

    let res = rest::submit_mfa_totp(&state.http, &ticket, trimmed_code).await?;
    let token = res
        .get("token")
        .and_then(|v| v.as_str())
        .ok_or_else(|| AppError::DiscordApi {
            status: 400,
            message: "No token returned after 2FA verification.".to_string(),
        })?
        .to_string();

    let token_type = "user".to_string();
    let user = rest::get_current_user(&state.http, &token).await?;
    state.set_credentials(token.clone(), token_type.clone()).await;

    if remember {
        let _ = save_auth_to_store(&app, &token, &token_type, Some(&user));
    } else {
        let _ = clear_auth_from_store(&app);
    }

    gateway::start_gateway(app, state.inner().clone(), token, token_type).await;
    Ok(user)
}

#[tauri::command]
pub async fn restore_session(
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<Option<DiscordUser>> {
    let saved = match load_auth_from_store(&app) {
        Some(s) => s,
        None => return Ok(None),
    };

    let token = saved.token.trim().to_string();
    let token_type = saved.token_type;
    let auth_header = format_auth_header(&token, &token_type);

    match rest::get_current_user(&state.http, &auth_header).await {
        Ok(user) => {
            state
                .set_credentials(token.clone(), token_type.clone())
                .await;
            let _ = save_auth_to_store(&app, &token, &token_type, Some(&user));
            gateway::start_gateway(app, state.inner().clone(), token, token_type).await;
            Ok(Some(user))
        }
        // Only wipe the saved session if Discord explicitly rejects the token with HTTP 401.
        Err(AppError::DiscordApi { status: 401, .. }) => {
            let _ = clear_auth_from_store(&app);
            Ok(None)
        }
        // On transient network / timeout / 5xx errors during cold start, keep the session alive!
        Err(_) => {
            state
                .set_credentials(token.clone(), token_type.clone())
                .await;
            gateway::start_gateway(app, state.inner().clone(), token, token_type).await;
            Ok(saved.user)
        }
    }
}

#[tauri::command]
pub async fn logout(app: AppHandle, state: State<'_, AppState>) -> AppResult<()> {
    state.clear_session().await;
    let _ = clear_auth_from_store(&app);
    Ok(())
}

#[tauri::command]
pub async fn reconnect_gateway(app: AppHandle, state: State<'_, AppState>) -> AppResult<()> {
    let (token, token_type) = state
        .get_token_and_type()
        .await
        .ok_or(AppError::Unauthorized)?;
    state.stop_gateway().await;
    gateway::start_gateway(app, state.inner().clone(), token, token_type).await;
    Ok(())
}
