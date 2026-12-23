import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ChatMessage } from "@/types";
import { FeedbackHistoryDialog } from "./FeedbackHistoryDialog";

const message: ChatMessage = {
  id: "answer-1",
  type: "agent",
  content: "A helpful answer",
  timestamp: "2026-10-20T00:00:00.000Z",
};

describe("FeedbackHistoryDialog", () => {
  it("shows submitted feedback and exposes a remove action", () => {
    const onRemove = vi.fn();
    render(
      <FeedbackHistoryDialog
        items={[
          {
            conversationId: "conversation-1",
            conversationTitle: "Wallet help",
            message,
            feedback: {
              rating: "down",
              comment: "Needs a source",
              submittedAt: "2026-10-20T00:00:00.000Z",
            },
          },
        ]}
        onClose={vi.fn()}
        onRemove={onRemove}
      />,
    );

    expect(screen.getByText("A helpful answer")).toBeInTheDocument();
    expect(screen.getByText("Needs a source")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove feedback for Wallet help" }));
    expect(onRemove).toHaveBeenCalledWith("conversation-1", "answer-1");
  });

  it("shows an empty state", () => {
    render(<FeedbackHistoryDialog items={[]} onClose={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByText("No response feedback yet.")).toBeInTheDocument();
  });
});