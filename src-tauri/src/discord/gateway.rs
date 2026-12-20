use crate::models::discord::GatewayStatusEvent;
use crate::state::AppState;
use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};
use tokio::sync::watch;
use tokio::time::{interval_at, MissedTickBehavior};
use tokio_tungstenite::{connect_async, tungstenite::Message};

const DEFAULT_GATEWAY_URL: &str = "wss://gateway.discord.gg/?v=10&encoding=json";

// GUILDS | GUILD_MESSAGES | GUILD_MESSAGE_REACTIONS | GUILD_MESSAGE_TYPING
// | DIRECT_MESSAGES | DIRECT_MESSAGE_REACTIONS | DIRECT_MESSAGE_TYPING | MESSAGE_CONTENT
const BOT_INTENTS: u64 =
    (1 << 0) | (1 << 9) | (1 << 10) | (1 << 11) | (1 << 12) | (1 << 13) | (1 << 14) | (1 << 15);

async fn emit_status(app: &AppHandle, state: &AppState, status: &str, message: Option<String>) {
    state.set_gateway_status(status).await;
    let ping_ms = state.inner.read().await.gateway_ping_ms;
    let _ = app.emit(
        "discord:status",
        GatewayStatusEvent {
            status: status.to_string(),
            ping_ms,
            message,
        },
    );
}

fn ensure_gateway_query(base: &str) -> String {
    if base.contains("v=10") {
        base.to_string()
    } else if base.contains('?') {
        format!("{}&v=10&encoding=json", base)
    } else {
        format!("{}/?v=10&encoding=json", base.trim_end_matches('/'))
    }
}

pub async fn start_gateway(app: AppHandle, state: AppState, token: String, token_type: String) {
    let (shutdown_tx, shutdown_rx) = watch::channel(false);
    state.replace_gateway_shutdown(shutdown_tx).await;

    tokio::spawn(async move {
        run_gateway_loop(app, state, token, token_type, shutdown_rx).await;
    });
}

async fn run_gateway_loop(
    app: AppHandle,
    state: AppState,
    token: String,
    token_type: String,
    mut shutdown_rx: watch::Receiver<bool>,
) {
    let mut session_id: Option<String> = None;
    let mut resume_gateway_url: Option<String> = None;
    let mut last_seq: Option<u64> = None;
    let mut backoff_secs: u64 = 1;

    loop {
        if *shutdown_rx.borrow() {
            break;
        }

        let target_url = if session_id.is_some() {
            resume_gateway_url
                .as_deref()
                .map(ensure_gateway_query)
                .unwrap_or_else(|| DEFAULT_GATEWAY_URL.to_string())
        } else {
            DEFAULT_GATEWAY_URL.to_string()
        };

        let status_label = if backoff_secs > 1 || session_id.is_some() {
            "reconnecting"
        } else {
            "connecting"
        };
        emit_status(&app, &state, status_label, None).await;

        let connect_result = tokio::select! {
            res = connect_async(&target_url) => res,
            _ = shutdown_rx.changed() => {
                if *shutdown_rx.borrow() {
                    emit_status(&app, &state, "disconnected", None).await;
                    return;
                }
                continue;
            }
        };

        let (ws_stream, _) = match connect_result {
            Ok(pair) => pair,
            Err(err) => {
                emit_status(
                    &app,
                    &state,
                    "reconnecting",
                    Some(format!("Connection failed: {}", err)),
                )
                .await;
                let wait = Duration::from_secs(backoff_secs);
                backoff_secs = (backoff_secs * 2).min(30);
                tokio::select! {
                    _ = tokio::time::sleep(wait) => continue,
                    _ = shutdown_rx.changed() => {
                        if *shutdown_rx.borrow() {
                            emit_status(&app, &state, "disconnected", None).await;
                            return;
                        }
                        continue;
                    }
                }
            }
        };

        let (mut write, mut read) = ws_stream.split();
        let mut heartbeat_interval_ms: u64 = 41_250;
        let mut heartbeat_active = false;
        let mut heartbeat_timer = interval_at(
            tokio::time::Instant::now() + Duration::from_secs(3600),
            Duration::from_secs(3600),
        );
        heartbeat_timer.set_missed_tick_behavior(MissedTickBehavior::Delay);
        let mut awaiting_ack = false;
        let mut heartbeat_sent_at: Option<Instant> = None;
        let mut should_delay_before_reconnect: Option<Duration> = None;

        loop {
            tokio::select! {
                _ = shutdown_rx.changed() => {
                    if *shutdown_rx.borrow() {
                        let _ = write.send(Message::Close(None)).await;
                        emit_status(&app, &state, "disconnected", None).await;
                        return;
                    }
                }
                _ = heartbeat_timer.tick(), if heartbeat_active => {
                    if awaiting_ack {
                        emit_status(
                            &app,
                            &state,
                            "reconnecting",
                            Some("Heartbeat ACK timed out".to_string()),
                        ).await;
                        let _ = write.send(Message::Close(None)).await;
                        break;
                    }
                    let hb = json!({ "op": 1, "d": last_seq });
                    heartbeat_sent_at = Some(Instant::now());
                    awaiting_ack = true;
                    if write.send(Message::Text(hb.to_string())).await.is_err() {
                        break;
                    }
                }
                incoming = read.next() => {
                    let msg = match incoming {
                        Some(Ok(m)) => m,
                        Some(Err(err)) => {
                            emit_status(
                                &app,
                                &state,
                                "reconnecting",
                                Some(format!("Socket error: {}", err)),
                            ).await;
                            break;
                        }
                        None => break,
                    };

                    match msg {
                        Message::Text(text) => {
                            let payload: Value = match serde_json::from_str(&text) {
                                Ok(v) => v,
                                Err(_) => continue,
                            };

                            if let Some(seq) = payload.get("s").and_then(|v| v.as_u64()) {
                                last_seq = Some(seq);
                            }

                            let op = payload.get("op").and_then(|v| v.as_u64()).unwrap_or(999);
                            match op {
                                // Opcode 10: Hello
                                10 => {
                                    if let Some(ms) = payload
                                        .get("d")
                                        .and_then(|d| d.get("heartbeat_interval"))
                                        .and_then(|v| v.as_u64())
                                    {
                                        heartbeat_interval_ms = ms.max(5_000);
                                    }

                                    let first_delay = Duration::from_millis(heartbeat_interval_ms / 2);
                                    let period = Duration::from_millis(heartbeat_interval_ms);
                                    heartbeat_timer = interval_at(
                                        tokio::time::Instant::now() + first_delay,
                                        period,
                                    );
                                    heartbeat_timer.set_missed_tick_behavior(MissedTickBehavior::Delay);
                                    heartbeat_active = true;
                                    awaiting_ack = false;

                                    let auth_payload = if let (Some(ref sid), Some(seq)) = (&session_id, last_seq) {
                                        json!({
                                            "op": 6,
                                            "d": {
                                                "token": token,
                                                "session_id": sid,
                                                "seq": seq
                                            }
                                        })
                                    } else {
                                        let mut d = json!({
                                            "token": token,
                                            "properties": {
                                                "os": "Android",
                                                "browser": "VeloCord",
                                                "device": "Android"
                                            }
                                        });
                                        if token_type == "bot" {
                                            d["intents"] = json!(BOT_INTENTS);
                                        }
                                        json!({
                                            "op": 2,
                                            "d": d
                                        })
                                    };

                                    if write.send(Message::Text(auth_payload.to_string())).await.is_err() {
                                        break;
                                    }
                                }

                                // Opcode 1: Heartbeat request
                                1 => {
                                    let hb = json!({ "op": 1, "d": last_seq });
                                    heartbeat_sent_at = Some(Instant::now());
                                    if write.send(Message::Text(hb.to_string())).await.is_err() {
                                        break;
                                    }
                                }

                                // Opcode 11: Heartbeat ACK
                                11 => {
                                    awaiting_ack = false;
                                    if let Some(sent_at) = heartbeat_sent_at.take() {
                                        let ms = sent_at.elapsed().as_millis() as u64;
                                        state.set_gateway_ping(Some(ms)).await;
                                        let _ = app.emit("discord:ping", ms);
                                    }
                                }

                                // Opcode 7: Reconnect
                                7 => {
                                    emit_status(
                                        &app,
                                        &state,
                                        "reconnecting",
                                        Some("Discord requested reconnect".to_string()),
                                    ).await;
                                    let _ = write.send(Message::Close(None)).await;
                                    break;
                                }

                                // Opcode 9: Invalid Session
                                9 => {
                                    let resumable = payload
                                        .get("d")
                                        .and_then(|v| v.as_bool())
                                        .unwrap_or(false);
                                    if !resumable {
                                        session_id = None;
                                        resume_gateway_url = None;
                                        last_seq = None;
                                        should_delay_before_reconnect = Some(Duration::from_secs(3));
                                    }
                                    emit_status(
                                        &app,
                                        &state,
                                        "reconnecting",
                                        Some(if resumable {
                                            "Session invalid, resuming...".to_string()
                                        } else {
                                            "Session reset, re-identifying...".to_string()
                                        }),
                                    ).await;
                                    let _ = write.send(Message::Close(None)).await;
                                    break;
                                }

                                // Opcode 0: Dispatch
                                0 => {
                                    let event_name = payload.get("t").and_then(|v| v.as_str()).unwrap_or("");
                                    let data = payload.get("d").cloned().unwrap_or(Value::Null);

                                    match event_name {
                                        "READY" => {
                                            if let Some(sid) = data.get("session_id").and_then(|v| v.as_str()) {
                                                session_id = Some(sid.to_string());
                                            }
                                            if let Some(rurl) = data.get("resume_gateway_url").and_then(|v| v.as_str()) {
                                                resume_gateway_url = Some(rurl.to_string());
                                            }
                                            backoff_secs = 1;

                                            // Strip massive READY payload (often 5–15 MB) so Android WebView's
                                            // evaluateJavascript bridge never OOMs or blanks the screen.
                                            let slim_user = data.get("user").map(|u| json!({
                                                "id": u.get("id"),
                                                "username": u.get("username"),
                                                "global_name": u.get("global_name"),
                                                "avatar": u.get("avatar"),
                                                "discriminator": u.get("discriminator")
                                            }));

                                            let slim_guilds: Vec<Value> = data
                                                .get("guilds")
                                                .and_then(|g| g.as_array())
                                                .map(|arr| {
                                                    arr.iter()
                                                        .take(200)
                                                        .filter_map(|g| {
                                                            let id = g.get("id")?.as_str()?;
                                                            let props = g.get("properties").unwrap_or(g);
                                                            let name = props.get("name").and_then(|v| v.as_str()).unwrap_or("");
                                                            if name.is_empty() {
                                                                return None;
                                                            }
                                                            Some(json!({
                                                                "id": id,
                                                                "name": name,
                                                                "icon": props.get("icon").cloned().unwrap_or(Value::Null)
                                                            }))
                                                        })
                                                        .collect()
                                                })
                                                .unwrap_or_default();

                                            let slim_dms: Vec<Value> = data
                                                .get("private_channels")
                                                .and_then(|c| c.as_array())
                                                .map(|arr| {
                                                    arr.iter()
                                                        .take(100)
                                                        .filter_map(|c| {
                                                            let id = c.get("id")?.as_str()?;
                                                            let recipients: Vec<Value> = c
                                                                .get("recipients")
                                                                .and_then(|r| r.as_array())
                                                                .map(|ra| {
                                                                    ra.iter()
                                                                        .take(10)
                                                                        .map(|u| json!({
                                                                            "id": u.get("id"),
                                                                            "username": u.get("username"),
                                                                            "global_name": u.get("global_name"),
                                                                            "avatar": u.get("avatar"),
                                                                            "discriminator": u.get("discriminator")
                                                                        }))
                                                                        .collect()
                                                                })
                                                                .unwrap_or_default();
                                                            Some(json!({
                                                                "id": id,
                                                                "type": c.get("type").and_then(|v| v.as_u64()).unwrap_or(1),
                                                                "name": c.get("name").cloned().unwrap_or(Value::Null),
                                                                "icon": c.get("icon").cloned().unwrap_or(Value::Null),
                                                                "last_message_id": c.get("last_message_id").cloned().unwrap_or(Value::Null),
                                                                "recipients": recipients
                                                            }))
                                                        })
                                                        .collect()
                                                })
                                                .unwrap_or_default();

                                            let slim_ready = json!({
                                                "user": slim_user,
                                                "guilds": slim_guilds,
                                                "private_channels": slim_dms
                                            });
                                            let _ = app.emit("discord:ready", slim_ready);
                                            emit_status(&app, &state, "connected", None).await;
                                        }
                                        "RESUMED" => {
                                            backoff_secs = 1;
                                            emit_status(&app, &state, "connected", None).await;
                                        }
                                        "MESSAGE_CREATE" => {
                                            let _ = app.emit("discord:message_create", data);
                                        }
                                        "MESSAGE_UPDATE" => {
                                            let _ = app.emit("discord:message_update", data);
                                        }
                                        "MESSAGE_DELETE" => {
                                            let _ = app.emit("discord:message_delete", data);
                                        }
                                        "MESSAGE_REACTION_ADD" => {
                                            let _ = app.emit(
                                                "discord:reaction_update",
                                                json!({ "action": "add", "data": data }),
                                            );
                                        }
                                        "MESSAGE_REACTION_REMOVE" => {
                                            let _ = app.emit(
                                                "discord:reaction_update",
                                                json!({ "action": "remove", "data": data }),
                                            );
                                        }
                                        "TYPING_START" => {
                                            let slim_typing = json!({
                                                "channel_id": data.get("channel_id"),
                                                "user_id": data.get("user_id"),
                                                "member": {
                                                    "user": data.get("member").and_then(|m| m.get("user")).map(|u| json!({
                                                        "username": u.get("username"),
                                                        "global_name": u.get("global_name")
                                                    }))
                                                }
                                            });
                                            let _ = app.emit("discord:typing_start", slim_typing);
                                        }
                                        "PRESENCE_UPDATE" => {
                                            // Intentionally not flooding Android WebView with high-frequency presence events.
                                        }
                                        "GUILD_CREATE"
                                        | "CHANNEL_CREATE"
                                        | "CHANNEL_UPDATE"
                                        | "CHANNEL_DELETE" => {
                                            // Emit only event metadata, NEVER raw multi-MB GUILD_CREATE JSON.
                                            let _ = app.emit(
                                                "discord:guild_sync",
                                                json!({
                                                    "event": event_name,
                                                    "id": data.get("id")
                                                }),
                                            );
                                        }
                                        _ => {}
                                    }
                                }

                                _ => {}
                            }
                        }
                        Message::Ping(data) => {
                            if write.send(Message::Pong(data)).await.is_err() {
                                break;
                            }
                        }
                        Message::Close(frame) => {
                            let detail = match frame {
                                Some(f) => format!("Closed ({}): {}", f.code, f.reason),
                                None => "Connection closed by server".to_string(),
                            };
                            emit_status(&app, &state, "reconnecting", Some(detail)).await;
                            break;
                        }
                        _ => {}
                    }
                }
            }
        }

        if *shutdown_rx.borrow() {
            emit_status(&app, &state, "disconnected", None).await;
            return;
        }

        let delay = should_delay_before_reconnect.unwrap_or_else(|| {
            let d = Duration::from_secs(backoff_secs);
            backoff_secs = (backoff_secs * 2).min(30);
            d
        });

        tokio::select! {
            _ = tokio::time::sleep(delay) => {}
            _ = shutdown_rx.changed() => {
                if *shutdown_rx.borrow() {
                    emit_status(&app, &state, "disconnected", None).await;
                    return;
                }
            }
        }
    }
}
