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

Anyone with the link can change the shared copy, so protect the address or share it with care. The data goes on from day to day. The Chief Executive Officer can start it again with fresh samples, and so does a new version that changes the shape of the data (`v` in `src/seed.ts`). Details stay for at least three months; if nobody changes anything for 100 days the store removes the copy.

## Signing in
* 50 jobs in central management and three companies. Each person first chooses the company they work for, then signs in. An account of another company is refused.
* Each company has its own head, finance head, accountant, bookkeeper, cashier and work staff, with their own pages. The demo accounts are listed on the sign in page by department.
* Nobody touches the page for 15 minutes: it warns, then signs out. To see another job, sign out and sign in as that person.
* Light and dark mode, English and Amharic, and CSV downloads need no setup.

## Public pages
* `/catalogue`, `/apartments` and `/membership` need no account. Visitors search products and ask for a quotation, ask about a home, or register for the gym. Limits are in `src/web.ts`, pages in `src/public.tsx`, the staff list in `src/webdesk.tsx`.
* Photos are in `public/photos`, free samples or the companies' own. Replace a file under the same name to change it. Sources:
  * rawpixel, CC0: images 5912508 (tap), 5925137 (shower), 5903477 (toilet), 6042971 (basin), 6043329 (tub), 6042774 (suite), 6019082 (tiles)
  * Unsplash, free license: waiting area, https://unsplash.com/photos/pt0nGH-NvoA. A sample, not a picture of Golden Palace.
  * Golden Palace and No.1 Fitness: tower, parking, gym, spa, reception and both logos come from goldenpalacere.com through web.archive.org. The client should confirm their use.
  * Trading logo: our own drawing, a placeholder until the client sends the real one (`public/logos/trading-light.png` and `trading-dark.png`).

## Rules the managers set
* Discount ranges, targets, page access and approval amounts are in the shared data, under Rules and targets. Start values and who may change what: `src/control.ts`. What each person receives from the server: `src/scope.ts`.

## Where things are
* Rules and limits `src/rules.ts`, actions `src/engine.ts`, books and payroll `src/books.ts`, sample data `src/seed.ts`
* Amharic words `src/i18n/am.ts`, one line each: `English|Amharic`
* Staff screens `src/work.tsx` (bills, accountants, cashier) and `src/crew.tsx` (attendance, site store, trainer, therapist)
* Company heads, finance heads and the paper trail `src/team.tsx` and `src/trail.ts`, trade screens `src/trades.tsx` (collection, showroom floor, measuring, teams, buying, homes, gym rounds)
* Customer orders and the warehouse: figures `src/flow.ts`, order and gate pages `src/orders.tsx`, inventory `src/inventory.tsx`
* Margins, customer records and suppliers `src/results.tsx`.
* Refunds, returns, corrections, price groups, new items and customers `src/flows.tsx`, files for Odoo and ERPNext `src/exchange.ts`
* CSV files `src/csv.tsx`, accounts `src/auth.ts`
* Shared data `server/`, bundled into `api/state.js` by the build
* Equipment and its wear `src/assets.ts`, days off `src/leave.ts`, bar codes `src/codes.ts`, attached files `src/files.ts` and `server/api.ts`
* Attached photos and PDF files are kept in the same store as the shared data, at most 640 KB each, 120 files together, as long as the shared data.
* Tax reports: rules `src/tax.ts`, page `src/taxes.tsx`, PDF and Excel files `src/taxfile.ts`, `src/pdf.ts`, `src/xlsx.ts`. One person prepares, a second one agrees, then the number of the tax office is written down. Contents and last days follow published summaries (PwC, 2merkato, KPMG); an accountant must compare them with the official forms. The program does not send anything itself; the page opens the portal of the tax office, https://etax.mor.gov.et (`PORTAL` in `src/tax.ts`).
* The change of the day `src/days.ts`, page History `src/past.tsx`, sample past `src/seed-days.ts`. Letters for the PDF in `public/fonts` come from IBM Plex Sans and Noto Sans Ethiopic (Open Font License).
* The rules for days off come from public summaries of Labour Proclamation 1156/2019. The years of use of equipment are samples. Both need a professional check.
* Invoices, bank lines and certificates are test versions. See "What is sample and what is confirmed" in the demo.
