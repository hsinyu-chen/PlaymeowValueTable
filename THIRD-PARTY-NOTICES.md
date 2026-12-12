# Third-party notices

PlaymeowValueTable is MIT-licensed (see [LICENSE](https://github.com/hsinyu-chen/PlaymeowValueTable/blob/master/LICENSE)). Its release files contain the third-party components listed here.

## How this list was made

- **Mod**: the NuGet packages the build copies next to the plugin dll. Only `DynamicExpresso.Core` is copied; its license comes from the package's nuspec (`MIT`) and the upstream `LICENSE` at the commit the nuspec names.
- **Desktop app**: the Rust crates come from `cargo metadata --filter-platform x86_64-pc-windows-msvc`, following normal dependencies (not build or dev dependencies) from the app crate and skipping proc-macro crates, which run only at compile time. Cargo unifies features across the graph, so the list may name a few crates the linker drops; it errs on the side of listing. The license is each crate's declared `license`; copyright lines come from the crate's own license files, or its declared authors when those have none. The Rust standard library and Microsoft's WebView2 loader are linked in statically and listed separately.
- **Web UI (embedded in the app) and MCP server**: the npm packages whose files esbuild put into the bundle, read from the build metafiles (`ng build --stats-json`, `esbuild --metafile`), with the license from each package's `package.json` and copyright lines from its license files.
- **Which texts are reproduced**: MIT, BSD-3-Clause, Apache-2.0, Unicode-3.0 and the WebView2 SDK license all require their notice to accompany binary copies, so their full texts are below; the MIT and Apache-2.0 texts are given once, and the tables carry each component's copyright lines. MPL-2.0 requires telling recipients where the source is: see [MPL-2.0 components](#mpl-20-components). Unlicense, CC0-1.0, MIT-0, 0BSD and Zlib require no notice in a binary; components offering one of them are still listed.

## Mod (`BepInEx\plugins\PlaymeowValueTable\`)

### DynamicExpresso.Core 2.19.6

[DynamicExpresso](https://github.com/dynamicexpresso/DynamicExpresso) by Davide Icardi, MIT. Shipped unmodified as `DynamicExpresso.Core.dll`.

```text
MIT License

Copyright (c) 2018 Davide Icardi

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### BepInEx

BepInEx 6 (LGPL-2.1) loads the mod. The mod-only zip does not contain it. The `with-BepInEx` package contains the official, unmodified BepInEx 6.0.0-be.793 IL2CPP win-x64 build; its components, their licenses and their sources are listed in [licenses/bepinex/NOTICE.md](https://github.com/hsinyu-chen/PlaymeowValueTable/blob/master/licenses/bepinex/NOTICE.md), which that package carries as `licenses\bepinex\` in the game folder.

## Desktop app (`PlaymeowValueTable-<version>-app-win-x64.exe`)

The app uses the Microsoft Edge WebView2 Runtime installed on Windows; it does not contain it.

### Statically linked

| Component | Version | License | Copyright |
|---|---|---|---|
| [Rust standard library](https://github.com/rust-lang/rust/tree/1.96.0/library) | 1.96.0 | MIT OR Apache-2.0 | The Rust Project contributors |
| Microsoft WebView2 loader (`WebView2LoaderStatic.lib` from [Microsoft.Web.WebView2](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3800.47), via the `webview2-com-sys` crate) | 1.0.3800.47 | WebView2 SDK license (BSD-style, [text below](#microsoft-webview2-sdk-license)) | Copyright (C) Microsoft Corporation |

### Web UI

| Component | Version | License | Copyright |
|---|---|---|---|
| [@angular/common](https://www.npmjs.com/package/@angular/common/v/22.3.3) | 22.3.3 | MIT | Copyright (c) 2010-2026 Google LLC. https://angular.dev/license |
| [@angular/core](https://www.npmjs.com/package/@angular/core/v/22.3.3) | 22.3.3 | MIT | Copyright (c) 2010-2026 Google LLC. https://angular.dev/license |
| [@angular/localize](https://www.npmjs.com/package/@angular/localize/v/22.3.3) | 22.3.3 | MIT | Copyright (c) 2010-2026 Google LLC. https://angular.dev/license |
| [@angular/platform-browser](https://www.npmjs.com/package/@angular/platform-browser/v/22.3.3) | 22.3.3 | MIT | Copyright (c) 2010-2026 Google LLC. https://angular.dev/license |
| [@tauri-apps/api](https://www.npmjs.com/package/@tauri-apps/api/v/2.13.0) | 2.13.0 | Apache-2.0 OR MIT | Copyright (c) 2017 - Present Tauri Apps Contributors |
| [rxjs](https://www.npmjs.com/package/rxjs/v/7.8.2) | 7.8.2 | Apache-2.0 | Copyright (c) 2015-2018 Google, Inc., Netflix, Inc., Microsoft Corp. and contributors |
| [tslib](https://www.npmjs.com/package/tslib/v/2.9.1) | 2.9.1 | 0BSD | Copyright (c) Microsoft Corporation. |

### Rust crates

179 crates. Declared licenses:

| Declared license | Crates |
|---|---|
| MIT OR Apache-2.0 | 90 |
| MIT | 24 |
| Apache-2.0 OR MIT | 19 |
| Unicode-3.0 | 15 |
| Unlicense OR MIT | 11 |
| MPL-2.0 | 4 |
| BSD-3-Clause | 2 |
| MIT/Apache-2.0 | 2 |
| Unlicense/MIT | 2 |
| BSD-3-Clause AND MIT | 1 |
| BSD-3-Clause/MIT | 1 |
| Apache-2.0 AND MIT | 1 |
| CC0-1.0 OR MIT-0 OR Apache-2.0 | 1 |
| Apache-2.0 / MIT | 1 |
| Zlib | 1 |
| MIT OR Apache-2.0 OR Zlib | 1 |
| Apache-2.0 | 1 |
| Zlib OR Apache-2.0 OR MIT | 1 |
| (MIT OR Apache-2.0) AND Unicode-3.0 | 1 |

| Component | Version | License | Copyright |
|---|---|---|---|
| [aho-corasick](https://crates.io/crates/aho-corasick/1.1.5) | 1.1.5 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| [alloc-no-stdlib](https://crates.io/crates/alloc-no-stdlib/3.0.0) | 3.0.0 | BSD-3-Clause | Copyright (c) 2016 Dropbox, Inc. |
| [alloc-stdlib](https://crates.io/crates/alloc-stdlib/0.3.0) | 0.3.0 | BSD-3-Clause | Authors: Daniel Reiter Horn |
| [anyhow](https://crates.io/crates/anyhow/1.0.105) | 1.0.105 | MIT OR Apache-2.0 | Authors: David Tolnay |
| [base64](https://crates.io/crates/base64/0.23.1) | 0.23.1 | MIT OR Apache-2.0 | Copyright (c) 2025 Alice Maz, Marshall Pierce |
| [bit-set](https://crates.io/crates/bit-set/0.11.1) | 0.11.1 | Apache-2.0 OR MIT | Copyright (c) 2023 The Rust Project Developers |
| [bit-vec](https://crates.io/crates/bit-vec/0.10.2) | 0.10.2 | Apache-2.0 OR MIT | Copyright (c) 2023 The Rust Project Developers |
| [bitflags](https://crates.io/crates/bitflags/2.13.2) | 2.13.2 | MIT OR Apache-2.0 | Copyright (c) 2014 The Rust Project Developers |
| [brotli](https://crates.io/crates/brotli/9.1.5) | 9.1.5 | BSD-3-Clause AND MIT | Copyright (c) 2016 Dropbox, Inc.<br>Copyright (c) 2009, 2010, 2013-2016 by the Brotli Authors. |
| [brotli-decompressor](https://crates.io/crates/brotli-decompressor/6.4.2) | 6.4.2 | BSD-3-Clause/MIT | Copyright (c) 2016 Dropbox, Inc. |
| [bs58](https://crates.io/crates/bs58/0.5.1) | 0.5.1 | MIT/Apache-2.0 | Copyright (c) 2016 The roaring-rs developers. |
| [bytes](https://crates.io/crates/bytes/1.12.2) | 1.12.2 | MIT | Copyright (c) 2018 Carl Lerche |
| [camino](https://crates.io/crates/camino/1.2.6) | 1.2.6 | MIT OR Apache-2.0 | Authors: Without Boats, Ashley Williams, Steve Klabnik, Rain |
| [cargo_metadata](https://crates.io/crates/cargo_metadata/0.23.1) | 0.23.1 | MIT | Authors: Oliver Schneider |
| [cargo-platform](https://crates.io/crates/cargo-platform/0.3.3) | 0.3.3 | MIT OR Apache-2.0 | (no copyright line in the package) |
| [cfb](https://crates.io/crates/cfb/0.14.0) | 0.14.0 | MIT | Copyright (c) 2017 Matthew D. Steele |
| [cfg-if](https://crates.io/crates/cfg-if/1.0.5) | 1.0.5 | MIT OR Apache-2.0 | Copyright (c) 2014 Alex Crichton |
| [chrono](https://crates.io/crates/chrono/0.4.46) | 0.4.46 | MIT OR Apache-2.0 | Copyright (c) 2014, Kang Seonghoon. |
| [cookie](https://crates.io/crates/cookie/0.18.4) | 0.18.4 | MIT OR Apache-2.0 | Copyright 2017 Sergio Benitez<br>Copyright 2014 Alex Chricton<br>Copyright (c) 2017 Sergio Benitez<br>Copyright (c) 2014 Alex Crichton |
| [crossbeam-channel](https://crates.io/crates/crossbeam-channel/0.5.17) | 0.5.17 | MIT OR Apache-2.0 | Copyright (c) 2019 The Crossbeam Project Developers<br>Copyright (c) 2009 The Go Authors. All rights reserved. |
| [crossbeam-utils](https://crates.io/crates/crossbeam-utils/0.8.23) | 0.8.23 | MIT OR Apache-2.0 | Copyright (c) 2019 The Crossbeam Project Developers |
| [cssparser](https://crates.io/crates/cssparser/0.38.0) | 0.38.0 | MPL-2.0 | Authors: Simon Sapin |
| [ctor](https://crates.io/crates/ctor/1.0.14) | 1.0.14 | Apache-2.0 OR MIT | Authors: Matt Mastracci |
| [deranged](https://crates.io/crates/deranged/0.5.9) | 0.5.9 | MIT OR Apache-2.0 | Copyright 2024 Jacob Pratt et al.<br>Copyright (c) 2024 Jacob Pratt et al. |
| [derive_more](https://crates.io/crates/derive_more/2.1.1) | 2.1.1 | MIT | Copyright (c) 2016 Jelte Fennema |
| [dirs](https://crates.io/crates/dirs/7.0.0) | 7.0.0 | MIT OR Apache-2.0 | Copyright (c) 2018-2019 dirs-rs contributors |
| [dirs-sys](https://crates.io/crates/dirs-sys/0.5.0) | 0.5.0 | MIT OR Apache-2.0 | Copyright (c) 2018-2019 dirs-rs contributors |
| [dom_query](https://crates.io/crates/dom_query/0.30.0) | 0.30.0 | MIT | Copyright (c) 2023 Mykola Humanov |
| [dpi](https://crates.io/crates/dpi/0.1.2) | 0.1.2 | Apache-2.0 AND MIT | Copyright (c) 2018 Jorge Aparicio<br>Copyright © 2005-2020 Rich Felker, et al.<br>Copyright © 1993,2004 Sun Microsystems or<br>Copyright © 2003-2011 David Schultz or<br>Copyright © 2003-2009 Steven G. Kargl or<br>Copyright © 2003-2009 Bruce D. Evans or<br>Copyright © 2008 Stephen L. Moshier or<br>Copyright © 2017-2018 Arm Limited |
| [dtoa](https://crates.io/crates/dtoa/1.0.11) | 1.0.11 | MIT OR Apache-2.0 | Authors: David Tolnay |
| [dtoa-short](https://crates.io/crates/dtoa-short/0.3.5) | 0.3.5 | MPL-2.0 | Authors: Xidorn Quan |
| [dunce](https://crates.io/crates/dunce/1.0.5) | 1.0.5 | CC0-1.0 OR MIT-0 OR Apache-2.0 | Authors: Kornel |
| [dyn-clone](https://crates.io/crates/dyn-clone/1.0.20) | 1.0.20 | MIT OR Apache-2.0 | Authors: David Tolnay |
| [equivalent](https://crates.io/crates/equivalent/1.0.3) | 1.0.3 | Apache-2.0 OR MIT | Copyright (c) 2016--2023 |
| [erased-serde](https://crates.io/crates/erased-serde/0.4.11) | 0.4.11 | MIT OR Apache-2.0 | Authors: David Tolnay |
| [fnv](https://crates.io/crates/fnv/1.0.7) | 1.0.7 | Apache-2.0 / MIT | Copyright (c) 2017 Contributors |
| [foldhash](https://crates.io/crates/foldhash/0.2.0) | 0.2.0 | Zlib | Copyright (c) 2024 Orson Peters |
| [form_urlencoded](https://crates.io/crates/form_urlencoded/1.2.3) | 1.2.3 | MIT OR Apache-2.0 | Copyright (c) 2013-2016 The rust-url developers |
| [getrandom](https://crates.io/crates/getrandom/0.3.4) | 0.3.4 | MIT OR Apache-2.0 | Copyright (c) 2018-2025 The rust-random Project Developers<br>Copyright (c) 2014 The Rust Project Developers |
| [getrandom](https://crates.io/crates/getrandom/0.4.4) | 0.4.4 | MIT OR Apache-2.0 | Copyright (c) 2018-2026 The rust-random Project Developers<br>Copyright (c) 2014 The Rust Project Developers |
| [glob](https://crates.io/crates/glob/0.3.4) | 0.3.4 | MIT OR Apache-2.0 | Copyright (c) 2014 The Rust Project Developers |
| [hashbrown](https://crates.io/crates/hashbrown/0.12.3) | 0.12.3 | MIT OR Apache-2.0 | Copyright (c) 2016 Amanieu d'Antras |
| [hashbrown](https://crates.io/crates/hashbrown/0.17.2) | 0.17.2 | MIT OR Apache-2.0 | Copyright (c) 2016 Amanieu d'Antras |
| [heck](https://crates.io/crates/heck/0.5.0) | 0.5.0 | MIT OR Apache-2.0 | Copyright (c) 2015 The Rust Project Developers |
| [hex](https://crates.io/crates/hex/0.4.3) | 0.4.3 | MIT OR Apache-2.0 | Copyright (c) 2013-2014 The Rust Project Developers.<br>Copyright (c) 2015-2020 The rust-hex Developers |
| [html5ever](https://crates.io/crates/html5ever/0.40.1) | 0.40.1 | MIT OR Apache-2.0 | Copyright (c) 2014 The html5ever Project Developers |
| [http](https://crates.io/crates/http/1.6.0) | 1.6.0 | MIT OR Apache-2.0 | Copyright 2017 http-rs authors<br>Copyright (c) 2017 http-rs authors |
| [icu_collections](https://crates.io/crates/icu_collections/2.4.0) | 2.4.0 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| [icu_locale_core](https://crates.io/crates/icu_locale_core/2.4.0) | 2.4.0 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| [icu_normalizer](https://crates.io/crates/icu_normalizer/2.4.0) | 2.4.0 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| [icu_normalizer_data](https://crates.io/crates/icu_normalizer_data/2.4.0) | 2.4.0 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| [icu_properties](https://crates.io/crates/icu_properties/2.4.0) | 2.4.0 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| [icu_properties_data](https://crates.io/crates/icu_properties_data/2.4.0) | 2.4.0 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| [icu_provider](https://crates.io/crates/icu_provider/2.4.0) | 2.4.0 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| [idna](https://crates.io/crates/idna/1.1.0) | 1.1.0 | MIT OR Apache-2.0 | Copyright (c) 2013-2025 The rust-url developers |
| [idna_adapter](https://crates.io/crates/idna_adapter/1.2.2) | 1.2.2 | Apache-2.0 OR MIT | Copyright (c) The rust-url developers |
| [indexmap](https://crates.io/crates/indexmap/1.9.3) | 1.9.3 | Apache-2.0 OR MIT | Copyright (c) 2016--2017 |
| [indexmap](https://crates.io/crates/indexmap/2.15.0) | 2.15.0 | Apache-2.0 OR MIT | Copyright (c) 2016--2017 |
| [infer](https://crates.io/crates/infer/0.22.0) | 0.22.0 | MIT | Copyright (c) 2019 Bojan |
| [itoa](https://crates.io/crates/itoa/1.0.19) | 1.0.19 | MIT OR Apache-2.0 | Authors: David Tolnay |
| [jiff](https://crates.io/crates/jiff/0.2.46) | 0.2.46 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| [jiff](https://crates.io/crates/jiff/1.1.1) | 1.1.1 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| [jiff-core](https://crates.io/crates/jiff-core/0.1.8) | 0.1.8 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| [jiff-core](https://crates.io/crates/jiff-core/1.1.1) | 1.1.1 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| [jiff-tzdb](https://crates.io/crates/jiff-tzdb/0.1.10) | 0.1.10 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| [jiff-tzdb](https://crates.io/crates/jiff-tzdb/1.0.0) | 1.0.0 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| [jiff-tzdb-platform](https://crates.io/crates/jiff-tzdb-platform/0.1.3) | 0.1.3 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| [jiff-tzdb-platform](https://crates.io/crates/jiff-tzdb-platform/1.0.0) | 1.0.0 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| [json-patch](https://crates.io/crates/json-patch/5.0.0) | 5.0.0 | MIT/Apache-2.0 | Copyright (c) 2017 Ivan Dubrov |
| [jsonptr](https://crates.io/crates/jsonptr/0.8.2) | 0.8.2 | MIT OR Apache-2.0 | Copyright 2024 Chance Dinkins<br>Copyright (c) 2022 Chance Dinkins |
| [keyboard-types](https://crates.io/crates/keyboard-types/0.8.3) | 0.8.3 | MIT OR Apache-2.0 | Copyright (c) 2017 Pyfisch |
| [libc](https://crates.io/crates/libc/0.2.191) | 0.2.191 | MIT OR Apache-2.0 | Copyright (c) The Rust Project Developers |
| [litemap](https://crates.io/crates/litemap/0.8.3) | 0.8.3 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| [lock_api](https://crates.io/crates/lock_api/0.4.14) | 0.4.14 | MIT OR Apache-2.0 | Copyright (c) 2016 The Rust Project Developers |
| [log](https://crates.io/crates/log/0.4.35) | 0.4.35 | MIT OR Apache-2.0 | Copyright (c) 2014 The Rust Project Developers |
| [markup5ever](https://crates.io/crates/markup5ever/0.40.0) | 0.40.0 | MIT OR Apache-2.0 | Copyright (c) 2014 The html5ever Project Developers |
| [memchr](https://crates.io/crates/memchr/2.8.4) | 2.8.4 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| [mime](https://crates.io/crates/mime/0.3.18) | 0.3.18 | MIT OR Apache-2.0 | Copyright (c) 2014 Sean McArthur |
| [mio](https://crates.io/crates/mio/1.2.6) | 1.2.6 | MIT | Copyright (c) 2014 Carl Lerche and other MIO contributors |
| [muda](https://crates.io/crates/muda/0.22.2) | 0.22.2 | Apache-2.0 OR MIT | Copyright (c) 2022-2022 Tauri Programme within The Commons Conservancy |
| [new_debug_unreachable](https://crates.io/crates/new_debug_unreachable/1.0.6) | 1.0.6 | MIT | Copyright (c) 2015 Jonathan Reem |
| [num-conv](https://crates.io/crates/num-conv/0.2.2) | 0.2.2 | MIT OR Apache-2.0 | Copyright (c) Jacob Pratt |
| [num-traits](https://crates.io/crates/num-traits/0.2.19) | 0.2.19 | MIT OR Apache-2.0 | Copyright (c) 2014 The Rust Project Developers |
| [option-ext](https://crates.io/crates/option-ext/0.2.0) | 0.2.0 | MPL-2.0 | Authors: Simon Ochsenreither |
| [parking_lot](https://crates.io/crates/parking_lot/0.12.5) | 0.12.5 | MIT OR Apache-2.0 | Copyright (c) 2016 The Rust Project Developers |
| [parking_lot_core](https://crates.io/crates/parking_lot_core/0.9.12) | 0.9.12 | MIT OR Apache-2.0 | Copyright (c) 2016 The Rust Project Developers |
| [percent-encoding](https://crates.io/crates/percent-encoding/2.3.2) | 2.3.2 | MIT OR Apache-2.0 | Copyright (c) 2013-2025 The rust-url developers |
| [phf](https://crates.io/crates/phf/0.14.0) | 0.14.0 | MIT | Copyright (c) 2014-2022 Steven Fackler, Yuki Okushi |
| [phf_shared](https://crates.io/crates/phf_shared/0.14.0) | 0.14.0 | MIT | Copyright (c) 2014-2022 Steven Fackler, Yuki Okushi |
| [pin-project-lite](https://crates.io/crates/pin-project-lite/0.2.19) | 0.2.19 | Apache-2.0 OR MIT | (no copyright line in the package) |
| [plist](https://crates.io/crates/plist/1.10.5) | 1.10.5 | MIT | Copyright (c) 2015 Edward Barnard |
| [potential_utf](https://crates.io/crates/potential_utf/0.1.6) | 0.1.6 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| [powerfmt](https://crates.io/crates/powerfmt/0.2.1) | 0.2.1 | MIT OR Apache-2.0 | Copyright 2023 Jacob Pratt et al.<br>Copyright (c) 2023 Jacob Pratt et al. |
| [precomputed-hash](https://crates.io/crates/precomputed-hash/0.1.1) | 0.1.1 | MIT | Copyright (c) 2017 Emilio Cobos Álvarez |
| [proc-macro2](https://crates.io/crates/proc-macro2/1.0.107) | 1.0.107 | MIT OR Apache-2.0 | Authors: David Tolnay, Alex Crichton |
| [quick-xml](https://crates.io/crates/quick-xml/0.42.0) | 0.42.0 | MIT | Copyright (c) 2016 Johann Tuffe |
| [quote](https://crates.io/crates/quote/1.0.47) | 1.0.47 | MIT OR Apache-2.0 | Authors: David Tolnay |
| [raw-window-handle](https://crates.io/crates/raw-window-handle/0.6.2) | 0.6.2 | MIT OR Apache-2.0 OR Zlib | Copyright (c) 2019 Osspial<br>Copyright (c) 2020 Osspial |
| [ref-cast](https://crates.io/crates/ref-cast/1.0.27) | 1.0.27 | MIT OR Apache-2.0 | Authors: David Tolnay |
| [regex](https://crates.io/crates/regex/1.13.2) | 1.13.2 | MIT OR Apache-2.0 | Copyright (c) 2014 The Rust Project Developers |
| [regex-automata](https://crates.io/crates/regex-automata/0.4.19) | 0.4.19 | MIT OR Apache-2.0 | Copyright (c) 2014 The Rust Project Developers |
| [regex-syntax](https://crates.io/crates/regex-syntax/0.8.12) | 0.8.12 | MIT OR Apache-2.0 | Copyright (c) 2014 The Rust Project Developers |
| [rustc-hash](https://crates.io/crates/rustc-hash/2.1.4) | 2.1.4 | Apache-2.0 OR MIT | Authors: The Rust Project Developers |
| [same-file](https://crates.io/crates/same-file/1.0.6) | 1.0.6 | Unlicense/MIT | Copyright (c) 2017 Andrew Gallant |
| [schemars](https://crates.io/crates/schemars/0.8.22) | 0.8.22 | MIT | Copyright (c) 2019 Graham Esau |
| [schemars](https://crates.io/crates/schemars/0.9.0) | 0.9.0 | MIT | Copyright (c) 2019 Graham Esau |
| [schemars](https://crates.io/crates/schemars/1.2.3) | 1.2.3 | MIT | Copyright (c) 2019 Graham Esau |
| [scopeguard](https://crates.io/crates/scopeguard/1.2.0) | 1.2.0 | MIT OR Apache-2.0 | Copyright (c) 2016-2019 Ulrik Sverdrup "bluss" and scopeguard developers |
| [selectors](https://crates.io/crates/selectors/0.41.0) | 0.41.0 | MPL-2.0 | Authors: The Servo Project Developers |
| [semver](https://crates.io/crates/semver/1.0.28) | 1.0.28 | MIT OR Apache-2.0 | Authors: David Tolnay |
| [serde](https://crates.io/crates/serde/1.0.230) | 1.0.230 | MIT OR Apache-2.0 | Authors: Erick Tryzelaar, David Tolnay |
| [serde_core](https://crates.io/crates/serde_core/1.0.230) | 1.0.230 | MIT OR Apache-2.0 | Authors: Erick Tryzelaar, David Tolnay |
| [serde_json](https://crates.io/crates/serde_json/1.0.157) | 1.0.157 | MIT OR Apache-2.0 | (no copyright line in the package) |
| [serde_spanned](https://crates.io/crates/serde_spanned/1.1.3) | 1.1.3 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| [serde_with](https://crates.io/crates/serde_with/3.25.0) | 3.25.0 | MIT OR Apache-2.0 | Copyright (c) 2015 |
| [serde-untagged](https://crates.io/crates/serde-untagged/0.1.9) | 0.1.9 | MIT OR Apache-2.0 | Authors: David Tolnay |
| [serialize-to-javascript](https://crates.io/crates/serialize-to-javascript/0.1.2) | 0.1.2 | MIT OR Apache-2.0 | Copyright (c) 2021 Chip Reed |
| [servo_arc](https://crates.io/crates/servo_arc/0.5.0) | 0.5.0 | MIT OR Apache-2.0 | Authors: The Servo Project Developers |
| [siphasher](https://crates.io/crates/siphasher/1.0.5) | 1.0.5 | MIT OR Apache-2.0 | Copyright 2012-2016 The Rust Project Developers.<br>Copyright 2016-2026 Frank Denis. |
| [smallvec](https://crates.io/crates/smallvec/1.16.6) | 1.16.6 | MIT OR Apache-2.0 | Copyright (c) 2018 The Servo Project Developers |
| [socket2](https://crates.io/crates/socket2/0.6.7) | 0.6.7 | MIT OR Apache-2.0 | Copyright (c) 2014 Alex Crichton |
| [softbuffer](https://crates.io/crates/softbuffer/0.4.8) | 0.4.8 | MIT OR Apache-2.0 | Copyright 2022 Kirill Chibisov |
| [stable_deref_trait](https://crates.io/crates/stable_deref_trait/1.2.1) | 1.2.1 | MIT OR Apache-2.0 | Copyright (c) 2017 Robert Grosse |
| [string_cache](https://crates.io/crates/string_cache/0.11.0) | 0.11.0 | MIT OR Apache-2.0 | Copyright (c) 2012-2013 Mozilla Foundation |
| [tao](https://crates.io/crates/tao/0.38.0) | 0.38.0 | Apache-2.0 | Authors: Tauri Programme within The Commons Conservancy, The winit contributors |
| [tauri](https://crates.io/crates/tauri/2.13.0) | 2.13.0 | Apache-2.0 OR MIT | Copyright (c) 2017 - Present Tauri Apps Contributors |
| [tauri-runtime](https://crates.io/crates/tauri-runtime/2.13.0) | 2.13.0 | Apache-2.0 OR MIT | Copyright (c) 2017 - Present Tauri Apps Contributors |
| [tauri-runtime-wry](https://crates.io/crates/tauri-runtime-wry/2.13.0) | 2.13.0 | Apache-2.0 OR MIT | Copyright (c) 2017 - Present Tauri Apps Contributors |
| [tauri-utils](https://crates.io/crates/tauri-utils/2.11.0) | 2.11.0 | Apache-2.0 OR MIT | Copyright (c) 2017 - Present Tauri Apps Contributors |
| [tendril](https://crates.io/crates/tendril/0.5.1) | 0.5.1 | MIT OR Apache-2.0 | Copyright (c) 2015 Keegan McAllister |
| [thiserror](https://crates.io/crates/thiserror/2.0.21) | 2.0.21 | MIT OR Apache-2.0 | Authors: David Tolnay |
| [time](https://crates.io/crates/time/0.3.55) | 0.3.55 | MIT OR Apache-2.0 | Copyright (c) Jacob Pratt et al. |
| [time-core](https://crates.io/crates/time-core/0.1.9) | 0.1.9 | MIT OR Apache-2.0 | Copyright (c) Jacob Pratt et al. |
| [tinystr](https://crates.io/crates/tinystr/0.8.5) | 0.8.5 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| [tinyvec](https://crates.io/crates/tinyvec/1.13.3) | 1.13.3 | Zlib OR Apache-2.0 OR MIT | Copyright (c) 2019 Daniel "Lokathor" Gee. |
| [tokio](https://crates.io/crates/tokio/1.54.2) | 1.54.2 | MIT | Copyright (c) Tokio Contributors |
| [toml](https://crates.io/crates/toml/1.2.3+spec-1.1.0) | 1.2.3+spec-1.1.0 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| [toml_datetime](https://crates.io/crates/toml_datetime/1.1.3+spec-1.1.0) | 1.1.3+spec-1.1.0 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| [toml_parser](https://crates.io/crates/toml_parser/1.1.7+spec-1.1.0) | 1.1.7+spec-1.1.0 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| [toml_writer](https://crates.io/crates/toml_writer/1.2.0+spec-1.1.0) | 1.2.0+spec-1.1.0 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| [tracing](https://crates.io/crates/tracing/0.1.44) | 0.1.44 | MIT | Copyright (c) 2019 Tokio Contributors |
| [tracing-core](https://crates.io/crates/tracing-core/0.1.37) | 0.1.37 | MIT | Copyright (c) 2019 Tokio Contributors |
| [tray-icon](https://crates.io/crates/tray-icon/0.27.0) | 0.27.0 | MIT OR Apache-2.0 | Copyright (c) 2022-2022 Tauri Programme within The Commons Conservancy |
| [typeid](https://crates.io/crates/typeid/1.0.3) | 1.0.3 | MIT OR Apache-2.0 | Authors: David Tolnay |
| [unicode-ident](https://crates.io/crates/unicode-ident/1.0.27) | 1.0.27 | (MIT OR Apache-2.0) AND Unicode-3.0 | Copyright © 1991-2023 Unicode, Inc. |
| [unicode-segmentation](https://crates.io/crates/unicode-segmentation/1.14.0) | 1.14.0 | MIT OR Apache-2.0 | Copyright (c) 2015 The Rust Project Developers |
| [url](https://crates.io/crates/url/2.5.9) | 2.5.9 | MIT OR Apache-2.0 | Copyright (c) 2013-2025 The rust-url developers |
| [urlpattern](https://crates.io/crates/urlpattern/0.6.0) | 0.6.0 | MIT | Copyright (c) 2021 the Deno authors |
| [utf_types](https://crates.io/crates/utf_types/1.0.0) | 1.0.0 | Apache-2.0 OR MIT | Authors: Henri Sivonen |
| [utf8_iter](https://crates.io/crates/utf8_iter/1.1.0) | 1.1.0 | Apache-2.0 OR MIT | Authors: Henri Sivonen |
| [uuid](https://crates.io/crates/uuid/1.29.3) | 1.29.3 | Apache-2.0 OR MIT | Copyright (c) 2014 The Rust Project Developers<br>Copyright (c) 2018 Ashley Mannix, Christopher Armstrong, Dylan DPC, Hunar Roop Kahlon |
| [walkdir](https://crates.io/crates/walkdir/2.5.1) | 2.5.1 | Unlicense/MIT | Copyright (c) 2015 Andrew Gallant |
| [web_atoms](https://crates.io/crates/web_atoms/0.3.0) | 0.3.0 | MIT OR Apache-2.0 | Copyright (c) 2014 The html5ever Project Developers |
| [web-time](https://crates.io/crates/web-time/1.1.0) | 1.1.0 | MIT OR Apache-2.0 | Copyright 2023 dAxpeDDa<br>Copyright (c) 2023 dAxpeDDa |
| [webview2-com](https://crates.io/crates/webview2-com/0.39.1) | 0.39.1 | MIT | (no copyright line in the package) |
| [webview2-com-sys](https://crates.io/crates/webview2-com-sys/0.39.1) | 0.39.1 | MIT | (no copyright line in the package) |
| [winapi-util](https://crates.io/crates/winapi-util/0.1.11) | 0.1.11 | Unlicense OR MIT | Copyright (c) 2017 Andrew Gallant |
| [window-vibrancy](https://crates.io/crates/window-vibrancy/0.8.1) | 0.8.1 | Apache-2.0 OR MIT | Copyright (c) 2020-2022 Tauri Programme within The Commons Conservancy |
| [windows](https://crates.io/crates/windows/0.62.2) | 0.62.2 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| [windows-collections](https://crates.io/crates/windows-collections/0.3.2) | 0.3.2 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| [windows-core](https://crates.io/crates/windows-core/0.62.2) | 0.62.2 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| [windows-future](https://crates.io/crates/windows-future/0.3.2) | 0.3.2 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| [windows-link](https://crates.io/crates/windows-link/0.101.0) | 0.101.0 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| [windows-link](https://crates.io/crates/windows-link/0.2.1) | 0.2.1 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| [windows-numerics](https://crates.io/crates/windows-numerics/0.3.1) | 0.3.1 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| [windows-result](https://crates.io/crates/windows-result/0.4.1) | 0.4.1 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| [windows-strings](https://crates.io/crates/windows-strings/0.5.1) | 0.5.1 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| [windows-sys](https://crates.io/crates/windows-sys/0.101.0) | 0.101.0 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| [windows-sys](https://crates.io/crates/windows-sys/0.61.2) | 0.61.2 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| [windows-threading](https://crates.io/crates/windows-threading/0.2.1) | 0.2.1 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| [windows-version](https://crates.io/crates/windows-version/0.1.7) | 0.1.7 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| [winnow](https://crates.io/crates/winnow/1.0.5) | 1.0.5 | MIT | (no copyright line in the package) |
| [writeable](https://crates.io/crates/writeable/0.6.4) | 0.6.4 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| [wry](https://crates.io/crates/wry/0.58.2) | 0.58.2 | Apache-2.0 OR MIT | Copyright (c) 2020-2023 Ngo Iok Ui & Tauri Programme within The Commons Conservancy |
| [yoke](https://crates.io/crates/yoke/0.8.4) | 0.8.4 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| [zerofrom](https://crates.io/crates/zerofrom/0.1.8) | 0.1.8 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| [zerotrie](https://crates.io/crates/zerotrie/0.2.5) | 0.2.5 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| [zerovec](https://crates.io/crates/zerovec/0.11.9) | 0.11.9 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| [zmij](https://crates.io/crates/zmij/1.0.23) | 1.0.23 | MIT | Authors: David Tolnay |

### MPL-2.0 components

These crates are used unmodified. Their source code is available at the links below; the license text is at https://mozilla.org/MPL/2.0/.

- cssparser 0.38.0: https://crates.io/crates/cssparser/0.38.0 (repository: https://github.com/servo/rust-cssparser)
- dtoa-short 0.3.5: https://crates.io/crates/dtoa-short/0.3.5 (repository: https://github.com/upsuper/dtoa-short)
- option-ext 0.2.0: https://crates.io/crates/option-ext/0.2.0 (repository: https://github.com/soc/option-ext.git)
- selectors 0.41.0: https://crates.io/crates/selectors/0.41.0 (repository: https://github.com/servo/stylo)

## MCP server (`server.mjs`)

| Component | Version | License | Copyright |
|---|---|---|---|
| [@modelcontextprotocol/core](https://www.npmjs.com/package/@modelcontextprotocol/core/v/2.5.0) | 2.5.0 | Apache-2.0 | Copyright (c) 2024-2025 Model Context Protocol a Series of LF Projects, LLC. |
| [@modelcontextprotocol/server](https://www.npmjs.com/package/@modelcontextprotocol/server/v/2.5.0) | 2.5.0 | Apache-2.0 | Copyright (c) 2024-2025 Model Context Protocol a Series of LF Projects, LLC. |
| [@opentelemetry/api](https://www.npmjs.com/package/@opentelemetry/api/v/1.9.1) | 1.9.1 | Apache-2.0 | (no copyright line in the package) |
| [zod](https://www.npmjs.com/package/zod/v/4.6.7) | 4.6.7 | MIT | Copyright (c) 2025 Colin McDonnell |

## License texts

### MIT License

Applies to every component listed as MIT (or offering MIT among its choices), with that component's copyright lines from the tables above.

```text
Permission is hereby granted, free of charge, to any
person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the
Software without restriction, including without
limitation the rights to use, copy, modify, merge,
publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software
is furnished to do so, subject to the following
conditions:

The above copyright notice and this permission notice
shall be included in all copies or substantial portions
of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF
ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED
TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A
PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT
SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR
IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
DEALINGS IN THE SOFTWARE.
```

### Apache License 2.0

Applies to every component listed as Apache-2.0. None of the bundled Apache-2.0 components ships a NOTICE file.

```text
                              Apache License
                        Version 2.0, January 2004
                     http://www.apache.org/licenses/

TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

1. Definitions.

   "License" shall mean the terms and conditions for use, reproduction,
   and distribution as defined by Sections 1 through 9 of this document.

   "Licensor" shall mean the copyright owner or entity authorized by
   the copyright owner that is granting the License.

   "Legal Entity" shall mean the union of the acting entity and all
   other entities that control, are controlled by, or are under common
   control with that entity. For the purposes of this definition,
   "control" means (i) the power, direct or indirect, to cause the
   direction or management of such entity, whether by contract or
   otherwise, or (ii) ownership of fifty percent (50%) or more of the
   outstanding shares, or (iii) beneficial ownership of such entity.

   "You" (or "Your") shall mean an individual or Legal Entity
   exercising permissions granted by this License.

   "Source" form shall mean the preferred form for making modifications,
   including but not limited to software source code, documentation
   source, and configuration files.

   "Object" form shall mean any form resulting from mechanical
   transformation or translation of a Source form, including but
   not limited to compiled object code, generated documentation,
   and conversions to other media types.

   "Work" shall mean the work of authorship, whether in Source or
   Object form, made available under the License, as indicated by a
   copyright notice that is included in or attached to the work
   (an example is provided in the Appendix below).

   "Derivative Works" shall mean any work, whether in Source or Object
   form, that is based on (or derived from) the Work and for which the
   editorial revisions, annotations, elaborations, or other modifications
   represent, as a whole, an original work of authorship. For the purposes
   of this License, Derivative Works shall not include works that remain
   separable from, or merely link (or bind by name) to the interfaces of,
   the Work and Derivative Works thereof.

   "Contribution" shall mean any work of authorship, including
   the original version of the Work and any modifications or additions
   to that Work or Derivative Works thereof, that is intentionally
   submitted to Licensor for inclusion in the Work by the copyright owner
   or by an individual or Legal Entity authorized to submit on behalf of
   the copyright owner. For the purposes of this definition, "submitted"
   means any form of electronic, verbal, or written communication sent
   to the Licensor or its representatives, including but not limited to
   communication on electronic mailing lists, source code control systems,
   and issue tracking systems that are managed by, or on behalf of, the
   Licensor for the purpose of discussing and improving the Work, but
   excluding communication that is conspicuously marked or otherwise
   designated in writing by the copyright owner as "Not a Contribution."

   "Contributor" shall mean Licensor and any individual or Legal Entity
   on behalf of whom a Contribution has been received by Licensor and
   subsequently incorporated within the Work.

2. Grant of Copyright License. Subject to the terms and conditions of
   this License, each Contributor hereby grants to You a perpetual,
   worldwide, non-exclusive, no-charge, royalty-free, irrevocable
   copyright license to reproduce, prepare Derivative Works of,
   publicly display, publicly perform, sublicense, and distribute the
   Work and such Derivative Works in Source or Object form.

3. Grant of Patent License. Subject to the terms and conditions of
   this License, each Contributor hereby grants to You a perpetual,
   worldwide, non-exclusive, no-charge, royalty-free, irrevocable
   (except as stated in this section) patent license to make, have made,
   use, offer to sell, sell, import, and otherwise transfer the Work,
   where such license applies only to those patent claims licensable
   by such Contributor that are necessarily infringed by their
   Contribution(s) alone or by combination of their Contribution(s)
   with the Work to which such Contribution(s) was submitted. If You
   institute patent litigation against any entity (including a
   cross-claim or counterclaim in a lawsuit) alleging that the Work
   or a Contribution incorporated within the Work constitutes direct
   or contributory patent infringement, then any patent licenses
   granted to You under this License for that Work shall terminate
   as of the date such litigation is filed.

4. Redistribution. You may reproduce and distribute copies of the
   Work or Derivative Works thereof in any medium, with or without
   modifications, and in Source or Object form, provided that You
   meet the following conditions:

   (a) You must give any other recipients of the Work or
       Derivative Works a copy of this License; and

   (b) You must cause any modified files to carry prominent notices
       stating that You changed the files; and

   (c) You must retain, in the Source form of any Derivative Works
       that You distribute, all copyright, patent, trademark, and
       attribution notices from the Source form of the Work,
       excluding those notices that do not pertain to any part of
       the Derivative Works; and

   (d) If the Work includes a "NOTICE" text file as part of its
       distribution, then any Derivative Works that You distribute must
       include a readable copy of the attribution notices contained
       within such NOTICE file, excluding those notices that do not
       pertain to any part of the Derivative Works, in at least one
       of the following places: within a NOTICE text file distributed
       as part of the Derivative Works; within the Source form or
       documentation, if provided along with the Derivative Works; or,
       within a display generated by the Derivative Works, if and
       wherever such third-party notices normally appear. The contents
       of the NOTICE file are for informational purposes only and
       do not modify the License. You may add Your own attribution
       notices within Derivative Works that You distribute, alongside
       or as an addendum to the NOTICE text from the Work, provided
       that such additional attribution notices cannot be construed
       as modifying the License.

   You may add Your own copyright statement to Your modifications and
   may provide additional or different license terms and conditions
   for use, reproduction, or distribution of Your modifications, or
   for any such Derivative Works as a whole, provided Your use,
   reproduction, and distribution of the Work otherwise complies with
   the conditions stated in this License.

5. Submission of Contributions. Unless You explicitly state otherwise,
   any Contribution intentionally submitted for inclusion in the Work
   by You to the Licensor shall be under the terms and conditions of
   this License, without any additional terms or conditions.
   Notwithstanding the above, nothing herein shall supersede or modify
   the terms of any separate license agreement you may have executed
   with Licensor regarding such Contributions.

6. Trademarks. This License does not grant permission to use the trade
   names, trademarks, service marks, or product names of the Licensor,
   except as required for reasonable and customary use in describing the
   origin of the Work and reproducing the content of the NOTICE file.

7. Disclaimer of Warranty. Unless required by applicable law or
   agreed to in writing, Licensor provides the Work (and each
   Contributor provides its Contributions) on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
   implied, including, without limitation, any warranties or conditions
   of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
   PARTICULAR PURPOSE. You are solely responsible for determining the
   appropriateness of using or redistributing the Work and assume any
   risks associated with Your exercise of permissions under this License.

8. Limitation of Liability. In no event and under no legal theory,
   whether in tort (including negligence), contract, or otherwise,
   unless required by applicable law (such as deliberate and grossly
   negligent acts) or agreed to in writing, shall any Contributor be
   liable to You for damages, including any direct, indirect, special,
   incidental, or consequential damages of any character arising as a
   result of this License or out of the use or inability to use the
   Work (including but not limited to damages for loss of goodwill,
   work stoppage, computer failure or malfunction, or any and all
   other commercial damages or losses), even if such Contributor
   has been advised of the possibility of such damages.

9. Accepting Warranty or Additional Liability. While redistributing
   the Work or Derivative Works thereof, You may choose to offer,
   and charge a fee for, acceptance of support, warranty, indemnity,
   or other liability obligations and/or rights consistent with this
   License. However, in accepting such obligations, You may act only
   on Your own behalf and on Your sole responsibility, not on behalf
   of any other Contributor, and only if You agree to indemnify,
   defend, and hold each Contributor harmless for any liability
   incurred by, or claims asserted against, such Contributor by reason
   of your accepting any such warranty or additional liability.

END OF TERMS AND CONDITIONS
```

### BSD-3-Clause

Applies to alloc-no-stdlib, alloc-stdlib, brotli and brotli-decompressor.

```text
Copyright (c) 2016 Dropbox, Inc.
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### Unicode License v3

Applies to the ICU4X crates (icu_*, litemap, potential_utf, tinystr, writeable, yoke, zerofrom, zerotrie, zerovec; Copyright © 2020-2024 Unicode, Inc.) and to unicode-ident (Copyright © 1991-2023 Unicode, Inc.).

```text
UNICODE LICENSE V3

COPYRIGHT AND PERMISSION NOTICE

Copyright © 2020-2024 Unicode, Inc.

NOTICE TO USER: Carefully read the following legal agreement. BY
DOWNLOADING, INSTALLING, COPYING OR OTHERWISE USING DATA FILES, AND/OR
SOFTWARE, YOU UNEQUIVOCALLY ACCEPT, AND AGREE TO BE BOUND BY, ALL OF THE
TERMS AND CONDITIONS OF THIS AGREEMENT. IF YOU DO NOT AGREE, DO NOT
DOWNLOAD, INSTALL, COPY, DISTRIBUTE OR USE THE DATA FILES OR SOFTWARE.

Permission is hereby granted, free of charge, to any person obtaining a
copy of data files and any associated documentation (the "Data Files") or
software and any associated documentation (the "Software") to deal in the
Data Files or Software without restriction, including without limitation
the rights to use, copy, modify, merge, publish, distribute, and/or sell
copies of the Data Files or Software, and to permit persons to whom the
Data Files or Software are furnished to do so, provided that either (a)
this copyright and permission notice appear with all copies of the Data
Files or Software, or (b) this copyright and permission notice appear in
associated Documentation.

THE DATA FILES AND SOFTWARE ARE PROVIDED "AS IS", WITHOUT WARRANTY OF ANY
KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF
THIRD PARTY RIGHTS.

IN NO EVENT SHALL THE COPYRIGHT HOLDER OR HOLDERS INCLUDED IN THIS NOTICE
BE LIABLE FOR ANY CLAIM, OR ANY SPECIAL INDIRECT OR CONSEQUENTIAL DAMAGES,
OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS,
WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION,
ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THE DATA
FILES OR SOFTWARE.

Except as contained in this notice, the name of a copyright holder shall
not be used in advertising or otherwise to promote the sale, use or other
dealings in these Data Files or Software without prior written
authorization of the copyright holder.

SPDX-License-Identifier: Unicode-3.0

—

Portions of ICU4X may have been adapted from ICU4C and/or ICU4J.
ICU 1.8.1 to ICU 57.1 © 1995-2016 International Business Machines Corporation and others.
```

### Microsoft WebView2 SDK license

```text
Copyright (C) Microsoft Corporation. All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

   * Redistributions of source code must retain the above copyright
notice, this list of conditions and the following disclaimer.
   * Redistributions in binary form must reproduce the above
copyright notice, this list of conditions and the following disclaimer
in the documentation and/or other materials provided with the
distribution.
   * The name of Microsoft Corporation, or the names of its contributors 
may not be used to endorse or promote products derived from this
software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```
