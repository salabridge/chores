use tauri::{App, WebviewUrl, WebviewWindowBuilder};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Also swaps in a `window.Notification` that shows native notifications.
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            let window = WebviewWindowBuilder::new(app, "main", app_url(app));
            #[cfg(desktop)]
            let window = window.title("ChoreLoop").inner_size(402.0, 874.0);
            window.build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running the ChoreLoop app");
}

/// `devUrl` in dev, `frontendDist` (the deployed site) otherwise.
///
/// On mobile, Tauri proxies a localhost `devUrl` through its own protocol, and
/// Android can't pass request bodies through that, so every form post (sign-in
/// included) fails with a 400. `CustomProtocol` URLs are loaded as they are,
/// which skips the proxy.
fn app_url(app: &App) -> WebviewUrl {
    match &app.config().build.dev_url {
        Some(url) if tauri::is_dev() => WebviewUrl::CustomProtocol(url.clone()),
        _ => WebviewUrl::default(),
    }
}
