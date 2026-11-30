import { describe, expect, it, vi } from 'vitest';
import s3 from '../src/service/s3-service.js';
import signer from '../src/utils/s3-signer.js';
import { fetchMock } from 'cloudflare:test';

const config = { endpoint: 'https://93.184.216.34', region: 'us-east-1', bucket: 'test', accessKeyId: 'fixture', secretAccessKey: 'fixture' };

describe('S3 per-object results', () => {
	it('deserializes a real SDK DeleteObjects XML response inside workerd', async () => {
		const endpoint = 'https://s3.us-east-1.amazonaws.com';
		const xml = '<DeleteResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/">' +
			'<Deleted><Key>ok</Key></Deleted><Error><Key>denied</Key><Code>AccessDenied</Code></Error></DeleteResult>';
		fetchMock.get(endpoint).intercept({ path: /^\/test\/?\?delete/, method: 'POST' })
			.reply(200, xml, { headers: { 'content-type': 'application/xml' } });
		await expect(s3.deleteObj(null, ['ok', 'denied'], { ...config, endpoint, forcePathStyle: true }))
			.rejects.toMatchObject({ failedObjects: [{ key: 'denied', code: 'AccessDenied' }] });
	});

	it('retries transient keys only and surfaces permanent errors on a mixed HTTP 200', async () => {
		const send = vi.fn().mockResolvedValueOnce({ Deleted: [{ Key: 'ok' }], Errors: [
			{ Key: 'busy', Code: 'SlowDown' }, { Key: 'denied', Code: 'AccessDenied' }
		] }).mockResolvedValueOnce({ Deleted: [{ Key: 'busy' }] });
		const client = { middlewareStack: { add() {} }, send };
		await expect(s3.deleteObj.call({ client: async () => client }, {}, ['ok', 'busy', 'denied'], config))
			.rejects.toMatchObject({ failedObjects: [{ key: 'denied', code: 'AccessDenied' }] });
		expect(send.mock.calls.map(([cmd]) => cmd.input.Delete.Objects.map(row => row.Key))).toEqual([['ok', 'busy', 'denied'], ['busy']]);
	});
	it('retains earlier permanent errors when the retry request itself fails', async () => {
		const send = vi.fn().mockResolvedValueOnce({ Errors: [
			{ Key: 'denied', Code: 'AccessDenied' }, { Key: 'busy', Code: 'RequestTimeoutException' }
		] }).mockRejectedValueOnce(Object.assign(new Error('unavailable'), { name: 'ServiceUnavailable' }));
		const client = { middlewareStack: { add() {} }, send };
		await expect(s3.deleteObj.call({ client: async () => client }, {}, ['denied', 'busy'], config))
			.rejects.toMatchObject({ failedObjects: [
				{ key: 'denied', code: 'AccessDenied' }, { key: 'busy', code: 'ServiceUnavailable' }
			] });
		expect(send.mock.calls[1][0].input.Delete.Objects).toEqual([{ Key: 'busy' }]);
	});
	it('stops after two transient retries', async () => {
		const send = vi.fn().mockResolvedValue({ Errors: [{ Key: 'busy', Code: 'ServiceUnavailable' }] });
		await expect(s3.deleteObj.call({ client: async () => ({ middlewareStack: { add() {} }, send }) }, {}, ['ok', 'busy'], config))
			.rejects.toThrow('ServiceUnavailable');
		expect(send).toHaveBeenCalledTimes(3);
	});
	it.each(['passed','failed'])('reports delete failure even when cleanup is %s', async cleanup => {
		let body;
		let deletes = 0;
		const send = async cmd => {
			if (cmd.constructor.name === 'PutObjectCommand') { body = cmd.input.Body; return {}; }
			if (cmd.constructor.name === 'GetObjectCommand') return { Body: { transformToString: async () => body } };
			if (++deletes === 1 || cleanup === 'failed') throw new Error('AccessDenied');
			return {};
		};
		const result = await s3.testConnection.call({ client: async () => ({ send }) }, config);
		expect(result.ok).toBe(false);
		expect(result.steps).toEqual({ write: 'passed', read: 'passed', sign: 'passed', delete: 'failed', cleanup });
		expect(deletes).toBe(2);
	});
	it('cleans up when reading and signing fail', async () => {
		vi.spyOn(signer, 'getPresignedUrl').mockRejectedValue(new Error('signing failed'));
		try {
			const send = vi.fn().mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('read failed')).mockResolvedValueOnce({});
			const result = await s3.testConnection.call({ client: async () => ({ send }) }, config);
			expect(result.steps).toEqual({ write: 'passed', read: 'failed', sign: 'failed', delete: 'passed', cleanup: 'passed' });
			expect(result.ok).toBe(false);
		} finally { vi.restoreAllMocks(); }
	});
});
