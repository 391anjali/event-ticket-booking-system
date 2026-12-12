/**
 * My Bookings: the signed-in user's bookings, newest first, with
 * cancellation for confirmed bookings on events that have not started.
 */
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';
import Spinner from '../components/Spinner';
import { bookingsApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import type { Booking } from '../types';
import { formatCurrency, formatDateTime, hasStarted } from '../utils/format';

export default function MyBookings() {
  const toast = useToast();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setBookings(await bookingsApi.mine());
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load your bookings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const canCancel = (booking: Booking) =>
    booking.status === 'confirmed' && !hasStarted(booking.event.dateTime);

  const confirmCancel = async () => {
    if (!cancelling) return;
    setBusy(true);
    try {
      await bookingsApi.cancel(cancelling.id);
      toast.push('success', `Booking for "${cancelling.event.name}" was cancelled. Tickets returned.`);
      setCancelling(null);
      await load();
    } catch (err) {
      toast.push('error', err instanceof Error ? err.message : 'Cancellation failed.');
    } finally {
      setBusy(false);
    }
  };

  const activeBookings = bookings.filter((b) => b.status === 'confirmed');
  const cancelledBookings = bookings.filter((b) => b.status === 'cancelled');

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-bold text-slate-900">My Bookings</h1>
        <Link to="/" className="text-sm font-semibold text-indigo-600 hover:text-indigo-500">
          Browse events
        </Link>
      </div>
      <p className="mt-1 text-sm text-slate-500">
        Your confirmed and cancelled tickets, with the price locked in at booking time.
      </p>

      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-8 w-8 text-indigo-500" />
        </div>
      ) : loadError ? (
        <div className="mt-8 rounded-2xl bg-rose-50 p-6 text-center ring-1 ring-rose-200">
          <p className="font-medium text-rose-700">{loadError}</p>
        </div>
      ) : bookings.length === 0 ? (
        <div className="mt-8 rounded-2xl bg-white p-12 text-center ring-1 ring-slate-200">
          <p className="text-lg font-semibold text-slate-800">No bookings yet</p>
          <p className="mt-1 text-sm text-slate-500">
            When you book tickets they will show up here, ready to cancel until the event starts.
          </p>
          <Link
            to="/"
            className="mt-5 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
          >
            Find an event
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          <section>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Confirmed ({activeBookings.length})
            </h2>
            {activeBookings.length === 0 ? (
              <p className="mt-3 rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-500">
                No active bookings right now.
              </p>
            ) : (
              <div className="mt-3 space-y-4">
                {activeBookings.map((booking) => (
                  <BookingRow
                    key={booking.id}
                    booking={booking}
                    onCancel={canCancel(booking) ? () => setCancelling(booking) : undefined}
                  />
                ))}
              </div>
            )}
          </section>

          {cancelledBookings.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Cancelled ({cancelledBookings.length})
              </h2>
              <div className="mt-3 space-y-4 opacity-70">
                {cancelledBookings.map((booking) => (
                  <BookingRow key={booking.id} booking={booking} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <ConfirmDialog
        open={cancelling !== null}
        title="Cancel this booking?"
        message={
          cancelling
            ? `This will cancel ${cancelling.tickets} ticket(s) for "${cancelling.event.name}" and return them to the event. This cannot be undone.`
            : ''
        }
        confirmLabel="Cancel booking"
        busy={busy}
        onConfirm={() => void confirmCancel()}
        onCancel={() => setCancelling(null)}
      />
    </div>
  );
}

interface BookingRowProps {
  booking: Booking;
  onCancel?: () => void;
}

function BookingRow({ booking, onCancel }: BookingRowProps) {
  const confirmed = booking.status === 'confirmed';

  return (
    <article className="flex flex-col gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:flex-row sm:items-center">
      <div className="flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold text-slate-900">{booking.event.name}</h3>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ring-1 ${
              confirmed
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                : 'bg-rose-50 text-rose-600 ring-rose-200'
            }`}
          >
            {booking.status}
          </span>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          {formatDateTime(booking.event.dateTime)} · {booking.event.venue}
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Booked on {formatDateTime(booking.bookedAt)} · Code {booking.event.eventCode}
        </p>
      </div>

      <div className="sm:text-right">
        <p className="text-sm font-medium text-slate-600">
          {booking.tickets} ticket{booking.tickets > 1 ? 's' : ''}
        </p>
        <p className="text-lg font-bold text-indigo-600">{formatCurrency(booking.totalPrice)}</p>
      </div>

      <div className="sm:w-32">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="w-full rounded-xl border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-600 transition hover:bg-rose-50"
          >
            Cancel
          </button>
        ) : confirmed ? (
          <p className="text-center text-xs text-slate-400">Event started - cannot cancel</p>
        ) : null}
      </div>
    </article>
  );
}
