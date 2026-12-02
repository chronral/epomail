# Reproducible PBKDF2-HMAC-SHA256 WebAssembly Kernel

This crate builds `mail-worker/src/utils/pbkdf2-sha256.wasm` deterministically from audited `#![no_std]` Rust using RustCrypto `sha2 = "=0.10.9"` (`default-features = false`, `features = ["compress", "force-soft"]`).

## Toolchain Pin
- `rustc` / `cargo`: **1.96.0**
- Target: `wasm32-unknown-unknown`
- Cargo flags: `--locked --offline` (in CI and offline verification)
- Deterministic flags: `--remap-path-prefix` + fixed 64KiB linear memory (`--initial-memory=65536 --max-memory=65536`) + WASM custom section stripping (`id === 0`).

## Invariants Enforced by `scripts/build-pbkdf2-wasm.mjs`
1. Zero WASM imports (pure computation, zero WASI/host side-effects).
2. Linear memory exactly 1 page (`initial = 1, maximum = 1`, 64 KiB).
3. Zero tables, zero element segments, zero custom sections (`name`, `producers`, `target_features`).
4. Explicit ABI exports (`memory`, `pbkdf2_state_ptr`, `pbkdf2_scratch_cap`, `pbkdf2_t_ptr`, `pbkdf2_key_reset`, `pbkdf2_key_update`, `pbkdf2_key_finish`, `pbkdf2_salt_reset`, `pbkdf2_salt_update`, `pbkdf2_start_block`, `pbkdf2_rounds`, `pbkdf2_finish_block`, `pbkdf2_zeroize`).

## Commands
```sh
# Rebuild mail-worker/src/utils/pbkdf2-sha256.wasm
node scripts/build-pbkdf2-wasm.mjs

# Verify committed WASM matches clean deterministic rebuild byte-for-byte
node scripts/build-pbkdf2-wasm.mjs --check
```
