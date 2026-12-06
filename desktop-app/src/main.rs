#![cfg_attr(all(windows, not(debug_assertions)), windows_subsystem = "windows")]

#[cfg(not(windows))]
compile_error!("Alif Meem Desktop requires Windows.");

#[cfg(windows)]
mod api;
#[cfg(windows)]
mod desktop;
#[cfg(windows)]
mod model;

#[cfg(windows)]
fn main() {
    if let Err(error) = desktop::run() {
        desktop::startup_error(&error);
    }
}
