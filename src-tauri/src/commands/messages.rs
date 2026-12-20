use crate::discord::rest;
use crate::error::{AppError, AppResult};
use crate::models::discord::DiscordMessage;
use crate::state::AppState;
use tauri::State;

#[tauri::command]
pub async fn fetch_messages(
    state: State<'_, AppState>,
    channel_id: String,
    before: Option<String>,
) -> AppResult<Vec<DiscordMessage>> {
    let auth = state
        .get_auth_header()
        .await
        .ok_or(AppError::Unauthorized)?;
    let mut messages =
        rest::get_messages(&state.http, &auth, &channel_id, before.as_deref()).await?;
    // Discord returns newest-first; reverse so chat displays oldest -> newest chronologically.
    messages.reverse();
    Ok(messages)
}

#[tauri::command]
pub async fn send_message(
    state: State<'_, AppState>,
    channel_id: String,
    content: String,
    reply_to_message_id: Option<String>,
) -> AppResult<DiscordMessage> {
    let auth = state
        .get_auth_header()
        .await
        .ok_or(AppError::Unauthorized)?;
    if content.trim().is_empty() {
        return Err(AppError::InvalidInput(
            "Message cannot be empty.".to_string(),
        ));
    }
    rest::send_message(
        &state.http,
        &auth,
        &channel_id,
        &content,
        reply_to_message_id.as_deref(),
    )
    .await
}

#[tauri::command]
pub async fn edit_message(
    state: State<'_, AppState>,
    channel_id: String,
    message_id: String,
    content: String,
) -> AppResult<DiscordMessage> {
    let auth = state
        .get_auth_header()
        .await
        .ok_or(AppError::Unauthorized)?;
    if content.trim().is_empty() {
        return Err(AppError::InvalidInput(
            "Edited message cannot be empty.".to_string(),
        ));
    }
    rest::edit_message(&state.http, &auth, &channel_id, &message_id, &content).await
}

#[tauri::command]
pub async fn delete_message(
    state: State<'_, AppState>,
    channel_id: String,
    message_id: String,
) -> AppResult<()> {
    let auth = state
        .get_auth_header()
        .await
        .ok_or(AppError::Unauthorized)?;
    rest::delete_message(&state.http, &auth, &channel_id, &message_id).await
}

#[tauri::command]
pub async fn add_reaction(
    state: State<'_, AppState>,
    channel_id: String,
    message_id: String,
    emoji: String,
) -> AppResult<()> {
    let auth = state
        .get_auth_header()
        .await
        .ok_or(AppError::Unauthorized)?;
    rest::add_reaction(&state.http, &auth, &channel_id, &message_id, &emoji).await
}

#[tauri::command]
pub async fn remove_reaction(
    state: State<'_, AppState>,
    channel_id: String,
    message_id: String,
    emoji: String,
) -> AppResult<()> {
    let auth = state
        .get_auth_header()
        .await
        .ok_or(AppError::Unauthorized)?;
    rest::remove_reaction(&state.http, &auth, &channel_id, &message_id, &emoji).await
}

#[tauri::command]
pub async fn trigger_typing(state: State<'_, AppState>, channel_id: String) -> AppResult<()> {
    let auth = state
        .get_auth_header()
        .await
        .ok_or(AppError::Unauthorized)?;
    rest::trigger_typing(&state.http, &auth, &channel_id).await
}
