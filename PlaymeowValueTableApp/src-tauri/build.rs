fn main() {
    // The embedded assets are only re-read when the crate recompiles; tauri-build does not watch new files in the dist.
    println!("cargo:rerun-if-changed=../dist");
    tauri_build::build()
}
