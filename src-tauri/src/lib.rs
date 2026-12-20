pub mod commands;
pub mod discord;
pub mod error;
pub mod models;
pub mod state;

use state::AppState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Rustls 0.23 requires an explicit process-level crypto provider before any wss:// connection.
    let _ = rustls::crypto::ring::default_provider().install_default();

    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::default().build())
        .manage(AppState::new())
        .invoke_handler(tauri::generate_handler![
            commands::auth::login_with_token,
            commands::auth::login_with_credentials,
            commands::auth::submit_mfa,
            commands::auth::restore_session,
            commands::auth::logout,
            commands::auth::reconnect_gateway,
            commands::guilds::fetch_guilds,
            commands::guilds::fetch_channels,
            commands::guilds::fetch_dm_channels,
            commands::guilds::fetch_pins,
            commands::messages::fetch_messages,
            commands::messages::send_message,
            commands::messages::edit_message,
            commands::messages::delete_message,
            commands::messages::add_reaction,
            commands::messages::remove_reaction,
            commands::messages::trigger_typing,
            commands::settings::save_preferences,
            commands::settings::load_preferences,
        ])
        .run(tauri::generate_context!())
        .expect("error while running VeloCord");
}
