# Reproducible PBKDF2-HMAC-SHA256 WebAssembly Kernel

This crate builds `mail-worker/src/utils/pbkdf2-sha256.wasm` deterministically from audited `#![no_std]` Rust using RustCrypto `sha2 = "=0.10.9"` (`default-features = false`, `features = ["compress", "force-soft"]`).

## Historical Binary Provenance Note
Prior to commit `2af7ce89205b2c4507182f60bf16247d16822c57`, the repository shipped an unattributed `8,096 B` binary `mail-worker/src/utils/pbkdf2-sha256.wasm` (`sha256: 4648f96e5677a174acb75bdc27c4c2a2cb342d77b13e3e34bbe45b7cc4e80d2b`).
An audit of full git history and package dependencies established that **no upstream source code or license for that 8,096 B binary can be verified** (non-traceable).
In accordance with supply-chain provenance requirements, disassembled WAT was never treated as original source and no license was fabricated; instead, that binary was completely replaced by this `#![no_std]` RustCrypto `sha2 = "=0.10.9"` crate (`MIT OR Apache-2.0`) with pinned `Cargo.lock` checksums and deterministic rebuild verification.

## Toolchain Pin
- `rustc` / `cargo`: **1.96.0** (`commit-hash: ac68faa20c58cbccd01ee7208bf3b6e93a7d7f96`)
- Pinned `x86_64-unknown-linux-gnu` `rustc` SHA-256: `ba4b837efb6612dfa8d941c5a72b8a50d1d03a0f36216743b173949aa8d9eb75`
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
