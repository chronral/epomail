import app from '../hono/hono';
import userService from '../service/user-service';
import totpService from '../service/totp-service';
import telegramService from '../service/telegram-service';
import oauthAppService from '../service/oauth-app-service';
import oauthIdentityService from '../service/oauth-identity-service';
import result from '../model/result';
import userContext from '../security/user-context';
import constant from '../const/constant';
import legalPolicyService from '../service/legal-policy-service.js';
import { drainIgnoredPost, readJsonObject } from '../utils/request-body.js';

app.get('/my/loginUserInfo', async (c) => {
	const user = await userService.loginUserInfo(c, userContext.getUserId(c), userContext.getLoginEmail(c));
	return c.json(result.ok(user));
});

// Eligibility for the one-time "set first password" flow. The response is
// deliberately limited to booleans/timing: the generated hash used for the
// compare-and-set never leaves the worker. `providerLinked` and
// `hasInitialPassword` let the settings page explain why the action is
// unavailable instead of offering a change-password form the user cannot pass.
app.get('/my/initialPasswordStatus', async (c) => {
	const userId = userContext.getUserId(c);
	const eligibility = await userService.evaluateInitialPassword(c, userId);
	return c.json(result.ok({
		canSet: eligibility.canSet === true,
		provider: eligibility.provider || null,
		expiresAt: eligibility.expiresAt || null,
		providerLinked: eligibility.providerLinked === true,
		hasInitialPassword: eligibility.hasInitialPassword === true,
		windowMinutes: Math.round(constant.INITIAL_PASSWORD_WINDOW_MS / 60000)
	}));
});

app.put('/my/setInitialPassword', async (c) => {
	const body = await c.req.json().catch(() => ({}));
	await userService.setInitialPassword(c, body, userContext.getUserId(c));
	return c.json(result.ok());
});

app.put('/my/resetPassword', async (c) => {
	const body = await readJsonObject(c);
	await userService.resetPassword(c, body, userContext.getUserId(c), {
		requireCurrent: true,
		currentPassword: body?.currentPassword
	});
	return c.json(result.ok());
});

app.put('/my/updateProfile', async (c) => {
	await userService.updateProfile(c, await readJsonObject(c), userContext.getUserId(c));
	return c.json(result.ok());
});

app.post('/my/uploadImage', async (c) => {
    const res = await userService.uploadImage(c, userContext.getUserId(c));
    return c.json(result.ok(res));
});

app.put('/my/setCustomLabels', async (c) => {
	await userService.setCustomLabels(c, await readJsonObject(c), userContext.getUserId(c));
	return c.json(result.ok());
});

app.delete('/my/delete', async (c) => {
	const data = await userService.delete(c, userContext.getUserId(c));
	return c.json(result.ok(data));
});

// Deliberately under /my, not the anonymous /telegram bearer-read exemption.
// The authenticated owner revokes all existing links, not another user's ID.
app.post('/my/telegram/revokeLinks', drainIgnoredPost, async (c) => {
	const data = await telegramService.revokeLinks(c, userContext.getUserId(c));
	return c.json(result.ok(data));
});

app.get('/my/geo', (c) => {
	const country = c.req.header('cf-ipcountry') || c.req.raw?.cf?.country || '';
	return c.json(result.ok({ country }));
});

app.get('/my/totp/status', async (c) => {
	const data = await totpService.getStatus(c, userContext.getUserId(c));
	return c.json(result.ok(data));
});

app.post('/my/totp/setup', async (c) => {
	const userObj = userContext.getUser(c);
	const data = await totpService.getSetupInfo(c, userContext.getUserId(c), userObj.email, await readJsonObject(c));
	return c.json(result.ok(data));
});

app.post('/my/totp/enable', async (c) => {
	const data = await totpService.enableTotp(c, userContext.getUserId(c), await readJsonObject(c));
	return c.json(result.ok(data));
});

app.post('/my/totp/disable', async (c) => {
	await totpService.disableTotp(c, userContext.getUserId(c), await readJsonObject(c));
	return c.json(result.ok());
});

app.post('/my/totp/backup-codes', async (c) => {
	const data = await totpService.regenerateBackupCodes(c, userContext.getUserId(c), await readJsonObject(c));
	return c.json(result.ok(data));
});

app.post('/my/totp/view-backup-codes', async (c) => {
	const data = await totpService.viewBackupCodes(c, userContext.getUserId(c), await readJsonObject(c));
	return c.json(result.ok(data));
});

app.post('/my/passkey/setup', async (c) => {
	const userObj = userContext.getUser(c);
	const data = await totpService.getPasskeyRegistrationOptions(c, userContext.getUserId(c), userObj.email, await readJsonObject(c));
	return c.json(result.ok(data));
});

app.post('/my/passkey/register', async (c) => {
	const data = await totpService.registerPasskey(c, userContext.getUserId(c), await readJsonObject(c));
	return c.json(result.ok(data));
});

app.get('/my/passkey/list', async (c) => {
	const data = await totpService.getPasskeys(c, userContext.getUserId(c));
	return c.json(result.ok(data));
});

app.delete('/my/passkey/:id', async (c) => {
	const passkeyId = c.req.param('id');
	// The re-authentication proof is optional at the transport layer. The
	// service still enforces it, but an empty DELETE body must become a normal
	// validation failure instead of an uncaught JSON parser exception (HTTP 500).
	const body = await c.req.json().catch(() => ({}));
	await totpService.deletePasskey(c, userContext.getUserId(c), passkeyId, body);
	return c.json(result.ok());
});

app.post('/my/totp/update', async (c) => {
	const data = await totpService.updateTotp(c, userContext.getUserId(c), await readJsonObject(c));
	return c.json(result.ok(data));
});

app.post('/my/passkey/:id/approve-totp', async (c) => {
	const passkeyId = c.req.param('id');
	const data = await totpService.approvePasskeyWithTotp(c, userContext.getUserId(c), passkeyId, await readJsonObject(c));
	return c.json(result.ok(data));
});

app.post('/my/passkey/:id/activate-timelock', async (c) => {
	const passkeyId = c.req.param('id');
	const data = await totpService.activateTimelockedPasskey(c, userContext.getUserId(c), passkeyId, await readJsonObject(c));
	return c.json(result.ok(data));
});

app.post('/my/passkey/:id/test-options', drainIgnoredPost, async (c) => {
	const passkeyId = c.req.param('id');
	const data = await totpService.getPasskeyTestOptions(c, userContext.getUserId(c), passkeyId);
	return c.json(result.ok(data));
});

app.post('/my/passkey/:id/test-verify', async (c) => {
	const passkeyId = c.req.param('id');
	const data = await totpService.verifyPasskeyTest(c, userContext.getUserId(c), passkeyId, await readJsonObject(c));
	return c.json(result.ok(data));
});

app.put('/my/passkey/:id', async (c) => {
	const passkeyId = c.req.param('id');
	const { name } = await readJsonObject(c);
	await totpService.renamePasskey(c, userContext.getUserId(c), passkeyId, name);
	return c.json(result.ok());
});

app.get('/my/exportData', async (c) => {
	const params = c.req.query();
	const userId = userContext.getUserId(c);
	const first = await userService.exportUserData(c, userId, params);
	c.header('Cache-Control', 'private, no-store');
	if (params.paged === '1' || !Array.isArray(first.emails)) return c.json(result.ok(first));
	const { emails, totalEmails, nextBefore, asOf, ...metadata } = first;
	if (!nextBefore) return c.json(result.ok({ ...metadata, emails, totalEmails }));

	// Keep the complete JSON envelope for existing download clients. A later
	// read/decryption failure aborts the stream instead of closing a partial archive.
	async function* chunks() {
		const head = JSON.stringify(result.ok(metadata));
		yield head.slice(0, -2) + ',"emails":[';
		let rows = emails, cursor = nextBefore, count = 0;
		while (true) {
			for (const row of rows) {
				yield (count ? ',' : '') + JSON.stringify(row);
				count++;
			}
			if (!cursor) break;
			const page = await userService.exportUserData(c, userId, {
				...params, type: 'emails', before: cursor, asOf
			});
			rows = page.emails;
			cursor = page.nextBefore;
		}
		yield `],"totalEmails":${count}}}`;
	}
	const iterator = chunks();
	const encoder = new TextEncoder();
	const body = new ReadableStream({
		async pull(controller) {
			const chunk = await iterator.next();
			if (chunk.done) controller.close();
			else controller.enqueue(encoder.encode(chunk.value));
		},
		cancel() { return iterator.return(); }
	});
	return c.body(body, 200, { 'Content-Type': 'application/json; charset=utf-8' });
});

app.post('/my/testTelegram', async (c) => {
	const data = await telegramService.testPersonalBot(c, await readJsonObject(c), userContext.getUserId(c));
	return c.json(result.ok(data));
});

app.get('/my/apiTokens', async (c) => {
	const data = await userService.getApiTokens(c, userContext.getUserId(c));
	return c.json(result.ok(data));
});

app.post('/my/apiTokens', async (c) => {
	const data = await userService.createApiToken(c, userContext.getUserId(c), await readJsonObject(c));
	return c.json(result.ok(data));
});

app.delete('/my/apiTokens/:id', async (c) => {
	const tokenId = c.req.param('id');
	await userService.deleteApiToken(c, userContext.getUserId(c), tokenId);
	return c.json(result.ok());
});

app.get('/my/storage', async (c) => {
	const data = await userService.getUserStorage(c, userContext.getUserId(c));
	return c.json(result.ok(data));
});

app.post('/my/storage/test', async (c) => {
	const data = await userService.testUserStorage(c, userContext.getUserId(c), await readJsonObject(c));
	return c.json(result.ok(data));
});

app.put('/my/storage', async (c) => {
	const data = await userService.updateUserStorage(c, userContext.getUserId(c), await readJsonObject(c));
	return c.json(result.ok(data));
});

app.delete('/my/storage', async (c) => {
	const data = await userService.clearUserStorage(c, userContext.getUserId(c));
	return c.json(result.ok(data));
});

// 获取当前登录用户已授权的应用列表及生态应用
app.get('/my/oauthGrants', async (c) => {
	const data = await oauthAppService.getUserGrants(c, userContext.getUserId(c));
	return c.json(result.ok(data));
});

// 解除特定应用授权 (通过 grant id)
app.delete('/my/oauthGrants/:id', async (c) => {
	const grantId = c.req.param('id');
	const data = await oauthAppService.revokeGrant(c, userContext.getUserId(c), grantId);
	return c.json(result.ok(data));
});

// 解除特定应用授权 (通过 client_id 或 id)
app.post('/my/revokeOauthGrant', async (c) => {
	const body = await readJsonObject(c);
	const data = await oauthAppService.revokeGrant(c, userContext.getUserId(c), body.id || body.clientId);
	return c.json(result.ok(data));
});

// ---------------------------------------------------------------------------
// Third-party login identity management for the signed-in account.
//
// Every handler derives the account from the verified session; the request
// body never names a user. Bind and unbind additionally require a single-use
// step-up grant minted by /my/oauthIdentities/reauth.
// ---------------------------------------------------------------------------

app.get('/my/oauthIdentities', async (c) => {
	const data = await oauthIdentityService.listIdentities(c, userContext.getUserId(c));
	return c.json(result.ok(data));
});

app.post('/my/oauthIdentities/reauth', async (c) => {
	const body = await c.req.json().catch(() => ({}));
	const data = await oauthIdentityService.reauthenticate(c, userContext.getUserId(c), body);
	return c.json(result.ok(data));
});

app.post('/my/oauthIdentities/bind/start', async (c) => {
	const body = await c.req.json().catch(() => ({}));
	const data = await oauthIdentityService.startBind(c, userContext.getUserId(c), body);
	return c.json(result.ok(data));
});

app.post('/my/oauthIdentities/bind/complete', async (c) => {
	const body = await c.req.json().catch(() => ({}));
	const data = await oauthIdentityService.completeBind(c, userContext.getUserId(c), body);
	return c.json(result.ok(data));
});

// State-changing unbind is DELETE only. A GET never mutates an identity.
app.delete('/my/oauthIdentities/:id', async (c) => {
	const body = await c.req.json().catch(() => ({}));
	const data = await oauthIdentityService.unbind(c, userContext.getUserId(c), c.req.param('id'), body);
	return c.json(result.ok(data));
});



app.post('/my/security/reauth-options', async (c) => {
 return c.json(result.ok(await totpService.reauthOptions(c, userContext.getUserId(c), await readJsonObject(c))));
});
app.post('/my/security/reauth', async (c) => {
 return c.json(result.ok(await totpService.reauthenticate(c, userContext.getUserId(c), await readJsonObject(c))));
});

app.get('/my/legal/status', async (c) => {
 return c.json(result.ok(await legalPolicyService.getLegalAcceptanceStatus(c, userContext.getUserId(c))));
});

app.post('/my/legal/accept', async (c) => {
 const body = await c.req.json().catch(() => ({}));
 const data = await legalPolicyService.acceptCurrentPolicy(c, userContext.getUserId(c), body);
 return c.json(result.ok(data));
});
