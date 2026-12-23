/** Kinds of action the app can be asked to run while the device is offline. */
export type OfflineActionKind =
  | 'chat_message'
  | 'payment'
  | 'transaction_signing'
  | 'wallet_connection'
  | 'contact_mutation'
  | 'account_change';

/** The only operations that may be queued offline. Add to this list deliberately. */
export const QUEUEABLE_OFFLINE_ACTIONS: readonly OfflineActionKind[] = ['chat_message'];

/** True only for kinds on the explicit allowlist. Unknown kinds are not queueable. */
export function isQueueableOfflineAction(kind: string): kind is OfflineActionKind {
  return (QUEUEABLE_OFFLINE_ACTIONS as readonly string[]).includes(kind);
}

/** Why `kind` cannot be queued offline, or `null` when it may be. */
export function offlineQueueRefusal(kind: string): string | null {
  if (isQueueableOfflineAction(kind)) return null;
  return `"${kind}" is not queued offline. Reconnect to run it.`;
}
