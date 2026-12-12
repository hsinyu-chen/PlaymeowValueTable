#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs::{File, OpenOptions};
use std::io::{BufRead, BufReader, Read, Write};
use std::sync::mpsc;
use std::thread;
use std::time::Duration;

// Must match PipeServer.Prefix in the mod and PIPE_PREFIX in mcp/src/pipe.ts.
const PIPE_PREFIX: &str = "PlaymeowValueTable-";
const PIPE_DIR: &str = r"\\.\pipe\";
const MAX_RESPONSE: u64 = 64 * 1024 * 1024;
const TIMEOUT: Duration = Duration::from_secs(10);
const ERROR_PIPE_BUSY: i32 = 231;
const BUSY_RETRIES: u32 = 40;
const BUSY_WAIT: Duration = Duration::from_millis(50);

/// Running games, as the pipe-name suffix "<ProcessName>-<pid>".
#[tauri::command]
fn list_games() -> Vec<String> {
    let Ok(dir) = std::fs::read_dir(PIPE_DIR) else { return Vec::new() };
    dir.filter_map(|e| e.ok()?.file_name().into_string().ok()?.strip_prefix(PIPE_PREFIX).map(str::to_owned))
        .collect()
}

/// Sends one request line to a game and returns its one-line reply, uninterpreted.
// The wait runs on the blocking pool: a sync command would freeze the UI thread, and waiting inside
// an async task would pin a runtime worker that other IPC replies need.
#[tauri::command]
async fn call_game(game: String, request: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || call_blocking(game, request))
        .await
        .map_err(|e| e.to_string())?
}

fn call_blocking(game: String, request: String) -> Result<String, String> {
    if game.contains(['\\', '/']) || request.contains('\n') {
        return Err("bad-request".into());
    }
    let path = format!("{PIPE_DIR}{PIPE_PREFIX}{game}");
    let (tx, rx) = mpsc::channel();
    thread::spawn(move || {
        let _ = tx.send(exchange(&path, &request));
    });
    rx.recv_timeout(TIMEOUT).unwrap_or_else(|_| Err("timeout".into()))
}

fn exchange(path: &str, request: &str) -> Result<String, String> {
    let mut pipe = open(path)?;
    pipe.write_all(format!("{request}\n").as_bytes()).map_err(|e| e.to_string())?;
    let mut line = String::new();
    BufReader::new(pipe.take(MAX_RESPONSE)).read_line(&mut line).map_err(|e| e.to_string())?;
    if line.ends_with('\n') { Ok(line) } else { Err("incomplete-response".into()) }
}

fn open(path: &str) -> Result<File, String> {
    for _ in 0..BUSY_RETRIES {
        match OpenOptions::new().read(true).write(true).open(path) {
            Err(e) if e.raw_os_error() == Some(ERROR_PIPE_BUSY) => thread::sleep(BUSY_WAIT),
            other => return other.map_err(|e| e.to_string()),
        }
    }
    Err("game-busy".into())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![list_games, call_game])
        .run(tauri::generate_context!())
        .expect("failed to start");
}
