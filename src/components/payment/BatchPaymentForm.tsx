'use client';

import React, { useRef, useState } from 'react';
import { AlertTriangle, CheckCircle, Loader2, Plus, Send, X, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { LiveAnnouncer, type Announcement } from '@/components/ui/LiveAnnouncer';
import {
  createPaymentIdempotencyKey,
  isPaymentOutcomeUnknown,
  PaymentOutcomeUnknownError,
} from '@/utils/paymentOutcome';
import { sendPaymentSchema } from '@/utils/validation';
import {
  PaymentStatusResult,
  PaymentSubmissionResult,
  SendPaymentRequest,
  SUPPORTED_ASSETS,
  TokenType,
} from '@/types';

const MAX_RECIPIENTS = 10;

type BatchEntryStatus = 'ready' | 'sending' | 'confirmed' | 'submitted' | 'failed' | 'uncertain';

interface BatchEntry {
  id: number;
  recipientAddress: string;
  amount: string;
  tokenType: TokenType;
  memoType: NonNullable<SendPaymentRequest['memoType']>;
  memo: string;
  selfTransferAcknowledged: boolean;
  status: BatchEntryStatus;
  idempotencyKey?: string;
  result?: PaymentSubmissionResult;
  error?: string;
}

interface BatchPaymentFormProps {
  onSubmit: (
    data: SendPaymentRequest,
    idempotencyKey: string,
  ) => Promise<PaymentSubmissionResult | void>;
  onCheckStatus?: (idempotencyKey: string) => Promise<PaymentStatusResult>;
  onBalanceRefresh?: () => Promise<void> | void;
  defaultTokenType?: TokenType;
  senderAddress?: string;
  isOnline?: boolean;
  onWorkflowLockedChange?: (locked: boolean) => void;
}

const emptyEntry = (id: number, tokenType: TokenType): BatchEntry => ({
  id,
  recipientAddress: '',
  amount: '',
  tokenType,
  memoType: 'none',
  memo: '',
  selfTransferAcknowledged: false,
  status: 'ready',
});

const normalizeAddress = (address: string) => address.trim().toUpperCase();

function getResultStatus(status: PaymentSubmissionResult['status']): BatchEntryStatus {
  if (status === 'confirmed') return 'confirmed';
  if (status === 'failed') return 'failed';
  return 'submitted';
}

export default function BatchPaymentForm({
  onSubmit,
  onCheckStatus,
  onBalanceRefresh,
  defaultTokenType = 'XLM',
  senderAddress,
  isOnline = true,
  onWorkflowLockedChange,
}: BatchPaymentFormProps) {
  const nextId = useRef(2);
  const [entries, setEntries] = useState<BatchEntry[]>([emptyEntry(1, defaultTokenType), emptyEntry(2, defaultTokenType)]);
  const [phase, setPhase] = useState<'editing' | 'review' | 'submitting' | 'results'>('editing');
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [checkingId, setCheckingId] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);

  const updateEntry = (id: number, changes: Partial<BatchEntry>) => {
    setEntries((current) => current.map((entry) => entry.id === id ? { ...entry, ...changes } : entry));
    setErrors((current) => {
      if (!current[id]) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  };

  const addEntry = () => {
    if (entries.length >= MAX_RECIPIENTS) return;
    setEntries((current) => [...current, emptyEntry(nextId.current++, defaultTokenType)]);
  };

  const removeEntry = (id: number) => {
    if (entries.length <= 2) return;
    setEntries((current) => current.filter((entry) => entry.id !== id));
    setErrors((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
  };

  const requestFor = (entry: BatchEntry): SendPaymentRequest => ({
    recipientAddress: entry.recipientAddress.trim(),
    amount: entry.amount.trim(),
    tokenType: entry.tokenType,
    memoType: entry.memoType,
    memo: entry.memoType === 'none' ? undefined : entry.memo.trim() || undefined,
  });

  const reviewBatch = () => {
    const nextErrors: Record<number, string> = {};
    entries.forEach((entry) => {
      const parsed = sendPaymentSchema.safeParse(requestFor(entry));
      if (!parsed.success) {
        nextErrors[entry.id] = parsed.error.issues[0]?.message ?? 'Check this payment.';
      } else if (
        senderAddress &&
        normalizeAddress(entry.recipientAddress) === normalizeAddress(senderAddress) &&
        !entry.selfTransferAcknowledged
      ) {
        nextErrors[entry.id] = 'Confirm the self-transfer warning before reviewing.';
      }
    });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setPhase('review');
    onWorkflowLockedChange?.(true);
    setAnnouncement({ text: `${entries.length} payments ready for review.`, tone: 'polite' });
  };

  const submitBatch = async () => {
    if (phase !== 'review' || !isOnline) return;
    setPhase('submitting');
    setAnnouncement({ text: 'Submitting payments one at a time.', tone: 'polite' });
    let hasConfirmedPayment = false;

    for (const entry of entries) {
      const key = createPaymentIdempotencyKey();
      updateEntry(entry.id, { status: 'sending', idempotencyKey: key, error: undefined });
      try {
        const result = await onSubmit(requestFor(entry), key);
        const normalizedResult = result ?? { status: 'confirmed' as const };
        const status = getResultStatus(normalizedResult.status);
        hasConfirmedPayment ||= status === 'confirmed';
        updateEntry(entry.id, {
          status,
          result: normalizedResult,
          error: status === 'failed' ? normalizedResult.message || 'The payment failed.' : undefined,
        });
      } catch (error: unknown) {
        const uncertain = isPaymentOutcomeUnknown(error) || error instanceof PaymentOutcomeUnknownError;
        updateEntry(entry.id, {
          status: uncertain ? 'uncertain' : 'failed',
          error: error instanceof Error ? error.message : 'Payment could not be submitted.',
        });
      }
    }

    setPhase('results');
    setAnnouncement({ text: 'All recipient payments have individual results.', tone: 'polite' });
    if (hasConfirmedPayment && onBalanceRefresh) {
      try {
        await onBalanceRefresh();
      } catch {
        setAnnouncement({
          text: 'Payments were processed, but the account balance could not be refreshed.',
          tone: 'assertive',
        });
      }
    }
  };

  const checkStatus = async (entry: BatchEntry) => {
    if (!entry.idempotencyKey || !onCheckStatus || checkingId !== null) return;
    setCheckingId(entry.id);
    try {
      const result = await onCheckStatus(entry.idempotencyKey);
      const status = result.status === 'not_found' ? 'uncertain' : getResultStatus(result.status);
      updateEntry(entry.id, {
        status,
        result: result.status === 'not_found' ? undefined : result,
        error: result.status === 'not_found'
          ? 'No payment record found yet. Keep checking; do not submit again.'
          : result.status === 'failed' ? result.message || 'The payment failed.' : undefined,
      });
      if (result.status === 'confirmed' && onBalanceRefresh) {
        try {
          await onBalanceRefresh();
        } catch {
          setAnnouncement({
            text: 'Payment confirmed, but the account balance could not be refreshed.',
            tone: 'assertive',
          });
        }
      }
    } catch (error: unknown) {
      updateEntry(entry.id, {
        error: error instanceof Error ? error.message : 'Payment status is unavailable.',
      });
    } finally {
      setCheckingId(null);
    }
  };

  const startOver = () => {
    nextId.current = 2;
    setEntries([emptyEntry(1, defaultTokenType), emptyEntry(2, defaultTokenType)]);
    setErrors({});
    setPhase('editing');
    onWorkflowLockedChange?.(false);
  };

  return (
    <div className="space-y-6">
      <LiveAnnouncer announcement={announcement} />
      {!isOnline && (
        <p role="status" className="text-sm text-amber-300">
          You are offline. Payments are not queued.
        </p>
      )}
      <p className="text-sm text-gray-300">
        Add 2-10 recipients. Each payment is submitted separately; a failure does not undo completed payments.
      </p>

      {(phase === 'editing' || phase === 'review') && (
        <div className="space-y-4">
          {entries.map((entry, index) => {
            const isSelfTransfer = Boolean(
              senderAddress &&
              normalizeAddress(entry.recipientAddress) === normalizeAddress(senderAddress),
            );
            return (
              <Card key={entry.id} className="space-y-4 p-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-white">Recipient {index + 1}</h3>
                  {phase === 'editing' && entries.length > 2 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeEntry(entry.id)}
                      aria-label={`Remove recipient ${index + 1}`}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  )}
                </div>
                {phase === 'editing' ? (
                  <>
                    <div>
                      <label htmlFor={`batch-recipient-${entry.id}`} className="mb-1 block text-sm text-gray-300">
                        Destination
                      </label>
                      <Input
                        id={`batch-recipient-${entry.id}`}
                        aria-label={`Recipient ${index + 1} destination`}
                        value={entry.recipientAddress}
                        onChange={(event) => updateEntry(entry.id, { recipientAddress: event.target.value, selfTransferAcknowledged: false })}
                        placeholder="G..."
                        className="font-mono"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
                      <div>
                        <label htmlFor={`batch-amount-${entry.id}`} className="mb-1 block text-sm text-gray-300">Amount</label>
                        <Input
                          id={`batch-amount-${entry.id}`}
                          aria-label={`Recipient ${index + 1} amount`}
                          type="number"
                          min="0"
                          step="0.0000001"
                          value={entry.amount}
                          onChange={(event) => updateEntry(entry.id, { amount: event.target.value })}
                          placeholder="0.00"
                        />
                      </div>
                      <div>
                        <label htmlFor={`batch-asset-${entry.id}`} className="mb-1 block text-sm text-gray-300">Asset</label>
                        <select
                          id={`batch-asset-${entry.id}`}
                          aria-label={`Recipient ${index + 1} asset`}
                          value={entry.tokenType}
                          onChange={(event) => updateEntry(entry.id, { tokenType: event.target.value as TokenType })}
                          className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-white"
                        >
                          {SUPPORTED_ASSETS.map((asset) => <option key={asset} value={asset}>{asset}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[auto_1fr]">
                      <div>
                        <label htmlFor={`batch-memo-type-${entry.id}`} className="mb-1 block text-sm text-gray-300">Memo type</label>
                        <select
                          id={`batch-memo-type-${entry.id}`}
                          aria-label={`Recipient ${index + 1} memo type`}
                          value={entry.memoType}
                          onChange={(event) => updateEntry(entry.id, { memoType: event.target.value as BatchEntry['memoType'], memo: '' })}
                          className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-white"
                        >
                          <option value="none">No memo</option>
                          <option value="text">Text</option>
                          <option value="id">ID</option>
                          <option value="hash">Hash</option>
                        </select>
                      </div>
                      {entry.memoType !== 'none' && (
                        <div>
                          <label htmlFor={`batch-memo-${entry.id}`} className="mb-1 block text-sm text-gray-300">Memo</label>
                          <Input
                            id={`batch-memo-${entry.id}`}
                            aria-label={`Recipient ${index + 1} memo`}
                            value={entry.memo}
                            onChange={(event) => updateEntry(entry.id, { memo: event.target.value })}
                            maxLength={entry.memoType === 'text' ? 28 : entry.memoType === 'id' ? 20 : 64}
                          />
                        </div>
                      )}
                    </div>
                    {isSelfTransfer && (
                      <label className="flex items-center gap-2 text-sm text-amber-300">
                        <input
                          type="checkbox"
                          checked={entry.selfTransferAcknowledged}
                          onChange={(event) => updateEntry(entry.id, { selfTransferAcknowledged: event.target.checked })}
                        />
                        I intend to send to my own address
                      </label>
                    )}
                    {errors[entry.id] && <p role="alert" className="text-sm text-red-300">{errors[entry.id]}</p>}
                  </>
                ) : (
                  <dl className="grid gap-2 text-sm sm:grid-cols-2">
                    <div><dt className="text-gray-400">Destination</dt><dd className="break-all font-mono text-gray-100">{entry.recipientAddress}</dd></div>
                    <div><dt className="text-gray-400">Amount</dt><dd className="font-semibold text-white">{entry.amount} {entry.tokenType}</dd></div>
                    <div className="sm:col-span-2"><dt className="text-gray-400">Memo</dt><dd className="break-all text-gray-100">{entry.memo || 'No memo'}</dd></div>
                  </dl>
                )}
              </Card>
            );
          })}

          {phase === 'editing' && (
            <>
              <Button type="button" variant="secondary" onClick={addEntry} disabled={entries.length >= MAX_RECIPIENTS}>
                <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                Add recipient ({entries.length}/{MAX_RECIPIENTS})
              </Button>
              <Button type="button" className="w-full" size="lg" onClick={reviewBatch} disabled={!isOnline}>
                <Send className="mr-2 h-4 w-4" aria-hidden="true" />
                Review {entries.length} payments
              </Button>
            </>
          )}
          {phase === 'review' && (
            <div className="space-y-3">
              <p className="rounded-lg border border-amber-700 bg-amber-900/20 p-3 text-sm text-amber-200">
                These are separate transactions, not one atomic payment. Some may succeed even if another fails.
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setPhase('editing');
                    onWorkflowLockedChange?.(false);
                  }}
                >
                  Return to edit
                </Button>
                <Button type="button" className="flex-1" onClick={() => void submitBatch()} disabled={!isOnline}>
                  Confirm and send {entries.length} payments
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {(phase === 'submitting' || phase === 'results') && (
        <div className="space-y-3" aria-live="polite">
          {entries.map((entry, index) => (
            <Card key={entry.id} className="space-y-2 p-4">
              <div className="flex items-start gap-3">
                {entry.status === 'sending' ? (
                  <Loader2 className="mt-0.5 h-5 w-5 animate-spin text-blue-400" aria-label="Sending" />
                ) : entry.status === 'confirmed' ? (
                  <CheckCircle className="mt-0.5 h-5 w-5 text-green-400" aria-hidden="true" />
                ) : entry.status === 'failed' ? (
                  <XCircle className="mt-0.5 h-5 w-5 text-red-400" aria-hidden="true" />
                ) : entry.status === 'uncertain' ? (
                  <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-400" aria-hidden="true" />
                ) : null}
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-white">Recipient {index + 1} · {entry.amount} {entry.tokenType}</h3>
                  <p className="break-all font-mono text-xs text-gray-300">{entry.recipientAddress}</p>
                  <p className="text-sm text-gray-300">
                    {entry.status === 'sending' ? 'Submitting…' :
                      entry.status === 'confirmed' ? 'Confirmed' :
                        entry.status === 'submitted' ? 'Submitted; awaiting confirmation' :
                          entry.status === 'failed' ? 'Failed' : 'Status unknown'}
                    {entry.result?.transactionHash || entry.result?.transactionId
                      ? ` · Transaction ${entry.result.transactionHash ?? entry.result.transactionId}`
                      : ''}
                  </p>
                  {entry.error && <p role="alert" className="text-sm text-red-300">{entry.error}</p>}
                </div>
                {(entry.status === 'uncertain' || entry.status === 'submitted') && onCheckStatus && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => void checkStatus(entry)}
                    disabled={checkingId !== null}
                  >
                    {checkingId === entry.id ? 'Checking…' : 'Check status'}
                  </Button>
                )}
              </div>
            </Card>
          ))}
          {phase === 'submitting' && <p className="text-sm text-gray-300">Submitting payments individually in order.</p>}
          {phase === 'results' && (
            <Button type="button" onClick={startOver}>Start another batch</Button>
          )}
        </div>
      )}
    </div>
  );
}
