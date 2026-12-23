export interface TransactionAnnotation {
  category: string;
  note: string;
  updatedAt: string;
}

const STORAGE_KEY = "transaction_private_annotations";

function readStorage(): Record<string, TransactionAnnotation> {
  if (typeof window === "undefined") return {};
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? parsed as Record<string, TransactionAnnotation>
      : {};
  } catch {
    return {};
  }
}

function writeStorage(value: Record<string, TransactionAnnotation>): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Keep annotations usable in memory even when browser storage is unavailable.
  }
}

export function readTransactionAnnotation(transactionHash: string): TransactionAnnotation | null {
  return readStorage()[transactionHash] ?? null;
}

export function saveTransactionAnnotation(
  transactionHash: string,
  category: string,
  note: string,
): TransactionAnnotation | null {
  const normalizedCategory = category.trim().slice(0, 32);
  const normalizedNote = note.trim().slice(0, 500);
  if (!normalizedCategory && !normalizedNote) {
    deleteTransactionAnnotation(transactionHash);
    return null;
  }
  const annotations = readStorage();
  const annotation = {
    category: normalizedCategory,
    note: normalizedNote,
    updatedAt: new Date().toISOString(),
  };
  annotations[transactionHash] = annotation;
  writeStorage(annotations);
  return annotation;
}

export function deleteTransactionAnnotation(transactionHash: string): void {
  const annotations = readStorage();
  delete annotations[transactionHash];
  writeStorage(annotations);
}
