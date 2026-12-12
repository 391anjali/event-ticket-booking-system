# Test Report

- **Suite:** `backend/` API tests (Vitest + Supertest)
- **Command:** `npm run test:coverage` (run from `backend/`)
- **Date:** 2026-12-13
- **Environment:** Node.js 24, SQLite (file-backed `prisma/test.db`, same engine as production)

> Every test suite run starts from a freshly provisioned file-backed SQLite database and
> truncates all rows between tests, so cases are fully deterministic and independent.

## Summary

- **73 tests, 4 test files, all passing**
- **97.63% statements / 85.81% branches / 98.11% functions / 97.63% lines** (V8 coverage)
- Uncovered lines are mostly the double-safety `P2002` race catch (unique index hit by a
  concurrent duplicate insert) and the 500-path of the error handler, both of which are
  exercised implicitly rather than through deliberate faults.

## Coverage

```text

 RUN  v3.2.7 backend/
      Coverage enabled with v8

Environment variables loaded from .env
Prisma schema loaded from prisma/schema.prisma
Datasource "db": SQLite database "test.db" at "file:./test.db"

SQLite database test.db created at file:./test.db

🚀  Your database is now in sync with your Prisma schema. Done in 9ms

 ✓ tests/events.test.ts (38 tests) 663ms
 ✓ tests/bookings.test.ts (20 tests) 479ms
 ✓ tests/auth.test.ts (12 tests) 128ms
 ✓ tests/app.test.ts (3 tests) 34ms

 Test Files  4 passed (4)
      Tests  73 passed (73)
   Start at  16:59:09
   Duration  4.28s (transform 203ms, setup 28ms, collect 919ms, tests 1.30s, environment 1ms, prepare 257ms)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.63 |    85.81 |   98.11 |   97.63 |                   
 src               |     100 |    66.66 |     100 |     100 |                   
  app.ts           |     100 |    66.66 |     100 |     100 | 20                
 src/config        |     100 |        0 |     100 |     100 |                   
  env.ts           |     100 |        0 |     100 |     100 | 11-22             
 src/lib           |     100 |    91.66 |     100 |     100 |                   
  httpError.ts     |     100 |      100 |     100 |     100 |                   
  jwt.ts           |     100 |      100 |     100 |     100 |                   
  password.ts      |     100 |      100 |     100 |     100 |                   
  prisma.ts        |     100 |        0 |     100 |     100 | 11                
 src/middleware    |   93.44 |    74.07 |     100 |   93.44 |                   
  auth.ts          |   90.47 |     87.5 |     100 |   90.47 | 22-23             
  errorHandler.ts  |   88.23 |    28.57 |     100 |   88.23 | 19-20             
  validate.ts      |     100 |    91.66 |     100 |     100 | 14                
 src/modules/auth  |     100 |      100 |     100 |     100 |                   
  ...controller.ts |     100 |      100 |     100 |     100 |                   
  auth.routes.ts   |     100 |      100 |     100 |     100 |                   
  auth.schema.ts   |     100 |      100 |     100 |     100 |                   
  auth.service.ts  |     100 |      100 |     100 |     100 |                   
 ...dules/bookings |     100 |      100 |     100 |     100 |                   
  ...controller.ts |     100 |      100 |     100 |     100 |                   
  ...ngs.routes.ts |     100 |      100 |     100 |     100 |                   
  ...ngs.schema.ts |     100 |      100 |     100 |     100 |                   
  ...gs.service.ts |     100 |      100 |     100 |     100 |                   
 ...modules/events |   96.15 |    90.32 |   95.23 |   96.15 |                   
  ...controller.ts |     100 |      100 |     100 |     100 |                   
  events.routes.ts |     100 |      100 |     100 |     100 |                   
  events.schema.ts |     100 |      100 |   83.33 |     100 |                   
  ...ts.service.ts |   91.86 |       85 |     100 |   91.86 | 66-70,150-154     
 src/routes        |     100 |      100 |     100 |     100 |                   
  index.ts         |     100 |      100 |     100 |     100 |                   
-------------------|---------|----------|---------|---------|-------------------
```
