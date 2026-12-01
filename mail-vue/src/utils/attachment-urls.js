import { computed, onScopeDispose, reactive, watch } from 'vue';
import { signObjectUrls } from '@/request/object.js';

const TRANSPARENT_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
const PLACEHOLDER_PATTERN = /{{domain}}(attachments\/[A-Za-z0-9._/-]+)/g;
const DIRECT_PATTERN = /(["'(=\s])\/?(attachments\/[A-Za-z0-9._/-]+)/g;

function collectAttachmentKeys(messages) {
	const keys = new Set();
	for (const message of messages || []) {
		if (!message) continue;
		const content = typeof message.content === 'string' ? message.content : '';
		for (const match of content.matchAll(PLACEHOLDER_PATTERN)) keys.add(match[1]);
		for (const match of content.matchAll(DIRECT_PATTERN)) keys.add(match[2]);
		for (const attachment of message.attList || []) {
			if (typeof attachment?.key === 'string' && attachment.key.startsWith('attachments/')) {
				keys.add(attachment.key);
			}
		}
	}
	return [...keys].sort();
}

/**
 * Convert {{domain}}attachments/<key> placeholders and explicit attachment
 * links into short-lived signed URLs for exactly the keys present in the
 * current mailbox view, including installations with a public r2Domain.
 * Legacy placeholders still work, but private keys never become public URLs.
 */
export function useAttachmentUrls(getMessages, getScope, onReset) {
	const entries = reactive(new Map());
	const keys = computed(() => collectAttachmentKeys(getMessages()));
	const keySet = computed(() => new Set(keys.value));
	const reads = reactive(new Map());
	let scope;
	let controller;
	let queue = new Map();
	let workers = 0;
	let disposed = false;
	let renewalTimer = null;
	const pending = new Map();
	const recoveredImages = new Set();
	const failedReads = new Map();
	const preparedDownloads = reactive(new Map());
	const downloadUrls = new Set();

	function clearRenewal() {
		if (renewalTimer !== null) {
			clearTimeout(renewalTimer);
			renewalTimer = null;
		}
	}

	function revokeDownload(url) {
		if (downloadUrls.delete(url)) URL.revokeObjectURL(url);
	}

	function reset() {
		clearRenewal();
		controller?.abort();
		onReset?.();
		for (const finish of pending.values()) finish();
		pending.clear();
		queue = new Map();
		entries.clear();
		reads.clear();
		recoveredImages.clear();
		failedReads.clear();
		preparedDownloads.clear();
		for (const url of downloadUrls) revokeDownload(url);
		workers = 0;
		controller = new AbortController();
		scope = getScope();
	}

	function current(signal) {
		return !disposed && !signal.aborted && scope && scope === getScope();
	}

	async function drain(signal) {
		if (!current(signal) || workers >= 2) return;
		workers++;
		try {
			while (current(signal) && queue.size) {
				const batch = [];
				for (const key of queue.keys()) {
					queue.delete(key);
					batch.push(key);
					if (batch.length === 200) break;
				}
				if (queue.size && workers < 2) queueMicrotask(() => drain(signal));
				let urls = {};
				try {
					const response = await signObjectUrls(batch, signal);
					urls = response?.urls || {};
				} catch { /* Each unavailable item remains retryable. */ }
				if (!current(signal)) return;
				for (const key of batch) {
					const url = urls[key];
					const expires = typeof url === 'string' && Number(new URLSearchParams(url.split('?')[1]).get('exp')) * 1000;
					if (expires > Date.now() && url.startsWith('/oss/' + key + '?')) {
						entries.set(key, { state: 'ready', url, expires });
					} else {
						entries.set(key, { state: 'failed' });
					}
					pending.get(key)?.();
					pending.delete(key);
				}
			}
			if (current(signal) && !queue.size && !pending.size) scheduleRenewal();
		} finally {
			if (signal === controller.signal) workers--;
		}
	}

	function scheduleRenewal() {
		clearRenewal();
		if (!current(controller?.signal)) return;
		let earliest = Infinity;
		for (const key of keys.value) {
			const entry = entries.get(key);
			if (entry?.state === 'ready' && entry.expires < earliest) {
				earliest = entry.expires;
			}
		}
		if (!Number.isFinite(earliest)) return;
		const delay = Math.max(0, earliest - Date.now() - 29_950);
		renewalTimer = setTimeout(() => {
			renewalTimer = null;
			if (!current(controller?.signal)) return;
			if (globalThis.document?.visibilityState === 'hidden') return;
			refresh();
		}, delay);
		renewalTimer?.unref?.();
	}

	function request(key, force = false) {
		if (!current(controller.signal) || !keySet.value.has(key)) return;
		if (queue.has(key) || pending.has(key)) return entries.get(key)?.promise;
		const entry = entries.get(key);
		if (!force && entry?.expires > Date.now() + 30_000) return;
		let finish;
		const promise = new Promise(resolve => { finish = resolve; });
		pending.set(key, finish);
		queue.set(key, true);
		entries.set(key, { state: 'loading', promise });
		const signal = controller.signal;
		if (queue.size === 1) queueMicrotask(() => drain(signal));
		return promise;
	}

	watch(getScope, reset, { immediate: true, flush: 'sync' });
	function refresh() {
		if (scope !== getScope()) reset();
		for (const key of failedReads.keys()) {
			if (!keySet.value.has(key)) failedReads.delete(key);
		}
		for (const [key, download] of preparedDownloads) {
			if (!keySet.value.has(key)) {
				revokeDownload(download.url);
				preparedDownloads.delete(key);
			}
		}
		for (const key of keys.value) {
			if (entries.get(key)?.state !== 'failed') void request(key);
		}
		if (!queue.size && !pending.size) scheduleRenewal();
	}
	function onVisibilityChange() {
		if (globalThis.document?.visibilityState === 'visible' && current(controller?.signal)) {
			refresh();
		}
	}
	globalThis.document?.addEventListener?.('visibilitychange', onVisibilityChange);
	watch([keys, getScope], refresh, { immediate: true });
	onScopeDispose(() => {
		disposed = true;
		globalThis.document?.removeEventListener?.('visibilitychange', onVisibilityChange);
		reset();
	});

	const keyOf = item => typeof item === 'string' ? item : item?.key;
	function attachmentUrl(item) {
		const entry = entries.get(keyOf(item));
		return current(controller.signal) && entry?.expires > Date.now() ? entry.url : '';
	}
	function attachmentState(item) {
		const key = keyOf(item);
		if (reads.has(key)) return 'loading';
		const entry = entries.get(key);
		if (!entry) return 'loading';
		if (entry.state === 'ready' && entry.expires <= Date.now()) return 'loading';
		return entry.state;
	}

	// Both preview and download consume this checked response. A failed signed
	// GET is retried once, with fresh authorization from the signing endpoint.
	async function readAttachment(item, consume) {
		const key = keyOf(item);
		const signal = controller.signal;
		if (!current(signal) || !keySet.value.has(key)) return;
		reads.set(key, (reads.get(key) || 0) + 1);
		try {
			for (let attempt = 0; attempt < 2 && current(signal); attempt++) {
				await request(key, attempt > 0);
				if (!current(signal) || !keySet.value.has(key)) return;
				const url = attachmentUrl(key);
				if (!url) {
					failedReads.set(key, consume);
					return;
				}
				let blob;
				try {
					const response = await fetch(url, { signal, credentials: 'same-origin' });
					if (attempt === 0 && [403, 404].includes(response.status)) continue;
					const type = response.headers.get('Content-Type') || '';
					if (!response.ok || /^(text\/html|application\/(json|problem\+json))\b/i.test(type)) {
						throw new Error('Object unavailable');
					}
					blob = await response.blob();
				} catch {
					if (current(signal) && keySet.value.has(key) && entries.get(key)?.url === url) {
						entries.set(key, { state: 'failed' });
						failedReads.set(key, consume);
					}
					return;
				}
				if (current(signal) && keySet.value.has(key)) {
					failedReads.delete(key);
					return consume(blob, Number(new URLSearchParams(url.split('?')[1]).get('exp')) * 1000);
				}
				return;
			}
		} finally {
			if (current(signal)) {
				const count = reads.get(key) - 1;
				if (count) reads.set(key, count);
				else reads.delete(key);
			}
		}
	}

	function downloadAttachment(item) {
		return readAttachment(item, (blob, expires) => {
			const url = URL.createObjectURL(blob);
			downloadUrls.add(url);
			if (!navigator.userActivation?.isActive) {
				const previous = preparedDownloads.get(item.key);
				if (previous) revokeDownload(previous.url);
				preparedDownloads.set(item.key, { url, expires });
				return;
			}
			const link = document.createElement('a');
			link.href = url;
			link.download = item.filename;
			document.body.append(link);
			try { link.click(); } finally {
				link.remove();
				setTimeout(() => revokeDownload(url), 60_000);
			}
		});
	}

	// After a slow fetch, WebKit may require a fresh trusted click. Keep the
	// checked bytes available to a native download link in the same view.
	function followPreparedDownload(event, item) {
		const download = preparedDownloads.get(item.key);
		if (!download || !current(controller.signal) || !keySet.value.has(item.key) || download.expires <= Date.now()) {
			event.preventDefault();
			if (download) revokeDownload(download.url);
			preparedDownloads.delete(item.key);
			return downloadAttachment(item);
		}
		preparedDownloads.delete(item.key);
		setTimeout(() => revokeDownload(download.url), 60_000);
	}

	function recoverImage(src) {
		const key = keys.value.find(key => entries.get(key)?.url === src);
		if (!key) return;
		if (recoveredImages.has(key)) entries.set(key, { state: 'failed' });
		else {
			recoveredImages.add(key);
			void request(key, true);
		}
	}
	function retryAttachment(item) {
		const key = keyOf(item);
		recoveredImages.delete(key);
		const retryRead = failedReads.get(key);
		return retryRead ? readAttachment(key, retryRead) : request(key, true);
	}
	function formatImage(content) {
		return (content || '')
			.replace(PLACEHOLDER_PATTERN, (_, key) => attachmentUrl(key) || TRANSPARENT_PIXEL)
			.replace(DIRECT_PATTERN, (_, prefix, key) => prefix + (attachmentUrl(key) || TRANSPARENT_PIXEL))
			.replace(/{{domain}}/g, '/');
	}
	const trustedImageUrls = computed(() => keys.value.map(attachmentUrl).filter(Boolean));
	function failedImages(content) {
		return collectAttachmentKeys([{content}]).filter(key => attachmentState(key) === 'failed');
	}
	return { formatImage, attachmentUrl, attachmentState, trustedImageUrls, retryAttachment, downloadAttachment,
		readAttachment, recoverImage, failedImages, preparedDownloads, followPreparedDownload, refreshAttachments: refresh };
}
