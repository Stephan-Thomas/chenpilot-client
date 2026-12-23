import { beforeEach, describe, expect, it } from "vitest";
import {
  deleteTransactionAnnotation,
  readTransactionAnnotation,
  saveTransactionAnnotation,
} from "./transactionAnnotations";

describe("transactionAnnotations", () => {
  beforeEach(() => localStorage.clear());

  it("stores a private category and note by transaction hash", () => {
    const saved = saveTransactionAnnotation("hash-1", "Travel", "Airport payment");

    expect(saved?.category).toBe("Travel");
    expect(saved?.note).toBe("Airport payment");
    expect(readTransactionAnnotation("hash-1")?.category).toBe("Travel");
  });

  it("clears private details when category and note are empty", () => {
    saveTransactionAnnotation("hash-1", "Travel", "Airport payment");
    expect(saveTransactionAnnotation("hash-1", "", "")).toBeNull();
    expect(readTransactionAnnotation("hash-1")).toBeNull();
  });

  it("deletes private details explicitly", () => {
    saveTransactionAnnotation("hash-1", "Travel", "Airport payment");
    deleteTransactionAnnotation("hash-1");
    expect(readTransactionAnnotation("hash-1")).toBeNull();
  });
});
