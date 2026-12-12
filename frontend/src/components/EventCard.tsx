/** Event card for the browse grid: category art band, details, seat state, Book button. */
import type { EventItem } from '../types';
import { categoryStyle, formatCurrency, formatDateTime, hasStarted } from '../utils/format';

interface EventCardProps {
  event: EventItem;
  onBook: (event: EventItem) => void;
}

function MapPinIcon() {
  return (
    <svg className="h-4 w-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M11.54 22.351l.07.04.028.016a.76.76 0 00.723 0l.028-.015.071-.041a25.18 25.18 0 012.634-1.844c1.675-1.07 3.49-2.495 4.9-4.177C21.102 14.997 22 13.156 22 11.23 22 6.6 18.067 3 13 3S4 6.6 4 11.23c0 1.926.898 3.767 2.729 5.947 1.41 1.682 3.225 3.107 4.9 4.177a25.18 25.18 0 002.634 1.844zM12 13a3 3 0 100-6 3 3 0 000 6z"
      />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg className="h-4 w-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M5.25 4.5A1.5 1.5 0 016.75 3h10.5a1.5 1.5 0 011.5 1.5V6h1a1.5 1.5 0 011.5 1.5v1.25h-22V7.5A1.5 1.5 0 012.25 6h1V4.5zM2.25 10.75h19.5v8A1.75 1.75 0 0120 20.5H4a1.75 1.75 0 01-1.75-1.75v-8z" />
    </svg>
  );
}

export default function EventCard({ event, onBook }: EventCardProps) {
  const started = hasStarted(event.dateTime);
  const soldOut = event.seatsAvailable === 0;
  const disabled = started || soldOut;

  const style = categoryStyle(event.category);

  const buttonLabel = started ? 'Event has started' : soldOut ? 'Sold out' : 'Book tickets';

  const seatHint = soldOut ? (
    <span className="text-xs font-semibold text-rose-600">Sold out</span>
  ) : event.seatsAvailable <= 10 ? (
    <span className="text-xs font-semibold text-amber-600">Only {event.seatsAvailable} seats left</span>
  ) : (
    <span className="text-xs font-medium text-slate-500">{event.seatsAvailable} seats available</span>
  );

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className={`relative bg-gradient-to-br ${style.gradient} px-5 py-6`}>
        <p className="absolute right-4 top-3 font-mono text-[11px] font-medium text-white/75">
          {event.eventCode}
        </p>
        <span
          className={`inline-flex rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ring-1 ${style.badge}`}
        >
          {event.category}
        </span>
        <h3 className="mt-2 text-xl font-bold leading-snug text-white drop-shadow-sm">{event.name}</h3>
      </div>

      <div className="flex flex-1 flex-col gap-3 px-5 py-4">
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <MapPinIcon />
          <span className="truncate">{event.venue}</span>
        </p>
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <CalendarIcon />
          {formatDateTime(event.dateTime)}
        </p>

        <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4">
          <div>
            <p className="text-lg font-bold text-indigo-600">{formatCurrency(event.ticketPrice)}</p>
            <p className="text-[11px] text-slate-400">per ticket</p>
          </div>
          {seatHint}
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={() => onBook(event)}
          className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition enabled:hover:bg-indigo-500 enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {buttonLabel}
        </button>
      </div>
    </article>
  );
}
