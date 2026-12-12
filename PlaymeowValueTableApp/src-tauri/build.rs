fn main() {
    // The embedded assets are only re-read when the crate recompiles; tauri-build does not watch new files in the dist.
    println!("cargo:rerun-if-changed=../dist");
    // tauri.conf.json takes its version from package.json, which tauri-build does not watch either.
    println!("cargo:rerun-if-changed=../package.json");
    tauri_build::build()
}
