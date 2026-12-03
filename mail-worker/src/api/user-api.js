import app from '../hono/hono';
import userService from '../service/user-service';
import totpService from '../service/totp-service';
import result from '../model/result';
import userContext from '../security/user-context';
import accountService from '../service/account-service';
import { drainIgnoredPost, readJsonObject } from '../utils/request-body.js';

app.post('/user/resetTotp', async (c) => {
	const { userId, operatorPassword = '' } = await readJsonObject(c);
	await totpService.adminResetTotp(c, userContext.getUserId(c), userId, operatorPassword);
	return c.json(result.ok());
});

app.delete('/user/delete', async (c) => {
	await userService.physicsDelete(c, c.req.query(), userContext.getUserId(c));
	return c.json(result.ok());
});

app.put('/user/setPwd', async (c) => {
	await userService.setPwd(c, await readJsonObject(c), userContext.getUserId(c));
	return c.json(result.ok());
});

app.put('/user/setStatus', async (c) => {
	await userService.setStatus(c, await readJsonObject(c), userContext.getUserId(c));
	return c.json(result.ok());
});

app.put('/user/setType', async (c) => {
	await userService.setType(c, await readJsonObject(c), userContext.getUserId(c));
	return c.json(result.ok());
});

app.post('/user/syncBlogLevel', drainIgnoredPost, async (c) => {
	const data = await userService.syncBlogLevel(c, userContext.getUserId(c));
	return c.json(result.ok(data));
});

app.get('/user/blogLevelInfo', async (c) => {
	const data = await userService.getBlogLevelInfo(c, userContext.getUserId(c));
	return c.json(result.ok(data));
});

const handleUserList = async (c) => {
	const query = c.req.method === 'GET' ? c.req.query() : (await c.req.json().catch(() => ({})));
	const data = await userService.list(c, query, userContext.getUserId(c));
	return c.json(result.ok(data));
};
app.get('/user/list', handleUserList);
app.post('/user/list', handleUserList);

app.post('/user/add', async (c) => {
	await userService.add(c, await readJsonObject(c), userContext.getUserId(c));
	return c.json(result.ok());
});

app.put('/user/resetSendCount', async (c) => {
	await userService.resetSendCount(c, await readJsonObject(c));
	return c.json(result.ok());
});

app.put('/user/restore', async (c) => {
	await userService.restore(c, await readJsonObject(c), userContext.getUserId(c));
	return c.json(result.ok());
});

app.get('/user/allAccount', async (c) => {
	const data = await accountService.allAccount(c, c.req.query());
	return c.json(result.ok(data));
});

app.delete('/user/deleteAccount', async (c) => {
	await accountService.physicsDelete(c, c.req.query(), userContext.getUserId(c));
	return c.json(result.ok());
});

app.post('/user/purgeEmails', async (c) => {
	const data = await userService.purgeUserEmails(c, await readJsonObject(c), userContext.getUserId(c));
	return c.json(result.ok(data));
});

// 管理员强制为指定用户补发官方欢迎邮件（修复账号恢复后欢迎邮件缺失问题）
app.post('/user/sendWelcomeEmail', async (c) => {
	const { userId, email: userEmail } = await readJsonObject(c);
	if (!userId) {
		return c.json(result.fail('userId 不能为空'));
	}
	const emailService = (await import('../service/email-service')).default;
	const emailRow = await emailService.ensureWelcomeEmailForUser(c, Number(userId), userEmail || null, { repairMissing: true });
	return c.json(result.ok({ delivered: !!emailRow, emailId: emailRow?.emailId }));
});

