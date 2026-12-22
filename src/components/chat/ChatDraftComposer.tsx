"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  archiveChatDraft,
  clearChatDraftHistory,
  getChatDraft,
  getChatDraftHistory,
  setChatDraft,
} from "@/utils/format";
import { ChatAttachmentReview } from './ChatAttachmentReview';

const DRAFT_WRITE_DELAY_MS = 300;

interface ChatDraftComposerProps {
  conversationId: string | null;
  value: string;
  onChange: (value: string) => void;
  onEnter?: () => void;
  disabled?: boolean;
  placeholder?: string;
  inputRef?: React.Ref<HTMLInputElement>;
  onAttachmentsConfirmed?: (files: File[]) => Promise<void> | void;
}

export function ChatDraftComposer({
  conversationId,
  value,
  onChange,
  onEnter,
  disabled = false,
  placeholder = "Ask ChenPilot...",
  inputRef,
  onAttachmentsConfirmed,
}: ChatDraftComposerProps) {
  const valueRef = useRef(value);
  valueRef.current = value;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [showRestoredHint, setShowRestoredHint] = useState(false);
  const [draftHistory, setDraftHistory] = useState(() =>
    conversationId ? getChatDraftHistory(conversationId) : [],
  );

  useEffect(() => {
    const id = conversationId;
    return () => {
      if (id) setChatDraft(id, valueRef.current);
    };
  }, [conversationId]);

  useEffect(() => {
    if (!conversationId) {
      setShowRestoredHint(false);
      return;
    }
    const draft = getChatDraft(conversationId);
    if (draft !== valueRef.current) onChangeRef.current(draft);
    setDraftHistory(getChatDraftHistory(conversationId));
    setShowRestoredHint(Boolean(draft));
  }, [conversationId]);

  useEffect(() => {
    if (!conversationId) return;
    const timer = window.setTimeout(() => {
      setChatDraft(conversationId, value);
    }, DRAFT_WRITE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [conversationId, value]);

  return (
    <>
      {onAttachmentsConfirmed ? (
        <ChatAttachmentReview onConfirm={onAttachmentsConfirmed} />
      ) : null}
      {showRestoredHint && value ? (
        <p className="mb-2 text-xs text-gray-500" role="status">
          Restored draft
        </p>
      ) : null}
      {draftHistory.length > 0 && conversationId ? (
        <details className="mb-3 text-xs text-gray-400">
          <summary className="w-fit cursor-pointer hover:text-white">
            Draft history ({draftHistory.length})
          </summary>
          <div className="mt-2 space-y-2">
            <ul className="max-h-40 space-y-1 overflow-y-auto">
              {draftHistory.map((draft, index) => (
                <li key={`${draft.updatedAt}-${index}`}>
                  <button
                    type="button"
                    onClick={() => {
                      archiveChatDraft(conversationId, value);
                      setChatDraft(conversationId, draft.text);
                      onChange(draft.text);
                      setDraftHistory(getChatDraftHistory(conversationId));
                      setShowRestoredHint(true);
                    }}
                    className="w-full truncate rounded px-2 py-1 text-start hover:bg-gray-800 hover:text-white"
                    title={draft.text}
                    aria-label={`Restore draft: ${draft.text}`}
                  >
                    {draft.text}
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => {
                clearChatDraftHistory(conversationId);
                setDraftHistory([]);
              }}
              className="text-red-300 hover:text-red-200"
            >
              Clear draft history
            </button>
          </div>
        </details>
      ) : null}
      <input
        ref={inputRef}
        value={value}
        onBeforeInput={(event) => {
          const input = event.currentTarget;
          if (
            conversationId &&
            value &&
            input.selectionStart === 0 &&
            input.selectionEnd === input.value.length
          ) {
            archiveChatDraft(conversationId, value);
            setDraftHistory(getChatDraftHistory(conversationId));
          }
        }}
        onChange={(event) => {
          setShowRestoredHint(false);
          onChange(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            onEnter?.();
          }
        }}
        placeholder={placeholder}
        disabled={disabled}
        aria-label="Message"
        className="w-full bg-transparent border-none text-white placeholder:text-gray-500 focus:outline-none text-lg mb-4"
      />
    </>
  );
}
