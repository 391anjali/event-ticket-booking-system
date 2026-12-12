/**
 * Development seed data.
 *
 * Creates two demo accounts (admin + regular user), a realistic catalogue of
 * upcoming events across all categories, one past event (to demonstrate the
 * "past events are hidden and unbookable" rule) and one sample booking.
 *
 * Idempotent: users are upserted; events and bookings are recreated, so the
 * seed reflects the catalogue below exactly. Do NOT run on a production
 * database - it wipes bookings and events.
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const hoursFromNow = (days: number, hours: number, minutes = 0): Date =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000 + hours * 60 * 60 * 1000 + minutes * 60 * 1000);

interface SeedEvent {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  priceCents: number;
  seatsAvailable: number;
}

const events: SeedEvent[] = [
  {
    eventCode: 'ARS-MUM-26',
    name: 'Arijit Singh Live in Concert',
    venue: 'DY Patil Stadium, Navi Mumbai',
    category: 'concert',
    dateTime: hoursFromNow(12, 19, 30),
    priceCents: 250000, // Rs 2,500
    seatsAvailable: 5200,
  },
  {
    eventCode: 'TWI-BLR-27',
    name: 'TechWave India 2027 - Developers Conference',
    venue: 'Bengaluru International Exhibition Centre (BIEC)',
    category: 'conference',
    dateTime: hoursFromNow(24, 9, 30),
    priceCents: 499900, // Rs 4,999
    seatsAvailable: 800,
  },
  {
    eventCode: 'IND-AUS-T20',
    name: 'India vs Australia - 3rd T20 International',
    venue: 'Narendra Modi Stadium, Ahmedabad',
    category: 'sports',
    dateTime: hoursFromNow(16, 19, 30),
    priceCents: 180000, // Rs 1,800
    seatsAvailable: 48000,
  },
  {
    eventCode: 'HAM-MUM-26',
    name: 'Hamlet - The Shakespeare Company',
    venue: 'Prithvi Theatre, Mumbai',
    category: 'theatre',
    dateTime: hoursFromNow(7, 19, 0),
    priceCents: 120000, // Rs 1,200
    seatsAvailable: 180,
  },
  {
    eventCode: 'SUN-GOA-27',
    name: 'Sunburn Arena Fest - Goa',
    venue: 'Vagator Beach, North Goa',
    category: 'concert',
    dateTime: hoursFromNow(30, 16, 0),
    priceCents: 350000, // Rs 3,500
    seatsAvailable: 25000,
  },
  {
    eventCode: 'SPM-PUN-26',
    name: 'Startup Pitch Marathon',
    venue: 'TiE Pavilion, Pune',
    category: 'conference',
    dateTime: hoursFromNow(9, 10, 0),
    priceCents: 99900, // Rs 999
    seatsAvailable: 3, // nearly sold out - shows the "only N seats left" state
  },
  {
    eventCode: 'MCE-CHN-26',
    name: 'Margazhi Classical Evening',
    venue: 'Music Academy, Chennai',
    category: 'concert',
    dateTime: hoursFromNow(5, 18, 30),
    priceCents: 150000, // Rs 1,500
    seatsAvailable: 0, // sold out - shows the disabled booking state
  },
  {
    eventCode: 'RRR-DEL-26',
    name: 'Retro Rock Rewind (archived)',
    venue: 'Jawaharlal Nehru Stadium, Delhi',
    category: 'concert',
    dateTime: hoursFromNow(-5, 20, 0), // already happened: hidden from list/search
    priceCents: 100000, // Rs 1,000
    seatsAvailable: 500,
  },
];

async function main(): Promise<void> {
  // eslint-disable-next-line no-console
  console.log('Seeding the Event Ticket Booking database...');

  const adminEmail = 'admin@ticketflow.dev';
  const demoEmail = 'user@ticketflow.dev';

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: 'Platform Admin',
      email: adminEmail,
      passwordHash: await bcrypt.hash('Admin@123', 10),
      role: 'admin',
    },
  });

  const demoUser = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {},
    create: {
      name: 'Demo User',
      email: demoEmail,
      passwordHash: await bcrypt.hash('User@123', 10),
      role: 'user',
    },
  });

  // Recreate the catalogue so repeat seeds stay consistent.
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();

  const created: Record<string, string> = {};
  for (const event of events) {
    const row = await prisma.event.create({ data: event });
    created[event.eventCode] = row.id;
  }

  // A sample booking for the demo user: 2 tickets for Hamlet.
  const hamlet = events.find((e) => e.eventCode === 'HAM-MUM-26')!;
  await prisma.booking.create({
    data: {
      userId: demoUser.id,
      eventId: created['HAM-MUM-26'],
      tickets: 2,
      totalCents: hamlet.priceCents * 2,
      status: 'confirmed',
    },
  });
  await prisma.event.update({
    where: { id: created['HAM-MUM-26'] },
    data: { seatsAvailable: { decrement: 2 } },
  });

  // eslint-disable-next-line no-console
  console.log(`Seeded ${events.length} events, 1 sample booking.`);
  // eslint-disable-next-line no-console
  console.log(`Admin login: ${admin.email} / Admin@123`);
  // eslint-disable-next-line no-console
  console.log(`User login:  ${demoUser.email} / User@123`);
}

main()
  .catch((error) => {
    // eslint-disable-next-line no-console
    console.error(error);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
