export const QUOTED_INLINE_IMAGE_MIME_PATTERN = /^image\/(png|jpeg|gif|webp|avif|bmp)$/i;

const QUOTED_ATTACHMENT_PATTERN = /(["'])(?:{{domain}}|\/)?(attachments\/[A-Za-z0-9._/-]+)\1/g;

export async function materializeQuotedImages(content, { quoteCurrent, readAttachment, toDataUrl }) {
	if (!content) return '';
	const images = new Map();
	for (const [, , key] of content.matchAll(QUOTED_ATTACHMENT_PATTERN)) {
		if (!quoteCurrent()) return '';
		if (images.has(key)) continue;
		const source = await readAttachment(key, blob =>
			QUOTED_INLINE_IMAGE_MIME_PATTERN.test(blob?.type || '') ? toDataUrl(blob) : '');
		images.set(key, source || '');
	}
	return content
		.replace(QUOTED_ATTACHMENT_PATTERN, (_, delimiter, key) => delimiter + images.get(key) + delimiter)
		.replace(/{{domain}}static\//g, '/oss/static/');
}
