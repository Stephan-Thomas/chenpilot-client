import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import BatchPaymentForm from './BatchPaymentForm';

const firstAddress = `G${'A'.repeat(55)}`;
const secondAddress = `G${'B'.repeat(55)}`;

function fillPayment(row: number, destination: string, amount: string, asset = 'XLM') {
  fireEvent.change(screen.getByLabelText(`Recipient ${row} destination`), {
    target: { value: destination },
  });
  fireEvent.change(screen.getByLabelText(`Recipient ${row} amount`), {
    target: { value: amount },
  });
  fireEvent.change(screen.getByLabelText(`Recipient ${row} asset`), {
    target: { value: asset },
  });
}

describe('BatchPaymentForm', () => {
  it('reviews each destination, asset, and amount, then submits separate idempotent payments', async () => {
    const onSubmit = vi.fn().mockResolvedValue({ status: 'confirmed' });
    render(<BatchPaymentForm onSubmit={onSubmit} />);

    fillPayment(1, firstAddress, '2', 'XLM');
    fillPayment(2, secondAddress, '4.5', 'USDC');
    fireEvent.click(screen.getByRole('button', { name: 'Review 2 payments' }));

    expect(await screen.findByText(firstAddress)).toBeInTheDocument();
    expect(screen.getByText('2 XLM')).toBeInTheDocument();
    expect(screen.getByText('4.5 USDC')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Confirm and send 2 payments' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      recipientAddress: firstAddress,
      amount: '2',
      tokenType: 'XLM',
    });
    expect(onSubmit.mock.calls[1][0]).toMatchObject({
      recipientAddress: secondAddress,
      amount: '4.5',
      tokenType: 'USDC',
    });
    expect(onSubmit.mock.calls[0][1]).not.toBe(onSubmit.mock.calls[1][1]);
    expect(await screen.findAllByText('Confirmed', { exact: true })).toHaveLength(2);
  });

  it('reports partial failures per recipient and continues with later payments', async () => {
    const onSubmit = vi.fn()
      .mockRejectedValueOnce(new Error('Insufficient funds'))
      .mockResolvedValueOnce({ status: 'confirmed', transactionHash: 'hash-2' });
    render(<BatchPaymentForm onSubmit={onSubmit} />);

    fillPayment(1, firstAddress, '2');
    fillPayment(2, secondAddress, '4.5');
    fireEvent.click(screen.getByRole('button', { name: 'Review 2 payments' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm and send 2 payments' }));

    expect(await screen.findByText('Failed', { exact: true })).toBeInTheDocument();
    expect(screen.getByText(/Confirmed/)).toBeInTheDocument();
    expect(screen.getByText('Insufficient funds')).toBeInTheDocument();
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it('caps a batch at ten recipients', () => {
    render(<BatchPaymentForm onSubmit={vi.fn()} />);
    for (let count = 0; count < 8; count += 1) {
      fireEvent.click(screen.getByRole('button', { name: /Add recipient/ }));
    }
    expect(screen.getByRole('button', { name: 'Add recipient (10/10)' })).toBeDisabled();
    expect(screen.getAllByRole('heading', { name: /^Recipient \d+$/ })).toHaveLength(10);
  });
});
