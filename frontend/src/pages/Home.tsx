/**
 * Public dashboard: upcoming events with hero search, advanced filters
 * (venue, category, date range, price range) and the booking flow.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import EventCard from '../components/EventCard';
import BookingModal from '../components/BookingModal';
import Spinner from '../components/Spinner';
import { ApiError, eventsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { EventFilters, EventItem } from '../types';

const CATEGORIES = ['All', 'concert', 'conference', 'sports', 'theatre'] as const;

const emptyFilters: EventFilters = {
  name: '',
  venue: '',
  category: '',
  dateFrom: '',
  dateTo: '',
  minPrice: undefined,
  maxPrice: undefined,
};

function hasActiveFilters(filters: EventFilters): boolean {
  return (
    filters.name !== '' ||
    filters.venue !== '' ||
    filters.category !== '' ||
    filters.dateFrom !== '' ||
    filters.dateTo !== '' ||
    filters.minPrice !== undefined ||
    filters.maxPrice !== undefined
  );
}

export default function Home() {
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [filters, setFilters] = useState<EventFilters>(emptyFilters);
  const [bookingEvent, setBookingEvent] = useState<EventItem | null>(null);

  const active = hasActiveFilters(filters);
  const activeFiltersRef = useMemo(() => filters, [filters]);

  const load = useCallback(
    async (currentFilters: EventFilters) => {
      setLoading(true);
      setLoadError(null);
      setNeedsAuth(false);
      try {
        const data = hasActiveFilters(currentFilters)
          ? await eventsApi.search(currentFilters)
          : await eventsApi.list();
        setEvents(data);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          // The events API is protected per the assessment spec: invite sign-in.
          setNeedsAuth(true);
        } else {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Could not load events. Is the backend running on port 4001?',
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // Debounced reload whenever filters change (skip the very first render).
  const [firstRender, setFirstRender] = useState(true);
  useEffect(() => {
    if (firstRender) {
      setFirstRender(false);
      void load(activeFiltersRef);
      return;
    }
    const timer = setTimeout(() => void load(activeFiltersRef), 300);
    return () => clearTimeout(timer);
  }, [activeFiltersRef, firstRender, load]);

  const updateFilter = (patch: Partial<EventFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
  };

  const clearFilters = () => setFilters(emptyFilters);

  const handleBook = (event: EventItem) => {
    if (!isAuthenticated) {
      toast.push('info', 'Please sign in to book tickets.');
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    setBookingEvent(event);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Hero */}
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 px-6 py-10 text-white shadow-lg sm:px-10 sm:py-14">
        <p className="text-sm font-semibold uppercase tracking-widest text-white/70">
          Event Ticket Booking System
        </p>
        <h1 className="mt-2 max-w-2xl text-3xl font-bold leading-tight sm:text-4xl">
          Discover and book your next experience
        </h1>
        <p className="mt-3 max-w-xl text-sm text-white/80 sm:text-base">
          Concerts, conferences, sports and theatre - all upcoming events in one place.
          Sign in, pick your seats and you are done.
        </p>

        <div className="mt-6 flex max-w-xl gap-2">
          <input
            type="search"
            value={filters.name ?? ''}
            onChange={(e) => updateFilter({ name: e.target.value })}
            placeholder="Search events by name..."
            className="w-full rounded-xl border-0 bg-white/95 px-4 py-3 text-sm text-slate-800 placeholder-slate-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-white"
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {CATEGORIES.map((category) => {
            const isSelected =
              category === 'All' ? filters.category === '' : filters.category === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() =>
                  updateFilter({ category: category === 'All' ? '' : category })
                }
                className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition ${
                  isSelected
                    ? 'bg-white text-indigo-700 shadow'
                    : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </section>

      {/* Advanced filters */}
      <section className="mt-6 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <label className="block">
            <span className="text-xs font-medium text-slate-500">Venue</span>
            <input
              type="text"
              value={filters.venue ?? ''}
              onChange={(e) => updateFilter({ venue: e.target.value })}
              placeholder="Any venue"
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm focus:border-indigo-500"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-500">From date</span>
            <input
              type="date"
              value={filters.dateFrom ?? ''}
              onChange={(e) => updateFilter({ dateFrom: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm focus:border-indigo-500"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-500">To date</span>
            <input
              type="date"
              value={filters.dateTo ?? ''}
              onChange={(e) => updateFilter({ dateTo: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm focus:border-indigo-500"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-500">Min price (Rs)</span>
            <input
              type="number"
              min={0}
              value={filters.minPrice ?? ''}
              onChange={(e) =>
                updateFilter({ minPrice: e.target.value === '' ? undefined : Number(e.target.value) })
              }
              placeholder="0"
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm focus:border-indigo-500"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-500">Max price (Rs)</span>
            <input
              type="number"
              min={0}
              value={filters.maxPrice ?? ''}
              onChange={(e) =>
                updateFilter({ maxPrice: e.target.value === '' ? undefined : Number(e.target.value) })
              }
              placeholder="Any"
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm focus:border-indigo-500"
            />
          </label>
          <div className="flex items-end">
            <button
              type="button"
              onClick={clearFilters}
              disabled={!active}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
            >
              Clear filters
            </button>
          </div>
        </div>
      </section>

      {/* Results */}
      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            {active ? 'Search results' : 'Upcoming events'}
            {!loading && !needsAuth && (
              <span className="ml-2 text-sm font-normal text-slate-500">
                ({events.length} event{events.length === 1 ? '' : 's'})
              </span>
            )}
          </h2>
          {loading && <Spinner className="h-5 w-5 text-indigo-500" />}
        </div>

        {needsAuth ? (
          <div className="mt-6 rounded-2xl bg-white p-10 text-center ring-1 ring-slate-200">
            <h3 className="text-lg font-semibold text-slate-900">Sign in to browse and book events</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              The events catalogue is available to signed-in users. Create a free account or use a
              demo account (user@ticketflow.dev / User@123) to explore.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                to="/login"
                className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Create account
              </Link>
            </div>
          </div>
        ) : loadError ? (
          <div className="mt-6 rounded-2xl bg-rose-50 p-6 text-center ring-1 ring-rose-200">
            <p className="font-medium text-rose-700">{loadError}</p>
          </div>
        ) : loading ? (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-72 animate-pulse rounded-2xl bg-slate-200/70" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="mt-6 rounded-2xl bg-white p-10 text-center ring-1 ring-slate-200">
            <p className="text-lg font-semibold text-slate-800">No events match your search</p>
            <p className="mt-1 text-sm text-slate-500">
              Try clearing the filters - new events are added regularly.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500"
            >
              Show all events
            </button>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} onBook={handleBook} />
            ))}
          </div>
        )}
      </section>

      <BookingModal
        event={bookingEvent}
        onClose={() => setBookingEvent(null)}
        onBooked={() => void load(filters)}
      />
    </div>
  );
}
