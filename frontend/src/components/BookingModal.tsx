/** Booking dialog: choose ticket count, see the live total, confirm. */
import { useState } from 'react';
import Modal from './Modal';
import Spinner from './Spinner';
import { eventsApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import type { EventItem } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';

interface BookingModalProps {
  event: EventItem | null;
  onClose: () => void;
  onBooked: () => void;
}

export default function BookingModal({ event, onClose, onBooked }: BookingModalProps) {
  const toast = useToast();
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!event) {
    return null;
  }

  const maxTickets = event.seatsAvailable;
  const total = event.ticketPrice * tickets;

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await eventsApi.book(event.id, tickets);
      toast.push('success', `Booked ${tickets} ticket${tickets > 1 ? 's' : ''} for ${event.name}!`);
      onBooked();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      title="Book tickets"
      onClose={submitting ? () => undefined : onClose}
      footer={
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Total</p>
            <p className="text-lg font-bold text-slate-900">{formatCurrency(total)}</p>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-50"
            >
              {submitting && <Spinner className="h-4 w-4" />}
              {submitting ? 'Booking...' : 'Confirm booking'}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200">
          <p className="font-semibold text-slate-900">{event.name}</p>
          <p className="mt-1 text-sm text-slate-500">
            {formatDateTime(event.dateTime)} · {event.venue}
          </p>
        </div>

        <label className="block">
          <span className="text-sm font-medium text-slate-700">Number of tickets</span>
          <input
            type="number"
            min={1}
            max={maxTickets}
            value={tickets}
            autoFocus
            onChange={(e) => {
              const value = Number(e.target.value);
              if (Number.isNaN(value)) return;
              setTickets(Math.max(1, Math.min(maxTickets, Math.floor(value))));
            }}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm shadow-sm focus:border-indigo-500"
          />
          <span className="mt-1 block text-xs text-slate-400">
            {formatCurrency(event.ticketPrice)} per ticket · {maxTickets} seat{maxTickets === 1 ? '' : 's'} available
          </span>
        </label>

        {error ? (
          <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 ring-1 ring-rose-200">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
