"use client";

import { ThumbsDown, ThumbsUp, Trash2, X } from "lucide-react";
import type { ChatMessage, MessageFeedback } from "@/types";

export interface FeedbackHistoryItem {
  conversationId: string;
  conversationTitle: string;
  message: ChatMessage;
  feedback: MessageFeedback;
}

interface FeedbackHistoryDialogProps {
  items: FeedbackHistoryItem[];
  onClose: () => void;
  onRemove: (conversationId: string, messageId: string) => void;
}

export function FeedbackHistoryDialog({ items, onClose, onRemove }: FeedbackHistoryDialogProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-history-title"
        className="max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-gray-700 bg-gray-950 p-5 text-white shadow-2xl"
      >
        <header className="mb-4 flex items-center justify-between gap-3">
          <h2 id="feedback-history-title" className="text-lg font-semibold">
            Agent response feedback
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close feedback history"
            className="rounded p-1 text-gray-400 hover:text-white"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </header>
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-400">No response feedback yet.</p>
        ) : (
          <ul className="divide-y divide-gray-800">
            {items.map((item) => {
              const content = item.message.content.replace(/\s+/g, " ").trim();
              const rating = item.feedback.rating === "up" ? "Helpful" : "Not helpful";
              return (
                <li key={`${item.conversationId}:${item.message.id}`} className="py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs text-gray-400">{item.conversationTitle}</p>
                      <p className="mt-1 line-clamp-3 break-words text-sm text-gray-100">{content}</p>
                      <p className="mt-2 flex items-center gap-1 text-xs text-gray-400">
                        {item.feedback.rating === "up" ? (
                          <ThumbsUp aria-hidden="true" className="h-3.5 w-3.5 text-green-400" />
                        ) : (
                          <ThumbsDown aria-hidden="true" className="h-3.5 w-3.5 text-red-400" />
                        )}
                        {rating}
                      </p>
                      {item.feedback.comment ? (
                        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-300">
                          {item.feedback.comment}
                        </p>
                      ) : null}
                      <time className="mt-1 block text-[11px] text-gray-500" dateTime={item.feedback.submittedAt}>
                        {new Date(item.feedback.submittedAt).toLocaleString()}
                      </time>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemove(item.conversationId, item.message.id)}
                      aria-label={`Remove feedback for ${item.conversationTitle}`}
                      title="Remove feedback"
                      className="shrink-0 rounded p-2 text-gray-400 hover:bg-gray-800 hover:text-red-300"
                    >
                      <Trash2 aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}