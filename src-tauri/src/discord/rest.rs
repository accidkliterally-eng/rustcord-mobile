use crate::error::{AppError, AppResult};
use crate::models::discord::{
    DiscordChannel, DiscordGuild, DiscordMessage, DiscordUser,
};
use reqwest::{Client, Method, RequestBuilder, Response, StatusCode};
use serde::de::DeserializeOwned;
use serde_json::{json, Value};
use std::time::Duration;

const API_BASE: &str = "https://discord.com/api/v10";

/// RFC 3986 percent-encoding for path segments (e.g. Unicode or custom emojis in reactions).
pub fn encode_path_segment(input: &str) -> String {
    let mut out = String::with_capacity(input.len() * 2);
    for byte in input.bytes() {
        if byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.' | b'~') {
            out.push(byte as char);
        } else {
            out.push_str(&format!("%{:02X}", byte));
        }
    }
    out
}

async fn send_with_rate_limit(builder: RequestBuilder) -> AppResult<Response> {
    let retry_builder = builder.try_clone();
    let res = builder.send().await?;

    if res.status() == StatusCode::TOO_MANY_REQUESTS {
        let retry_header = res
            .headers()
            .get("retry-after")
            .and_then(|v| v.to_str().ok())
            .and_then(|s| s.parse::<f64>().ok());

        let body_text = res.text().await.unwrap_or_default();
        let body_retry = serde_json::from_str::<Value>(&body_text)
            .ok()
            .and_then(|v| v.get("retry_after").and_then(|r| r.as_f64()));

        let wait_secs = body_retry.or(retry_header).unwrap_or(1.0).clamp(0.1, 30.0);
        tokio::time::sleep(Duration::from_secs_f64(wait_secs)).await;

        if let Some(cloned) = retry_builder {
            return Ok(cloned.send().await?);
        }
        return Err(AppError::DiscordApi {
            status: 429,
            message: format!("Rate limited by Discord. Retry after {:.2}s.", wait_secs),
        });
    }

    Ok(res)
}

fn extract_discord_error(status: u16, body: &str) -> AppError {
    if let Ok(json) = serde_json::from_str::<Value>(body) {
        if json.get("captcha_key").is_some() {
            return AppError::CaptchaRequired;
        }
        if let Some(msg) = json.get("message").and_then(|m| m.as_str()) {
            return AppError::DiscordApi {
                status,
                message: msg.to_string(),
            };
        }
    }
    AppError::DiscordApi {
        status,
        message: if body.trim().is_empty() {
            format!("HTTP {}", status)
        } else {
            body.chars().take(240).collect()
        },
    }
}

async fn request_json<T: DeserializeOwned>(
    client: &Client,
    method: Method,
    path: &str,
    auth_header: Option<&str>,
    body: Option<Value>,
) -> AppResult<T> {
    let url = format!("{}{}", API_BASE, path);
    let mut req = client.request(method, &url);
    if let Some(auth) = auth_header {
        req = req.header("Authorization", auth);
    }
    if let Some(payload) = body {
        req = req.json(&payload);
    }

    let res = send_with_rate_limit(req).await?;
    let http_status = res.status();
    let status = http_status.as_u16();
    let text = res.text().await?;

    if !http_status.is_success() {
        return Err(extract_discord_error(status, &text));
    }

    serde_json::from_str::<T>(&text).map_err(AppError::from)
}

async fn request_empty(
    client: &Client,
    method: Method,
    path: &str,
    auth_header: &str,
) -> AppResult<()> {
    let url = format!("{}{}", API_BASE, path);
    let req = client
        .request(method, &url)
        .header("Authorization", auth_header);

    let res = send_with_rate_limit(req).await?;
    if !res.status().is_success() {
        let status = res.status().as_u16();
        let text = res.text().await.unwrap_or_default();
        return Err(extract_discord_error(status, &text));
    }
    Ok(())
}

/// 1. GET /users/@me
pub async fn get_current_user(client: &Client, auth_header: &str) -> AppResult<DiscordUser> {
    request_json(client, Method::GET, "/users/@me", Some(auth_header), None).await
}

/// 2. POST /auth/login
pub async fn login(client: &Client, email: &str, password: &str) -> AppResult<Value> {
    let url = format!("{}/auth/login", API_BASE);
    let payload = json!({
        "login": email,
        "password": password,
        "undelete": false,
        "captcha_key": null,
        "login_source": null,
        "gift_code_sku_id": null
    });
    let req = client.post(&url).json(&payload);
    let res = send_with_rate_limit(req).await?;
    let http_status = res.status();
    let status = http_status.as_u16();
    let text = res.text().await?;
    let parsed: Value = serde_json::from_str(&text).unwrap_or_else(|_| json!({}));

    if parsed.get("captcha_key").is_some() {
        return Err(AppError::CaptchaRequired);
    }

    if !http_status.is_success() {
        return Err(extract_discord_error(status, &text));
    }

    Ok(parsed)
}

/// 3. POST /auth/mfa/totp
pub async fn submit_mfa_totp(client: &Client, ticket: &str, code: &str) -> AppResult<Value> {
    let payload = json!({
        "code": code,
        "ticket": ticket,
        "login_source": null,
        "gift_code_sku_id": null
    });
    request_json(client, Method::POST, "/auth/mfa/totp", None, Some(payload)).await
}

/// 4. GET /users/@me/guilds
pub async fn get_guilds(client: &Client, auth_header: &str) -> AppResult<Vec<DiscordGuild>> {
    request_json(
        client,
        Method::GET,
        "/users/@me/guilds",
        Some(auth_header),
        None,
    )
    .await
}

/// 5. GET /guilds/{guild_id}/channels
pub async fn get_guild_channels(
    client: &Client,
    auth_header: &str,
    guild_id: &str,
) -> AppResult<Vec<DiscordChannel>> {
    let path = format!("/guilds/{}/channels", encode_path_segment(guild_id));
    request_json(client, Method::GET, &path, Some(auth_header), None).await
}

/// 6. GET /users/@me/channels
pub async fn get_dm_channels(client: &Client, auth_header: &str) -> AppResult<Vec<DiscordChannel>> {
    request_json(
        client,
        Method::GET,
        "/users/@me/channels",
        Some(auth_header),
        None,
    )
    .await
}

/// 7. GET /channels/{channel_id}/messages?limit=50[&before={message_id}]
pub async fn get_messages(
    client: &Client,
    auth_header: &str,
    channel_id: &str,
    before: Option<&str>,
) -> AppResult<Vec<DiscordMessage>> {
    let mut path = format!(
        "/channels/{}/messages?limit=50",
        encode_path_segment(channel_id)
    );
    if let Some(before_id) = before.filter(|s| !s.is_empty()) {
        path.push_str("&before=");
        path.push_str(&encode_path_segment(before_id));
    }
    request_json(client, Method::GET, &path, Some(auth_header), None).await
}

/// 8. POST /channels/{channel_id}/messages
pub async fn send_message(
    client: &Client,
    auth_header: &str,
    channel_id: &str,
    content: &str,
    reply_to_message_id: Option<&str>,
) -> AppResult<DiscordMessage> {
    let path = format!("/channels/{}/messages", encode_path_segment(channel_id));
    let mut payload = json!({ "content": content });
    if let Some(reply_id) = reply_to_message_id.filter(|s| !s.is_empty()) {
        payload["message_reference"] = json!({
            "message_id": reply_id,
            "fail_if_not_exists": false
        });
    }
    request_json(
        client,
        Method::POST,
        &path,
        Some(auth_header),
        Some(payload),
    )
    .await
}

/// 9. PATCH /channels/{channel_id}/messages/{message_id}
pub async fn edit_message(
    client: &Client,
    auth_header: &str,
    channel_id: &str,
    message_id: &str,
    content: &str,
) -> AppResult<DiscordMessage> {
    let path = format!(
        "/channels/{}/messages/{}",
        encode_path_segment(channel_id),
        encode_path_segment(message_id)
    );
    let payload = json!({ "content": content });
    request_json(
        client,
        Method::PATCH,
        &path,
        Some(auth_header),
        Some(payload),
    )
    .await
}

/// 10. DELETE /channels/{channel_id}/messages/{message_id}
pub async fn delete_message(
    client: &Client,
    auth_header: &str,
    channel_id: &str,
    message_id: &str,
) -> AppResult<()> {
    let path = format!(
        "/channels/{}/messages/{}",
        encode_path_segment(channel_id),
        encode_path_segment(message_id)
    );
    request_empty(client, Method::DELETE, &path, auth_header).await
}

/// 11. PUT /channels/{channel_id}/messages/{message_id}/reactions/{emoji}/@me
pub async fn add_reaction(
    client: &Client,
    auth_header: &str,
    channel_id: &str,
    message_id: &str,
    emoji: &str,
) -> AppResult<()> {
    let path = format!(
        "/channels/{}/messages/{}/reactions/{}/@me",
        encode_path_segment(channel_id),
        encode_path_segment(message_id),
        encode_path_segment(emoji)
    );
    request_empty(client, Method::PUT, &path, auth_header).await
}

/// 12. DELETE /channels/{channel_id}/messages/{message_id}/reactions/{emoji}/@me
pub async fn remove_reaction(
    client: &Client,
    auth_header: &str,
    channel_id: &str,
    message_id: &str,
    emoji: &str,
) -> AppResult<()> {
    let path = format!(
        "/channels/{}/messages/{}/reactions/{}/@me",
        encode_path_segment(channel_id),
        encode_path_segment(message_id),
        encode_path_segment(emoji)
    );
    request_empty(client, Method::DELETE, &path, auth_header).await
}

/// 13. POST /channels/{channel_id}/typing
pub async fn trigger_typing(
    client: &Client,
    auth_header: &str,
    channel_id: &str,
) -> AppResult<()> {
    let path = format!("/channels/{}/typing", encode_path_segment(channel_id));
    request_empty(client, Method::POST, &path, auth_header).await
}

/// 14. GET /channels/{channel_id}/pins
pub async fn get_pins(
    client: &Client,
    auth_header: &str,
    channel_id: &str,
) -> AppResult<Vec<DiscordMessage>> {
    let path = format!("/channels/{}/pins", encode_path_segment(channel_id));
    request_json(client, Method::GET, &path, Some(auth_header), None).await
}
