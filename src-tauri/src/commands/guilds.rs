use crate::discord::rest;
use crate::error::{AppError, AppResult};
use crate::models::discord::{DiscordChannel, DiscordGuild, DiscordMessage};
use crate::state::AppState;
use tauri::State;

#[tauri::command]
pub async fn fetch_guilds(state: State<'_, AppState>) -> AppResult<Vec<DiscordGuild>> {
    let auth = state
        .get_auth_header()
        .await
        .ok_or(AppError::Unauthorized)?;
    rest::get_guilds(&state.http, &auth).await
}

#[tauri::command]
pub async fn fetch_channels(
    state: State<'_, AppState>,
    guild_id: String,
) -> AppResult<Vec<DiscordChannel>> {
    let auth = state
        .get_auth_header()
        .await
        .ok_or(AppError::Unauthorized)?;
    rest::get_guild_channels(&state.http, &auth, &guild_id).await
}

#[tauri::command]
pub async fn fetch_dm_channels(state: State<'_, AppState>) -> AppResult<Vec<DiscordChannel>> {
    let auth = state
        .get_auth_header()
        .await
        .ok_or(AppError::Unauthorized)?;
    rest::get_dm_channels(&state.http, &auth).await
}

#[tauri::command]
pub async fn fetch_pins(
    state: State<'_, AppState>,
    channel_id: String,
) -> AppResult<Vec<DiscordMessage>> {
    let auth = state
        .get_auth_header()
        .await
        .ok_or(AppError::Unauthorized)?;
    rest::get_pins(&state.http, &auth, &channel_id).await
}
