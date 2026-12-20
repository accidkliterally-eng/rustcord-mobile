use std::sync::Arc;
use tokio::sync::{watch, RwLock};

#[derive(Debug)]
pub struct StateInner {
    pub token: Option<String>,
    pub token_type: String,
    pub gateway_shutdown: Option<watch::Sender<bool>>,
    pub gateway_status: String,
    pub gateway_ping_ms: Option<u64>,
}

impl Default for StateInner {
    fn default() -> Self {
        Self {
            token: None,
            token_type: "user".to_string(),
            gateway_shutdown: None,
            gateway_status: "disconnected".to_string(),
            gateway_ping_ms: None,
        }
    }
}

#[derive(Clone)]
pub struct AppState {
    pub inner: Arc<RwLock<StateInner>>,
    pub http: reqwest::Client,
}

impl AppState {
    pub fn new() -> Self {
        let http = reqwest::Client::builder()
            .user_agent("VeloCord/0.1.0 (Android; Tauri v2)")
            .timeout(std::time::Duration::from_secs(20))
            .build()
            .expect("failed to build reqwest client");

        Self {
            inner: Arc::new(RwLock::new(StateInner::default())),
            http,
        }
    }

    pub async fn set_credentials(&self, token: String, token_type: String) {
        let mut inner = self.inner.write().await;
        inner.token = Some(token);
        inner.token_type = token_type;
    }

    pub async fn get_auth_header(&self) -> Option<String> {
        let inner = self.inner.read().await;
        inner.token.as_ref().map(|token| {
            if inner.token_type == "bot" {
                if token.starts_with("Bot ") {
                    token.clone()
                } else {
                    format!("Bot {}", token)
                }
            } else {
                token.clone()
            }
        })
    }

    pub async fn get_token_and_type(&self) -> Option<(String, String)> {
        let inner = self.inner.read().await;
        inner
            .token
            .as_ref()
            .map(|t| (t.clone(), inner.token_type.clone()))
    }

    pub async fn set_gateway_status(&self, status: &str) {
        let mut inner = self.inner.write().await;
        inner.gateway_status = status.to_string();
    }

    pub async fn set_gateway_ping(&self, ping_ms: Option<u64>) {
        let mut inner = self.inner.write().await;
        inner.gateway_ping_ms = ping_ms;
    }

    pub async fn stop_gateway(&self) {
        let mut inner = self.inner.write().await;
        if let Some(tx) = inner.gateway_shutdown.take() {
            let _ = tx.send(true);
        }
        inner.gateway_status = "disconnected".to_string();
        inner.gateway_ping_ms = None;
    }

    pub async fn replace_gateway_shutdown(&self, tx: watch::Sender<bool>) {
        let mut inner = self.inner.write().await;
        if let Some(prev) = inner.gateway_shutdown.replace(tx) {
            let _ = prev.send(true);
        }
    }

    pub async fn clear_session(&self) {
        let mut inner = self.inner.write().await;
        if let Some(tx) = inner.gateway_shutdown.take() {
            let _ = tx.send(true);
        }
        inner.token = None;
        inner.token_type = "user".to_string();
        inner.gateway_status = "disconnected".to_string();
        inner.gateway_ping_ms = None;
    }
}

impl Default for AppState {
    fn default() -> Self {
        Self::new()
    }
}
