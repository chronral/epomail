import { onScopeDispose, shallowRef } from 'vue';
import { resolveTabSession, tabSession } from './tab-session.js';

export function useTabSessionId() {
	const session = shallowRef(resolveTabSession()?.sessionId);
	const update = () => { session.value = resolveTabSession()?.sessionId; };
	const unsubscribe = tabSession.subscribe(update);
	window.addEventListener('storage', update);
	onScopeDispose(() => {
		unsubscribe();
		window.removeEventListener('storage', update);
	});
	return session;
}
