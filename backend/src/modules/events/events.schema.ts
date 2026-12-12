/**
 * Zod schemas for event request payloads and search queries.
 *
 * Categories are intentionally a closed set matching the assessment
 * ("concert, conference, sports, theatre") so search-by-category and the
 * UI dropdown stay consistent.
 */
import { z } from 'zod';

export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

const eventCode = z
  .string({ required_error: 'eventCode is required' })
  .trim()
  .min(3, 'eventCode must be at least 3 characters')
  .max(30, 'eventCode must be at most 30 characters');

const name = z
  .string({ required_error: 'name is required' })
  .trim()
  .min(1, 'name is required')
  .max(200, 'name must be at most 200 characters');

const venue = z
  .string({ required_error: 'venue is required' })
  .trim()
  .min(1, 'venue is required')
  .max(200, 'venue must be at most 200 characters');

const category = z
  .string({ required_error: 'category is required' })
  .refine((value): value is EventCategory => (EVENT_CATEGORIES as readonly string[]).includes(value), {
    message: `category must be one of: ${EVENT_CATEGORIES.join(', ')}`,
  });

const dateTime = z.coerce.date({
  errorMap: () => ({ message: 'dateTime must be a valid ISO 8601 date string' }),
});

const price = z
  .number({ required_error: 'price is required', invalid_type_error: 'price must be a number' })
  .min(0, 'price must be zero or greater')
  .refine((value) => Math.round(value * 100) === value * 100, {
    message: 'price must have at most two decimal places',
  });

const seatsAvailable = z
  .number({
    required_error: 'seatsAvailable is required',
    invalid_type_error: 'seatsAvailable must be a number',
  })
  .int('seatsAvailable must be a whole number')
  .min(0, 'seatsAvailable must be zero or greater');

export const createEventSchema = z.object({
  eventCode,
  name,
  venue,
  category,
  dateTime,
  price,
  seatsAvailable,
});

export const updateEventSchema = z
  .object({
    eventCode: eventCode.optional(),
    name: name.optional(),
    venue: venue.optional(),
    category: category.optional(),
    dateTime: dateTime.optional(),
    price: price.optional(),
    seatsAvailable: seatsAvailable.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Provide at least one field to update',
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;

export const addSeatsSchema = z.object({
  seats: z
    .number({ required_error: 'seats is required', invalid_type_error: 'seats must be a number' })
    .int('seats must be a whole number')
    .min(1, 'seats must be at least 1'),
});

export type AddSeatsInput = z.infer<typeof addSeatsSchema>;

/** Turn empty query params into `undefined` so they are treated as "not set". */
const emptyToUndefined = <T>(schema: z.ZodType<T>) =>
  z.preprocess(
    (value) => (value === undefined || value === null || value === '' ? undefined : value),
    schema.optional(),
  );

export const searchEventsSchema = z.object({
  name: emptyToUndefined(z.string().trim()),
  venue: emptyToUndefined(z.string().trim()),
  category: emptyToUndefined(z.string().trim()),
  dateFrom: emptyToUndefined(
    z.coerce.date({ errorMap: () => ({ message: 'dateFrom must be a valid date' }) }),
  ),
  dateTo: emptyToUndefined(
    z.coerce.date({ errorMap: () => ({ message: 'dateTo must be a valid date' }) }),
  ),
  minPrice: emptyToUndefined(
    z.coerce
      .number({ invalid_type_error: 'minPrice must be a number' })
      .min(0, 'minPrice must be zero or greater'),
  ),
  maxPrice: emptyToUndefined(
    z.coerce
      .number({ invalid_type_error: 'maxPrice must be a number' })
      .min(0, 'maxPrice must be zero or greater'),
  ),
});

export type SearchEventsQuery = z.infer<typeof searchEventsSchema>;
