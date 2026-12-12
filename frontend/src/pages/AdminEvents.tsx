/**
 * Admin event management: create, update and delete events, add seats.
 * Only reachable for the admin role (guarded in App routes).
 */
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import ConfirmDialog from '../components/ConfirmDialog';
import Modal from '../components/Modal';
import Spinner from '../components/Spinner';
import { eventsApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import type { EventItem } from '../types';
import { formatCurrency, formatDateShort, isoToLocalInput, localInputToIso } from '../utils/format';

const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];

const emptyForm = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'concert',
  dateTime: '',
  price: '',
  seatsAvailable: '',
};

type EventForm = typeof emptyForm;

/** Convert an event (or the empty form) into form state. */
function toForm(event: EventItem | null): EventForm {
  if (!event) {
    // Default: 7 days from now at 19:00 local time.
    const defaultDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    defaultDate.setHours(19, 0, 0, 0);
    return {
      ...emptyForm,
      category: 'concert',
      dateTime: isoToLocalInput(defaultDate.toISOString()),
    };
  }
  return {
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    dateTime: isoToLocalInput(event.dateTime),
    price: String(event.ticketPrice),
    seatsAvailable: String(event.seatsAvailable),
  };
}

function formToInput(form: EventForm) {
  return {
    eventCode: form.eventCode.trim(),
    name: form.name.trim(),
    venue: form.venue.trim(),
    category: form.category,
    dateTime: localInputToIso(form.dateTime),
    price: Number(form.price),
    seatsAvailable: Number(form.seatsAvailable),
  };
}

function validateForm(form: EventForm): string | null {
  if (!form.eventCode.trim()) return 'Event code is required.';
  if (!form.name.trim()) return 'Name is required.';
  if (!form.venue.trim()) return 'Venue is required.';
  if (!form.dateTime) return 'Date and time are required.';
  const price = Number(form.price);
  if (Number.isNaN(price) || price < 0) return 'Price must be zero or greater.';
  const seats = Number(form.seatsAvailable);
  if (!Number.isInteger(seats) || seats < 0) return 'Seats must be a whole number of at least 0.';
  return null;
}

export default function AdminEvents() {
  const toast = useToast();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Create / edit form
  const [editing, setEditing] = useState<{ event: EventItem | null; form: EventForm } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Add seats
  const [seatsTarget, setSeatsTarget] = useState<EventItem | null>(null);
  const [seatsAmount, setSeatsAmount] = useState('50');
  const [seatsBusy, setSeatsBusy] = useState(false);

  // Delete
  const [deleting, setDeleting] = useState<EventItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setEvents(await eventsApi.list());
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load events.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setFormError(null);
    setEditing({ event: null, form: toForm(null) });
  };

  const openEdit = (event: EventItem) => {
    setFormError(null);
    setEditing({ event, form: toForm(event) });
  };

  const handleSave = async (formEvent: FormEvent) => {
    formEvent.preventDefault();
    if (!editing || saving) return;

    const validation = validateForm(editing.form);
    if (validation) {
      setFormError(validation);
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const payload = formToInput(editing.form);
      if (editing.event) {
        await eventsApi.update(editing.event.id, payload);
        toast.push('success', `"${payload.name}" was updated.`);
      } else {
        await eventsApi.create(payload);
        toast.push('success', `Event "${payload.name}" was created.`);
      }
      setEditing(null);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddSeats = async () => {
    if (!seatsTarget || seatsBusy) return;
    const seats = Number(seatsAmount);
    if (!Number.isInteger(seats) || seats < 1) {
      toast.push('error', 'Seats must be a whole number of at least 1.');
      return;
    }
    setSeatsBusy(true);
    try {
      await eventsApi.addSeats(seatsTarget.id, seats);
      toast.push('success', `Added ${seats} seats to "${seatsTarget.name}".`);
      setSeatsTarget(null);
      await load();
    } catch (err) {
      toast.push('error', err instanceof Error ? err.message : 'Could not add seats.');
    } finally {
      setSeatsBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting || deleteBusy) return;
    setDeleteBusy(true);
    try {
      await eventsApi.remove(deleting.id);
      toast.push('success', `"${deleting.name}" was deleted.`);
      setDeleting(null);
      await load();
    } catch (err) {
      toast.push('error', err instanceof Error ? err.message : 'Delete failed.');
      setDeleting(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Manage Events</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create, update and delete events, and top up seat inventory.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500"
        >
          Add event
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-8 w-8 text-indigo-500" />
        </div>
      ) : loadError ? (
        <div className="mt-8 rounded-2xl bg-rose-50 p-6 text-center ring-1 ring-rose-200">
          <p className="font-medium text-rose-700">{loadError}</p>
        </div>
      ) : events.length === 0 ? (
        <div className="mt-8 rounded-2xl bg-white p-12 text-center ring-1 ring-slate-200">
          <p className="text-lg font-semibold text-slate-800">No upcoming events</p>
          <p className="mt-1 text-sm text-slate-500">Create the first one to get started.</p>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Seats</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((event) => (
                <tr key={event.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{event.eventCode}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{event.name}</p>
                    <p className="text-xs text-slate-500">{event.venue}</p>
                  </td>
                  <td className="px-4 py-3 capitalize text-slate-600">{event.category}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDateShort(event.dateTime)}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {formatCurrency(event.ticketPrice)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`font-semibold ${
                        event.seatsAvailable === 0
                          ? 'text-rose-600'
                          : event.seatsAvailable <= 10
                            ? 'text-amber-600'
                            : 'text-slate-700'
                      }`}
                    >
                      {event.seatsAvailable}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(event)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSeatsAmount('50');
                          setSeatsTarget(event);
                        }}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-emerald-300 hover:text-emerald-600"
                      >
                        Add seats
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(event)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:border-rose-300 hover:bg-rose-50"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit dialog */}
      <Modal
        open={editing !== null}
        title={editing?.event ? 'Edit event' : 'Add event'}
        onClose={saving ? () => undefined : () => setEditing(null)}
      >
        {editing && (
          <form onSubmit={handleSave} className="space-y-4" noValidate>
            <div className="grid grid-cols-2 gap-3">
              <label className="col-span-2 block">
                <span className="text-sm font-medium text-slate-700">Event code</span>
                <input
                  type="text"
                  value={editing.form.eventCode}
                  onChange={(e) => setEditing({ ...editing, form: { ...editing.form, eventCode: e.target.value } })}
                  placeholder="e.g. ARS-MUM-27"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono focus:border-indigo-500"
                />
                <span className="mt-1 block text-xs text-slate-400">Must be unique across all events.</span>
              </label>

              <label className="col-span-2 block">
                <span className="text-sm font-medium text-slate-700">Name</span>
                <input
                  type="text"
                  value={editing.form.name}
                  onChange={(e) => setEditing({ ...editing, form: { ...editing.form, name: e.target.value } })}
                  placeholder="e.g. Arijit Singh Live in Concert"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500"
                />
              </label>

              <label className="col-span-2 block">
                <span className="text-sm font-medium text-slate-700">Venue</span>
                <input
                  type="text"
                  value={editing.form.venue}
                  onChange={(e) => setEditing({ ...editing, form: { ...editing.form, venue: e.target.value } })}
                  placeholder="e.g. DY Patil Stadium, Navi Mumbai"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Category</span>
                <select
                  value={editing.form.category}
                  onChange={(e) => setEditing({ ...editing, form: { ...editing.form, category: e.target.value } })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm capitalize focus:border-indigo-500"
                >
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Date &amp; time</span>
                <input
                  type="datetime-local"
                  value={editing.form.dateTime}
                  onChange={(e) => setEditing({ ...editing, form: { ...editing.form, dateTime: e.target.value } })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Ticket price (Rs)</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={editing.form.price}
                  onChange={(e) => setEditing({ ...editing, form: { ...editing.form, price: e.target.value } })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Seats available</span>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={editing.form.seatsAvailable}
                  onChange={(e) =>
                    setEditing({ ...editing, form: { ...editing.form, seatsAvailable: e.target.value } })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500"
                />
              </label>
            </div>

            {formError ? (
              <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 ring-1 ring-rose-200">
                {formError}
              </p>
            ) : null}

            <div className="flex justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setEditing(null)}
                disabled={saving}
                className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
              >
                Discard
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-50"
              >
                {saving && <Spinner className="h-4 w-4" />}
                {saving ? 'Saving...' : editing.event ? 'Save changes' : 'Create event'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Add seats dialog */}
      <Modal
        open={seatsTarget !== null}
        title="Add seats"
        onClose={seatsBusy ? () => undefined : () => setSeatsTarget(null)}
      >
        {seatsTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              <span className="font-semibold text-slate-900">{seatsTarget.name}</span> currently has{' '}
              <span className="font-semibold">{seatsTarget.seatsAvailable}</span> seats available.
            </p>
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Seats to add</span>
              <input
                type="number"
                min={1}
                step="1"
                value={seatsAmount}
                onChange={(e) => setSeatsAmount(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500"
              />
            </label>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setSeatsTarget(null)}
                disabled={seatsBusy}
                className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => void handleAddSeats()}
                disabled={seatsBusy}
                className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 disabled:opacity-50"
              >
                {seatsBusy && <Spinner className="h-4 w-4" />}
                {seatsBusy ? 'Adding...' : 'Add seats'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete confirmation */}
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this event?"
        message={
          deleting
            ? `"${deleting.name}" (${deleting.eventCode}) will be permanently deleted. Events with confirmed bookings cannot be deleted.`
            : ''
        }
        confirmLabel="Delete event"
        busy={deleteBusy}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
