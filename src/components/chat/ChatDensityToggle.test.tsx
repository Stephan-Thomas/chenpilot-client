import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChatDensityToggle } from './ChatDensityToggle';

describe('ChatDensityToggle', () => {
  it('exposes the selected density and reports changes', () => {
    const onChange = vi.fn();
    render(<ChatDensityToggle density="spacious" onChange={onChange} />);

    expect(screen.getByRole('group', { name: 'Message density' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Spacious' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Compact' })).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(screen.getByRole('button', { name: 'Compact' }));
    expect(onChange).toHaveBeenCalledWith('compact');
  });
});