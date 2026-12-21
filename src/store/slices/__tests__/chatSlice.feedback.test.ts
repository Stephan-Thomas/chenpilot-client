import { describe, expect, it, beforeEach } from "vitest";
import chatReducer, {
  loadConversationsLocally,
  saveConversationLocally,
  setConversations,
  setCurrentConversation,
  setMessageFeedback,
  setMessages,
} from "../chatSlice";
import type { ChatMessage, Conversation, MessageFeedback } from "@/types";

const feedback: MessageFeedback = {
  rating: "down",
  comment: "Too brief",
  submittedAt: "2026-10-20T00:00:00.000Z",
};
const answer: ChatMessage = {
  id: "answer-1",
  type: "agent",
  content: "Answer",
  timestamp: "2026-10-20T00:00:00.000Z",
};
const conversation: Conversation = {
  id: "conversation-1",
  title: "Feedback persistence",
  isActive: true,
  createdAt: "2026-10-20T00:00:00.000Z",
  updatedAt: "2026-10-20T00:00:00.000Z",
  userId: "user-1",
  messageCount: 1,
};

beforeEach(() => localStorage.clear());

describe("chat feedback", () => {
  it("sets and clears feedback, and ignores unknown message ids", () => {
    let state = chatReducer(undefined, setMessages([answer]));
    state = chatReducer(
      state,
      setMessageFeedback({ messageId: "answer-1", feedback }),
    );
    expect(state.messages[0].metadata?.feedback).toEqual(feedback);

    const unchanged = chatReducer(
      state,
      setMessageFeedback({ messageId: "missing", feedback }),
    );
    expect(unchanged.messages[0].metadata?.feedback).toEqual(feedback);

    state = chatReducer(
      state,
      setMessageFeedback({ messageId: "answer-1", feedback: null }),
    );
    expect(state.messages[0].metadata?.feedback).toBeUndefined();
  });

  it("persists feedback through saveConversationLocally and a localStorage reload", () => {
    let state = chatReducer(undefined, setMessages([answer]));
    state = chatReducer(
      state,
      setMessageFeedback({ messageId: "answer-1", feedback }),
    );
    chatReducer(state, saveConversationLocally(conversation));

    const restored = chatReducer(undefined, loadConversationsLocally());
    expect(restored.conversations[0].messages?.[0].metadata?.feedback).toEqual(
      feedback,
    );
  });

  it("persists active feedback updates without requiring a separate conversation save", () => {
    let state = chatReducer(undefined, setConversations([conversation]));
    state = chatReducer(state, setCurrentConversation(conversation));
    state = chatReducer(state, setMessages([answer]));
    state = chatReducer(
      state,
      setMessageFeedback({ messageId: "answer-1", feedback }),
    );

    const storedHistory = JSON.parse(localStorage.getItem("chat_history") || "{}");
    const storedConversations = JSON.parse(localStorage.getItem("conversations") || "[]");
    expect(storedHistory[conversation.id][0].metadata.feedback).toEqual(feedback);
    expect(storedConversations[0].messages[0].metadata.feedback).toEqual(feedback);
  });

  it("removes feedback from a saved conversation that is not currently open", () => {
    const answerWithFeedback = {
      ...answer,
      metadata: { feedback },
    };
    const savedConversation = { ...conversation, messages: [answerWithFeedback] };
    let state = chatReducer(undefined, setConversations([savedConversation]));
    state = chatReducer(
      state,
      setMessageFeedback({
        conversationId: conversation.id,
        messageId: "answer-1",
        feedback: null,
      }),
    );

    expect(state.conversations[0].messages?.[0].metadata?.feedback).toBeUndefined();
    expect(JSON.parse(localStorage.getItem("conversations") || "[]")[0].messages[0].metadata.feedback).toBeUndefined();
  });
});
