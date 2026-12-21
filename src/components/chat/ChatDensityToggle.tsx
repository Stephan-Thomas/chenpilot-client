'use client';

import type { ChatDensity } from '@/utils/chatDensity';

interface ChatDensityToggleProps {
  density: ChatDensity;
  onChange: (density: ChatDensity) => void;
}

const OPTIONS: ReadonlyArray<{ value: ChatDensity; label: string }> = [
  { value: 'spacious', label: 'Spacious' },
  { value: 'compact', label: 'Compact' },
];

export function ChatDensityToggle({ density, onChange }: ChatDensityToggleProps) {
  return (
    <div
      role="group"
      aria-label="Message density"
      className="inline-flex items-center rounded-md border border-gray-700 bg-gray-900 p-0.5"
    >
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={density === option.value}
          onClick={() => onChange(option.value)}
          className={`rounded px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${
            density === option.value
              ? 'bg-gray-700 text-white'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}