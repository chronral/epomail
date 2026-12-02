#![no_std]

use core::cell::UnsafeCell;
use core::panic::PanicInfo;
use core::ptr::write_volatile;
use core::sync::atomic::{compiler_fence, Ordering};
use sha2::{compress256, Digest, Sha256};

const SCRATCH_CAP: usize = 2048;

const SHA256_IV: [u32; 8] = [
    0x6a09_e667,
    0xbb67_ae85,
    0x3c6e_f372,
    0xa54f_f53a,
    0x510e_527f,
    0x9b05_688c,
    0x1f83_d9ab,
    0x5be0_cd19,
];

#[repr(C)]
struct Pbkdf2State {
    scratch: [u8; SCRATCH_CAP],
    key_block: [u8; 64],
    ipad_block: [u8; 64],
    opad_block: [u8; 64],
    block_buf: [u8; 64],
    t_bytes: [u8; 32],
    ipad_state: [u32; 8],
    opad_state: [u32; 8],
    u_words: [u32; 8],
    t_words: [u32; 8],
    key_len: usize,
    key_over_64: bool,
    key_hasher: Option<Sha256>,
    salt_hasher: Option<Sha256>,
}

struct GlobalState(UnsafeCell<Pbkdf2State>);

unsafe impl Sync for GlobalState {}

static STATE: GlobalState = GlobalState(UnsafeCell::new(Pbkdf2State {
    scratch: [0u8; SCRATCH_CAP],
    key_block: [0u8; 64],
    ipad_block: [0u8; 64],
    opad_block: [0u8; 64],
    block_buf: [0u8; 64],
    t_bytes: [0u8; 32],
    ipad_state: SHA256_IV,
    opad_state: SHA256_IV,
    u_words: [0u32; 8],
    t_words: [0u32; 8],
    key_len: 0,
    key_over_64: false,
    key_hasher: None,
    salt_hasher: None,
}));

#[panic_handler]
fn panic(_info: &PanicInfo) -> ! {
    loop {}
}

#[inline(always)]
unsafe fn state_mut() -> &'static mut Pbkdf2State {
    &mut *STATE.0.get()
}

#[inline(always)]
fn zeroize_bytes(buf: &mut [u8]) {
    for b in buf.iter_mut() {
        unsafe { write_volatile(b, 0) };
    }
    compiler_fence(Ordering::SeqCst);
}

#[inline(always)]
fn zeroize_words(words: &mut [u32]) {
    for w in words.iter_mut() {
        unsafe { write_volatile(w, 0) };
    }
    compiler_fence(Ordering::SeqCst);
}

#[inline(always)]
fn words_to_be_bytes(words: &[u32; 8], out: &mut [u8]) {
    for i in 0..8 {
        let be = words[i].to_be_bytes();
        let off = i * 4;
        out[off] = be[0];
        out[off + 1] = be[1];
        out[off + 2] = be[2];
        out[off + 3] = be[3];
    }
}

#[inline(always)]
fn be_bytes_to_words(bytes: &[u8], words: &mut [u32; 8]) {
    for i in 0..8 {
        let off = i * 4;
        words[i] = u32::from_be_bytes([
            bytes[off],
            bytes[off + 1],
            bytes[off + 2],
            bytes[off + 3],
        ]);
    }
}

#[no_mangle]
pub extern "C" fn pbkdf2_state_ptr() -> *mut u8 {
    unsafe { state_mut().scratch.as_mut_ptr() }
}

#[no_mangle]
pub extern "C" fn pbkdf2_scratch_cap() -> u32 {
    SCRATCH_CAP as u32
}

#[no_mangle]
pub extern "C" fn pbkdf2_t_ptr() -> *const u8 {
    unsafe { state_mut().t_bytes.as_ptr() }
}

#[no_mangle]
pub extern "C" fn pbkdf2_key_reset() {
    let st = unsafe { state_mut() };
    zeroize_bytes(&mut st.key_block);
    st.key_len = 0;
    st.key_over_64 = false;
    st.key_hasher = Some(Sha256::new());
}

#[no_mangle]
pub extern "C" fn pbkdf2_key_update(len: u32) -> i32 {
    let n = len as usize;
    if n > SCRATCH_CAP {
        return -1;
    }
    if n == 0 {
        return 0;
    }
    let st = unsafe { state_mut() };
    let hasher = st.key_hasher.get_or_insert_with(Sha256::new);
    hasher.update(&st.scratch[..n]);
    if !st.key_over_64 && st.key_len + n <= 64 {
        st.key_block[st.key_len..st.key_len + n].copy_from_slice(&st.scratch[..n]);
        st.key_len += n;
    } else {
        st.key_over_64 = true;
    }
    0
}

#[no_mangle]
pub extern "C" fn pbkdf2_key_finish() {
    let st = unsafe { state_mut() };
    if st.key_over_64 {
        let hasher = st.key_hasher.take().unwrap_or_else(Sha256::new);
        let mut digest = hasher.finalize();
        st.key_block[..32].copy_from_slice(&digest);
        st.key_block[32..64].fill(0);
        zeroize_bytes(&mut digest);
    } else {
        st.key_hasher = None;
        st.key_block[st.key_len..64].fill(0);
    }

    for i in 0..64 {
        st.ipad_block[i] = st.key_block[i] ^ 0x36;
        st.opad_block[i] = st.key_block[i] ^ 0x5c;
    }

    st.ipad_state = SHA256_IV;
    st.opad_state = SHA256_IV;
    compress256(&mut st.ipad_state, core::slice::from_ref((&st.ipad_block).into()));
    compress256(&mut st.opad_state, core::slice::from_ref((&st.opad_block).into()));

    zeroize_bytes(&mut st.key_block);
    zeroize_bytes(&mut st.scratch);
}

#[no_mangle]
pub extern "C" fn pbkdf2_salt_reset() {
    let st = unsafe { state_mut() };
    let mut hasher = Sha256::new();
    hasher.update(&st.ipad_block);
    st.salt_hasher = Some(hasher);
}

#[no_mangle]
pub extern "C" fn pbkdf2_salt_update(len: u32) -> i32 {
    let n = len as usize;
    if n > SCRATCH_CAP {
        return -1;
    }
    if n == 0 {
        return 0;
    }
    let st = unsafe { state_mut() };
    let hasher = match st.salt_hasher.as_mut() {
        Some(h) => h,
        None => return -2,
    };
    hasher.update(&st.scratch[..n]);
    0
}

#[no_mangle]
pub extern "C" fn pbkdf2_start_block(block_index: u32) -> i32 {
    if block_index == 0 {
        return -1;
    }
    let st = unsafe { state_mut() };
    let base = match st.salt_hasher.as_ref() {
        Some(h) => h,
        None => return -2,
    };
    let mut inner = base.clone();
    inner.update(block_index.to_be_bytes());
    let mut inner_hash = inner.finalize();

    let mut outer = Sha256::new();
    outer.update(&st.opad_block);
    outer.update(&inner_hash);
    let mut u1 = outer.finalize();

    be_bytes_to_words(&u1, &mut st.u_words);
    st.t_words = st.u_words;

    st.block_buf.fill(0);
    st.block_buf[32] = 0x80;
    // Fixed single-block HMAC message length: 64-byte pad + 32-byte digest = 768 bits.
    st.block_buf[56..64].copy_from_slice(&(768u64).to_be_bytes());

    zeroize_bytes(&mut inner_hash);
    zeroize_bytes(&mut u1);
    0
}

#[no_mangle]
pub extern "C" fn pbkdf2_rounds(count: u32) {
    let st = unsafe { state_mut() };
    for _ in 0..count {
        words_to_be_bytes(&st.u_words, &mut st.block_buf[..32]);
        let mut inner_state = st.ipad_state;
        compress256(&mut inner_state, core::slice::from_ref((&st.block_buf).into()));

        words_to_be_bytes(&inner_state, &mut st.block_buf[..32]);
        let mut outer_state = st.opad_state;
        compress256(&mut outer_state, core::slice::from_ref((&st.block_buf).into()));

        st.u_words = outer_state;
        for i in 0..8 {
            st.t_words[i] ^= outer_state[i];
        }
    }
}

#[no_mangle]
pub extern "C" fn pbkdf2_finish_block() -> *const u8 {
    let st = unsafe { state_mut() };
    words_to_be_bytes(&st.t_words, &mut st.t_bytes);
    st.t_bytes.as_ptr()
}

#[inline(never)]
fn scrub_stack_frame() {
    let mut stack_buf = [0u8; 4096];
    zeroize_bytes(&mut stack_buf);
    compiler_fence(Ordering::SeqCst);
}

#[inline(always)]
fn zeroize_option_hasher(slot: &mut Option<Sha256>) {
    *slot = None;
    let len = core::mem::size_of::<Option<Sha256>>();
    let ptr = (slot as *mut Option<Sha256>).cast::<u8>();
    for i in 0..len {
        unsafe { write_volatile(ptr.add(i), 0) };
    }
    compiler_fence(Ordering::SeqCst);
    *slot = None;
    compiler_fence(Ordering::SeqCst);
}

#[no_mangle]
pub extern "C" fn pbkdf2_zeroize() {
    let st = unsafe { state_mut() };
    zeroize_bytes(&mut st.scratch);
    zeroize_bytes(&mut st.key_block);
    zeroize_bytes(&mut st.ipad_block);
    zeroize_bytes(&mut st.opad_block);
    zeroize_bytes(&mut st.block_buf);
    zeroize_bytes(&mut st.t_bytes);
    zeroize_words(&mut st.ipad_state);
    zeroize_words(&mut st.opad_state);
    zeroize_words(&mut st.u_words);
    zeroize_words(&mut st.t_words);
    st.key_len = 0;
    st.key_over_64 = false;
    zeroize_option_hasher(&mut st.key_hasher);
    zeroize_option_hasher(&mut st.salt_hasher);
    scrub_stack_frame();
    compiler_fence(Ordering::SeqCst);
}
