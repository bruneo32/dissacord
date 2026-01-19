#![allow(unused_parens)]

//! This file is the entrypoint of the application in application environments (Android)

/* Import main.rs */
mod commands;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default();

    /* Register mobile plugins */
    let app = app.setup(|_app| {
        #[cfg(mobile)]
        _app.handle().plugin(tauri_plugin_app_events::init())?;
        Ok(())
    });

    let app = commands::register_plugins(app);
    let app = commands::register_commands(app);

    /* Setup the logger for android (logcat) */
    let app = app.setup(|app| {
        if cfg!(debug_assertions) {
            app.handle().plugin(
                tauri_plugin_log::Builder::default()
                    .level(log::LevelFilter::Info)
                    .build(),
            )?;
        }
        Ok(())
    });

    /* Run the application */
    app.run(tauri::generate_context!())
        .expect("error while running tauri application");
}
