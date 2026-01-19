#![allow(unused_parens)]
/* This config is only executed for Windows builds, it will be ignored on other platforms */
#![cfg_attr(
    all(not(debug_assertions), target_os = "windows"),
    windows_subsystem = "windows"
)]

//! This file is the entrypoint of the application in Desktop environments (Linux, Windows)

mod commands;

fn main() {
    println!("Hello, world!");
    let app = tauri::Builder::default();

    let app = commands::register_plugins(app);
    let app = commands::register_commands(app);

    app.run(tauri::generate_context!())
        .expect("error while running tauri application");
}
