# Third-Party Notices (`epomail-pbkdf2-sha256`)

This crate compiles to `mail-worker/src/utils/pbkdf2-sha256.wasm` using audited RustCrypto crates locked in `Cargo.lock`.
No C/Emscripten/WASI toolchains or external runtime imports are used.

| Crate | Locked Version | License | Role |
|---|---|---|---|
| `sha2` | `0.10.9` | `MIT OR Apache-2.0` | `no_std` software SHA-256 + `compress256` midstate engine |
| `digest` | `0.10.7` | `MIT OR Apache-2.0` | RustCrypto `Digest` trait |
| `block-buffer` | `0.10.4` | `MIT OR Apache-2.0` | Fixed-size block padding buffer |
| `crypto-common` | `0.1.7` | `MIT OR Apache-2.0` | Common block size / output types |
| `generic-array` | `0.14.7` | `MIT` | Stack-allocated fixed byte arrays |
| `typenum` | `1.20.1` | `MIT OR Apache-2.0` | Type-level integers |
| `cfg-if` | `1.0.4` | `MIT OR Apache-2.0` | Conditional compilation macro |
| `version_check` | `0.9.5` | `MIT OR Apache-2.0` | Build-script compiler version check |
