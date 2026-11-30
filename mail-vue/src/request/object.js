import http from '@/axios/index.js';

export function signObjectUrls(keys, signal) {
	return http.post('/oss-url/batch', { keys }, { noMsg: true, signal });
}
