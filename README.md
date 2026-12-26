# Dejene Lemessa Group demo

Clickable demonstration with sample data. Three divisions under one central management layer, in English and Amharic.

## Run it
* `npm install`, then `npm run dev`. Tests: `npm test`.
* Two browser windows on the same address share one copy, held in memory until the program stops.

## Publish on Vercel
1. Keep `node_modules` and `dist` out of git. Do commit the `api` folder.
2. Import the repository in Vercel. It finds Vite by itself: build command `npm run build`, output `dist`.
3. For shared data, open Storage in the Vercel project, add an Upstash Redis store and connect it. It sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Deploy again.
4. The top bar should say "Shared, live". Without the store it says "This device only" and still works.

Anyone with the link can change the shared copy, so protect the address or share it with care. The data starts fresh each morning.

## Signing in
* 42 jobs in central management and three companies. Each person first chooses the company they work for, then signs in. An account of another company is refused.
* Each company has its own head, finance head, accountant, bookkeeper, cashier and work staff, with their own pages. The demo accounts are listed on the sign in page by department.
* Nobody touches the page for 15 minutes: it warns, then signs out. To see another job, sign out and sign in as that person.
* Light and dark mode, English and Amharic, and CSV downloads need no setup.

## Public pages
* `/catalogue`, `/apartments` and `/membership` need no account. Visitors search products and ask for a quotation, ask about a home, or register for the gym. Limits are in `src/web.ts`, pages in `src/public.tsx`, the staff list in `src/webdesk.tsx`.
* Photos are in `public/photos`, all free samples. Replace a file under the same name to change it. Sources:
  * rawpixel, CC0: images 5912508 (tap), 5925137 (shower), 5903477 (toilet), 6042971 (basin), 6043329 (tub), 6042774 (suite and tiles)
  * Wikimedia Commons: Black and white facade (tower, CC0), Kurzhanteln 2 x 15 kg 2v2 (gym, CC0), Exercise equipment (classes, public domain)

## Where things are
* Rules and limits `src/rules.ts`, actions `src/engine.ts`, books and payroll `src/books.ts`, sample data `src/seed.ts`
* Amharic words `src/i18n/am.ts`, one line each: `English|Amharic`
* Staff screens `src/work.tsx` (bills, accountants, cashier) and `src/crew.tsx` (attendance, site store, trainer, therapist)
* Company heads, finance heads and the paper trail `src/team.tsx` and `src/trail.ts`, trade screens `src/trades.tsx` (collection, showroom floor, measuring, teams, buying, homes, gym rounds)
* Customer orders and the warehouse: figures `src/flow.ts`, order and gate pages `src/orders.tsx`, inventory `src/inventory.tsx`
* Margins, customer records and suppliers `src/results.tsx`. The sample margin target is `TARGET` in `src/flow.ts`
* CSV files `src/csv.tsx`, accounts `src/auth.ts`
* Shared data `server/`, bundled into `api/state.js` by the build
* Invoices, bank lines and certificates are test versions. See "What is sample and what is confirmed" in the demo.
