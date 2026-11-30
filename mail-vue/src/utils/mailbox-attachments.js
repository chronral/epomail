import { useAccountStore } from '@/store/account.js';
import { resolveTabSession } from './tab-session.js';
import { useTabSessionId } from './use-tab-session-id.js';
import { useAttachmentUrls } from './attachment-urls.js';

export function useMailboxAttachments(getMessages, onReset) {
	const accounts = useAccountStore();
	const session = useTabSessionId();
	return useAttachmentUrls(getMessages, () => session.value && resolveTabSession()?.sessionId === session.value
		? session.value + '/' + accounts.currentAccountId : null, onReset);
}
