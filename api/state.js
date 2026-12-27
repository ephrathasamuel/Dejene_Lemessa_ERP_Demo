// src/leave.ts
var KINDS$1 = {
	annual: {
		name: "Annual leave",
		max: 0,
		per: "",
		work: true,
		note: "16 working days after the first year, one more for every two further years."
	},
	sick: {
		name: "Sick leave",
		max: 180,
		per: "in 12 months",
		work: false,
		note: "The first 30 days with full pay, the next 60 with half, the rest without. A doctor paper is needed."
	},
	maternity: {
		name: "Maternity leave",
		max: 120,
		per: "each time",
		work: true,
		note: "120 working days with full pay, 30 before the birth and 90 after."
	},
	paternity: {
		name: "Paternity leave",
		max: 3,
		per: "each time",
		work: false,
		note: "Three days in a row with full pay."
	},
	family: {
		name: "Marriage or death in the family",
		max: 3,
		per: "each time",
		work: true,
		note: "Three working days with full pay."
	},
	unpaid: {
		name: "Leave without pay",
		max: 5,
		per: "each time",
		work: true,
		note: "Up to five days, taken off the pay of the month."
	}
};
var HOLIDAYS = [
	"2027-01-07",
	"2027-01-19",
	"2027-03-02",
	"2027-04-30",
	"2027-05-01",
	"2027-05-05"
];
var at = (day) => (/* @__PURE__ */ new Date(day + "T12:00:00")).getTime();
var okDay = (d) => typeof d === "string" && /^20\d\d-\d\d-\d\d$/.test(d) && dayKey(at(d)) === d;
var next = (day, n = 1) => dayKey(at(day) + n * DAY);
var working = (day) => new Date(at(day)).getDay() !== 0 && !HOLIDAYS.includes(day);
function days(from, to) {
	const l = [];
	for (let d = from; d <= to && l.length < 400; d = next(d)) l.push(d);
	return l;
}
var count = (kind, from, to) => {
	const l = days(from, to);
	return KINDS$1[kind]?.work ? l.filter(working).length : l.length;
};
var person = (s, id) => s.people.find((p) => p.id === id);
var meIn = (s, who) => s.people.find((p) => p.role === who);
var decider = (p) => p.role ? bossOf(p.role) : HEAD[p.div];
var live = (l) => l.status === "waiting" || l.status === "yes";
var maySay = (s, l, who) => {
	const p = person(s, l.who), b = p && decider(p);
	return !!b && l.status === "waiting" && p.role !== who && (b === who || s.standin[b] === who);
};
var years = (p, now) => {
	const a = new Date(p.from), b = new Date(now);
	let y = b.getFullYear() - a.getFullYear();
	if (b.getMonth() < a.getMonth() || b.getMonth() === a.getMonth() && b.getDate() < a.getDate()) y--;
	return y;
};
var earned = (p, now) => {
	const y = years(p, now);
	return y < 1 ? 0 : 16 + Math.floor((y - 1) / 2);
};
function balance(s, p) {
	const mine = s.leaves.filter((l) => l.who === p.id && l.kind === "annual"), n = (x) => mine.filter((l) => l.status === x).reduce((a, l) => a + l.days, 0), all = earned(p, s.now), took = p.used + n("yes"), wait = n("waiting");
	return {
		all,
		took,
		wait,
		left: all - took - wait
	};
}
var sickDays = (s, id) => s.leaves.filter((l) => l.who === id && l.kind === "sick" && l.status === "yes").flatMap((l) => days(l.from, l.to)).sort();
var sickUsed = (s, id, to) => sickDays(s, id).filter((d) => d <= to && d > next(to, -365)).length;
function unpaidDays(s, id, to) {
	const plain = s.leaves.filter((l) => l.who === id && l.kind === "unpaid" && l.status === "yes").flatMap((l) => days(l.from, l.to)).filter((d) => d <= to && working(d)).length, S = sickDays(s, id);
	return plain + S.filter((d) => d <= to && working(d)).reduce((a, d) => {
		const n = S.filter((x) => x <= d && x > next(d, -365)).length;
		return a + (n <= 30 ? 0 : n <= 90 ? .5 : 1);
	}, 0);
}
function offPay(s, id, month, skip) {
	const end = dayKey(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0, 12).getTime()), had = s.payruns.filter((r) => r.status !== "stopped" && r.id !== skip).reduce((a, r) => a + (r.rows.find((x) => x.id === id)?.off || 0), 0);
	return Math.max(0, unpaidDays(s, id, end) - had);
}
var above = (p, who) => {
	for (let b = decider(p); b; b = bossOf(b)) if (b === who) return true;
	return false;
};
var full = (s, p, who) => {
	const b = decider(p);
	return p.role === who || who === "hr" || b === who || !!b && s.standin[b] === who;
};
function seen(s, who) {
	const people = s.people.filter((p) => full(s, p, who) || above(p, who)), ok = new Map(people.map((p) => [p.id, full(s, p, who)]));
	return {
		people: people.map((p) => ok.get(p.id) ? p : {
			...p,
			used: 0
		}),
		leaves: s.leaves.filter((l) => ok.has(l.who) && (ok.get(l.who) || l.status === "yes")).map((l) => ok.get(l.who) ? l : {
			...l,
			kind: "away",
			note: "",
			answer: void 0
		})
	};
}
// src/web.ts
var LEAD = {
	quote: {
		name: "Quotation request",
		to: "/orders?tab=web",
		desk: ["seller", "showroom"],
		see: [
			"seller",
			"showroom",
			"md_trading",
			"ceo",
			"coo"
		]
	},
	home: {
		name: "Home enquiry",
		to: "/units?web=1",
		desk: ["agent", "sales_head"],
		see: [
			"agent",
			"sales_head",
			"md_construction",
			"ceo",
			"coo"
		]
	},
	gym: {
		name: "Gym registration",
		to: "/members?web=1",
		desk: ["reception"],
		see: [
			"reception",
			"sup_fitness",
			"md_fitness",
			"ceo",
			"coo"
		]
	}
};
var FLOORS = [
	["any", "Any floor"],
	["low", "Floors 11 to 16"],
	["mid", "Floors 17 to 22"],
	["high", "Floors 23 to 27"]
];
var DAY_MAX = 60;
var PHONE_MAX = 3;
var WebError = class extends Error {};
var need$1 = (ok, msg) => {
	if (!ok) throw new WebError(msg);
};
var txt = (v, n) => String(typeof v === "string" ? v : "").replace(/\s+/g, " ").trim().slice(0, n);
function enquire(old, a, now) {
	need$1(a && typeof a === "object" && !a.website, "This could not be sent.");
	const kind = a.kind;
	need$1(typeof kind === "string" && Object.keys(LEAD).includes(kind), "This could not be sent.");
	const name = txt(a.name, 80), phone = txt(a.phone, 20).replace(/\s/g, "").replace(/^\+251/, "0");
	need$1(name.length >= 3, "Write your full name.");
	need$1(/^0[79]\d{8}$/.test(phone), "Write a phone number with ten digits.");
	const day = old.leads.filter((l) => dayKey(l.at) === dayKey(now));
	need$1(day.length < DAY_MAX, "Many requests came today. Please call us.");
	need$1(day.filter((l) => l.phone === phone).length < PHONE_MAX, "We already have your requests from today. We will call you.");
	const s = structuredClone(old), l = {
		id: `WEB ${++s.seq}`,
		at: now,
		kind,
		name,
		phone,
		note: txt(a.note, 300) || void 0,
		status: "new"
	};
	if (kind === "quote") {
		need$1(Array.isArray(a.lines) && a.lines.length > 0 && a.lines.length <= 30, "Choose at least one product.");
		need$1(new Set(a.lines.map((x) => x?.sku)).size === a.lines.length, "Write each product once.");
		l.lines = a.lines.map((x) => {
			need$1(s.skus.some((k) => k.id === x?.sku), "Choose a product from the list.");
			need$1(Number.isInteger(x.qty) && x.qty > 0 && x.qty <= 1e5, "Write a quantity between 1 and 100,000.");
			return {
				sku: x.sku,
				qty: x.qty
			};
		});
	}
	if (kind === "home") {
		need$1([
			1,
			2,
			3
		].includes(a.beds), "Choose the number of bedrooms.");
		need$1(FLOORS.some((f) => f[0] === a.floor), "Choose a floor.");
		l.beds = a.beds;
		l.floor = a.floor;
		l.visit = !!a.visit;
	}
	if (kind === "gym") {
		need$1(typeof a.plan === "string" && Object.keys(PLANS).includes(a.plan), "Choose a plan.");
		l.plan = a.plan;
	}
	s.leads.unshift(l);
	return s;
}
var START = {
	disc: {
		seller: 5,
		seller2: 5,
		seller3: 5,
		seller4: 5,
		seller5: 5,
		showroom: 10,
		showroom2: 10,
		showroom3: 10,
		showroom4: 10,
		showroom5: 10,
		md_trading: 25,
		agent: 1,
		sales_head: 3,
		md_construction: 10,
		ceo: 30
	},
	goals: {
		trading: 75e6,
		construction: 5e7,
		fitness: 28e5,
		margin: 22,
		sr1: 15e4,
		sr2: 15e4,
		sr3: 15e4,
		sr4: 15e4,
		sr5: 15e4,
		seller: 4,
		homes: 6,
		agent: 5,
		members: 40,
		desk: 60
	},
	add: {},
	cut: {},
	over: {},
	price: {
		Retail: 0,
		Trade: 4,
		Project: 6
	}
};
var UP = {
	seller: "showroom",
	showroom: "md_trading",
	seller2: "showroom2",
	showroom2: "md_trading",
	seller3: "showroom3",
	showroom3: "md_trading",
	seller4: "showroom4",
	showroom4: "md_trading",
	seller5: "showroom5",
	showroom5: "md_trading",
	md_trading: "ceo",
	agent: "sales_head",
	sales_head: "md_construction",
	md_construction: "ceo"
};
var chain = (who) => {
	const l = [];
	for (let x = UP[who]; x; x = UP[x]) l.push(x);
	return l;
};
var may = (c, who) => c.disc[who] ?? 0;
function askWhom(c, by, disc) {
	if (disc <= may(c, by)) return [];
	const l = chain(by), i = l.findIndex((x) => may(c, x) >= disc);
	return i < 0 ? l : l.slice(0, i + 1);
}
var below = (who) => Object.keys(UP).filter((x) => chain(x).includes(who));
var today = (s, t) => dayKey(t) === s.day;
var month = (s, t) => dayKey(t).slice(0, 7) === s.day.slice(0, 7);
var shop = (loc, n) => ({
	key: loc,
	name: `Showroom ${n}, sales`,
	by: "md_trading",
	unit: "birr",
	max: 5e7,
	per: "a day",
	div: "trading",
	now: (s) => s.sales.filter((x) => x.loc === loc && x.status === "done" && today(s, x.at)).reduce((a, x) => a + x.total, 0)
});
var GOALS = [
	{
		key: "trading",
		name: "Trading, money received",
		by: "ceo",
		unit: "birr",
		max: 1e10,
		per: "a month",
		div: "trading",
		now: (s) => monthMoney(s, "trading")
	},
	{
		key: "construction",
		name: "Construction, money received",
		by: "ceo",
		unit: "birr",
		max: 1e10,
		per: "a month",
		div: "construction",
		now: (s) => monthMoney(s, "construction")
	},
	{
		key: "fitness",
		name: "Fitness, money received",
		by: "ceo",
		unit: "birr",
		max: 1e10,
		per: "a month",
		div: "fitness",
		now: (s) => monthMoney(s, "fitness")
	},
	{
		key: "margin",
		name: "Margin of each product",
		by: "md_trading",
		unit: "%",
		max: 80,
		per: "of the price",
		div: "trading"
	},
	shop("sr1", 1),
	shop("sr2", 2),
	shop("sr3", 3),
	shop("sr4", 4),
	shop("sr5", 5),
	{
		key: "seller",
		name: "All showrooms, new proformas",
		by: "md_trading",
		unit: "",
		max: 200,
		per: "a day",
		div: "trading",
		now: (s) => s.quotes.filter((q) => q.by.startsWith("seller") && today(s, q.at)).length
	},
	{
		key: "homes",
		name: "Homes reserved",
		by: "md_construction",
		unit: "",
		max: 200,
		per: "a month",
		div: "construction",
		now: (s) => s.units.filter((u) => u.pays[0] && month(s, u.pays[0].at)).length
	},
	{
		key: "agent",
		name: "Sales Agent, calls to buyers",
		by: "sales_head",
		unit: "",
		max: 200,
		per: "a day",
		div: "construction",
		now: (s) => s.calls.filter((c) => c.by === "agent" && today(s, c.at)).length
	},
	{
		key: "members",
		name: "New members",
		by: "md_fitness",
		unit: "",
		max: 5e3,
		per: "a month",
		div: "fitness",
		now: (s) => s.members.filter((m) => month(s, m.start)).length
	},
	{
		key: "desk",
		name: "Members checked in",
		by: "sup_fitness",
		unit: "",
		max: 5e3,
		per: "a day",
		div: "fitness",
		now: (s) => s.checkins.filter((c) => c.ok && today(s, c.at)).length
	}
];
var setsGoal = (who, g) => who === g.by || who === "ceo" || who === HEAD[g.div] && g.by !== "ceo";
var shared = {
	trading: [
		"/trading",
		"/orders",
		"/dispatch",
		"/inventory",
		"/stock",
		"/imports",
		"/sales"
	],
	construction: [
		"/project",
		"/site",
		"/units",
		"/sitestore",
		"/attendance"
	],
	fitness: ["/members", "/spa"]
};
var PAGE_NAME = {
	"/trading": "Trading today",
	"/orders": "Orders",
	"/taxes": "Tax reports",
	"/history": "History",
	"/dispatch": "Warehouse gate",
	"/inventory": "Inventory",
	"/stock": "Stock",
	"/imports": "Imports",
	"/sales": "Sales and cash",
	"/project": "Project cost",
	"/site": "Site",
	"/units": "Apartments",
	"/sitestore": "Site store",
	"/attendance": "Attendance",
	"/members": "Members",
	"/spa": "Spa and classes",
	"/accounts": "Accounts",
	"/invoices": "Invoices",
	"/bank": "Bank",
	"/trail": "Paper trail",
	"/finance": "Group finance",
	"/payroll": "Payroll",
	"/audit": "Activity record",
	"/assets": "Equipment"
};
var offer = (id) => {
	const d = role(id).div;
	return d === "central" ? [
		...shared.trading,
		...shared.construction.slice(0, 3),
		...shared.fitness,
		"/finance",
		"/accounts",
		"/payroll",
		"/invoices",
		"/bank",
		"/taxes",
		"/trail",
		"/audit",
		"/assets"
	] : [
		...shared[d],
		"/accounts",
		"/invoices",
		"/bank",
		"/taxes",
		"/trail",
		"/assets"
	];
};
var pagesOf = (s, id) => {
	const r = role(id), cut = s.control.cut[id] || [];
	return [...r.pages, ...(s.control.add[id] || []).filter((p) => !r.pages.includes(p))].filter((p) => !cut.includes(p));
};
var fixedPage = (id, p) => role(id).home === p;
var setsAccess = (who, id) => who !== id && id !== "ceo" && (who === "ceo" || role(id).div !== "central" && who === HEAD[role(id).div]);
var DOOR = [
	[["/orders"], "quoteNew quoteLost quoteAgain orderNew orderPaid orderStop custNew"],
	[["/dispatch", "/orders"], "pick tripSend tripDone backIn"],
	[["/inventory"], "countAsk countDo countOk lotSet reorder skuNew"],
	[["/imports"], "shipDoc shipMove shipCount poNew"],
	[[
		"/stock",
		"/inventory",
		"/floor"
	], "moveNew adjust"],
	[["/sales"], "saleNew cheque"],
	[["/invoices"], "lineSet invSend saleBack"],
	[["/bank"], "bankFee bankUnit bankSeen"],
	[["/site"], "siteAsk report"],
	[["/units", "/homes"], "hold release unitPay unitBack contract"],
	[["/sitestore"], "siteOut siteCount"],
	[["/attendance"], "mark crewAdd"],
	[["/members"], "checkin renew join freeze memberBack"],
	[["/spa", "/shift"], "book bookMove classJoin"],
	[["/payroll"], "staffSet payOut"],
	[["/taxes"], "taxReady taxOk taxBack taxSent"],
	[["/assets"], "assetNew depRun assetSet assetSeen assetOut"]
];
function doorShut(s, who, t) {
	const d = DOOR.find((x) => x[1].split(" ").includes(t));
	if (!d) return false;
	const had = d[0].filter((p) => role(who).pages.includes(p)), now = pagesOf(s, who);
	return had.length > 0 && !had.some((p) => now.includes(p));
}
var overOf = (c, type, id, over) => over ? c.over[`${type}:${id}`] ?? over : 0;
// src/tax.ts
var TAX = {
	vat: {
		name: "VAT report",
		about: "VAT on sales less VAT on purchases",
		to: "Ministry of Revenues"
	},
	held: {
		name: "Tax held back from suppliers",
		about: "3% of large bills, 30% without a tax number",
		to: "Ministry of Revenues"
	},
	wages: {
		name: "Income tax of the staff",
		about: "Taken from the salaries of the month",
		to: "Ministry of Revenues"
	},
	pension: {
		name: "Pension report",
		about: "7% from the staff, 11% from the company",
		to: "Pension fund of private companies"
	}
};
var KINDS_TAX = Object.keys(TAX);
var SALARY = ["wages", "pension"];
var maker = (k, d) => SALARY.includes(k) ? "hr" : `acct_${d}`;
var checker = (k, d) => SALARY.includes(k) ? "finance" : FIN[d];
var p2$1 = (n) => String(n).padStart(2, "0");
var key = (d) => `${d.getFullYear()}-${p2$1(d.getMonth() + 1)}-${p2$1(d.getDate())}`;
var monthOfTime = (t) => key(new Date(t)).slice(0, 7);
var addMonth = (m, n) => key(new Date(Number(m.slice(0, 4)), Number(m.slice(5)) - 1 + n, 1, 12)).slice(0, 7);
function lastDay(k, m) {
	const y = Number(m.slice(0, 4)), n = Number(m.slice(5));
	return key(k === "vat" ? new Date(y, n + 1, 0, 12) : k === "pension" ? new Date(y, n, 10, 12) : new Date(y, n, 30, 12));
}
var isTin = (x) => typeof x === "string" && /^\d{10}$/.test(x);
var sampleTin = (x) => x.startsWith("0000");
var OLD = "Opening";
var isPay = (ref) => ref.startsWith("TX ");
var inMonth = (s, d, m) => s.journal.filter((e) => e.div === d && e.ref !== OLD && !isPay(e.ref) && monthOfTime(e.at) === m).sort((a, b) => a.at - b.at);
var on = (e, a) => e.lines.reduce((n, l) => n + (l[0] === a ? l[1] : 0), 0);
var sum$1 = (s, d, m, a) => inMonth(s, d, m).reduce((n, e) => n + on(e, a), 0);
function taxMonths(s) {
	const now = s.day.slice(0, 7), all = [
		...s.journal.filter((e) => e.ref !== OLD).map((e) => monthOfTime(e.at)),
		...s.payruns.filter((p) => p.status === "paid").map((p) => p.month),
		now
	].sort(), out = [];
	for (let m = now; m >= all[0] && out.length < 24; m = addMonth(m, -1)) out.push(m);
	return out;
}
function credit(s, d, month) {
	let c = Math.max(0, s.journal.filter((e) => e.div === d && e.ref === OLD).reduce((n, e) => n + on(e, "1600") + on(e, "2100"), 0));
	for (const m of taxMonths(s).reverse()) {
		if (m >= month) break;
		c = Math.max(0, c + sum$1(s, d, m, "1600") + sum$1(s, d, m, "2100"));
	}
	return c;
}
var vatOf = (s, d, m) => ({
	out: -sum$1(s, d, m, "2100"),
	inn: sum$1(s, d, m, "1600"),
	before: credit(s, d, m)
});
function report(s, kind, div, month) {
	const tables = [], sums = [], problems = [], firm = s.firms[div], stop = (text, x = {}) => problems.push({
		text,
		stop: true,
		...x
	}), say = (text) => problems.push({
		text,
		stop: false
	});
	const day = (t) => key(new Date(t));
	let due = 0, sample = false;
	const tin = (x) => {
		if (x && sampleTin(x)) sample = true;
		return x || "";
	};
	if (month >= s.day.slice(0, 7)) stop("This month is still running. The report can be prepared when it is over.");
	if (!isTin(firm)) stop("The tax number of the company is missing.", { fix: "firm" });
	else tin(firm);
	if (kind === "vat") {
		const L = inMonth(s, div, month), inv = (ref, vat) => s.invoices.find((v) => v.ref === ref && v.div === div && Math.abs(v.vat) === Math.abs(vat)), sales = [], buys = [];
		for (const e of L) {
			const o = -on(e, "2100"), i = on(e, "1600");
			if (o) {
				const v = inv(e.ref, o), who = v?.to || "", c = s.customers.find((x) => x.name === who)?.tin || s.quotes.find((x) => x.customer === who && x.tin)?.tin, net = v ? Math.sign(o) * v.net : Math.round(o / .15);
				sales.push([
					day(e.at),
					v?.id || e.ref,
					who || "Daily sales",
					tin(c),
					v?.what || e.text,
					net,
					o
				]);
			}
			if (i) {
				const p = s.papers.find((x) => x.id === e.ref);
				if (p?.tin && !isTin(p.tno) && !problems.some((x) => x.id === p.id)) stop(`The tax number of ${p.party} is missing.`, {
					fix: "paper",
					id: p.id
				});
				buys.push([
					day(e.at),
					p?.doc || e.ref,
					p?.party || "Customs office",
					p ? tin(p.tno) : "",
					p?.what || e.text,
					p ? Math.sign(i) * p.net : Math.round(i / .15),
					i
				]);
			}
		}
		const col = (t, n) => t.reduce((a, r) => a + r[n], 0), { out, inn, before } = vatOf(s, div, month);
		tables.push({
			name: "Sales with VAT",
			head: [
				"Date",
				"Number",
				"Customer",
				"Tax number",
				"What for",
				"Before VAT",
				"VAT"
			],
			nums: [5, 6],
			rows: sales
		}, {
			name: "Purchases with VAT",
			head: [
				"Date",
				"Number",
				"Supplier",
				"Tax number",
				"What for",
				"Before VAT",
				"VAT"
			],
			nums: [5, 6],
			rows: buys
		});
		due = out - inn - before;
		sums.push(["Sales before VAT", col(sales, 5)], ["VAT on sales", out], ["Purchases before VAT", col(buys, 5)], ["VAT on purchases", inn], ["Brought forward from the month before", before], [due >= 0 ? "VAT to pay" : "Carried forward to the next month", Math.abs(due)]);
		const wait = s.invoices.filter((v) => v.div === div && v.status === "waiting" && monthOfTime(v.at) === month).length;
		if (wait) stop(`${num(wait)} invoices of this month are not registered yet.`);
		const free = s.money.filter((m) => m.div === "construction" && div === "construction" && m.dir === "in" && !m.own && m.text.startsWith("Buyer payment") && monthOfTime(m.at) === month).reduce((a, m) => a + m.amount, 0);
		if (free) say(`Br ${num(free)} came from home buyers without VAT. Ask your tax advisor if that is right.`);
	} else if (kind === "held") {
		const by = /* @__PURE__ */ new Map();
		for (const e of inMonth(s, div, month)) {
			const n = -on(e, "2120");
			if (n) {
				const x = by.get(e.ref);
				by.set(e.ref, {
					at: x?.at ?? e.at,
					tax: (x?.tax || 0) + n
				});
			}
		}
		const rows = [];
		for (const [ref, x] of by) {
			if (!x.tax) continue;
			const p = s.papers.find((v) => v.id === ref), c = s.certs.find((v) => v.id === ref), net = p?.net ?? c?.gross ?? Math.round(x.tax / .03), no = p ? p.tno : s.firms[c?.contractor || ""];
			if (!isTin(no) && (p ? p.tin : true)) stop(`The tax number of ${p?.party || c?.contractor || ref} is missing.`, {
				fix: p ? "paper" : "firm",
				id: p?.id || c?.contractor
			});
			rows.push([
				day(x.at),
				p?.party || c?.contractor || ref,
				tin(no),
				p?.doc || ref,
				p ? p.kind === "goods" ? "Goods" : "Service" : "Contractor",
				net,
				`${Math.round(x.tax / net * 100)}%`,
				x.tax
			]);
			due += x.tax;
		}
		tables.push({
			name: "Suppliers",
			head: [
				"Date",
				"Supplier",
				"Tax number",
				"Paper number",
				"Kind",
				"Before VAT",
				"Rate",
				"Tax held back"
			],
			nums: [5, 7],
			rows
		});
		sums.push(["Suppliers and papers", rows.length], ["Bought before VAT", rows.reduce((a, r) => a + r[5], 0)], ["Tax to pay", due]);
	} else {
		const run = s.payruns.find((p) => p.month === month && p.status === "paid"), list = (run?.rows || []).filter((r) => r.div === div), of = (n) => list.reduce((a, r) => a + n(r), 0);
		if (!run) stop("The salaries of this month are not paid yet.");
		const T = (id, name) => {
			const x = s.staff.find((e) => e.id === id)?.tin;
			if (!isTin(x)) stop(`The tax number of ${name} is missing.`, {
				fix: "staff",
				id
			});
			return tin(x);
		};
		if (kind === "wages") {
			due = of((r) => r.tax);
			tables.push({
				name: "Staff",
				head: [
					"Name",
					"Tax number",
					"Work",
					"Basic pay",
					"Transport",
					"Overtime",
					"Taxed pay",
					"Income tax",
					"Paid to staff"
				],
				nums: [
					3,
					4,
					5,
					6,
					7,
					8
				],
				rows: list.map((r) => [
					r.name,
					T(r.id, r.name),
					r.job,
					r.basic - r.absent,
					r.transport,
					r.overtime,
					r.taxable,
					r.tax,
					r.net
				])
			});
			sums.push(["People", list.length], ["Taxed pay", of((r) => r.taxable)], ["Transport, not taxed", of((r) => r.transport)], ["Tax to pay", due]);
		} else {
			due = of((r) => r.pension + r.employer);
			tables.push({
				name: "Staff",
				head: [
					"Name",
					"Tax number",
					"Work",
					"Basic pay",
					"Staff 7%",
					"Company 11%",
					"Both"
				],
				nums: [
					3,
					4,
					5,
					6
				],
				rows: list.map((r) => [
					r.name,
					T(r.id, r.name),
					r.job,
					r.basic - r.absent,
					r.pension,
					r.employer,
					r.pension + r.employer
				])
			});
			sums.push(["People", list.length], ["Pay counted for the pension", of((r) => r.basic - r.absent)], ["From the staff, 7%", of((r) => r.pension)], ["From the company, 11%", of((r) => r.employer)], ["Pension to pay", due]);
		}
	}
	if (sample) say("Some tax numbers are samples. The report says so until the real ones are written.");
	return {
		kind,
		div,
		month,
		tables,
		sums,
		due,
		problems,
		last: lastDay(kind, month),
		sample
	};
}
var markOf = (r) => fingerprint({
	id: `${r.kind} ${r.div} ${r.month}`,
	type: "journal",
	amount: r.due,
	version: 1,
	data: [r.tables.map((t) => t.rows), r.sums],
	lines: []
});
var filingOf = (s, k, d, m) => s.filings.find((f) => f.kind === k && f.div === d && f.month === m);
var TRUCKS = [
	{
		id: "Pickup",
		kg: 1e3,
		driver: "Dawit M."
	},
	{
		id: "Truck 1",
		kg: 4e3,
		driver: "Girma T."
	},
	{
		id: "Truck 2",
		kg: 1e4,
		driver: "Kassahun B."
	}
];
var WH = {
	PPR20: {
		bin: "A 01",
		box: 25,
		kg: .7
	},
	PPR25: {
		bin: "A 02",
		box: 20,
		kg: 1.1
	},
	PPR32: {
		bin: "A 03",
		box: 10,
		kg: 1.7
	},
	UPVC50: {
		bin: "A 05",
		box: 10,
		kg: 2.6
	},
	UPVC110: {
		bin: "A 06",
		box: 5,
		kg: 9.5
	},
	HDPE63: {
		bin: "Yard 1",
		box: 100,
		kg: .7
	},
	ELB25: {
		bin: "B 01",
		box: 100,
		kg: .02
	},
	TEE25: {
		bin: "B 02",
		box: 80,
		kg: .03
	},
	WC01: {
		bin: "C 01",
		box: 1,
		kg: 38
	},
	BAS01: {
		bin: "C 02",
		box: 1,
		kg: 24
	},
	BTH01: {
		bin: "C 04",
		box: 1,
		kg: 32
	},
	SUI01: {
		bin: "C 05",
		box: 1,
		kg: 110
	},
	MIX01: {
		bin: "B 06",
		box: 10,
		kg: 1.6
	},
	SHW01: {
		bin: "B 07",
		box: 5,
		kg: 3.2
	},
	TIL60: {
		bin: "D 01",
		box: 1.44,
		kg: 21
	},
	TIL30: {
		bin: "D 03",
		box: 1.26,
		kg: 17
	},
	WPR20: {
		bin: "E 01",
		box: 1,
		kg: 20
	}
};
var whOf = (s, id) => {
	const k = s.skus.find((x) => x.id === id);
	return WH[id] ?? {
		bin: k?.bin || "",
		box: k?.box || 1,
		kg: k?.kg || 0
	};
};
var kgOf = (s, l) => Math.round(l.reduce((a, x) => a + x.qty * whOf(s, x.sku).kg, 0));
function sum(lines, disc) {
	const net = Math.round(lines.reduce((a, l) => a + l.qty * l.price, 0) * (1 - disc / 100));
	return {
		net,
		total: Math.round(net * 1.15)
	};
}
var expired = (s, q) => q.status === "sent" && q.until < s.now;
var trips = (s, o) => s.trips.filter((t) => t.order === o.id);
var inTrip = (t, id, st) => t.filter((x) => st.includes(x.status)).reduce((a, x) => a + x.lines.filter((l) => l.sku === id).reduce((b, l) => b + l.qty, 0), 0);
var owed = (s, o, id) => {
	const l = o.lines.find((x) => x.sku === id);
	return Math.max(0, l.qty - l.got - inTrip(trips(s, o), id, ["picked", "road"]));
};
var forOrders = (s, id) => s.orders.filter((o) => o.status === "open").reduce((a, o) => {
	const l = o.lines.find((x) => x.sku === id);
	return l ? a + Math.max(0, l.qty - l.got - inTrip(trips(s, o), id, ["road"])) : a;
}, 0);
var picked = (s, id, lot) => s.trips.filter((t) => t.status === "picked").reduce((a, t) => a + t.lines.filter((l) => l.sku === id && (!lot || l.lot === lot)).reduce((b, l) => b + l.qty, 0), 0);
var roadGoods = (s) => s.trips.filter((t) => t.status === "road").reduce((a, t) => a + t.lines.reduce((b, l) => b + l.qty * sku(s, l.sku).cost, 0), 0);
var creditOpen = (s, name) => s.orders.filter((o) => o.status === "open" && o.pay === "Credit" && o.customer === name).reduce((a, o) => a + o.total - o.billed, 0);
var creditRoom = (s, c, skip) => c.limit - c.balance - creditOpen(s, c.name) - s.sales.filter((x) => x.status === "waiting" && x.id !== skip && x.customer === c.name && ["Credit", "Cheque"].includes(x.method)).reduce((a, x) => a + x.total, 0);
var advances = (s) => s.orders.filter((o) => o.pay !== "Credit" && o.ok && (o.status !== "stopped" || o.back && !o.back.paid)).reduce((a, o) => a + o.total - o.billed, 0);
var onRoad = (s, truck) => truck !== "Customer car" && s.trips.some((t) => t.status === "road" && t.truck === truck);
// src/seed-parts.ts
function seedAssets(s, t0) {
	const L = [
		[
			"trading",
			"vehicle",
			"Truck 1, 4 tonnes",
			"Main warehouse",
			"Girma T.",
			34,
			68e5
		],
		[
			"trading",
			"vehicle",
			"Truck 2, 10 tonnes",
			"Main warehouse",
			"Kassahun B.",
			21,
			114e5
		],
		[
			"trading",
			"vehicle",
			"Pickup",
			"Main warehouse",
			"Dawit M.",
			46,
			43e5
		],
		[
			"trading",
			"machine",
			"Forklift, 3 tonnes",
			"Main warehouse",
			"Abebe M.",
			27,
			365e4
		],
		[
			"trading",
			"machine",
			"Pipe cutting machine",
			"Main warehouse",
			"Abebe M.",
			61,
			54e4,
			214
		],
		[
			"trading",
			"fit",
			"Shelves and display bathroom",
			"Showroom 1",
			"Robel A.",
			30,
			145e4
		],
		[
			"trading",
			"fit",
			"Shelves and display bathroom",
			"Showroom 4",
			"Dereje A.",
			14,
			128e4
		],
		[
			"trading",
			"office",
			"Six computers and printers",
			"Showrooms",
			"Elias T.",
			19,
			51e4
		],
		[
			"trading",
			"office",
			"Old cash printer",
			"Showroom 1",
			"Nardos W.",
			60,
			24e3
		],
		[
			"construction",
			"machine",
			"Tower crane, 50 m",
			"Tower site",
			"Samuel W.",
			23,
			46e6
		],
		[
			"construction",
			"machine",
			"Site lift, two cabins",
			"Tower site",
			"Samuel W.",
			20,
			145e5
		],
		[
			"construction",
			"machine",
			"Concrete pump",
			"Tower site",
			"Tesfaye G.",
			29,
			128e5
		],
		[
			"construction",
			"machine",
			"Generator, 250 kVA",
			"Site yard",
			"Tadesse H.",
			38,
			52e5
		],
		[
			"construction",
			"machine",
			"Steel bending machine",
			"Site yard",
			"Tesfaye G.",
			44,
			86e4,
			201
		],
		[
			"construction",
			"vehicle",
			"Site pickup",
			"Tower site",
			"Samuel W.",
			31,
			41e5
		],
		[
			"construction",
			"office",
			"Survey instrument",
			"Site office",
			"Yared K.",
			16,
			74e4
		],
		[
			"fitness",
			"gym",
			"Treadmills, twelve",
			"Gym floor",
			"Kaleab T.",
			17,
			96e5
		],
		[
			"fitness",
			"gym",
			"Strength machines, eighteen",
			"Gym floor",
			"Kaleab T.",
			17,
			134e5
		],
		[
			"fitness",
			"gym",
			"Sauna and steam room",
			"Spa",
			"Senait M.",
			26,
			87e5
		],
		[
			"fitness",
			"gym",
			"Moroccan bath, stone tables",
			"Spa",
			"Rediet A.",
			26,
			59e5
		],
		[
			"fitness",
			"gym",
			"Spinning bikes, fifteen",
			"Class room",
			"Natnael G.",
			11,
			435e4
		],
		[
			"fitness",
			"fit",
			"Reception and changing rooms",
			"Ground floor",
			"Meron A.",
			26,
			62e5
		],
		[
			"fitness",
			"office",
			"Entrance gate and computers",
			"Reception",
			"Meron A.",
			9,
			92e4
		]
	];
	const now = new Date(s.now), month = dayKey(new Date(now.getFullYear(), now.getMonth() - 1, 15).getTime()).slice(0, 7), sum = {
		trading: 0,
		construction: 0,
		fitness: 0
	};
	s.assets = L.map(([div, kind, name, place, keeper, old, cost, ago], i) => {
		const bought = new Date(now.getFullYear(), now.getMonth() - old, 5 + i % 20, 10).getTime(), a = {
			id: "FA " + (101 + i),
			div,
			kind,
			name,
			place,
			keeper,
			bought,
			cost,
			life: KINDS[kind][1],
			worn: 0,
			status: i === 17 ? "repair" : "use",
			seen: t0 - (ago || 12 + i * 5) * DAY,
			seenBy: {
				trading: "acct_trading",
				construction: "acct_construction",
				fitness: "acct_fitness"
			}[div]
		};
		const m = monthly(a), before = Math.max(0, monthOf(s.now) - monthOf(bought) - 1);
		a.worn = Math.min(cost, m * before);
		if (i === 17) a.note = "One cable is broken, the part is ordered.";
		if (m * (before - 1) < cost && before > 0) sum[div] += Math.min(m, cost - m * (before - 1));
		return a;
	});
	s.deps = [
		"trading",
		"construction",
		"fitness"
	].map((div) => ({
		div,
		month,
		amount: sum[div],
		at: new Date(now.getFullYear(), now.getMonth(), 0, 16).getTime(),
		by: {
			trading: "acct_trading",
			construction: "acct_construction",
			fitness: "acct_fitness"
		}[div]
	}));
}
var wearYear = (s, d) => s.assets.filter((a) => a.div === d).reduce((n, a) => n + Math.min(a.worn, monthly(a) * Math.min(5, Math.max(0, monthOf(s.now) - monthOf(a.bought) - 1))), 0);
var JOB = {
	importer: ["Import officer", 0],
	store: ["Warehouse keeper", 0],
	stock: ["Inventory controller", 0],
	dispatch: ["Dispatch officer", 0],
	cashier: ["Cashier", 0],
	fin_trading: ["Finance head", 0],
	acct_trading: ["Accountant", 0],
	book_trading: ["Bookkeeper", 0],
	collector: ["Collection officer", 0],
	seller: ["Showroom sales", 0],
	seller2: ["Showroom sales", 1],
	seller3: ["Showroom sales", 2],
	seller4: ["Showroom sales", 3],
	seller5: ["Showroom sales", 4],
	showroom: ["Showroom supervisor", 0],
	showroom2: ["Showroom supervisor", 1],
	showroom3: ["Showroom supervisor", 2],
	showroom4: ["Showroom supervisor", 3],
	showroom5: ["Showroom supervisor", 4],
	pm: ["Project manager", 0],
	engineer: ["Site engineer", 0],
	fin_construction: ["Finance head", 0],
	acct_construction: ["Accountant", 0],
	book_construction: ["Bookkeeper", 0],
	cashier_construction: ["Cashier", 0],
	qs: ["Quantity surveyor", 0],
	foreman: ["Foreman", 0],
	purchaser: ["Purchaser", 0],
	timekeeper: ["Timekeeper", 0],
	sales_head: ["Sales manager", 0],
	site_store: ["Site store keeper", 0],
	agent: ["Sales agent", 0],
	sup_fitness: ["Gym supervisor", 0],
	fin_fitness: ["Finance head", 0],
	acct_fitness: ["Accountant", 0],
	book_fitness: ["Bookkeeper", 0],
	cashier_fitness: ["Cashier", 0],
	attendant: ["Attendant", 0],
	reception: ["Reception", 0],
	trainer: ["Trainer", 0],
	therapist: ["Therapist", 0],
	bath: ["Therapist", 1]
};
function seedLeave(s, at) {
	const back = (y, d) => {
		const x = new Date(at);
		return new Date(x.getFullYear() - y, x.getMonth(), x.getDate() - d, 9).getTime();
	};
	const link = /* @__PURE__ */ new Map();
	for (const r of ROLES) {
		const j = JOB[r.id];
		if (!j) continue;
		const e = s.staff.filter((x) => x.div === r.div && x.job === j[0])[j[1]];
		e.name = r.person;
		link.set(e.id, r.id);
	}
	s.staff.find((e) => e.job === "Cleaner").name = "Genet Worku";
	s.staff.forEach((e, i) => {
		e.tin = "0000000" + (101 + i);
	});
	s.people = [...s.staff.map((e, i) => ({
		id: e.id,
		role: link.get(e.id),
		name: e.name,
		job: e.job,
		div: e.div,
		from: i % 9 === 8 ? back(0, 150) : back(1 + i * 5 % 9, 20 + i * 37 % 300),
		used: i % 9 === 8 ? 0 : i * 3 % 11
	})), ...ROLES.filter((r) => !JOB[r.id]).map((r, i) => ({
		id: "P" + (1 + i),
		role: r.id,
		name: r.person,
		job: r.title,
		div: r.div,
		from: back(3 + i, 60 + i * 20),
		used: 2 + i
	}))];
	const by = (r) => s.people.find((p) => p.role === r), plain = (job, n = 0) => s.people.filter((p) => p.job === job && !p.role)[n];
	const D = (n) => {
		let d = next(s.day, n);
		while (!working(d)) d = next(d);
		return d;
	}, end = (from, work) => {
		let d = from;
		while (count("annual", from, d) < work) d = next(d);
		return d;
	};
	let n = 60;
	const add = (who, kind, from, to, status, note, asked, extra = {}) => s.leaves.unshift({
		id: "LV " + ++n,
		who: who.id,
		kind,
		from,
		to,
		days: count(kind, from, to),
		note,
		at: at - asked * DAY,
		by: who.role || "hr",
		status,
		...status === "yes" || status === "no" ? {
			done: at - (asked - 1) * DAY,
			doneBy: who.div === "trading" ? "md_trading" : who.div === "construction" ? "md_construction" : "md_fitness"
		} : {},
		...extra
	});
	const guard = plain("Site guard"), loader = plain("Loader"), driver = plain("Driver", 1), clean = plain("Cleaner");
	for (const p of [
		guard,
		loader,
		driver,
		clean,
		by("seller"),
		by("engineer"),
		by("cashier_fitness"),
		by("reception"),
		by("seller3")
	]) if (at - p.from < 31968e6) p.from = back(2, 40);
	add(guard, "sick", next(s.day, -44), next(s.day, 6), "yes", "Operation, the doctor paper is with HR.", 43);
	add(clean, "maternity", next(s.day, -30), end(next(s.day, -30), 120), "yes", "", 50);
	const m = s.day.slice(0, 8) + "02", from = working(m) ? m : next(m);
	add(driver, "unpaid", from, end(from, 3), "yes", "Family matter in Jimma.", 28);
	add(loader, "annual", next(s.day, -3), end(next(s.day, -3), 6), "yes", "", 12);
	add(by("seller3"), "annual", D(2), end(D(2), 4), "yes", "", 6, { doneBy: "showroom3" });
	add(by("seller"), "annual", D(12), end(D(12), 5), "waiting", "Christmas with my family in Gondar.", 1);
	add(by("engineer"), "family", D(5), end(D(5), 3), "waiting", "My wedding.", 1);
	add(by("cashier_fitness"), "annual", D(9), end(D(9), 3), "waiting", "", 2);
	add(by("reception"), "annual", D(4), end(D(4), 2), "no", "", 5, {
		doneBy: "sup_fitness",
		answer: "Two people are already away in that week."
	});
}
var EAN = {
	PPR25: "2000000000251",
	UPVC110: "2000000001104",
	MIX01: "2000000003016",
	SHW01: "2000000004013",
	WC01: "2000000005010",
	BAS01: "2000000006017"
};
// src/books.ts
var ACC = {
	1e3: ["Cash in hand", "asset"],
	1010: ["Bank and Telebirr", "asset"],
	1100: ["Customers owe us", "asset"],
	1200: ["Goods in stock", "asset"],
	1210: ["Goods on the way from suppliers", "asset"],
	1300: ["Building under construction", "asset"],
	1310: ["Advances to contractors", "asset"],
	1400: ["Owed by our own companies", "asset"],
	1500: ["Equipment and vehicles", "asset"],
	1510: ["Wear of equipment so far", "asset"],
	1600: ["VAT paid on purchases", "asset"],
	1610: ["Withholding tax paid at customs", "asset"],
	2e3: ["Suppliers", "debt"],
	2100: ["VAT collected", "debt"],
	2110: ["Payroll tax and pension to pay", "debt"],
	2120: ["Tax held back from suppliers", "debt"],
	2200: ["Buyer payments held", "debt"],
	2210: ["Memberships paid in advance", "debt"],
	2220: ["Customers paid before delivery", "debt"],
	2300: ["Held back from contractors", "debt"],
	2400: ["Owed to our own companies", "debt"],
	3e3: ["Owners' capital", "owner"],
	4e3: ["Sales", "income"],
	4010: ["Sales to our own companies", "income"],
	4100: ["Membership income", "income"],
	4110: ["Spa income", "income"],
	4200: ["Kept from cancelled homes", "income"],
	4300: ["Gain or loss on sold equipment", "income"],
	5e3: ["Cost of goods sold", "cost"],
	5010: ["Broken goods and cost differences", "cost"],
	5100: ["Salaries and employer pension", "cost"],
	5200: ["Rent, power and office costs", "cost"],
	5210: ["Transport and fuel", "cost"],
	5220: ["Repairs and cleaning", "cost"],
	5230: ["Advertising", "cost"],
	5300: ["Wear of equipment", "cost"]
};
var LOCKED = [
	"1100",
	"1200",
	"1210",
	"1300",
	"1400",
	"1500",
	"1510",
	"2110",
	"2200",
	"2210",
	"2220",
	"2400",
	"4300",
	"5300"
];
function post$1(s, div, ref, text, lines) {
	const l = lines.map(([a, n]) => [String(a), Math.round(n)]).filter((x) => x[1] !== 0);
	if (l.reduce((a, x) => a + x[1], 0)) throw new Error(`The entry for ${ref} does not balance.`);
	if (l.length) s.journal.unshift({
		id: "JE " + ++s.seq,
		at: s.now,
		div,
		ref,
		text,
		lines: l
	});
}
function balances(s, div) {
	const b = {};
	for (const e of s.journal) if (e.div === div) for (const [a, n] of e.lines) b[a] = (b[a] || 0) + n;
	return b;
}
var bal = (s, div, acc) => balances(s, div)[acc] || 0;
var splitVat = (total) => {
	const net = Math.round(total / (1 + VAT));
	return {
		net,
		vat: total - net
	};
};
var earnedNow = (s) => Math.round(-bal(s, "fitness", "2210") - deferred(s));
function shipPay(s, h, customs) {
	const c = landed(s, h), abroad = Math.round(c.goods + c.freight + c.ins), here = Math.round(c.duty + c.surtax + c.local);
	return customs ? {
		stock: here,
		vat: Math.round(c.vat),
		wht: Math.round(c.wht),
		total: here + Math.round(c.vat) + Math.round(c.wht)
	} : {
		stock: abroad,
		vat: 0,
		wht: 0,
		total: abroad
	};
}
var BANDS = [
	[2e3, 0],
	[4e3, .15],
	[7e3, .2],
	[1e4, .25],
	[14e3, .3],
	[1e400, .35]
];
function incomeTax(x) {
	let t = 0, from = 0;
	for (const [to, r] of BANDS) {
		if (x > from) t += (Math.min(x, to) - from) * r;
		from = to;
	}
	return Math.round(t);
}
function payRow(e) {
	const overtime = Math.round(e.basic / 208 * 1.5 * e.overtime), absent = Math.round(e.basic / 26 * e.absent), taxable = Math.max(0, e.basic - absent + overtime), tax = incomeTax(taxable), base = Math.max(0, e.basic - absent), pension = Math.round(base * .07);
	return {
		id: e.id,
		name: e.name,
		job: e.job,
		div: e.div,
		basic: e.basic,
		transport: e.transport,
		overtime,
		absent,
		taxable,
		tax,
		pension,
		employer: Math.round(base * .11),
		net: taxable + e.transport - tax - pension
	};
}
function payMonth(s) {
	const now = s.day.slice(0, 7), last = addMonth(now, -1);
	return Number(s.day.slice(8)) <= 10 && s.payruns.length && !s.payruns.some((p) => p.month === last && p.status === "paid") ? last : now;
}
var payStaff = (s, month, skip) => s.staff.map((e) => {
	const off = Math.min(26 - e.absent, offPay(s, e.id, month, skip));
	return off > 0 ? {
		...payRow({
			...e,
			absent: e.absent + off
		}),
		off
	} : payRow(e);
});
var paySum = (rows) => rows.reduce((a, r) => ({
	gross: a.gross + r.taxable + r.transport,
	tax: a.tax + r.tax,
	pension: a.pension + r.pension,
	employer: a.employer + r.employer,
	net: a.net + r.net
}), {
	gross: 0,
	tax: 0,
	pension: 0,
	employer: 0,
	net: 0
});
var testReg = (v) => "TEST " + fingerprint({
	id: v.id,
	type: "journal",
	amount: v.total,
	version: 1,
	data: v.ref,
	lines: []
});
function invoice(s, div, kind, to, what, total, vat, ref, against) {
	const v = {
		id: `${kind === "credit" ? "CN" : kind === "receipt" ? "RC" : "INV"} ${++s.seq}`,
		div,
		at: s.now,
		kind,
		to,
		what,
		net: total - vat,
		vat,
		total,
		ref,
		status: "waiting",
		against
	};
	if (s.invoiceLine) {
		v.status = "registered";
		v.reg = testReg(v);
	}
	s.invoices.unshift(v);
	return v;
}
function opening(s) {
	const at = Math.min(s.now, ...s.journal.map((e) => e.at)) - 6e4, entry = (div, l) => {
		const b = {};
		for (const [a, n] of l) b[a] = (b[a] || 0) + Math.round(n);
		for (const e of s.journal) if (e.div === div && e.ref !== "Opening") for (const [a, n] of e.lines) b[a] = (b[a] || 0) - n;
		const x = Object.entries(b);
		x.push(["3000", -x.reduce((a, b) => a + b[1], 0)]);
		s.journal.push({
			id: "JE " + ++s.seq,
			at,
			div,
			ref: "Opening",
			text: "Balances brought in",
			lines: x.filter((z) => z[1])
		});
	};
	const gearOf = (d) => [
		["1500", ofDiv(s, d).reduce((a, x) => a + x.cost, 0)],
		["1510", -ofDiv(s, d).reduce((a, x) => a + x.worn, 0)],
		["5300", wearYear(s, d)]
	];
	const sum = (d) => s.history[d].reduce((a, b) => a + b, 0) + monthMoney(s, d);
	const sales = sum("trading") / 1.15, gym = sum("fitness") / 1.15, X = s.interco.reduce((a, x) => a + x.sold - x.credit, 0), Xc = s.interco.reduce((a, x) => a + x.cost, 0), boq = s.boq.reduce((a, b) => a + b.actual, 0);
	const done = (d, a) => s.journal.reduce((n, e) => n + (e.div === d ? e.lines.reduce((x, l) => x + (l[0] === a ? l[1] : 0), 0) : 0), 0);
	entry("trading", [
		["1000", 42e4],
		["1010", cashOf(s, "trading") - 42e4],
		["1100", s.customers.reduce((a, c) => a + c.balance, 0)],
		["1200", goods(s)],
		["1210", s.ships.reduce((a, h) => a + h.booked, 0)],
		["1400", X],
		...gearOf("trading"),
		["1600", done("trading", "1600")],
		["1610", 94e4],
		["2220", -advances(s)],
		["2000", -94e5],
		["2100", done("trading", "2100")],
		["2110", done("trading", "2110")],
		["2120", done("trading", "2120")],
		["4000", -sales],
		["4010", -X],
		["5000", sales * .74 + Xc],
		["5010", 612e3],
		["5100", 585e4],
		["5200", 113e5]
	]);
	entry("construction", [
		["1000", s.float],
		["1010", cashOf(s, "construction") - s.float],
		["1300", boq],
		["1310", 485e5],
		...gearOf("construction"),
		["1600", done("construction", "1600")],
		["2110", done("construction", "2110")],
		["2120", done("construction", "2120")],
		["2000", -312e5],
		["2200", -s.units.reduce((a, u) => a + unitPaid(u), 0)],
		["2300", -217e5],
		["2400", -X],
		["5100", 412e4],
		["5200", 248e4]
	]);
	entry("fitness", [
		["1000", 64e3],
		["1010", cashOf(s, "fitness") - 64e3],
		...gearOf("fitness"),
		["1600", done("fitness", "1600")],
		["2000", -61e4],
		["2100", done("fitness", "2100")],
		["2110", done("fitness", "2110")],
		["2120", done("fitness", "2120")],
		["2210", -deferred(s)],
		["4100", -gym * .76],
		["4110", -gym * .24],
		["5100", 334e4],
		["5200", 495e4]
	]);
}
// src/rules.ts
var HOUR = 36e5;
var DAY = 24 * HOUR;
var VAT = .15;
var DIV = {
	trading: {
		name: "Trading",
		short: "Trading",
		color: "var(--trading)"
	},
	construction: {
		name: "Construction and Real Estate",
		short: "Construction",
		color: "var(--construction)"
	},
	fitness: {
		name: "Fitness and Spa",
		short: "Fitness",
		color: "var(--fitness)"
	}
};
var central = [
	"/central",
	"/approvals",
	"/tasks",
	"/finance",
	"/audit",
	...[
		"/accounts",
		"/payroll",
		"/invoices",
		"/bank"
	]
];
var trading = [
	"/trading",
	"/orders",
	"/dispatch",
	"/inventory",
	"/stock",
	"/imports",
	"/sales"
];
var construction = [
	"/project",
	"/site",
	"/units"
];
var fitness = ["/members", "/spa"];
var ROLES = [
	{
		id: "ceo",
		title: "Chief Executive Officer",
		person: "Selam T.",
		div: "central",
		job: "Sees all three divisions, signs the largest requests",
		home: "/central",
		pages: [
			...central,
			...trading,
			...construction,
			...fitness,
			"/trail",
			"/control"
		]
	},
	{
		id: "cfo",
		title: "Chief Financial Officer",
		person: "Henok A.",
		div: "central",
		job: "Money, limits and balances across the companies",
		home: "/central",
		pages: [
			...central,
			...trading,
			...construction,
			...fitness,
			"/trail"
		]
	},
	{
		id: "coo",
		title: "Chief Operating Officer",
		person: "Marta G.",
		div: "central",
		job: "Follows shipments, sites and daily operations",
		home: "/central",
		pages: [
			"/central",
			"/approvals",
			"/tasks",
			...trading,
			...construction,
			...fitness,
			"/trail"
		]
	},
	{
		id: "finance",
		title: "Group Finance Officer",
		person: "Tigist N.",
		div: "central",
		job: "Compares the companies and settles what they owe each other",
		home: "/finance",
		pages: [
			"/finance",
			"/accounts",
			"/payroll",
			"/invoices",
			"/bank",
			"/approvals",
			"/tasks",
			"/trail"
		]
	},
	{
		id: "hr",
		title: "HR and Payroll Officer",
		person: "Saron M.",
		div: "central",
		job: "Staff list, overtime, absence and monthly pay",
		home: "/payroll",
		pages: [
			"/payroll",
			"/approvals",
			"/tasks"
		]
	},
	{
		id: "md_trading",
		title: "Managing Director, Trading",
		person: "Yonas B.",
		div: "trading",
		job: "Imports, stock and showroom results",
		home: "/head",
		pages: [
			"/head",
			"/trading",
			"/orders",
			"/dispatch",
			"/inventory",
			"/approvals",
			"/tasks",
			"/stock",
			"/imports",
			"/sales",
			"/accounts",
			"/invoices",
			"/trail",
			"/control"
		]
	},
	{
		id: "fin_trading",
		title: "Finance Head, Trading",
		person: "Elias T.",
		div: "trading",
		job: "Pays the bills, checks the cashiers and the bank",
		home: "/fin",
		pages: [
			"/fin",
			"/trading",
			"/orders",
			"/desk",
			"/accounts",
			"/invoices",
			"/bank",
			"/approvals",
			"/tasks",
			"/sales",
			"/stock",
			"/trail"
		]
	},
	{
		id: "acct_trading",
		title: "Accountant, Trading",
		person: "Mekdes L.",
		div: "trading",
		job: "Checks papers, writes the books and closes the month",
		home: "/desk",
		pages: [
			"/desk",
			"/accounts",
			"/invoices",
			"/bank",
			"/tasks",
			"/trail"
		]
	},
	{
		id: "book_trading",
		title: "Bookkeeper, Trading",
		person: "Bruk D.",
		div: "trading",
		job: "Types bills and files receipts",
		home: "/entry",
		pages: [
			"/entry",
			"/tasks",
			"/trail"
		]
	},
	{
		id: "cashier",
		title: "Cashier, Showroom 1",
		person: "Nardos W.",
		div: "trading",
		job: "Pays small costs and counts the drawer",
		home: "/till",
		pages: ["/till", "/tasks"]
	},
	{
		id: "collector",
		title: "Credit and Collection Officer",
		person: "Fikirte H.",
		div: "trading",
		job: "Calls late customers and takes their payments",
		home: "/collect",
		pages: [
			"/collect",
			"/orders",
			"/sales",
			"/tasks"
		]
	},
	{
		id: "showroom",
		title: "Showroom Supervisor, Showroom 1",
		person: "Robel A.",
		div: "trading",
		job: "Sales target, discounts, shelves and the team",
		home: "/floor",
		pages: [
			"/floor",
			"/orders",
			"/sales",
			"/stock",
			"/approvals",
			"/tasks",
			"/control"
		]
	},
	{
		id: "seller",
		title: "Showroom Sales, Showroom 1",
		person: "Hana S.",
		div: "trading",
		job: "Writes proformas, sends orders to the warehouse and closes the cash",
		home: "/orders",
		pages: [
			"/orders",
			"/sales",
			"/stock",
			"/invoices",
			"/approvals",
			"/tasks"
		]
	},
	{
		id: "showroom2",
		title: "Showroom Supervisor, Showroom 2",
		person: "Biniam S.",
		div: "trading",
		job: "Sales target, discounts, shelves and cash to the bank",
		home: "/floor",
		pages: [
			"/floor",
			"/orders",
			"/sales",
			"/stock",
			"/approvals",
			"/tasks",
			"/control"
		]
	},
	{
		id: "seller2",
		title: "Showroom Sales, Showroom 2",
		person: "Rahel M.",
		div: "trading",
		job: "Counter sales, proformas and the drawer",
		home: "/orders",
		pages: [
			"/orders",
			"/sales",
			"/stock",
			"/invoices",
			"/approvals",
			"/tasks"
		]
	},
	{
		id: "showroom3",
		title: "Showroom Supervisor, Showroom 3",
		person: "Feven T.",
		div: "trading",
		job: "Sales target, discounts, shelves and cash to the bank",
		home: "/floor",
		pages: [
			"/floor",
			"/orders",
			"/sales",
			"/stock",
			"/approvals",
			"/tasks",
			"/control"
		]
	},
	{
		id: "seller3",
		title: "Showroom Sales, Showroom 3",
		person: "Abel G.",
		div: "trading",
		job: "Counter sales, proformas and the drawer",
		home: "/orders",
		pages: [
			"/orders",
			"/sales",
			"/stock",
			"/invoices",
			"/approvals",
			"/tasks"
		]
	},
	{
		id: "showroom4",
		title: "Showroom Supervisor, Showroom 4",
		person: "Dereje A.",
		div: "trading",
		job: "Sales target, discounts, shelves and cash to the bank",
		home: "/floor",
		pages: [
			"/floor",
			"/orders",
			"/sales",
			"/stock",
			"/approvals",
			"/tasks",
			"/control"
		]
	},
	{
		id: "seller4",
		title: "Showroom Sales, Showroom 4",
		person: "Lidya B.",
		div: "trading",
		job: "Counter sales, proformas and the drawer",
		home: "/orders",
		pages: [
			"/orders",
			"/sales",
			"/stock",
			"/invoices",
			"/approvals",
			"/tasks"
		]
	},
	{
		id: "showroom5",
		title: "Showroom Supervisor, Showroom 5",
		person: "Marta W.",
		div: "trading",
		job: "Sales target, discounts, shelves and cash to the bank",
		home: "/floor",
		pages: [
			"/floor",
			"/orders",
			"/sales",
			"/stock",
			"/approvals",
			"/tasks",
			"/control"
		]
	},
	{
		id: "seller5",
		title: "Showroom Sales, Showroom 5",
		person: "Yohannes D.",
		div: "trading",
		job: "Counter sales, proformas and the drawer",
		home: "/orders",
		pages: [
			"/orders",
			"/sales",
			"/stock",
			"/invoices",
			"/approvals",
			"/tasks"
		]
	},
	{
		id: "store",
		title: "Warehouse Keeper",
		person: "Abebe M.",
		div: "trading",
		job: "Receives, picks and protects the goods",
		home: "/dispatch",
		pages: [
			"/dispatch",
			"/orders",
			"/stock",
			"/inventory",
			"/imports",
			"/approvals",
			"/tasks"
		]
	},
	{
		id: "stock",
		title: "Inventory Controller",
		person: "Liya G.",
		div: "trading",
		job: "Figures, stock cards, tile lots, counts and what to order",
		home: "/inventory",
		pages: [
			"/inventory",
			"/orders",
			"/stock",
			"/imports",
			"/tasks"
		]
	},
	{
		id: "dispatch",
		title: "Dispatch Officer",
		person: "Henok F.",
		div: "trading",
		job: "Loads the trucks, sends them out and brings back the signed slip",
		home: "/dispatch",
		pages: [
			"/dispatch",
			"/orders",
			"/stock",
			"/tasks"
		]
	},
	{
		id: "importer",
		title: "Import Officer",
		person: "Kidus Z.",
		div: "trading",
		job: "Orders, shipping papers and customs",
		home: "/imports",
		pages: [
			"/imports",
			"/inventory",
			"/stock",
			"/approvals",
			"/tasks"
		]
	},
	{
		id: "md_construction",
		title: "Managing Director, Construction",
		person: "Rahel D.",
		div: "construction",
		job: "Project cost, contractors and apartment sales",
		home: "/head",
		pages: [
			"/head",
			"/project",
			"/site",
			"/units",
			"/sitestore",
			"/attendance",
			"/approvals",
			"/tasks",
			"/accounts",
			"/invoices",
			"/trail",
			"/control"
		]
	},
	{
		id: "fin_construction",
		title: "Finance Head, Construction",
		person: "Aster B.",
		div: "construction",
		job: "Pays bills and contractors, checks the cash and the bank",
		home: "/fin",
		pages: [
			"/fin",
			"/desk",
			"/accounts",
			"/invoices",
			"/bank",
			"/approvals",
			"/tasks",
			"/units",
			"/trail"
		]
	},
	{
		id: "acct_construction",
		title: "Accountant, Construction",
		person: "Girma F.",
		div: "construction",
		job: "Checks papers and day wages, writes the books",
		home: "/desk",
		pages: [
			"/desk",
			"/accounts",
			"/invoices",
			"/bank",
			"/attendance",
			"/tasks",
			"/trail"
		]
	},
	{
		id: "book_construction",
		title: "Bookkeeper, Construction",
		person: "Mihret S.",
		div: "construction",
		job: "Types bills and files receipts",
		home: "/entry",
		pages: [
			"/entry",
			"/tasks",
			"/trail"
		]
	},
	{
		id: "cashier_construction",
		title: "Cashier, Construction",
		person: "Tsion M.",
		div: "construction",
		job: "Small site costs from the office cash",
		home: "/till",
		pages: ["/till", "/tasks"]
	},
	{
		id: "pm",
		title: "Project Manager",
		person: "Samuel W.",
		div: "construction",
		job: "Checks progress and site requests",
		home: "/project",
		pages: [
			"/project",
			"/site",
			"/sitestore",
			"/attendance",
			"/approvals",
			"/tasks"
		]
	},
	{
		id: "engineer",
		title: "Site Engineer",
		person: "Dawit L.",
		div: "construction",
		job: "Daily report and material requests",
		home: "/site",
		pages: [
			"/site",
			"/approvals",
			"/tasks"
		]
	},
	{
		id: "qs",
		title: "Quantity Surveyor",
		person: "Yared K.",
		div: "construction",
		job: "Measures finished work and prepares contractor payments",
		home: "/measure",
		pages: [
			"/measure",
			"/project",
			"/approvals",
			"/tasks"
		]
	},
	{
		id: "foreman",
		title: "Site Foreman",
		person: "Tesfaye G.",
		div: "construction",
		job: "Plans the teams and reports what was finished",
		home: "/crewplan",
		pages: ["/crewplan", "/tasks"]
	},
	{
		id: "purchaser",
		title: "Purchaser",
		person: "Binyam E.",
		div: "construction",
		job: "Collects offers and buys what the site asked for",
		home: "/buy",
		pages: ["/buy", "/tasks"]
	},
	{
		id: "site_store",
		title: "Site Storekeeper",
		person: "Tadesse H.",
		div: "construction",
		job: "Receives and gives out materials on the site",
		home: "/sitestore",
		pages: ["/sitestore", "/tasks"]
	},
	{
		id: "timekeeper",
		title: "Timekeeper",
		person: "Alemu B.",
		div: "construction",
		job: "Marks the day workers and their extra hours",
		home: "/attendance",
		pages: ["/attendance", "/tasks"]
	},
	{
		id: "sales_head",
		title: "Sales Manager, Golden Palace",
		person: "Eden W.",
		div: "construction",
		job: "Agents, reservations and late buyers",
		home: "/homes",
		pages: [
			"/homes",
			"/units",
			"/approvals",
			"/tasks",
			"/control"
		]
	},
	{
		id: "agent",
		title: "Sales Agent, Golden Palace",
		person: "Liya F.",
		div: "construction",
		job: "Holds, reservations and buyer payments",
		home: "/units",
		pages: [
			"/units",
			"/approvals",
			"/tasks"
		]
	},
	{
		id: "md_fitness",
		title: "Managing Director, Fitness",
		person: "Bethel K.",
		div: "fitness",
		job: "Members, bookings and income",
		home: "/head",
		pages: [
			"/head",
			"/members",
			"/spa",
			"/approvals",
			"/tasks",
			"/accounts",
			"/invoices",
			"/trail",
			"/control"
		]
	},
	{
		id: "fin_fitness",
		title: "Finance Head, Fitness",
		person: "Dagim F.",
		div: "fitness",
		job: "Pays the bills, checks the cashier and the bank",
		home: "/fin",
		pages: [
			"/fin",
			"/desk",
			"/accounts",
			"/invoices",
			"/bank",
			"/approvals",
			"/tasks",
			"/trail"
		]
	},
	{
		id: "acct_fitness",
		title: "Accountant, Fitness",
		person: "Sosina A.",
		div: "fitness",
		job: "Checks papers, writes the books and closes the month",
		home: "/desk",
		pages: [
			"/desk",
			"/accounts",
			"/invoices",
			"/bank",
			"/tasks",
			"/trail"
		]
	},
	{
		id: "book_fitness",
		title: "Bookkeeper, Fitness",
		person: "Hiwot N.",
		div: "fitness",
		job: "Types bills and files receipts",
		home: "/entry",
		pages: [
			"/entry",
			"/tasks",
			"/trail"
		]
	},
	{
		id: "cashier_fitness",
		title: "Cashier, No.1 Fitness",
		person: "Selamawit D.",
		div: "fitness",
		job: "Takes payments and counts the drawer",
		home: "/till",
		pages: ["/till", "/tasks"]
	},
	{
		id: "sup_fitness",
		title: "Gym and Spa Supervisor",
		person: "Kaleab T.",
		div: "fitness",
		job: "The shift, faults, products and complaints",
		home: "/shift",
		pages: [
			"/shift",
			"/members",
			"/spa",
			"/approvals",
			"/tasks",
			"/control"
		]
	},
	{
		id: "reception",
		title: "Reception, No.1 Fitness",
		person: "Meron A.",
		div: "fitness",
		job: "Check in, renewals and spa bookings",
		home: "/members",
		pages: [
			"/members",
			"/spa",
			"/invoices",
			"/approvals",
			"/tasks"
		]
	},
	{
		id: "trainer",
		title: "Trainer, No.1 Fitness",
		person: "Natnael G.",
		div: "fitness",
		job: "Member check ups and classes",
		home: "/coach",
		pages: ["/coach", "/tasks"]
	},
	{
		id: "therapist",
		title: "Spa Therapist",
		person: "Senait M.",
		div: "fitness",
		job: "Treatments of the day and the products used",
		home: "/room",
		pages: ["/room", "/tasks"]
	},
	{
		id: "bath",
		title: "Moroccan Bath Specialist",
		person: "Rediet A.",
		div: "fitness",
		job: "Baths of the day and the products used",
		home: "/room",
		pages: ["/room", "/tasks"]
	},
	{
		id: "attendant",
		title: "Gym and Spa Attendant",
		person: "Mulugeta Y.",
		div: "fitness",
		job: "Rounds, towels, sauna and steam",
		home: "/rounds",
		pages: ["/rounds", "/tasks"]
	}
];
for (const r of ROLES) {
	const i = Math.max(r.pages.indexOf("/accounts"), r.pages.indexOf("/payroll"));
	if (i >= 0) r.pages.splice(i + 1, 0, "/taxes");
	r.pages.push("/history");
}
for (const r of ROLES) {
	r.pages = [...r.pages, "/leave"];
	if ([
		"ceo",
		"cfo",
		"coo",
		"finance"
	].includes(r.id) || /^(md|fin|acct)_/.test(r.id)) r.pages.push("/assets");
}
var base = (id) => (id || "").replace(/^(seller|showroom)[2-5]$/, "$1");
var locOf = (id) => "sr" + ((id || "").match(/^(?:seller|showroom)([2-5])$/)?.[1] || "1");
var role = (id) => ROLES.find((r) => r.id === id);
var LOCS = {
	wh: "Main warehouse",
	sr1: "Showroom 1",
	sr2: "Showroom 2",
	sr3: "Showroom 3",
	sr4: "Showroom 4",
	sr5: "Showroom 5"
};
var SHOWROOMS = [
	"sr1",
	"sr2",
	"sr3",
	"sr4",
	"sr5"
];
var withheld = (kind, net, tin) => kind === "goods" && net > 2e4 || kind === "service" && net >= 1e4 ? Math.round(net * (tin ? .03 : .3)) : 0;
var toPay = (p) => p.net + p.vat - p.wht;
var PAPER_ACC = [
	"5200",
	"5210",
	"5220",
	"5230",
	"1500",
	"5100"
];
var SLIP_ACC = [
	"5210",
	"5200",
	"5220"
];
var SLIP_MAX = 3e3;
var TEAMS = [
	"Concrete team",
	"Block team",
	"Pipe team",
	"General help"
];
var wage = (rate, m) => m ? Math.round(rate * m.d + rate / 8 * 1.5 * m.ot) : 0;
var USE = {
	"Relaxing massage": {
		oil: 40,
		towel: 2
	},
	"Deep tissue massage": {
		oil: 50,
		towel: 2
	},
	"Hot stone massage": {
		oil: 45,
		towel: 3
	},
	"Moroccan bath": {
		soap: 60,
		glove: 1,
		towel: 2
	},
	"Hammam with scrub": {
		soap: 50,
		scrub: 80,
		glove: 1,
		towel: 3
	}
};
var keepsBooks = (who, div) => who === "finance" || who === "acct_" + div || who === "fin_" + div;
var REQ_NAME = {
	site_material: "Site materials",
	purchase_order: "Import order",
	payment_cert: "Contractor payment",
	variation: "Change of work",
	sale_discount: "Sale discount",
	stock_adjust: "Stock correction",
	unit_price: "Apartment price",
	unit_contract: "Apartment contract",
	unit_refund: "Refund to a home buyer",
	gym_refund: "Member refund",
	payroll: "Monthly payroll",
	journal: "Journal entry",
	asset_out: "Equipment leaves"
};
var LIMITS = {
	site_material: [
		{
			role: "pm",
			kind: "check",
			over: 0
		},
		{
			role: "md_construction",
			kind: "approve",
			over: 25e4
		},
		{
			role: "ceo",
			kind: "sign",
			over: 15e5
		}
	],
	purchase_order: [
		{
			role: "fin_trading",
			kind: "check",
			over: 0
		},
		{
			role: "md_trading",
			kind: "approve",
			over: 0
		},
		{
			role: "cfo",
			kind: "approve",
			over: 2e6
		},
		{
			role: "ceo",
			kind: "sign",
			over: 1e7
		}
	],
	payment_cert: [
		{
			role: "pm",
			kind: "check",
			over: 0
		},
		{
			role: "fin_construction",
			kind: "check",
			over: 0
		},
		{
			role: "md_construction",
			kind: "approve",
			over: 0
		},
		{
			role: "cfo",
			kind: "approve",
			over: 1e6
		},
		{
			role: "ceo",
			kind: "sign",
			over: 5e6
		}
	],
	variation: [
		{
			role: "md_construction",
			kind: "approve",
			over: 0
		},
		{
			role: "cfo",
			kind: "approve",
			over: 5e5
		},
		{
			role: "ceo",
			kind: "sign",
			over: 2e6
		}
	],
	sale_discount: [
		{
			role: "showroom",
			kind: "check",
			over: 0
		},
		{
			role: "md_trading",
			kind: "approve",
			over: 0
		},
		{
			role: "cfo",
			kind: "approve",
			over: 5e5
		}
	],
	stock_adjust: [{
		role: "md_trading",
		kind: "approve",
		over: 0
	}, {
		role: "cfo",
		kind: "approve",
		over: 3e5
	}],
	unit_price: [{
		role: "md_construction",
		kind: "approve",
		over: 0
	}, {
		role: "cfo",
		kind: "approve",
		over: 3e5
	}],
	unit_contract: [{
		role: "fin_construction",
		kind: "check",
		over: 0
	}, {
		role: "md_construction",
		kind: "approve",
		over: 0
	}],
	unit_refund: [
		{
			role: "fin_construction",
			kind: "check",
			over: 0
		},
		{
			role: "md_construction",
			kind: "approve",
			over: 0
		},
		{
			role: "cfo",
			kind: "approve",
			over: 5e5
		},
		{
			role: "ceo",
			kind: "sign",
			over: 5e6
		}
	],
	payroll: [
		{
			role: "finance",
			kind: "check",
			over: 0
		},
		{
			role: "cfo",
			kind: "approve",
			over: 0
		},
		{
			role: "ceo",
			kind: "sign",
			over: 15e5
		}
	],
	journal: [{
		role: "cfo",
		kind: "approve",
		over: 0
	}, {
		role: "ceo",
		kind: "sign",
		over: 5e6
	}],
	gym_refund: [
		{
			role: "sup_fitness",
			kind: "check",
			over: 0
		},
		{
			role: "md_fitness",
			kind: "approve",
			over: 0
		},
		{
			role: "cfo",
			kind: "approve",
			over: 5e4
		}
	],
	asset_out: [{
		role: "md_trading",
		kind: "approve",
		over: 0
	}, {
		role: "cfo",
		kind: "approve",
		over: 3e5
	}]
};
var limitsOf = (type, d) => type === "asset_out" ? LIMITS[type].map((l) => l.role === "md_trading" ? {
	...l,
	role: HEAD[d] || l.role
} : l) : LIMITS[type];
function buildRoute(type, amount, raiser, c = START, disc) {
	const up = disc === void 0 ? [] : askWhom(c, raiser, disc), climb = up.map((r, i) => ({
		role: r,
		kind: i === up.length - 1 ? "approve" : "check",
		over: 0
	})), rest = limitsOf(type, role(raiser).div).filter((l) => !climb.length || l.over > 0 && !up.includes(l.role));
	const s = [...climb, ...rest].filter((l) => (l.over === 0 || amount > overOf(c, type, l.role, l.over)) && l.role !== raiser).map((l) => ({
		role: l.role,
		kind: l.kind,
		status: "waiting"
	}));
	return s.length ? s : [{
		role: raiser === "ceo" ? "cfo" : "ceo",
		kind: "approve",
		status: "waiting"
	}];
}
var current = (r) => r.status === "waiting" ? r.steps.find((s) => s.status === "waiting") : void 0;
function canDecide(s, r, who) {
	const c = current(r);
	return !!c && who !== r.by && !r.steps.some((x) => x.status === "done" && x.by === who) && (c.role === who || s.standin[c.role] === who);
}
var signText = (r) => JSON.stringify([
	r.id,
	r.type,
	r.amount,
	r.version,
	r.data,
	r.lines
]);
function fingerprint(r) {
	const t = signText(r);
	let a = 0xdeadbeef, b = 0x41c6ce57;
	for (let i = 0; i < t.length; i++) {
		const c = t.charCodeAt(i);
		a = Math.imul(a ^ c, 0x9e3779b1);
		b = Math.imul(b ^ c, 0x5f356495);
	}
	a = Math.imul(a ^ a >>> 16, 0x85ebca6b) ^ Math.imul(b ^ b >>> 13, 0xc2b2ae35);
	b = Math.imul(b ^ b >>> 16, 0x85ebca6b) ^ Math.imul(a ^ a >>> 13, 0xc2b2ae35);
	return ((b >>> 0).toString(16).padStart(8, "0") + (a >>> 0).toString(16).padStart(8, "0")).toUpperCase().replace(/(.{4})(?=.)/g, "$1 ");
}
var STAGES = [
	"Order approved",
	"Paid at bank",
	"On the sea",
	"Djibouti",
	"Dry port",
	"Customs",
	"Released",
	"At warehouse",
	"In stock"
];
var sku = (s, id) => s.skus.find((x) => x.id === id);
var items = (x) => x.lines ?? [{
	sku: x.sku,
	qty: x.qty
}];
var saleText = (s, x) => {
	const L = items(x);
	return `${num(L[0].qty)} ${sku(s, L[0].sku).name}${L.length > 1 ? ` and ${L.length - 1} more` : ""}`;
};
var GROUPS = [
	"Retail",
	"Trade",
	"Project"
];
var priceFor = (s, customer, id) => {
	const g = s.customers.find((c) => c.name === customer)?.group;
	return Math.round(sku(s, id).price * (1 - (s.control.price[g || "Retail"] || 0) / 100));
};
function reserved(s, loc, id) {
	let n = 0;
	if (loc === "wh") {
		for (const m of s.moves) if (m.status === "approved") {
			for (const l of m.lines) if (l.sku === id) n += l.qty;
		}
	}
	if (loc === "wh") n += forOrders(s, id);
	for (const x of s.sales) if (x.status === "waiting" && x.loc === loc) {
		for (const l of items(x)) if (l.sku === id) n += l.qty;
	}
	return n;
}
var available = (s, loc, id) => Math.max(0, (sku(s, id).stock[loc] || 0) - reserved(s, loc, id));
var goods = (s) => stockValue(s) + s.moves.filter((m) => m.status === "dispatched").reduce((n, m) => n + m.lines.reduce((a, l) => a + l.qty * sku(s, l.sku).cost, 0), 0) + roadGoods(s);
var stockValue = (s, loc) => s.skus.reduce((n, k) => n + k.cost * (loc ? k.stock[loc] || 0 : Object.values(k.stock).reduce((a, b) => a + b, 0)), 0);
var siteP = (s, id) => Math.round(sku(s, id).cost * 1.08);
function landed(s, sh) {
	const rows = sh.lines.map((l) => {
		const k = sku(s, l.sku);
		return {
			k,
			l,
			goods: l.qty * k.usd * sh.rate,
			vol: l.qty * k.vol
		};
	});
	const goods = rows.reduce((a, r) => a + r.goods, 0), vol = rows.reduce((a, r) => a + r.vol, 0);
	const freight = sh.freight * sh.rate, ins = sh.insurance * sh.rate, local = sh.local.reduce((a, c) => a + c[1], 0);
	const out = rows.map((r) => {
		const cif = r.goods + freight * (r.vol / vol) + ins * (r.goods / goods);
		const duty = cif * r.k.duty, vat = (cif + duty) * VAT, surtax = (cif + duty + vat) * .1, wht = cif * .03;
		const cost = cif + duty + surtax + local * (r.vol / vol);
		const good = r.l.good ?? r.l.qty;
		return {
			...r,
			cif,
			duty,
			vat,
			surtax,
			wht,
			cost,
			unit: good ? cost / good : 0,
			planned: cost / r.l.qty
		};
	});
	const sum = (f) => out.reduce((a, x) => a + f(x), 0);
	return {
		rows: out,
		goods,
		freight,
		ins,
		local,
		duty: sum((x) => x.duty),
		surtax: sum((x) => x.surtax),
		vat: sum((x) => x.vat),
		wht: sum((x) => x.wht),
		total: sum((x) => x.cost)
	};
}
var TILL = {
	cashier: "sr1",
	seller: "sr1",
	seller2: "sr2",
	seller3: "sr3",
	seller4: "sr4",
	seller5: "sr5",
	cashier_construction: "office",
	cashier_fitness: "gym"
};
var TILLS = {
	...Object.fromEntries(SHOWROOMS.map((l) => [l, {
		name: LOCS[l],
		div: "trading"
	}])),
	office: {
		name: "Site office",
		div: "construction"
	},
	gym: {
		name: "No.1 Fitness",
		div: "fitness"
	}
};
var FLOAT = 4e4;
var slipsToday = (s, loc) => s.slips.filter((x) => x.loc === loc && dayKey(x.at) === s.day).reduce((a, x) => a + x.amount, 0);
var taken = (s, loc) => loc === "office" ? s.float + slipsToday(s, loc) : loc === "gym" ? s.money.filter((m) => m.div === "fitness" && m.cash && m.dir === "in" && dayKey(m.at) === s.day).reduce((a, m) => a + m.amount, 0) : s.sales.filter((x) => x.loc === loc && x.method === "Cash" && x.status === "done" && dayKey(x.at) === s.day).reduce((a, x) => a + x.total, 0);
var expectedCash = (s, loc) => taken(s, loc) - s.slips.filter((x) => x.loc === loc && dayKey(x.at) === s.day).reduce((a, x) => a + x.amount, 0);
var closedToday = (s, loc) => s.closes.find((c) => c.loc === loc && c.day === s.day);
var budget = (b) => b.qty * b.rate + b.variation;
var boqLeft = (s, b) => budget(b) - b.actual - b.committed - s.reqs.filter((q) => q.type === "site_material" && (q.status === "waiting" || q.status === "returned") && q.data.boq === b.code).reduce((a, q) => a + q.amount, 0);
var RETENTION = .05;
var ADVANCE = .2;
var certPay = (gross) => {
	const held = Math.round(gross * RETENTION), advance = Math.round(gross * ADVANCE), tax = withheld("service", gross, true);
	return {
		gross,
		held,
		advance,
		tax,
		net: gross - held - advance - tax
	};
};
var certLines = (gross) => {
	const p = certPay(gross);
	return [
		["Work measured", birr(gross)],
		["Held back until defects are fixed, 5%", birr(-p.held)],
		["Advance recovered, 20%", birr(-p.advance)],
		["Tax held back, 3%", birr(-p.tax)],
		["To pay the contractor", birr(p.net)]
	];
};
var STAGE_PLAN = [
	{
		name: "Reservation",
		pct: 5
	},
	{
		name: "Contract signed",
		pct: 25
	},
	{
		name: "Structure reaches floor 15",
		pct: 15,
		floor: 15
	},
	{
		name: "Structure complete, floor 27",
		pct: 15,
		floor: 27
	},
	{
		name: "Walls and first pipes complete",
		pct: 15
	},
	{
		name: "Finishing complete",
		pct: 15
	},
	{
		name: "Handover",
		pct: 10
	}
];
var netPrice = (u) => Math.round(u.price * (1 - u.disc / 100));
function schedule(s, u) {
	let left = u.pays.reduce((a, p) => a + p.amount, 0);
	return STAGE_PLAN.map((st, i) => {
		const amount = Math.round(netPrice(u) * st.pct / 100);
		const due = i === 0 ? u.status !== "available" : u.status === "contracted" && (i === 1 || !!st.floor && s.structureFloor >= st.floor);
		const paid = Math.min(left, amount);
		left -= paid;
		return {
			...st,
			amount,
			due,
			paid,
			open: due ? amount - paid : 0
		};
	});
}
var unitPaid = (u) => u.pays.reduce((a, p) => a + p.amount, 0);
var unitOverdue = (s, u) => u.status === "contracted" ? schedule(s, u).reduce((a, x) => a + x.open, 0) : 0;
var PAY_METHODS = [
	"Bank transfer",
	"Bank payment order (CPO)",
	"Telebirr"
];
var PLANS = {
	"Monthly": {
		days: 30,
		price: 4500
	},
	"Quarterly": {
		days: 90,
		price: 12e3
	},
	"Half year": {
		days: 182,
		price: 22500
	},
	"Annual": {
		days: 365,
		price: 4e4
	},
	"Couple annual": {
		days: 365,
		price: 72e3
	},
	"Teen monthly": {
		days: 30,
		price: 7e3
	},
	"Taekwondo monthly": {
		days: 30,
		price: 4e3
	}
};
var mState = (s, m) => m.frozen ? "frozen" : m.end < s.now ? "expired" : m.end - s.now < 6048e5 ? "expiring" : "active";
var deferred = (s) => s.members.reduce((a, m) => a + (m.end > s.now ? m.paid / 1.15 * Math.min(1, (m.end - s.now) / (m.span || PLANS[m.plan].days * 864e5)) : 0), 0);
var SERVICES = {
	"Relaxing massage": {
		mins: 60,
		price: 2800,
		rooms: ["Massage room 1", "Massage room 2"],
		staff: [
			"Senait",
			"Yordanos",
			"Kalkidan"
		]
	},
	"Deep tissue massage": {
		mins: 60,
		price: 3200,
		rooms: ["Massage room 1", "Massage room 2"],
		staff: ["Yordanos", "Kalkidan"]
	},
	"Hot stone massage": {
		mins: 75,
		price: 3900,
		rooms: ["Massage room 1", "Massage room 2"],
		staff: ["Senait"]
	},
	"Moroccan bath": {
		mins: 60,
		price: 2500,
		rooms: ["Hammam 1", "Hammam 2"],
		staff: ["Rediet", "Eden"]
	},
	"Hammam with scrub": {
		mins: 90,
		price: 3600,
		rooms: ["Hammam 1", "Hammam 2"],
		staff: ["Rediet", "Eden"]
	}
};
var GAP = 9e5;
var spanOf = (service) => SERVICES[service].mins * 6e4 + GAP;
function clash(s, b) {
	const end = b.start + spanOf(b.service);
	for (const x of s.bookings) {
		if (x.status === "noshow" || x.start >= end || x.start + spanOf(x.service) <= b.start) continue;
		if (x.therapist === b.therapist) return `${b.therapist} is busy with ${x.client} until ${hm(x.start + spanOf(x.service))}, cleaning included.`;
		if (x.room === b.room) return `${b.room} is taken until ${hm(x.start + spanOf(x.service))}, cleaning included.`;
	}
	return "";
}
var monthMoney = (s, d, dir = "in") => {
	const m = s.day.slice(0, 7);
	return s.money.filter((x) => x.div === d && x.dir === dir && !x.own && dayKey(x.at).slice(0, 7) === m).reduce((a, x) => a + x.amount, 0);
};
var cashOf = (s, d) => s.cash[d] + s.money.filter((x) => x.div === d && x.ref !== "opening").reduce((a, x) => a + (x.dir === "in" ? x.amount : -x.amount), 0);
var icBalance = (s) => s.interco.reduce((a, x) => a + x.sold - x.credit - x.paid, 0);
var FIN = {
	trading: "fin_trading",
	construction: "fin_construction",
	fitness: "fin_fitness"
};
var BOOK = {
	trading: "book_trading",
	construction: "book_construction",
	fitness: "book_fitness"
};
var HEAD = {
	trading: "md_trading",
	construction: "md_construction",
	fitness: "md_fitness"
};
var ACCT = {
	trading: "acct_trading",
	construction: "acct_construction",
	fitness: "acct_fitness"
};
var BUYER = {
	construction: "purchaser",
	fitness: "sup_fitness"
};
function bossOf(id) {
	const d = role(id).div;
	if (id === "ceo") return null;
	if (d === "central") return id === "cfo" || id === "coo" ? "ceo" : "cfo";
	if (id === HEAD[d]) return "ceo";
	if (id === "collector" || id === ACCT[d] || id === BOOK[d] || id === "cashier" || id.startsWith("cashier_")) return FIN[d];
	if (base(id) === "seller") return id.replace("seller", "showroom");
	if (id === "store" || id === "dispatch") return "stock";
	if (id === "agent") return "sales_head";
	if ([
		"engineer",
		"qs",
		"foreman",
		"purchaser",
		"site_store",
		"timekeeper"
	].includes(id)) return "pm";
	if ([
		"reception",
		"attendant",
		"trainer",
		"therapist",
		"bath"
	].includes(id)) return "sup_fitness";
	return HEAD[d];
}
var BUY_MAX = 5e5;
var payRoute = (p) => [...toPay(p) > 2e5 ? [HEAD[p.div]] : [], ...toPay(p) > 2e6 ? ["cfo"] : []];
var mayPay = (p) => p.status === "posted" && payRoute(p).every((r) => p.ok?.includes(r));
var okNext = (p) => p.status === "posted" ? payRoute(p).find((r) => !p.ok?.includes(r)) : void 0;
var SAFETY = [
	"Everybody wears a helmet and boots",
	"Edges and openings are closed",
	"Scaffold is checked",
	"Crane area is kept free"
];
var ROUND_OK = [
	"Floors are dry and clean",
	"Showers and lockers are clean",
	"Machines are wiped",
	"Towels are filled up"
];
var p2 = (n) => String(n).padStart(2, "0");
var dayKey = (t) => {
	const d = new Date(t);
	return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
};
var hm = (t) => {
	const d = new Date(t);
	return `${p2(d.getHours())}:${p2(d.getMinutes())}`;
};
var num = (n) => Math.round(n).toLocaleString("en-US");
var birr = (n) => (n < 0 ? "minus " : "") + "Br " + num(Math.abs(n));
var br = (n) => {
	const a = Math.abs(n);
	return (n < 0 ? "minus " : "") + "Br " + (a >= 1e9 ? (a / 1e9).toFixed(2) + "B" : a >= 1e6 ? (a / 1e6).toFixed(a >= 1e8 ? 0 : 1) + "M" : a >= 1e4 ? Math.round(a / 1e3) + "K" : num(a));
};
// src/assets.ts
var KINDS = {
	vehicle: ["Vehicles", 120],
	machine: ["Machines", 96],
	gym: ["Gym and spa equipment", 84],
	fit: ["Showroom and interior", 120],
	office: ["Computers and office", 48]
};
var monthOf = (t) => {
	const d = new Date(t);
	return d.getFullYear() * 12 + d.getMonth();
};
var monthly = (a) => Math.round(a.cost / a.life);
var worth = (a) => a.cost - a.worn;
var here = (a) => a.status !== "out";
var wearNow = (a, now) => here(a) && monthOf(a.bought) < monthOf(now) ? Math.min(monthly(a), worth(a)) : 0;
var ofDiv = (s, d) => s.assets.filter((a) => a.div === d);
var ranFor = (s, d, month = s.day.slice(0, 7)) => s.deps.find((x) => x.div === d && x.month === month);
var unlabelled = (s, d) => s.papers.filter((p) => p.acc === "1500" && (p.status === "posted" || p.status === "paid") && (!d || p.div === d) && !s.assets.some((a) => a.bill === p.id));
var ready = (p) => p.status === "paid" || mayPay(p);
var gear = (who, d) => keepsBooks(who, d) || HEAD[d] === who;
// src/codes.ts
var P$1 = "212222,222122,222221,121223,121322,131222,122213,122312,132212,221213,221312,231212,112232,122132,122231,113222,123122,123221,223211,221132,221231,213212,223112,312131,311222,321122,321221,312212,322112,322211,212123,212321,232121,111323,131123,131321,112313,132113,132311,211313,231113,231311,112133,112331,132131,113123,113321,133121,313121,211331,231131,213113,213311,213131,311123,311321,331121,312113,312311,332111,314111,221411,431111,111224,111422,121124,121421,141122,141221,112214,112412,122114,122411,142112,142211,241211,221114,413111,241112,134111,111242,121142,121241,114212,124112,124211,411212,421112,421211,212141,214121,412121,111143,111341,131141,114113,114311,411113,411311,113141,114131,311141,411131,211412,211214,211232".split(",");
new Map(P$1.map((p, i) => [p, i]));
[
	"3211",
	"2221",
	"2122",
	"1411",
	"1132",
	"1231",
	"1114",
	"1312",
	"1213",
	"3112"
].map((x) => [...x].reverse().join(""));
var eanSum = (d) => String((10 - [...d.slice(0, 12)].reduce((a, c, i) => a + Number(c) * (i % 2 ? 3 : 1), 0) % 10) % 10);
var isEan = (x) => /^\d{13}$/.test(x) && eanSum(x) === x[12];
// src/files.ts
var TYPES = {
	"image/jpeg": "Photo",
	"image/png": "Photo",
	"image/webp": "Photo",
	"application/pdf": "PDF"
};
var MAX = 64e4;
function sniff(b) {
	const at = (i, ...x) => x.every((v, j) => b[i + j] === v);
	if (at(0, 255, 216, 255)) return "image/jpeg";
	if (at(0, 137, 80, 78, 71, 13, 10, 26, 10)) return "image/png";
	if (at(0, 82, 73, 70, 70) && at(8, 87, 69, 66, 80)) return "image/webp";
	if (at(0, 37, 80, 68, 70, 45)) return "application/pdf";
	return null;
}
function mayFile(s, who, ref) {
	const me = role(who), P = pagesOf(s, who), see = (...p) => p.some((x) => P.includes(x)), co = (d) => me.div === "central" || me.div === d, has = (l) => l.find((x) => x.id === ref);
	const r = has(s.reqs);
	if (r) return r.by === who || r.steps.some((x) => x.role === who || s.standin[x.role] === who) || r.type !== "payroll" && co(r.div) && see("/approvals", "/trail");
	const p = has(s.papers);
	if (p) return p.by === who || co(p.div) && see("/fin", "/desk", "/entry", "/trail");
	const b = has(s.buys);
	if (b) return b.by === who || co(b.div) && see("/fin", "/buy", "/trail") || co(b.div) && b.div === "fitness" && see("/shift");
	const c = has(s.slips);
	if (c) return co(c.loc === "office" ? "construction" : c.loc === "gym" ? "fitness" : "trading") && see("/till", "/entry", "/trail");
	if (has(s.orders)) return co("trading") && see("/orders", "/dispatch");
	if (has(s.ships)) return co("trading") && (see("/imports") || who === FIN.trading);
	if (has(s.units)) return co("construction") && see("/units", "/homes");
	const a = has(s.assets);
	if (a) return co(a.div) && see("/assets");
	const l = has(s.leaves);
	if (l) {
		const m = person(s, l.who);
		return l.kind !== "away" && !!m && full(s, m, who);
	}
	return false;
}
var filesOf = (s, ref) => s.files.filter((f) => f.ref === ref);
var settled = (s, ref) => !!s.reqs.find((r) => r.id === ref)?.steps.some((x) => x.status === "done") || !!s.leaves.some((l) => l.id === ref && l.status !== "waiting");
// src/days.ts
var DIVS = [
	"trading",
	"construction",
	"fitness"
];
var noon = (day) => new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8)), 12).getTime();
function roll(s, day) {
	if (day <= s.day) return s;
	const days = Math.round((noon(day) - noon(s.day)) / DAY), was = s.day.slice(0, 7), now = day.slice(0, 7);
	if (now !== was) {
		const full = Object.fromEntries(DIVS.map((d) => [d, monthMoney(s, d)]));
		for (let m = was; m < now; m = addMonth(m, 1)) for (const d of DIVS) s.history[d] = [...s.history[d], m === was ? full[d] : 0].slice(-5);
		if (s.payruns.some((p) => p.month === was && p.status === "paid")) for (const e of s.staff) {
			e.absent = 0;
			e.overtime = 0;
		}
	}
	for (const c of s.classes) {
		const x = new Date(c.start);
		x.setDate(x.getDate() + days);
		c.start = x.getTime();
		c.booked = Math.max(0, c.booked - c.names.length);
		c.names = [];
		delete c.came;
	}
	s.marks = {};
	s.sheet = null;
	s.safety = [];
	s.plan = s.plan.filter((p) => p.result !== "done").map((p) => ({
		team: p.team,
		work: p.work,
		place: p.place
	}));
	for (const c of s.customers) if (c.balance > 0 && c.late > 0) c.late += days;
	s.day = day;
	if (now !== was) trim(s, addMonth(now, -3));
	return s;
}
function trim(s, from) {
	const old = (t) => dayKey(t).slice(0, 7) < from, at = new Date(Number(from.slice(0, 4)), Number(from.slice(5)) - 1, 1).getTime() - 1;
	for (const d of DIVS) {
		const gone = s.journal.filter((e) => e.div === d && (old(e.at) || e.ref === "Opening"));
		if (gone.length < 2) continue;
		const b = {};
		for (const e of gone) for (const [a, n] of e.lines) b[a] = (b[a] || 0) + n;
		s.journal = s.journal.filter((e) => !gone.includes(e));
		s.journal.push({
			id: gone[gone.length - 1].id,
			at,
			div: d,
			ref: "Opening",
			text: "Balances brought in",
			lines: Object.entries(b).filter((x) => x[1])
		});
	}
	for (const m of s.money) if (old(m.at) && m.ref !== "opening") s.cash[m.div] += m.dir === "in" ? m.amount : -m.amount;
	s.money = s.money.filter((m) => !old(m.at));
	s.log = s.log.filter((x) => !old(x.at));
	s.checkins = s.checkins.filter((x) => !old(x.at));
	s.card = s.card.filter((x) => !old(x.at) || x.doc === "Opening");
	s.rounds = s.rounds.filter((x) => !old(x.at));
	s.sales = s.sales.filter((x) => !old(x.at) || x.status === "waiting");
	s.invoices = s.invoices.filter((x) => !old(x.at) || x.status === "waiting");
	s.feed = s.feed.filter((x) => !old(x.at) || x.status === "open");
	s.closes = s.closes.filter((x) => x.day.slice(0, 7) >= from);
	s.slips = s.slips.filter((x) => !old(x.at) || !x.filed);
	s.drops = s.drops.filter((x) => !old(x.at) || x.status === "sent");
	s.papers = s.papers.filter((x) => !old(x.at) || x.status !== "paid");
	s.bookings = s.bookings.filter((x) => !old(x.start));
	s.files = s.files.filter((x) => !old(x.at));
	s.faults = s.faults.filter((x) => !old(x.at) || !x.fixed);
	s.calls = s.calls.filter((x) => !old(x.at));
}
// src/engine.ts
var RuleError = class extends Error {};
var need = (ok, msg) => {
	if (!ok) throw new RuleError(msg);
};
var posInt = (n, what) => need(Number.isInteger(n) && n > 0, `${what} must be a whole number above zero.`);
var only = (who, ...r) => need(r.includes(who) || r.includes(base(who)), `Only the ${r.map((x) => role(x).title).join(" or ")} can do this.`);
var ours = (who, by) => need(locOf(who) === locOf(by), `This belongs to ${LOCS[locOf(by)]}.`);
var id = (s, p) => `${p} ${++s.seq}`;
var log = (s, who, text, ref) => {
	s.log.unshift({
		at: s.now,
		role: who,
		text,
		ref
	});
};
function shelf(s, who, k, n, doc, text, lot) {
	const x = sku(s, k);
	need(x.stock.wh + n >= 0, `The warehouse has only ${num(x.stock.wh)} of ${x.name}.`);
	x.stock.wh += n;
	const L = s.lots.filter((l) => l.sku === k);
	if (L.length) {
		if (n > 0) (L.find((l) => l.lot === lot) || L[0]).qty += n;
		else {
			let left = -n;
			for (const l of [...L.filter((v) => v.lot === lot), ...L.filter((v) => v.lot !== lot)]) {
				const m = Math.min(left, l.qty);
				l.qty -= m;
				left -= m;
			}
		}
	}
	s.card.unshift({
		at: s.now,
		sku: k,
		doc,
		text,
		qty: n,
		left: x.stock.wh,
		by: who
	});
}
function raise(s, who, type, div, title, why, amount, data, lines) {
	const q = {
		id: id(s, "RQ"),
		type,
		div,
		title,
		why,
		amount: Math.round(amount),
		by: who,
		at: s.now,
		steps: buildRoute(type, amount, who, s.control, data?.disc),
		status: "waiting",
		version: 1,
		data,
		lines
	};
	s.reqs.unshift(q);
	log(s, who, `Raised ${q.id}: ${title}`, q.id);
	return q;
}
function apply(s, q) {
	const d = q.data;
	if (q.type === "site_material") {
		s.moves.unshift({
			id: id(s, "TR"),
			to: "site",
			status: "approved",
			at: s.now,
			reqId: q.id,
			boq: d.boq,
			place: d.place,
			lines: d.lines.map((l) => ({
				sku: l.sku,
				qty: l.qty
			}))
		});
		s.boq.find((b) => b.code === d.boq).committed += q.amount;
	} else if (q.type === "purchase_order") {
		const boxes = Math.max(1, Math.ceil(d.lines.reduce((n, l) => n + l.qty * sku(s, l.sku).vol, 0) / 60));
		const h = {
			id: id(s, "SH"),
			supplier: d.supplier,
			from: d.from,
			stage: 0,
			eta: s.now + 75 * DAY,
			rate: 164,
			orderRate: 164,
			freight: 4800 * boxes,
			insurance: 200 * boxes,
			local: [
				["Djibouti port and handling", 214e3],
				["Inland transport", 268e3],
				["Clearing agent", 65e3],
				["Bank fees", 88e3],
				["Unloading", 24e3]
			].map(([n, v]) => [n, v * boxes]),
			lines: d.lines.map((l) => ({ ...l })),
			docs: [
				"Proforma invoice",
				"Bank approval",
				"Insurance certificate",
				"Commercial invoice",
				"Packing list",
				"Bill of lading",
				"Certificate of origin",
				"Customs declaration"
			].map((x, i) => [x, i < 1]),
			estimate: 0,
			booked: 0
		};
		h.estimate = Math.round(landed(s, h).total);
		s.ships.push(h);
	} else if (q.type === "payment_cert") {
		const c = s.certs.find((x) => x.id === d.cert);
		c.status = "approved";
		s.boq.find((b) => b.code === c.boq).committed += c.gross;
	} else if (q.type === "variation") s.boq.find((b) => b.code === d.boq).variation += q.amount;
	else if (q.type === "sale_discount") post(s, s.sales.find((v) => v.id === d.sale));
	else if (q.type === "stock_adjust") {
		const k = sku(s, d.sku), v = goods(s);
		if (d.loc === "wh") shelf(s, q.by, d.sku, Math.max(-k.stock.wh, d.qty), q.id, d.qty < 0 ? "Written off" : "Found in a count");
		else k.stock[d.loc] = Math.max(0, k.stock[d.loc] + d.qty);
		const lost = v - goods(s);
		post$1(s, "trading", q.id, "Stock written off", [[5010, lost], [1200, -lost]]);
	} else if (q.type === "unit_price") {
		const u = s.units.find((x) => x.id === d.unit);
		if (u.status === "held") u.disc = d.disc;
	} else if (q.type === "unit_contract") {
		const u = s.units.find((x) => x.id === d.unit);
		u.status = "contracted";
	} else if (q.type === "unit_refund") {
		const u = s.units.find((x) => x.id === d.unit), had = unitPaid(u), to = u.buyer;
		need(bal(s, "construction", "1010") >= q.amount, "Not enough money in the bank.");
		post$1(s, "construction", q.id, `Home ${u.id} cancelled by ${to}`, [
			[2200, had],
			[4200, q.amount - had],
			[1010, -q.amount]
		]);
		if (q.amount) s.money.push({
			at: s.now,
			div: "construction",
			dir: "out",
			amount: q.amount,
			text: `Paid back to ${to}, home ${u.id}`,
			ref: q.id
		});
		invoice(s, "construction", "credit", to, `Home ${u.id} cancelled`, q.amount, 0, q.id);
		Object.assign(u, {
			status: "available",
			buyer: void 0,
			source: void 0,
			until: void 0,
			disc: 0,
			pays: []
		});
	} else if (q.type === "gym_refund") {
		const m = s.members.find((x) => x.id === d.member), kept = Math.min(-bal(s, "fitness", "2210"), Math.round(m.end > s.now ? m.paid / 1.15 * Math.min(1, (m.end - s.now) / (m.span || PLANS[m.plan].days * 864e5)) : 0)), v = splitVat(q.amount);
		m.end = s.now - 1e3;
		m.paid = 0;
		m.span = void 0;
		m.frozen = void 0;
		post$1(s, "fitness", q.id, `Refund to ${m.name}`, [
			[2210, kept],
			[4100, v.net - kept],
			[2100, v.vat],
			[1010, -q.amount]
		]);
		s.money.push({
			at: s.now,
			div: "fitness",
			dir: "out",
			amount: q.amount,
			text: `Refund to ${m.name}`,
			ref: q.id
		});
	} else if (q.type === "payroll") s.payruns.find((p) => p.id === d.run).status = "approved";
	else if (q.type === "journal") {
		post$1(s, d.div, q.id, q.title, d.lines);
		for (const [a, n] of d.lines) if (a === "1000" || a === "1010") s.money.push({
			at: s.now,
			div: d.div,
			dir: n > 0 ? "in" : "out",
			amount: Math.abs(n),
			text: q.title,
			ref: q.id,
			cash: a === "1000"
		});
	} else if (q.type === "asset_out") {
		const a = s.assets.find((x) => x.id === d.asset), vat = Math.round(d.price * .15), total = d.price + vat;
		post$1(s, a.div, q.id, d.price ? `${a.name} sold to ${d.to}` : `${a.name} taken off the list`, [
			[1010, total],
			[2100, -vat],
			[1510, a.worn],
			[1500, -a.cost],
			[4300, worth(a) - d.price]
		]);
		if (total) {
			s.money.push({
				at: s.now,
				div: a.div,
				dir: "in",
				amount: total,
				text: `Sold ${a.name}`,
				ref: q.id
			});
			invoice(s, a.div, "invoice", d.to, a.name, total, vat, q.id);
		}
		a.status = "out";
		a.out = {
			at: s.now,
			price: d.price,
			to: d.to
		};
	}
}
function undo(s, q) {
	if (q.type === "sale_discount") s.sales.find((v) => v.id === q.data.sale).status = "cancelled";
	if (q.type === "asset_out") s.assets.find((x) => x.id === q.data.asset).status = "use";
	if (q.type === "payroll") s.payruns.find((p) => p.id === q.data.run).status = "stopped";
	if (q.type === "payment_cert") {
		const c = s.certs.find((x) => x.id === q.data.cert);
		if (c) s.certs = s.certs.filter((x) => x !== c);
	}
}
function post(s, x) {
	if (["Credit", "Cheque"].includes(x.method)) trust(s, x.customer, x.total, x.id);
	for (const l of items(x)) need((sku(s, l.sku).stock[x.loc] || 0) >= l.qty, `${LOCS[x.loc]} no longer has ${l.qty} of ${sku(s, l.sku).name}.`);
	const v = goods(s);
	for (const l of items(x)) sku(s, l.sku).stock[x.loc] -= l.qty;
	const cost = v - goods(s);
	x.status = "done";
	x.at = s.now;
	const c = s.customers.find((v) => v.name === x.customer);
	post$1(s, "trading", x.id, `Sale to ${x.customer}`, [
		[x.method === "Cash" ? 1e3 : x.method === "Credit" || x.method === "Cheque" ? 1100 : 1010, x.total],
		[4e3, -x.net],
		[2100, x.net - x.total],
		[5e3, cost],
		[1200, -cost]
	]);
	invoice(s, "trading", "invoice", x.customer, saleText(s, x), x.total, x.total - x.net, x.id);
	if (x.method === "Credit" || x.method === "Cheque") c.balance += x.total;
	if (x.method === "Credit") return;
	if (x.method === "Cheque") s.cheques.unshift({
		id: id(s, "CQ"),
		customer: x.customer,
		bank: "To record",
		amount: x.total,
		due: s.now,
		status: "held"
	});
	else s.money.push({
		at: s.now,
		div: "trading",
		dir: "in",
		amount: x.total,
		text: `Sale ${x.id}`,
		ref: x.id,
		cash: x.method === "Cash"
	});
}
function trust(s, name, total, skip) {
	const c = s.customers.find((x) => x.name === name);
	need(c, "Credit and cheques are only for registered customers.");
	need(c.late <= 30, `${c.name} is ${c.late} days late. No new credit.`);
	const room = creditRoom(s, c, skip);
	need(total <= room, `This passes the credit limit. Room left: ${birr(Math.max(0, room))}.`);
}
function member(s, name, plan, total, method, ref) {
	const v = splitVat(total);
	post$1(s, "fitness", ref, `${plan} plan, ${name}`, [
		[method === "Cash" ? 1e3 : 1010, total],
		[2210, -v.net],
		[2100, -v.vat]
	]);
	invoice(s, "fitness", "invoice", name, `${plan} plan`, total, v.vat, ref);
}
var books = (who, div) => need(div && keepsBooks(who, div), "Only the accountant or finance head of this company can do this.");
var pays = (who, div) => {
	need(div && FIN[div], "Choose a company.");
	only(who, FIN[div]);
};
var filed = (s, who, k, same = true) => {
	const f = s.filings.find((x) => x.id === k);
	need(f, "Not found.");
	only(who, checker(f.kind, f.div));
	need(!f.sent, "This report was already sent.");
	if (same) need(markOf(report(s, f.kind, f.div, f.month)) === f.mark, "A figure changed after the report was prepared. It has to be prepared again.");
	return f;
};
var words = (x, n, msg) => {
	const v = String(x ?? "").trim();
	need(v.length >= n, msg);
	return v.slice(0, 120);
};
function paper(s, r, self) {
	need(r && [
		"trading",
		"construction",
		"fitness"
	].includes(r.div), "Choose a company.");
	need(["goods", "service"].includes(r.kind), "Choose goods or service.");
	const doc = String(r.doc || "").trim().slice(0, 30), party = String(r.party || "").trim().slice(0, 60), what = String(r.what || "").trim().slice(0, 80);
	need(doc, "Every paper needs its number.");
	need(party.length > 2, `Write the supplier of paper ${doc}.`);
	need(what.length > 2, `Write what paper ${doc} is for.`);
	posInt(r.net, `The amount of paper ${doc}`);
	need(r.net <= 5e7, "That amount is too large.");
	need(r.tin === false || !r.tno || isTin(String(r.tno).trim()), "A tax number has ten digits.");
	need(!s.papers.some((p) => p.id !== self && p.doc.toLowerCase() === doc.toLowerCase() && p.party.toLowerCase() === party.toLowerCase()), `Paper ${doc} from ${party} was already typed in.`);
	return {
		div: r.div,
		kind: r.kind,
		doc,
		party,
		what,
		tin: r.tin !== false,
		tno: r.tin !== false && r.tno ? String(r.tno).trim() : void 0,
		net: r.net,
		vat: r.vat ? Math.round(r.net * .15) : 0,
		wht: withheld(r.kind, r.net, r.tin !== false)
	};
}
function closeLead(s, who, key, answer) {
	const l = s.leads.find((x) => x.id === key);
	need(l, "Not found.");
	need(l.status === "new", "This request was already answered.");
	only(who, ...LEAD[l.kind].desk);
	Object.assign(l, {
		status: "done",
		by: who,
		done: s.now,
		answer
	});
	log(s, who, `Answered ${l.id} from the website`, l.id);
}
var payLines = (rows) => {
	const t = paySum(rows);
	return {
		amount: t.gross + t.employer,
		lines: [
			["Paid to staff", birr(t.net)],
			["Income tax", birr(t.tax)],
			["Pension, staff 7%", birr(t.pension)],
			["Pension, company 11%", birr(t.employer)]
		]
	};
};
var siteLines = (s, L, boq, amt) => {
	const b = s.boq.find((x) => x.code === boq);
	return [
		...L.map((l) => [sku(s, l.sku).name, `${num(l.qty)} ${sku(s, l.sku).unit}`]),
		["Budget line", b.name],
		["Left in budget after this", birr(boqLeft(s, b) - amt)]
	];
};
var poLines = (s, L, amt) => [...L.map((l) => [sku(s, l.sku).name, `${num(l.qty)} ${sku(s, l.sku).unit}`]), ["Goods at 164 birr per dollar", birr(amt)]];
function mend(s, q, f) {
	const d = q.data, goodsOf = () => {
		const L = f.lines;
		need(Array.isArray(L) && L.length > 0 && L.length <= 40 && new Set(L.map((l) => l?.sku)).size === L.length, "Write each item once.");
		return L.map((l) => {
			need(s.skus.some((k) => k.id === l?.sku), "Choose an item.");
			posInt(l.qty, "Quantity");
			return {
				sku: l.sku,
				qty: l.qty
			};
		});
	};
	if (q.type === "payroll") {
		const p = s.payruns.find((x) => x.id === d.run);
		p.rows = payStaff(s, p.month, p.id);
		p.status = "waiting";
		Object.assign(q, payLines(p.rows));
		return;
	}
	if (q.type === "site_material" && f.lines) {
		const L = goodsOf(), amt = L.reduce((n, l) => n + l.qty * siteP(s, l.sku), 0), b = s.boq.find((x) => x.code === d.boq);
		need(amt <= boqLeft(s, b), `${b.name} has ${br(boqLeft(s, b))} left in the budget. Ask for a change of work first.`);
		d.lines = L;
		q.amount = Math.round(amt);
		q.lines = siteLines(s, L, d.boq, amt);
		return;
	}
	if (q.type === "purchase_order" && f.lines) {
		const L = goodsOf(), amt = L.reduce((n, l) => n + l.qty * sku(s, l.sku).usd * 164, 0);
		d.lines = L;
		q.amount = Math.round(amt);
		q.lines = poLines(s, L, amt);
		return;
	}
	if (f.disc !== void 0 && (q.type === "sale_discount" || q.type === "unit_price")) {
		need(Number.isFinite(f.disc) && f.disc >= 0 && f.disc <= may(s.control, q.type === "unit_price" ? "md_construction" : "ceo"), "This discount is too high.");
		if (q.type === "unit_price") {
			const u = s.units.find((x) => x.id === d.unit);
			need(u.status === "held", "The hold has ended.");
			d.disc = f.disc;
			q.amount = Math.round(u.price * f.disc / 100);
			q.title = `${f.disc}% off home ${u.id}`;
			q.lines = [["Listed price", birr(u.price)], ["Price after discount", birr(u.price * (1 - f.disc / 100))]];
			return;
		}
		const x = s.sales.find((v) => v.id === d.sale), L = x.lines, full = L.reduce((n, l) => n + l.qty * l.price, 0);
		x.disc = d.disc = f.disc;
		Object.assign(x, sum(L, f.disc));
		q.amount = Math.round(full - x.net);
		q.title = `${f.disc}% discount on ${saleText(s, x)}`;
		q.lines = saleLines(s, x);
		return;
	}
	if (f.qty !== void 0 && q.type === "stock_adjust") {
		posInt(f.qty, "Quantity");
		const k = sku(s, d.sku);
		need(available(s, "wh", d.sku) >= f.qty || d.qty > 0, "That is more than the free stock.");
		d.qty = Math.sign(d.qty) * f.qty;
		q.amount = Math.round(k.cost * f.qty);
		q.lines = [[k.name, `${d.qty < 0 ? "minus" : "plus"} ${num(f.qty)} ${k.unit}`], ["Location", "Main warehouse"]];
		return;
	}
	if (f.amount === void 0) return;
	need([
		"variation",
		"payment_cert",
		"gym_refund",
		"unit_refund",
		"journal"
	].includes(q.type), "The amount of this request follows its papers.");
	posInt(f.amount, "Amount");
	if (q.type === "gym_refund") {
		const m = s.members.find((x) => x.id === d.member);
		need(f.amount <= unused(s, m), `The unused days are worth ${birr(unused(s, m))}.`);
	}
	if (q.type === "unit_refund") {
		const u = s.units.find((x) => x.id === d.unit);
		need(f.amount <= unitPaid(u) && f.amount >= unitPaid(u) - Math.round(netPrice(u) * 5 / 100), `Between ${birr(Math.max(0, unitPaid(u) - Math.round(netPrice(u) * 5 / 100)))} and ${birr(unitPaid(u))} goes back to the buyer.`);
		q.lines = homeLines(u, f.amount);
	}
	if (q.type === "payment_cert") {
		const c = s.certs.find((x) => x.id === d.cert), b = s.boq.find((x) => x.code === c.boq), wait = s.certs.filter((x) => x !== c && x.boq === c.boq && x.status === "waiting").reduce((n, x) => n + x.gross, 0);
		need(f.amount + b.actual + b.committed + wait <= budget(b), `This passes the budget for ${b.name}. Ask for a change of work first.`);
		c.gross = f.amount;
		q.lines = certLines(f.amount);
	}
	if (q.type === "journal") d.lines = d.lines.map(([a, n]) => [a, Math.sign(n) * f.amount]);
	q.amount = f.amount;
}
var saleLines = (s, x) => [
	["Customer", x.customer],
	...x.lines.map((l) => [sku(s, l.sku).name, `${num(l.qty)} ${sku(s, l.sku).unit}`]),
	["Price after discount", birr(x.net)],
	["Profit left over cost", birr(x.net - x.lines.reduce((n, l) => n + l.qty * sku(s, l.sku).cost, 0))]
];
var homeLines = (u, back) => [
	["Buyer", u.buyer],
	["Paid so far", birr(unitPaid(u))],
	["Goes back to the buyer", birr(back)],
	["Kept by the company", birr(unitPaid(u) - back)]
];
var unused = (s, m) => m.end > s.now ? Math.floor(m.paid * Math.min(1, (m.end - (m.frozen ?? s.now)) / (m.span || PLANS[m.plan].days * 864e5))) : 0;
function homePaid(s, who, u, amount, method, ref) {
	if (u.status === "held") {
		const first = schedule(s, u)[0].amount;
		need(amount >= first, `The reservation needs at least ${birr(first)}.`);
	}
	u.pays.push({
		at: s.now,
		amount,
		method,
		ref
	});
	if (u.status === "held") {
		u.status = "reserved";
		u.until = void 0;
	}
	s.money.push({
		at: s.now,
		div: "construction",
		dir: "in",
		amount,
		text: `Buyer payment, home ${u.id}`,
		ref
	});
	post$1(s, "construction", ref, `Buyer payment, home ${u.id}`, [[1010, amount], [2200, -amount]]);
	invoice(s, "construction", "receipt", u.buyer, `Home ${u.id}, advance payment`, amount, 0, ref);
	log(s, who, `Confirmed ${birr(amount)} for home ${u.id}, ${ref}`, u.id);
}
function newItem(s, r) {
	const code = String(r?.id || "").trim().toUpperCase().slice(0, 16), name = words(r?.name, 3, `Write the name of item ${code || "without a code"}.`), cat = words(r?.cat, 3, `Write the kind of ${name}.`), unit = words(r?.unit, 1, `Write the unit of ${name}.`);
	need(/^[A-Z0-9][A-Z0-9 ._/-]{1,15}$/.test(code), `The code of ${name} needs 2 to 16 letters or numbers.`);
	need(!s.skus.some((k) => k.id.toUpperCase() === code), `Code ${code} is already used.`);
	need(!s.skus.some((k) => k.name.toLowerCase() === name.toLowerCase()), `${name} is already on the list.`);
	const n = (v, hi, what) => {
		const x = v === "" || v === void 0 || v === null ? 0 : Number(v);
		need(Number.isFinite(x) && x >= 0 && x <= hi, `${what} of ${name} is not right.`);
		return x;
	};
	const min = n(r.min, 1e6, "The safe level");
	need(Number.isInteger(min), `The safe level of ${name} must be a whole number.`);
	s.skus.push({
		id: code,
		name,
		cat,
		unit: unit.slice(0, 20),
		price: 0,
		cost: 0,
		vol: n(r.vol, 20, "The volume") || .01,
		min,
		duty: .25,
		usd: n(r.usd, 1e5, "The supplier price"),
		stock: {
			wh: 0,
			sr1: 0,
			sr2: 0,
			sr3: 0,
			sr4: 0,
			sr5: 0
		},
		bin: String(r.bin || "").trim().slice(0, 12).toUpperCase() || void 0,
		box: n(r.box, 1e5, "The box") || 1,
		kg: n(r.kg, 5e3, "The weight")
	});
	s.counted[code] = s.now;
	return code;
}
function newPrice(s, r) {
	const k = s.skus.find((x) => x.id === r?.sku);
	need(k, `Item ${String(r?.sku ?? "").slice(0, 20)} is not on the list.`);
	posInt(r.price, `The price of ${k.name}`);
	need(r.price <= 1e7, "That amount is too large.");
	need(r.price >= k.cost, `${k.name} costs us ${birr(k.cost)}. The price cannot be lower.`);
	const was = k.price;
	k.price = r.price;
	return was;
}
function newCustomer(s, r) {
	const name = words(r?.name, 3, "Write the name of the customer.").slice(0, 80), phone = String(r.phone || "").replace(/\s/g, "").replace(/^\+251/, "0"), tin = String(r.tin || "").trim();
	need(!phone || /^0[79]\d{8}$/.test(phone), `The phone number of ${name} needs ten digits.`);
	need(!tin || /^\d{10}$/.test(tin), `The tax number of ${name} has ten digits.`);
	need(!s.customers.some((c) => c.name.toLowerCase() === name.toLowerCase()), `${name} is already registered.`);
	need(!phone || !s.customers.some((c) => c.phone === phone), `The phone number of ${name} is already registered.`);
	s.customers.push({
		id: id(s, "K").replace(" ", ""),
		name,
		limit: 0,
		balance: 0,
		late: 0,
		phone: phone || void 0,
		tin: tin || void 0,
		group: "Retail"
	});
	return name;
}
var many = (a, n = 300) => {
	need(Array.isArray(a.rows) && a.rows.length > 0 && a.rows.length <= n, `Between 1 and ${n} lines can be read at once.`);
	return a.rows;
};
var H = {
	discSet(s, who, a) {
		const id = a.role;
		need(id === "ceo" ? who === "ceo" : below(who).includes(id), "Only a manager above this person can set the range.");
		const top = id === "ceo" ? 30 : may(s.control, chain(id)[0]);
		need(Number.isFinite(a.max) && a.max >= 0 && Number.isInteger(a.max * 2), "Write a discount in steps of a half percent.");
		need(a.max <= top, `The range ends at ${top}%, the range of the person above.`);
		const was = may(s.control, id);
		s.control.disc[id] = a.max;
		log(s, who, `Set the discount range of ${role(id).title} from ${was}% to ${a.max}%`, "Rules");
		for (const x of below(id)) if (may(s.control, x) > a.max) {
			s.control.disc[x] = a.max;
			log(s, who, `The range of ${role(x).title} is now ${a.max}% as well`, "Rules");
		}
	},
	goalSet(s, who, a) {
		const g = GOALS.find((x) => x.key === a.key);
		need(g, "Choose a target.");
		need(setsGoal(who, g), `Only the ${role(g.by).title} or a manager above can set this target.`);
		need(Number.isInteger(a.value) && a.value > 0 && a.value <= g.max, `Write a whole number between 1 and ${num(g.max)}.`);
		const was = s.control.goals[g.key];
		s.control.goals[g.key] = a.value;
		log(s, who, `Set the target ${g.name} from ${num(was)} to ${num(a.value)}`, "Rules");
	},
	pageSet(s, who, a) {
		const id = a.role, p = a.page;
		need(id && setsAccess(who, id), "Only the head of the company or the Chief Executive Officer can change this.");
		need(offer(id).includes(p), "This page cannot be given or taken.");
		need(!fixedPage(id, p), "This is the main page of the job. It stays.");
		const own = role(id).pages.includes(p), c = s.control, less = (l) => (l || []).filter((x) => x !== p);
		if (own) c.cut[id] = a.on ? less(c.cut[id]) : [...less(c.cut[id]), p];
		else c.add[id] = a.on ? [...less(c.add[id]), p] : less(c.add[id]);
		log(s, who, `${a.on ? "Opened" : "Closed"} ${PAGE_NAME[p]} for the ${role(id).title}`, "Rules");
	},
	overSet(s, who, a) {
		only(who, "ceo");
		const L = typeof a.type === "string" && Object.keys(LIMITS).includes(a.type) ? LIMITS[a.type] : void 0, i = L?.findIndex((x) => x.role === a.role) ?? -1;
		if (!L || i < 0 || !L[i].over) throw new RuleError("Choose a limit.");
		posInt(a.over, "The amount");
		need(a.over <= 1e9, "That amount is too large.");
		const at = (x) => x?.over ? overOf(s.control, a.type, x.role, x.over) : 0, before = at(L[i - 1]), after = at(L[i + 1]);
		need(a.over > before, `It must be above ${birr(before)}, the limit before it.`);
		need(!after || a.over < after, `It must be below ${birr(after)}, the limit after it.`);
		const was = at(L[i]);
		s.control.over[`${a.type}:${a.role}`] = a.over;
		log(s, who, `${REQ_NAME[a.type]}: the ${role(a.role).title} agrees above ${birr(a.over)}, before ${birr(was)}`, "Rules");
	},
	leadDone(s, who, a) {
		closeLead(s, who, a.id, words(a.answer, 4, "Write what you agreed."));
	},
	decide(s, who, a) {
		const q = s.reqs.find((x) => x.id === a.id);
		need(q, "This request was not found.");
		const c = current(q);
		need(c, "This request is already finished.");
		need(canDecide(s, q, who), who === q.by ? "You raised this request, so someone else must decide." : `This is waiting for the ${role(c.role).title}.`);
		if (a.how === "approve") {
			if (c.kind === "sign") {
				need(a.sig, "Please sign before you approve.");
				const k = s.keys.find((x) => x.serial === a.cert?.serial);
				need(k && k.role === who && k.status === "valid" && k.to > s.now && a.cert.value, "Your signing certificate is missing or has ended.");
			}
			Object.assign(c, {
				status: "done",
				by: who,
				at: s.now,
				note: a.note || "",
				sig: a.sig,
				cert: a.cert,
				print: fingerprint(q)
			});
			if (!current(q)) {
				q.status = "approved";
				apply(s, q);
			}
			log(s, who, `${c.kind === "check" ? "Checked" : c.kind === "sign" ? "Signed" : "Approved"} ${q.id}: ${q.title}`, q.id);
		} else {
			need((a.note || "").trim().length > 2, "Please write the reason, so the person knows what to change.");
			Object.assign(c, {
				status: a.how === "return" ? "returned" : "rejected",
				by: who,
				at: s.now,
				note: a.note.trim()
			});
			q.status = a.how === "return" ? "returned" : "rejected";
			if (a.how !== "return") undo(s, q);
			else if (q.type === "payroll") s.payruns.find((p) => p.id === q.data.run).status = "returned";
			log(s, who, `${a.how === "return" ? "Sent back" : "Rejected"} ${q.id}: ${a.note.trim()}`, q.id);
		}
	},
	resubmit(s, who, a) {
		const q = s.reqs.find((x) => x.id === a.id);
		need(q?.status === "returned", "Only a request that was sent back can be sent again.");
		need(q.by === who, "Only the person who raised it can send it again.");
		need((a.why || "").trim().length > 2, "Please say what you changed.");
		mend(s, q, a.fix || {});
		q.why = a.why.trim();
		q.version++;
		q.status = "waiting";
		q.steps = buildRoute(q.type, q.amount, q.by, s.control, q.data?.disc);
		log(s, who, `Sent ${q.id} again as version ${q.version}`, q.id);
		if (q.data?.disc !== void 0 && q.data.disc <= may(s.control, q.by)) {
			q.status = "approved";
			q.steps = [];
			apply(s, q);
			log(s, who, `${q.id} is now inside the own range`, q.id);
		}
	},
	withdraw(s, who, a) {
		const q = s.reqs.find((x) => x.id === a.id);
		need(q, "This request was not found.");
		need(q.by === who, "Only the person who raised it can take it back.");
		need(q.status === "returned" || q.status === "waiting" && !q.steps.some((x) => x.status === "done"), "Somebody already agreed to this request.");
		q.status = "rejected";
		q.gone = true;
		undo(s, q);
		log(s, who, `Took back ${q.id}: ${q.title}`, q.id);
	},
	standin(s, who, a) {
		need([
			"ceo",
			"cfo",
			"coo",
			"md_trading",
			"md_construction",
			"md_fitness"
		].includes(who), "Only managers can name a stand in.");
		if (a.to) {
			need(a.to !== who, "Choose another person.");
			s.standin[who] = a.to;
			log(s, who, `Named the ${role(a.to).title} as stand in`, "Access");
		} else {
			delete s.standin[who];
			log(s, who, "Ended the stand in", "Access");
		}
	},
	taskNew(s, who, a) {
		need([
			"ceo",
			"cfo",
			"coo",
			"md_trading",
			"md_construction",
			"md_fitness"
		].includes(who), "Only managers can send instructions.");
		need((a.title || "").trim().length > 3, "Write what should be done.");
		need(a.to && a.to !== who, "Choose who should do it.");
		need(a.due >= s.now - DAY, "The date is in the past.");
		const k = id(s, "IN");
		s.tasks.unshift({
			id: k,
			from: who,
			to: a.to,
			title: a.title.trim(),
			text: (a.text || "").trim(),
			due: a.due,
			at: s.now,
			status: "sent"
		});
		log(s, who, `Sent ${k} to the ${role(a.to).title}`, k);
	},
	taskMove(s, who, a) {
		const k = s.tasks.find((x) => x.id === a.id);
		need(k, "Not found.");
		if (k.status === "sent") {
			need(who === k.to, "Only the person it was sent to can accept it.");
			k.status = "accepted";
		} else if (k.status === "accepted") {
			need(who === k.to, "Only the person doing it can report it.");
			need((a.proof || "").trim().length > 3, "Write what was done.");
			k.proof = a.proof.trim();
			k.status = "done";
		} else if (k.status === "done") {
			need(who === k.from, "Only the sender can close it.");
			k.status = "closed";
		} else need(false, "This one is closed.");
		log(s, who, `${k.id} is now ${k.status}`, k.id);
	},
	shipDoc(s, who, a) {
		only(who, "importer");
		const h = s.ships.find((x) => x.id === a.id);
		const d = h.docs[a.i];
		need(d && h.stage < 7, "The papers are locked once the goods arrive.");
		need(!d[1], "This paper is already recorded.");
		d[1] = true;
		log(s, who, `${d[0]} added to ${h.id}`, h.id);
	},
	shipMove(s, who, a) {
		only(who, "importer");
		const h = s.ships.find((x) => x.id === a.id);
		need(h.stage < 7, "The warehouse must count this shipment next.");
		const must = h.stage >= 5 ? 8 : h.stage >= 1 ? 7 : 2;
		const miss = h.docs.slice(0, must).filter((d, i) => !d[1] && (h.stage >= 4 || i < 2 || h.stage >= 2)).map((d) => d[0]);
		need(!miss.length, `Missing papers: ${miss.join(", ")}.`);
		need(!h.ask, "The finance head must pay first.");
		if (h.stage === 0 || h.stage === 5) {
			h.ask = s.now;
			log(s, who, `Asked for the ${h.stage ? "customs" : "supplier"} payment of ${h.id}`, h.id);
			return;
		}
		h.stage++;
		log(s, who, `${h.id} moved to: ${STAGES[h.stage]}`, h.id);
	},
	shipPaid(s, who, a) {
		only(who, "fin_trading");
		const h = s.ships.find((x) => x.id === a.id);
		need(h?.ask && (h.stage === 0 || h.stage === 5), "No payment was asked for this shipment.");
		{
			const p = shipPay(s, h, h.stage === 5);
			need(cashOf(s, "trading") >= p.total, `Trading has ${birr(cashOf(s, "trading"))} and needs ${birr(p.total)} for this step.`);
			need(a.total === void 0 || a.total === p.total, "The amount has changed. Look again.");
			h.booked += p.stock;
			post$1(s, "trading", h.id, h.stage ? "Customs and local costs" : "Supplier, freight and insurance", [
				[1210, p.stock],
				[1600, p.vat],
				[1610, p.wht],
				[1010, -p.total]
			]);
			s.money.push({
				at: s.now,
				div: "trading",
				dir: "out",
				amount: p.total,
				text: `${h.id}, ${h.stage ? "customs and local costs" : "supplier payment"}`,
				ref: h.id
			});
			log(s, who, `Paid ${birr(p.total)} for ${h.id}`, h.id);
		}
		h.ask = void 0;
		h.stage++;
	},
	shipNo(s, who, a) {
		only(who, "fin_trading");
		const h = s.ships.find((x) => x.id === a.id);
		need(h?.ask, "No payment was asked for this shipment.");
		const why = words(a.why, 4, "Write why.");
		h.ask = void 0;
		const n = id(s, "IN");
		s.tasks.unshift({
			id: n,
			from: who,
			to: "importer",
			title: `Payment of ${h.id} was sent back`,
			text: why,
			due: s.now + 2 * DAY,
			at: s.now,
			status: "sent"
		});
		log(s, who, `Sent back the payment of ${h.id}: ${why}`, h.id);
	},
	shipCount(s, who, a) {
		only(who, "store");
		const h = s.ships.find((x) => x.id === a.id);
		need(h && h.stage === 7, "This shipment is not at the warehouse.");
		h.lines.forEach((l, i) => {
			const g = a.good[i], b = a.broken[i];
			need(Number.isInteger(g) && Number.isInteger(b) && g >= 0 && b >= 0, "Counts must be whole numbers.");
			need(g + b <= l.qty, `${sku(s, l.sku).name}: good and broken add up to more than was ordered.`);
			need(g > 0, `${sku(s, l.sku).name}: enter the good quantity.`);
			l.good = g;
			l.broken = b;
		});
		const v = goods(s);
		for (const x of landed(s, h).rows) {
			const k = x.k, have = Object.values(k.stock).reduce((p, c) => p + c, 0), g = x.l.good;
			k.cost = Math.round((have * k.cost + x.cost) / (have + g));
			const lot = k.cat === "Tiles" ? `${h.id} ${k.id}` : void 0;
			if (lot) s.lots.push({
				sku: k.id,
				lot,
				shade: "",
				cal: "",
				bin: "",
				qty: 0
			});
			shelf(s, who, k.id, g, h.id, `From ${h.supplier}`, lot);
		}
		const up = goods(s) - v;
		post$1(s, "trading", h.id, "Shipment counted into stock", [
			[1200, up],
			[1210, -h.booked],
			[5010, h.booked - up]
		]);
		h.booked = 0;
		h.stage = 8;
		log(s, who, `Counted ${h.id} into stock`, h.id);
	},
	poNew(s, who, a) {
		only(who, "importer");
		need(a.lines.length, "Add at least one item.");
		a.lines.forEach((l) => {
			posInt(l.qty, "Quantity");
			need(sku(s, l.sku).usd > 0, `Write the supplier price of ${sku(s, l.sku).name} first.`);
		});
		const amt = a.lines.reduce((n, l) => n + l.qty * sku(s, l.sku).usd * 164, 0);
		raise(s, who, "purchase_order", "trading", `Import order, ${sku(s, a.lines[0].sku).name}${a.lines.length > 1 ? " and more" : ""}`, a.why || "Stock is getting low.", amt, {
			supplier: a.supplier,
			from: a.from,
			lines: a.lines
		}, poLines(s, a.lines, amt));
	},
	moveNew(s, who, a) {
		only(who, "seller", "showroom", "store");
		need(SHOWROOMS.includes(a.to), "Choose a showroom.");
		if (who !== "store") need(a.to === locOf(who), "You can only ask for your own showroom.");
		const L = a.lines ?? [{
			sku: a.sku,
			qty: a.qty
		}];
		need(Array.isArray(L) && L.length > 0 && L.length <= 30 && new Set(L.map((l) => l?.sku)).size === L.length, "Choose each item once.");
		for (const l of L) {
			need(s.skus.some((x) => x.id === l.sku), "Choose an item.");
			posInt(l.qty, "Quantity");
			need(available(s, "wh", l.sku) >= l.qty, `The warehouse has ${num(available(s, "wh", l.sku))} free of ${sku(s, l.sku).name}.`);
		}
		const k = id(s, "TR");
		s.moves.unshift({
			id: k,
			to: a.to,
			status: "approved",
			at: s.now,
			lines: L.map((l) => ({
				sku: l.sku,
				qty: l.qty
			}))
		});
		log(s, who, `Asked for ${k} to ${LOCS[a.to]}`, k);
	},
	moveSend(s, who, a) {
		only(who, "store");
		const m = s.moves.find((x) => x.id === a.id);
		need(m?.status === "approved", "This transfer was already sent.");
		for (const l of m.lines) need(sku(s, l.sku).stock.wh - picked(s, l.sku) >= l.qty, `Not enough ${sku(s, l.sku).name}: ${num(l.qty)} needed, ${num(sku(s, l.sku).stock.wh)} in the warehouse. Count the arrived shipment first.`);
		for (const l of m.lines) shelf(s, who, l.sku, -l.qty, m.id, m.to === "site" ? `To the site, ${m.place}` : `To ${LOCS[m.to]}`);
		m.status = "dispatched";
		m.sentAt = s.now;
		log(s, who, `Sent ${m.id} to ${m.to === "site" ? "the site" : LOCS[m.to]}`, m.id);
	},
	moveGet(s, who, a) {
		const m = s.moves.find((x) => x.id === a.id);
		need(m?.status === "dispatched", "This transfer is not on the way.");
		if (m.to === "site") only(who, "engineer", "site_store");
		else {
			only(who, "seller", "showroom");
			need(m.to === locOf(who), "Only that showroom can confirm it.");
		}
		m.lines.forEach((l, i) => {
			const b = a.broken[i];
			need(Number.isInteger(b) && b >= 0 && b <= l.qty, "Check the broken count.");
			l.broken = b;
			l.got = l.qty - b;
		});
		const v = goods(s), lost = m.lines.reduce((n, l) => n + l.broken * sku(s, l.sku).cost, 0), good = m.lines.reduce((n, l) => n + l.got * sku(s, l.sku).cost, 0);
		if (m.to === "site") {
			const sold = m.lines.reduce((n, l) => n + l.qty * siteP(s, l.sku), 0), bought = m.lines.reduce((n, l) => n + l.got * siteP(s, l.sku), 0);
			s.interco.unshift({
				id: id(s, "IC"),
				move: m.id,
				at: s.now,
				sold,
				bought,
				credit: 0,
				paid: 0,
				cost: good
			});
			post$1(s, "trading", m.id, "Goods supplied to the site", [[1400, sold], [4010, -sold]]);
			post$1(s, "construction", m.id, `Materials for ${m.place}`, [[1300, bought], [2400, -bought]]);
			const b = s.boq.find((x) => x.code === m.boq);
			b.actual += bought;
			b.onsite += bought;
			for (const l of m.lines) s.site[l.sku] = (s.site[l.sku] || 0) + l.got;
			const q = s.reqs.find((x) => x.id === m.reqId);
			if (q) b.committed = Math.max(0, b.committed - q.amount);
		} else for (const l of m.lines) sku(s, l.sku).stock[m.to] = (sku(s, l.sku).stock[m.to] || 0) + l.got;
		m.status = "received";
		m.gotAt = s.now;
		const down = v - goods(s);
		post$1(s, "trading", m.id, "Goods left our stock", [
			[5010, lost],
			[5e3, down - lost],
			[1200, -down]
		]);
		const br0 = m.lines.reduce((n, l) => n + l.broken, 0);
		log(s, who, `Confirmed ${m.id}${br0 ? `, ${br0} broken` : ""}`, m.id);
	},
	icCredit(s, who, a) {
		only(who, "finance");
		const x = s.interco.find((v) => v.id === a.id);
		need(x && x.sold - x.credit !== x.bought, "Both sides already agree.");
		x.credit = x.sold - x.bought;
		post$1(s, "trading", x.id, `Credit note on ${x.move}`, [[4010, x.credit], [1400, -x.credit]]);
		log(s, who, `Credit note of ${birr(x.credit)} on ${x.move}, both books agree`, x.id);
	},
	icPay(s, who) {
		only(who, "finance");
		need(!s.interco.some((x) => x.sold - x.credit !== x.bought), "Settle the difference first.");
		const n = icBalance(s);
		need(n > 0, "Nothing is owed.");
		need(cashOf(s, "construction") >= n, "Construction does not have enough money.");
		for (const x of s.interco) x.paid = x.bought;
		const r = id(s, "IP");
		post$1(s, "construction", r, "Paid to Trading", [[2400, n], [1010, -n]]);
		post$1(s, "trading", r, "Received from Construction", [[1010, n], [1400, -n]]);
		s.money.push({
			at: s.now,
			div: "construction",
			dir: "out",
			amount: n,
			text: "Paid to Trading",
			ref: r,
			own: true
		}, {
			at: s.now,
			div: "trading",
			dir: "in",
			amount: n,
			text: "Received from Construction",
			ref: r,
			own: true
		});
		log(s, who, `Construction paid Trading ${birr(n)}`, r);
	},
	saleNew(s, who, a) {
		only(who, "seller");
		const loc = locOf(who), L = a.lines ?? [{
			sku: a.sku,
			qty: a.qty
		}];
		need(Array.isArray(L) && L.length > 0 && L.length <= 40 && new Set(L.map((l) => l?.sku)).size === L.length, "Write each item once.");
		const customer = String(a.customer || "").trim().slice(0, 80) || "Walk in", lines = L.map((l) => {
			const k = s.skus.find((x) => x.id === l?.sku);
			need(k, "Choose an item.");
			posInt(l.qty, "Quantity");
			need(k.price > 0, `${k.name} has no price yet.`);
			need(available(s, loc, l.sku) >= l.qty, `${LOCS[loc]} has ${num(available(s, loc, l.sku))} free of ${k.name}. Ask the warehouse for a transfer.`);
			return {
				sku: l.sku,
				qty: l.qty,
				price: priceFor(s, customer, l.sku)
			};
		});
		need(Number.isFinite(a.disc) && a.disc >= 0 && a.disc <= may(s.control, "ceo"), `The discount must be between 0 and ${may(s.control, "ceo")}%.`);
		if (a.method === "Cash") need(!closedToday(s, loc), "The cash is closed for today.");
		const { net, total } = sum(lines, a.disc);
		need([
			"Cash",
			"Telebirr",
			"Bank transfer",
			"Cheque",
			"Credit"
		].includes(a.method), "Choose how it was paid.");
		if (["Credit", "Cheque"].includes(a.method)) trust(s, customer, total);
		const x = {
			id: id(s, "S"),
			loc,
			at: s.now,
			customer,
			sku: lines[0].sku,
			qty: lines[0].qty,
			lines,
			disc: a.disc,
			net,
			total,
			method: a.method,
			status: "waiting"
		};
		s.sales.unshift(x);
		if (a.disc > may(s.control, who)) raise(s, who, "sale_discount", "trading", `${a.disc}% discount on ${saleText(s, x)}`, a.why || "The customer is buying in quantity.", lines.reduce((n, l) => n + l.qty * l.price, 0) - net, {
			sale: x.id,
			disc: a.disc
		}, saleLines(s, x));
		else {
			post(s, x);
			log(s, who, `Sold ${saleText(s, x)}, ${x.id}`, x.id);
		}
	},
	cashClose(s, who, a) {
		only(who, "cashier", "seller", "cashier_construction", "cashier_fitness");
		const loc = TILL[who];
		need(!closedToday(s, loc), "Today is already closed.");
		need(Number.isFinite(a.counted) && a.counted >= 0, "Enter the counted cash.");
		const e = expectedCash(s, loc);
		if (a.counted !== e) need((a.reason || "").trim().length > 3, `The system expects ${birr(e)}. Explain the difference.`);
		s.closes.unshift({
			loc,
			day: s.day,
			expected: e,
			counted: a.counted,
			reason: (a.reason || "").trim(),
			by: who
		});
		log(s, who, `Closed ${TILLS[loc].name} cash at ${birr(a.counted)}`, "Cash");
	},
	cheque(s, who, a) {
		if (a.to === "deposited") only(who, "collector", "fin_trading");
		else only(who, "fin_trading");
		const c = s.cheques.find((x) => x.id === a.id);
		const cu = s.customers.find((x) => x.name === c.customer);
		if (a.to === "deposited") {
			need(c.status === "held", "Already deposited.");
			need(c.due <= s.now + HOUR, "This cheque is dated for a later day.");
			c.status = "deposited";
		} else {
			need(c.status === "deposited", "Deposit it first.");
			need(["cleared", "bounced"].includes(a.to), "Unknown step.");
			c.status = a.to;
			if (a.to === "cleared") {
				const n = Math.min(cu.balance, c.amount);
				cu.balance -= n;
				post$1(s, "trading", c.id, `Cheque from ${c.customer}`, [
					[1010, c.amount],
					[1100, -n],
					[4e3, n - c.amount]
				]);
				s.money.push({
					at: s.now,
					div: "trading",
					dir: "in",
					amount: c.amount,
					text: `${c.id} cleared`,
					ref: c.id
				});
			} else if (cu) cu.late = Math.max(cu.late, 1);
		}
		log(s, who, `${c.id} is ${c.status}`, c.id);
	},
	adjust(s, who, a) {
		only(who, "store");
		posInt(a.qty, "Quantity");
		const k = sku(s, a.sku);
		need(available(s, "wh", a.sku) >= a.qty, "That is more than the free stock.");
		need((a.why || "").trim().length > 3, "Say what happened.");
		raise(s, who, "stock_adjust", "trading", `Write off ${k.name}`, a.why.trim(), k.cost * a.qty, {
			sku: a.sku,
			loc: "wh",
			qty: -a.qty
		}, [[k.name, `minus ${num(a.qty)} ${k.unit}`], ["Location", "Main warehouse"]]);
	},
	siteAsk(s, who, a) {
		only(who, "engineer");
		need(a.lines.length, "Add at least one item.");
		a.lines.forEach((l) => posInt(l.qty, "Quantity"));
		need((a.place || "").trim(), "Say which floor.");
		const b = s.boq.find((x) => x.code === a.boq), amt = a.lines.reduce((n, l) => n + l.qty * siteP(s, l.sku), 0), left = boqLeft(s, b);
		need(amt <= left, `${b.name} has ${br(left)} left in the budget. Ask for a change of work first.`);
		raise(s, who, "site_material", "construction", `Materials for ${a.place.trim()}`, a.why || "Needed for the next work.", amt, {
			boq: a.boq,
			place: a.place.trim(),
			lines: a.lines
		}, siteLines(s, a.lines, a.boq, amt));
	},
	report(s, who, a) {
		only(who, "engineer");
		posInt(a.workers, "Workers");
		need((a.text || "").trim().length > 5, "Write what was done today.");
		const b = s.boq.find((x) => x.code === a.boq);
		need(a.add >= 0 && a.add <= 5, "One day can add at most 5%.");
		need(b.done + a.add <= 100, "This would pass 100%.");
		const k = id(s, "DR");
		s.reports.unshift({
			id: k,
			at: s.now,
			boq: a.boq,
			add: a.add,
			workers: a.workers,
			text: a.text.trim(),
			status: "submitted"
		});
		log(s, who, `Sent daily report ${k}`, k);
	},
	verify(s, who, a) {
		only(who, "pm");
		const d = s.reports.find((x) => x.id === a.id);
		need(d?.status === "submitted", "Already verified.");
		const b = s.boq.find((x) => x.code === d.boq);
		b.done = Math.min(100, +(b.done + d.add).toFixed(2));
		b.onsite = Math.max(0, b.onsite - budget(b) * d.add / 100);
		d.status = "verified";
		log(s, who, `Verified daily report ${d.id}`, d.id);
	},
	certNew(s, who, a) {
		only(who, "qs");
		need(Number.isInteger(a.gross) && a.gross > 0, "Enter the measured amount.");
		need((a.contractor || "").trim(), "Name the contractor.");
		const b = s.boq.find((x) => x.code === a.boq);
		const waiting = s.certs.filter((c) => c.boq === a.boq && c.status === "waiting").reduce((n, c) => n + c.gross, 0);
		need(a.gross + b.actual + b.committed + waiting <= budget(b), `This passes the budget for ${b.name}. Ask for a change of work first.`);
		const k = id(s, "IPC");
		const q = raise(s, who, "payment_cert", "construction", `${a.contractor.trim()}, ${k}`, a.why || "Measured on site and agreed.", a.gross, { cert: k }, certLines(a.gross));
		s.certs.unshift({
			id: k,
			contractor: a.contractor.trim(),
			boq: a.boq,
			gross: a.gross,
			status: "waiting",
			reqId: q.id,
			at: s.now
		});
	},
	changeAsk(s, who, a) {
		only(who, "pm");
		const b = s.boq.find((x) => x.code === a.boq);
		need(b, "Choose a budget line.");
		posInt(a.amount, "Amount");
		need(a.amount <= 5e8, "That amount is too large.");
		const what = words(a.what, 4, "Write what changes."), why = words(a.why, 6, "Write why the work changes.");
		need(!s.reqs.some((q) => q.type === "variation" && q.status === "waiting" && q.data.boq === b.code), "A change for this budget line is already being decided.");
		raise(s, who, "variation", "construction", what, why, a.amount, { boq: b.code }, [
			["Added to budget line", b.name],
			["Budget now", birr(budget(b))],
			["Budget after this", birr(budget(b) + a.amount)]
		]);
	},
	certPay(s, who, a) {
		only(who, "fin_construction");
		const c = s.certs.find((x) => x.id === a.id);
		need(c?.status === "approved", "This certificate is not approved yet.");
		c.status = "paid";
		const b = s.boq.find((x) => x.code === c.boq);
		b.actual += c.gross;
		const p = certPay(c.gross), net = p.net;
		need(cashOf(s, "construction") >= net, "Construction does not have enough money.");
		post$1(s, "construction", c.id, c.contractor, [
			[1300, p.gross],
			[2300, -p.held],
			[1310, -p.advance],
			[2120, -p.tax],
			[1010, -net]
		]);
		b.committed = Math.max(0, b.committed - c.gross);
		s.money.push({
			at: s.now,
			div: "construction",
			dir: "out",
			amount: net,
			text: `${c.contractor}, ${c.id}`,
			ref: c.id
		});
		log(s, who, `Paid ${c.id}, ${birr(net)}`, c.id);
	},
	hold(s, who, a) {
		only(who, "agent");
		const u = s.units.find((x) => x.id === a.id);
		need(u.status === "available", `Home ${u.id} is already ${u.status}. It cannot be promised twice.`);
		need((a.buyer || "").trim().length > 3, "Write the full name of the buyer.");
		Object.assign(u, {
			status: "held",
			buyer: a.buyer.trim(),
			source: a.source,
			until: s.now + 48 * HOUR,
			disc: 0,
			pays: []
		});
		log(s, who, `Held home ${u.id} for 48 hours`, u.id);
		const most = may(s.control, "md_construction"), d = a.disc ?? 0;
		need(Number.isFinite(d) && d >= 0 && d <= most, `The largest request is ${most}%.`);
		if (d > 0 && d <= may(s.control, who) && u.price * d / 100 <= overOf(s.control, "unit_price", "cfo", 3e5)) {
			u.disc = d;
			log(s, who, `Gave ${d}% on home ${u.id}`, u.id);
		} else if (d > 0) raise(s, who, "unit_price", "construction", `${a.disc}% off home ${u.id}`, a.why || "Asked by the buyer.", u.price * a.disc / 100, {
			unit: u.id,
			disc: a.disc
		}, [["Listed price", birr(u.price)], ["Price after discount", birr(u.price * (1 - a.disc / 100))]]);
	},
	release(s, who, a) {
		only(who, "agent", "sales_head", "md_construction");
		const u = s.units.find((x) => x.id === a.id);
		need(u.status === "held", "Only a hold can be released here. A paid home is cancelled with a refund.");
		need(!s.receipts.some((r) => r.unit === u.id && r.status === "sent"), "A payment for this home is still being looked for.");
		for (const q of s.reqs) if (q.status === "waiting" && q.data.unit === u.id) {
			q.status = "rejected";
			const c = q.steps.find((x) => x.status === "waiting");
			if (c) Object.assign(c, {
				status: "rejected",
				by: who,
				at: s.now,
				note: "The hold was released."
			});
		}
		Object.assign(u, {
			status: "available",
			buyer: void 0,
			source: void 0,
			until: void 0,
			disc: 0
		});
		log(s, who, `Released home ${u.id}`, u.id);
	},
	unitPay(s, who, a) {
		only(who, "agent", "fin_construction");
		const u = s.units.find((x) => x.id === a.id);
		need(u.status !== "available", "Hold the home first.");
		need(PAY_METHODS.includes(a.method), "Apartment payments must go through a bank or a legal electronic payment. Cash is not allowed.");
		const ref = (a.ref || "").trim().toUpperCase();
		need(ref.length >= 5, "Enter the bank reference.");
		need(!s.units.some((x) => x.pays.some((p) => p.ref.toUpperCase() === ref)), `Reference ${ref} was already used for another payment.`);
		need(!s.receipts.some((r) => r.ref === ref && r.status === "sent" && (who === "agent" || r.unit !== u.id)), `Reference ${ref} is already with the finance head.`);
		const on = s.receipts.filter((r) => r.unit === u.id && r.status === "sent");
		posInt(a.amount, "Amount");
		need(unitPaid(u) + a.amount + (who === "agent" ? on.reduce((n, r) => n + r.amount, 0) : 0) <= netPrice(u), "This is more than the price that is left.");
		need(!s.reqs.some((q) => q.status === "waiting" && q.type === "unit_price" && q.data.unit === u.id), "The price is still waiting for approval.");
		need(!s.reqs.some((q) => ["waiting", "returned"].includes(q.status) && q.type === "unit_refund" && q.data.unit === u.id), "This home is being cancelled.");
		if (u.status === "held") {
			const first = schedule(s, u)[0].amount;
			need(a.amount >= first, `The reservation needs at least ${birr(first)}.`);
		}
		if (who === "agent") {
			const k = id(s, "HP");
			s.receipts.unshift({
				id: k,
				unit: u.id,
				at: s.now,
				amount: a.amount,
				method: a.method,
				ref,
				by: who,
				status: "sent"
			});
			log(s, who, `Wrote down ${birr(a.amount)} for home ${u.id}, ${ref}`, u.id);
			return;
		}
		homePaid(s, who, u, a.amount, a.method, ref);
		const r = on.find((x) => x.ref === ref) || on.find((x) => x.amount === a.amount);
		if (r) r.status = "seen";
	},
	unitSeen(s, who, a) {
		only(who, "fin_construction");
		const r = s.receipts.find((x) => x.id === a.id);
		need(r?.status === "sent", "This payment was already handled.");
		const u = s.units.find((x) => x.id === r.unit);
		if (!a.yes) {
			r.why = words(a.why, 4, "Write why.");
			r.status = "no";
			if (u.status === "held") u.until = Math.max(u.until || 0, s.now + 24 * HOUR);
			log(s, who, `Did not find ${r.ref} for home ${u.id}: ${r.why}`, u.id);
			return;
		}
		need(unitPaid(u) + r.amount <= netPrice(u), "This is more than the price that is left.");
		homePaid(s, who, u, r.amount, r.method, r.ref);
		r.status = "seen";
	},
	unitBack(s, who, a) {
		only(who, "agent", "sales_head");
		const u = s.units.find((x) => x.id === a.id), had = u ? unitPaid(u) : 0;
		need(u && ["reserved", "contracted"].includes(u.status) && had > 0, "Only a home with a payment is cancelled this way.");
		need(!s.receipts.some((r) => r.unit === u.id && r.status === "sent"), "A payment for this home is still being looked for.");
		need(!s.reqs.some((q) => ["waiting", "returned"].includes(q.status) && q.data?.unit === u.id), "Another request for this home is still open.");
		const keep = a.keep ?? 0, most = Math.min(had, Math.round(netPrice(u) * 5 / 100));
		need(Number.isInteger(keep) && keep >= 0 && keep <= most, `The company may keep at most ${birr(most)}.`);
		raise(s, who, "unit_refund", "construction", `Cancel home ${u.id}`, words(a.why, 6, "Write why the buyer cancels."), had - keep, { unit: u.id }, homeLines(u, had - keep));
	},
	contract(s, who, a) {
		only(who, "agent");
		const u = s.units.find((x) => x.id === a.id);
		need(u.status === "reserved", "Only a reserved home can move to contract.");
		need(!s.reqs.some((q) => q.type === "unit_contract" && q.status === "waiting" && q.data.unit === u.id), "The contract is already being checked.");
		raise(s, who, "unit_contract", "construction", `Contract for home ${u.id}`, "Buyer papers are complete.", netPrice(u), { unit: u.id }, [
			["Buyer", u.buyer],
			["Price", birr(netPrice(u))],
			["Paid so far", birr(unitPaid(u))],
			["Final signing", "On paper, through the legal route"]
		]);
	},
	journal(s, who, a) {
		pays(who, a.div);
		need((a.text || "").trim().length > 3, "Write what it is for.");
		posInt(a.amount, "Amount");
		for (const x of [a.debit, a.credit]) {
			need(Object.keys(ACC).includes(x), "Choose both accounts.");
			need(!LOCKED.includes(x), `${ACC[x][0]} follows daily work and cannot be changed by hand.`);
		}
		need(a.debit !== a.credit, "The two accounts must be different.");
		if (a.credit === "1010" || a.credit === "1000") need(bal(s, a.div, a.credit) >= a.amount, "There is not enough money in that account.");
		raise(s, who, "journal", a.div, a.text.trim(), "Entry prepared by hand.", a.amount, {
			div: a.div,
			lines: [[a.debit, a.amount], [a.credit, -a.amount]]
		}, [["Goes to", ACC[a.debit][0]], ["Comes from", ACC[a.credit][0]]]);
	},
	earn(s, who) {
		only(who, "fin_fitness");
		const n = earnedNow(s);
		need(n > 0, "Nothing new was earned since the last time.");
		post$1(s, "fitness", "Income", "Membership days used", [[2210, n], [4100, -n]]);
		log(s, who, `Moved ${birr(n)} to membership income`, "Income");
	},
	taxReady(s, who, a) {
		need(KINDS_TAX.includes(a.kind) && [
			"trading",
			"construction",
			"fitness"
		].includes(a.div) && taxMonths(s).includes(a.month), "Choose a report.");
		only(who, maker(a.kind, a.div));
		const k = a.kind, d = a.div, had = filingOf(s, k, d, a.month);
		const r = report(s, k, d, a.month), bad = r.problems.find((p) => p.stop), mark = markOf(r);
		need(!had?.sent, "This report was already sent.");
		need(!bad, bad?.text || "");
		need(!had || had.back || had.mark !== mark, "This report is already prepared.");
		const f = {
			id: had?.id || id(s, "RP"),
			kind: k,
			div: d,
			month: a.month,
			due: r.due,
			mark,
			by: who,
			at: s.now
		};
		s.filings = [f, ...s.filings.filter((x) => x !== had)];
		log(s, who, `Prepared ${f.id}, ${TAX[k].name}`, f.id);
	},
	taxOk(s, who, a) {
		const f = filed(s, who, a.id);
		need(!f.ok && !f.back, "This report does not wait for you.");
		f.ok = {
			by: who,
			at: s.now
		};
		log(s, who, `Agreed to ${f.id}, ${TAX[f.kind].name}`, f.id);
	},
	taxBack(s, who, a) {
		const f = filed(s, who, a.id, false), note = words(a.note, 4, "Write what must be corrected.");
		f.back = note;
		f.ok = void 0;
		log(s, who, `Sent back ${f.id}: ${note}`, f.id);
	},
	taxSent(s, who, a) {
		const f = filed(s, who, a.id), d = f.div;
		need(f.ok, "Agree to the report first.");
		const ref = words(a.ref, 4, "Write the number the tax office gave you.").toUpperCase();
		need(!s.filings.some((x) => x.sent?.ref === ref), "This number was already used.");
		need(!s.filings.find((x) => x.kind === f.kind && x.div === d && x.month < f.month && !x.sent) && !(f.kind === "vat" && taxMonths(s).some((m) => m < f.month && !filingOf(s, "vat", d, m)?.sent)), "Send the report of the earlier month first.");
		const n = Math.max(0, f.due);
		need(cashOf(s, d) >= n, "Not enough money.");
		const tx = id(s, "TX"), v = vatOf(s, d, f.month);
		if (f.kind === "vat") {
			const use = Math.min(v.out, v.inn + v.before);
			post$1(s, d, tx, `${TAX.vat.name} ${f.month}`, [
				[2100, v.out],
				[1600, -use],
				[1010, -n]
			]);
		} else if (n) post$1(s, d, tx, `${TAX[f.kind].name} ${f.month}`, [[f.kind === "held" ? 2120 : 2110, n], [1010, -n]]);
		if (n) s.money.push({
			at: s.now,
			div: d,
			dir: "out",
			amount: n,
			text: TAX[f.kind].name,
			ref: tx
		});
		f.sent = {
			by: who,
			at: s.now,
			ref,
			...n ? { tx } : {}
		};
		log(s, who, `Sent ${f.id}, ${TAX[f.kind].name}`, f.id);
	},
	tinSet(s, who, a) {
		const tin = String(a.tin || "").replace(/\s/g, "");
		need(isTin(tin), "A tax number has ten digits.");
		if (a.what === "staff") {
			only(who, "hr");
			const e = s.staff.find((x) => x.id === a.id);
			need(e, "Not found.");
			need(!s.staff.some((x) => x !== e && x.tin === tin), "Another person has this tax number.");
			e.tin = tin;
			log(s, who, `Wrote the tax number of ${e.id}`, e.id);
		} else if (a.what === "paper") {
			const p = s.papers.find((x) => x.id === a.id);
			books(who, p?.div);
			need(p.tin, "This bill was taken in without a tax number.");
			for (const x of s.papers) if (x.div === p.div && x.party === p.party && x.tin) x.tno = tin;
			log(s, who, `Wrote the tax number of ${p.party}`, p.id);
		} else {
			const div = [
				"trading",
				"construction",
				"fitness"
			].includes(a.id) ? a.id : s.certs.some((c) => c.contractor === a.id) ? "construction" : "";
			need(div, "Not found.");
			if (who !== "finance" && who !== "hr") books(who, div);
			s.firms[a.id] = tin;
			log(s, who, `Wrote the tax number of ${a.id === div ? DIV[div].name : a.id}`, "TIN");
		}
	},
	staffSet(s, who, a) {
		only(who, "hr");
		const e = s.staff.find((x) => x.id === a.id);
		need(e, "Not found.");
		need(!s.payruns.some((p) => p.month === payMonth(s) && !["stopped", "returned"].includes(p.status)), "This month is already prepared.");
		need(Number.isInteger(a.absent) && a.absent >= 0 && a.absent <= 26, "Absent days must be between 0 and 26.");
		need(Number.isFinite(a.overtime) && a.overtime >= 0 && a.overtime <= 80, "Overtime must be between 0 and 80 hours.");
		e.absent = a.absent;
		e.overtime = a.overtime;
		log(s, who, `Changed absence or overtime for ${e.id}`, e.id);
	},
	payNew(s, who) {
		only(who, "hr");
		const month = payMonth(s);
		need(!s.payruns.some((p) => p.month === month && p.status !== "stopped"), "This month is already prepared.");
		const rows = payStaff(s, month), t = payLines(rows), k = id(s, "PR"), q = raise(s, who, "payroll", "trading", `Payroll for ${s.staff.length} people`, "Absence and overtime are checked.", t.amount, {
			run: k,
			month
		}, t.lines);
		s.payruns.unshift({
			id: k,
			month,
			status: "waiting",
			rows,
			reqId: q.id,
			at: s.now
		});
	},
	payOut(s, who, a) {
		only(who, "finance", "cfo");
		const p = s.payruns.find((x) => x.id === a.id);
		need(p?.status === "approved", "This payroll is not approved yet.");
		for (const d of [
			"trading",
			"construction",
			"fitness"
		]) {
			const t = paySum(p.rows.filter((r) => r.div === d));
			need(cashOf(s, d) >= t.net, "Not enough money.");
			post$1(s, d, p.id, `Salaries ${p.month}`, [
				[5100, t.gross + t.employer],
				[2110, -(t.tax + t.pension + t.employer)],
				[1010, -t.net]
			]);
			s.money.push({
				at: s.now,
				div: d,
				dir: "out",
				amount: t.net,
				text: `Salaries ${p.month}`,
				ref: p.id
			});
		}
		p.status = "paid";
		log(s, who, `Paid salaries for ${p.month}`, p.id);
	},
	lineSet(s, who, a) {
		only(who, "finance");
		s.invoiceLine = !!a.on;
		log(s, who, a.on ? "Invoice connection is on" : "Invoice connection is off", "Invoices");
	},
	invSend(s, who) {
		only(who, "finance");
		need(s.invoiceLine, "The connection is off. Invoices wait safely until it returns.");
		const w = s.invoices.filter((v) => v.status === "waiting");
		need(w.length, "Nothing is waiting.");
		for (const v of w) {
			v.status = "registered";
			v.reg = testReg(v);
		}
		log(s, who, `Registered ${w.length} waiting invoices`, "Invoices");
	},
	saleBack(s, who, a) {
		only(who, "fin_trading");
		const v = s.invoices.find((x) => x.id === a.id), x = s.sales.find((z) => z.id === v?.ref);
		need(v && x && v.kind === "invoice", "Only a showroom sale can be returned here.");
		need(x.status === "done", "This sale was already returned.");
		need(v.status === "registered", "Register the invoice first.");
		need((a.why || "").trim().length > 3, "Write why it came back.");
		need(x.method !== "Cheque" || !s.cheques.some((c) => c.customer === x.customer && c.amount === x.total && c.status !== "cleared"), "Wait until the cheque is cleared.");
		const g = goods(s);
		for (const l of items(x)) sku(s, l.sku).stock[x.loc] += l.qty;
		const cost = goods(s) - g, c = s.customers.find((z) => z.name === x.customer), onAcc = x.method === "Credit" ? Math.min(c?.balance || 0, x.total) : 0, pay = x.total - onAcc;
		if (c) c.balance -= onAcc;
		need(bal(s, "trading", x.method === "Cash" ? "1000" : "1010") >= pay, "Not enough money in that account.");
		post$1(s, "trading", x.id, `Returned by ${x.customer}`, [
			[4e3, x.net],
			[2100, x.total - x.net],
			[1100, -onAcc],
			[x.method === "Cash" ? 1e3 : 1010, -pay],
			[1200, cost],
			[5e3, -cost]
		]);
		if (pay) s.money.push({
			at: s.now,
			div: "trading",
			dir: "out",
			amount: pay,
			text: `Return of ${x.id}`,
			ref: x.id,
			cash: x.method === "Cash"
		});
		x.status = "returned";
		invoice(s, "trading", "credit", x.customer, a.why.trim(), x.total, x.total - x.net, x.id, v.id);
		log(s, who, `Credit note for ${v.id}: ${a.why.trim()}`, v.id);
	},
	bankGet(s, who) {
		only(who, "finance", "cfo", ...Object.values(FIN));
		let n = 0;
		for (const m of s.money) if ((role(who).div === "central" || role(who).div === m.div) && m.ref !== "opening" && !m.cash && !s.feed.some((f) => f.ref === m.ref && f.div === m.div && Math.abs(f.amount) === m.amount && f.at === m.at)) {
			s.feed.unshift({
				id: id(s, "BL"),
				div: m.div,
				at: m.at,
				text: m.dir === "in" ? "Money received" : "Payment sent",
				ref: m.ref,
				amount: m.dir === "in" ? m.amount : -m.amount,
				status: "matched",
				note: m.text
			});
			n++;
		}
		log(s, who, `Read the bank list, ${n} new lines`, "Bank");
	},
	bankFee(s, who, a) {
		const f = s.feed.find((x) => x.id === a.id);
		books(who, f?.div);
		need(f?.status === "open" && f.amount < 0, "This line is already settled.");
		const n = -f.amount;
		post$1(s, f.div, f.ref, f.text, [[5200, n], [1010, -n]]);
		s.money.push({
			at: f.at,
			div: f.div,
			dir: "out",
			amount: n,
			text: f.text,
			ref: f.ref
		});
		f.status = "posted";
		f.note = ACC[5200][0];
		log(s, who, `Recorded ${f.text}, ${birr(n)}`, f.ref);
	},
	bankUnit(s, who, a) {
		const f = s.feed.find((x) => x.id === a.id);
		books(who, f?.div);
		need(f?.status === "open" && f.amount > 0, "This line is already settled.");
		H.unitPay(s, "fin_construction", {
			id: a.unit,
			amount: f.amount,
			method: "Bank transfer",
			ref: f.ref
		});
		s.money[s.money.length - 1].at = f.at;
		f.status = "posted";
		f.note = `Home ${a.unit}`;
	},
	keyNew(s, who, a) {
		const j = a.jwk;
		need([
			"ceo",
			"cfo",
			"coo",
			"md_trading",
			"md_construction",
			"md_fitness",
			"pm"
		].includes(who), "Only managers need a certificate.");
		need(j && j.kty === "EC" && j.crv === "P-256" && /^[\w-]{43}$/.test(j.x) && /^[\w-]{43}$/.test(j.y), "The key is not valid.");
		for (const k of s.keys) if (k.role === who) k.status = "replaced";
		const serial = `TEST-${s.day.slice(0, 4)}-${++s.seq}`;
		s.keys.unshift({
			serial,
			role: who,
			jwk: {
				kty: "EC",
				crv: "P-256",
				x: j.x,
				y: j.y
			},
			from: s.now,
			to: s.now + 365 * DAY,
			status: "valid"
		});
		log(s, who, `Received test certificate ${serial}`, serial);
	},
	checkin(s, who, a) {
		only(who, "reception");
		const m = s.members.find((x) => x.id === a.id), st = mState(s, m), ok = st === "active" || st === "expiring";
		need(!s.checkins.some((c) => c.id === m.id && c.ok && dayKey(c.at) === s.day), `${m.name} is already checked in today.`);
		s.checkins.unshift({
			at: s.now,
			id: m.id,
			ok,
			why: ok ? "" : st === "frozen" ? "Plan is frozen" : "Plan has ended"
		});
		if (ok) {
			m.visits++;
			m.last = s.now;
		}
		log(s, who, ok ? `${m.name} checked in` : `${m.name} stopped at the desk, plan ${st === "frozen" ? "frozen" : "ended"}`, m.id);
	},
	renew(s, who, a) {
		only(who, "reception");
		const m = s.members.find((x) => x.id === a.id), p = PLANS[a.plan];
		need(p, "Choose a plan.");
		need(!m.frozen, "Unfreeze the plan first.");
		need([
			"Cash",
			"Telebirr",
			"Bank transfer"
		].includes(a.method), "Choose how it was paid.");
		if (a.method === "Cash") need(!closedToday(s, "gym"), "The cash is closed for today.");
		const from = Math.max(m.end, s.now);
		const left = m.end > s.now ? m.paid * Math.min(1, (m.end - s.now) / (m.span || PLANS[m.plan].days * 864e5)) : 0;
		m.prevEnd = m.end;
		m.start = from;
		m.end = from + p.days * DAY;
		m.plan = a.plan;
		m.paid = p.price + left;
		m.span = m.end - s.now;
		member(s, m.name, a.plan, p.price, a.method, m.id);
		s.money.push({
			at: s.now,
			div: "fitness",
			dir: "in",
			amount: p.price,
			text: `${a.plan} plan, ${m.name}, ${a.method}`,
			ref: m.id,
			cash: a.method === "Cash"
		});
		log(s, who, `Renewed ${m.name}, ${a.plan}`, m.id);
	},
	join(s, who, a) {
		only(who, "reception");
		const p = PLANS[a.plan];
		need(p, "Choose a plan.");
		need((a.name || "").trim().length > 3, "Write the full name.");
		need(/^0[79]\d{8}$/.test(a.phone || ""), "The phone number should have 10 digits and start with 09 or 07.");
		need(!s.members.some((m) => m.phone === a.phone), "This phone number is already registered.");
		const k = id(s, "M").replace(" ", "");
		s.members.unshift({
			id: k,
			name: a.name.trim(),
			phone: a.phone,
			plan: a.plan,
			start: s.now,
			end: s.now + p.days * DAY,
			paid: p.price,
			visits: 0
		});
		need([
			"Cash",
			"Telebirr",
			"Bank transfer"
		].includes(a.method), "Choose how it was paid.");
		member(s, a.name.trim(), a.plan, p.price, a.method, k);
		s.money.push({
			at: s.now,
			div: "fitness",
			dir: "in",
			amount: p.price,
			text: `${a.plan} plan, ${a.name.trim()}, ${a.method}`,
			ref: k,
			cash: a.method === "Cash"
		});
		log(s, who, `New member ${a.name.trim()}`, k);
		if (a.lead) closeLead(s, who, a.lead, `Member ${k}`);
	},
	freeze(s, who, a) {
		only(who, "reception", "md_fitness");
		const m = s.members.find((x) => x.id === a.id);
		if (m.frozen) {
			m.end += s.now - m.frozen;
			m.frozen = void 0;
			log(s, who, `Unfroze ${m.name}`, m.id);
		} else {
			need(m.end > s.now, "An ended plan cannot be frozen.");
			m.frozen = s.now;
			log(s, who, `Froze ${m.name}`, m.id);
		}
	},
	memberBack(s, who, a) {
		only(who, "reception", "sup_fitness");
		const m = s.members.find((x) => x.id === a.id);
		need(m, "Choose a member.");
		const top = unused(s, m);
		need(top > 0, "No paid days are left.");
		posInt(a.amount, "Amount");
		need(a.amount <= top, `The unused days are worth ${birr(top)}.`);
		need(!s.reqs.some((q) => q.type === "gym_refund" && ["waiting", "returned"].includes(q.status) && q.data.member === m.id), "A refund for this member is already being decided.");
		raise(s, who, "gym_refund", "fitness", `Refund for ${m.name}`, words(a.why, 6, "Write why the member leaves."), a.amount, { member: m.id }, [
			["Plan", m.plan],
			["Unused days are worth", birr(top)],
			["Paid back by", "Bank transfer"]
		]);
	},
	book(s, who, a) {
		only(who, "reception");
		const v = SERVICES[a.service];
		need(v, "Choose a service.");
		need((a.client || "").trim().length > 2, "Write the client name.");
		need(v.staff.includes(a.therapist), `${a.therapist} does not do this service.`);
		need(v.rooms.includes(a.room), "This service needs another room.");
		need(a.start > s.now, "Choose a time later than now.");
		need(new Date(a.start).getHours() >= 9 && a.start + v.mins * 6e4 <= new Date(a.start).setHours(21, 0, 0, 0), "The spa is open from 9:00 to 21:00.");
		const c = clash(s, a);
		need(!c, c);
		const k = id(s, "SP").replace(" ", "");
		s.bookings.push({
			id: k,
			service: a.service,
			therapist: a.therapist,
			room: a.room,
			start: a.start,
			client: a.client.trim(),
			status: "booked"
		});
		log(s, who, `Booked ${a.service} for ${a.client.trim()}`, k);
	},
	bookMove(s, who, a) {
		if (a.to === "done") only(who, "reception", "cashier_fitness");
		else only(who, "reception");
		const how = a.method || "Telebirr";
		need([
			"Cash",
			"Telebirr",
			"Bank transfer"
		].includes(how), "Choose how it was paid.");
		if (how === "Cash") need(!closedToday(s, "gym"), "The cash is closed for today.");
		const b = s.bookings.find((x) => x.id === a.id);
		need(b.status === "booked" || b.status === "arrived", "This booking is finished.");
		if (a.to === "arrived" || a.to === "noshow") need(b.status === "booked", "The client already arrived.");
		if (a.to === "done") need(b.status === "arrived", "Mark the client as arrived first.");
		need([
			"arrived",
			"noshow",
			"done"
		].includes(a.to), "Unknown step.");
		b.status = a.to;
		if (a.to === "done") {
			const t = SERVICES[b.service].price, v = splitVat(t);
			post$1(s, "fitness", b.id, `${b.service}, ${b.client}`, [
				[how === "Cash" ? 1e3 : 1010, t],
				[4110, -v.net],
				[2100, -v.vat]
			]);
			invoice(s, "fitness", "invoice", b.client, b.service, t, v.vat, b.id);
		}
		if (a.to === "done") s.money.push({
			at: s.now,
			div: "fitness",
			dir: "in",
			amount: SERVICES[b.service].price,
			text: `${b.service}, ${b.client}`,
			ref: b.id,
			cash: how === "Cash"
		});
		log(s, who, `${b.id} is ${a.to === "noshow" ? "a no show" : a.to}`, b.id);
	},
	classJoin(s, who, a) {
		only(who, "reception");
		const c = s.classes.find((x) => x.id === a.id), m = s.members.find((x) => x.id === a.member);
		need(m, "Choose a member.");
		need(c.start > s.now, "This class has started.");
		need(["active", "expiring"].includes(mState(s, m)), `${m.name} has no active plan.`);
		need(c.booked < c.cap, "This class is full.");
		need(!c.names.includes(m.name), "Already booked.");
		c.names.push(m.name);
		c.booked++;
		log(s, who, `${m.name} joined ${c.name}`, c.id);
	},
	papers(s, who, a) {
		only(who, ...Object.values(BOOK));
		need(Array.isArray(a.rows) && a.rows.length > 0 && a.rows.length <= 30, "Type between 1 and 30 papers.");
		const batch = id(s, "BT");
		let sum = 0;
		for (const r of a.rows) {
			need(r?.div === role(who).div, "You type only the papers of your own company.");
			const p = paper(s, r);
			sum += p.net + p.vat;
			s.papers.unshift({
				...p,
				id: id(s, "BI"),
				batch,
				acc: "5200",
				at: s.now,
				due: s.now + 30 * DAY,
				by: who,
				status: "entered"
			});
		}
		need(sum === a.total, `The papers add up to ${birr(sum)}, but the written total is ${birr(Number(a.total) || 0)}. Check them again.`);
		log(s, who, `Typed ${a.rows.length} papers, ${birr(sum)}`, batch);
	},
	paperFix(s, who, a) {
		const p = s.papers.find((x) => x.id === a.id);
		need(p, "Not found.");
		only(who, BOOK[p.div]);
		need(a.rows?.[0]?.div === p.div, "The company of a paper cannot change.");
		need(p.status === "returned", "This paper is not waiting for a correction.");
		Object.assign(p, paper(s, a.rows?.[0], p.id), {
			status: "entered",
			note: void 0,
			at: s.now
		});
		log(s, who, `Corrected ${p.id}`, p.id);
	},
	paperBack(s, who, a) {
		const p = s.papers.find((x) => x.id === a.id);
		books(who, p?.div);
		need(p.status === "entered", "This paper was already handled.");
		need(p.kind !== "wages", "Day wages come from the attendance list. Speak with the timekeeper.");
		need((a.note || "").trim().length > 3, "Write what must be corrected.");
		p.status = "returned";
		p.note = a.note.trim();
		log(s, who, `Sent back paper ${p.id}`, p.id);
	},
	paperPost(s, who, a) {
		const p = s.papers.find((x) => x.id === a.id);
		books(who, p?.div);
		need(p.status === "entered", "This paper was already handled.");
		need(PAPER_ACC.includes(a.acc), "Choose where the cost belongs.");
		p.acc = a.acc;
		p.status = "posted";
		post$1(s, p.div, p.id, `${p.what}, ${p.party}`, [
			[p.acc, p.net],
			[1600, p.vat],
			[2120, -p.wht],
			[2e3, -toPay(p)]
		]);
		log(s, who, `Checked paper ${p.id} into the books`, p.id);
	},
	paperPay(s, who, a) {
		const p = s.papers.find((x) => x.id === a.id);
		need(p, "Not found.");
		pays(who, p.div);
		need(p?.status === "posted", "The accountant checks it first.");
		need(mayPay(p), `This bill is large. The ${role(okNext(p) || "cfo").title} agrees first.`);
		const n = toPay(p);
		need(cashOf(s, p.div) >= n, "Not enough money.");
		p.status = "paid";
		post$1(s, p.div, p.id, `Paid ${p.party}`, [[2e3, n], [1010, -n]]);
		s.money.push({
			at: s.now,
			div: p.div,
			dir: "out",
			amount: n,
			text: `Paid ${p.party}`,
			ref: p.id
		});
		log(s, who, `Paid ${p.id}, ${birr(n)}`, p.id);
	},
	payMany(s, who, a) {
		need(Array.isArray(a.rows) && a.rows.length > 0 && a.rows.length <= 60, "Choose at least one bill.");
		for (const x of a.rows) H.paperPay(s, who, {
			t: "paperPay",
			id: x
		});
	},
	paperOk(s, who, a) {
		const p = s.papers.find((x) => x.id === a.id);
		need(p, "Not found.");
		need(okNext(p) === who, "This bill does not wait for you.");
		p.ok = [...p.ok || [], who];
		log(s, who, `Agreed to pay ${p.party}, ${birr(toPay(p))}`, p.id);
	},
	paperNo(s, who, a) {
		const p = s.papers.find((x) => x.id === a.id);
		need(p, "Not found.");
		need(okNext(p) === who, "This bill does not wait for you.");
		const note = words(a.note, 4, "Write why.");
		post$1(s, p.div, p.id, `Taken back: ${p.what}, ${p.party}`, [
			[p.acc, -p.net],
			[1600, -p.vat],
			[2120, p.wht],
			[2e3, toPay(p)]
		]);
		p.status = "entered";
		p.ok = [];
		p.note = note;
		log(s, who, `Sent ${p.id} back to the accountant: ${note}`, p.id);
	},
	closeSeen(s, who, a) {
		const c = s.closes.find((x) => x.loc === a.loc && x.day === a.day);
		need(c, "Not found.");
		const d = TILLS[c.loc].div, off = c.counted - c.expected;
		pays(who, d);
		need(off !== 0 && !c.seen, "Nothing to settle here.");
		c.seen = words(a.note, 4, "Write what you decided.");
		const k = id(s, "CD");
		post$1(s, d, k, `${TILLS[c.loc].name} cash ${off < 0 ? "short" : "over"}`, [[1e3, off], [5220, -off]]);
		s.money.push({
			at: s.now,
			div: d,
			dir: off < 0 ? "out" : "in",
			amount: Math.abs(off),
			text: "Cash difference",
			ref: k
		});
		if (c.loc === "office") s.float += off;
		log(s, who, `Settled the cash difference of ${TILLS[c.loc].name}: ${c.seen}`, k);
	},
	refill(s, who) {
		only(who, "fin_construction");
		const n = FLOAT - s.float;
		need(n > 0, "The office cash is full.");
		need(bal(s, "construction", "1010") >= n, "Not enough money in the bank.");
		s.float = FLOAT;
		const k = id(s, "FL");
		post$1(s, "construction", k, "Office cash filled again", [[1e3, n], [1010, -n]]);
		log(s, who, `Filled the office cash with ${birr(n)}`, k);
	},
	slip(s, who, a) {
		only(who, "cashier", "cashier_construction", "cashier_fitness");
		const loc = TILL[who], div = TILLS[loc].div;
		need(!closedToday(s, loc), "The cash is closed for today.");
		need((a.to || "").trim().length > 2, "Write who received the money.");
		need((a.what || "").trim().length > 2, "Write what it was for.");
		posInt(a.amount, "Amount");
		need(SLIP_ACC.includes(a.acc), "Choose the kind of cost.");
		need(a.amount <= SLIP_MAX, `One slip can be at most ${birr(SLIP_MAX)}. Larger costs need a bill.`);
		need(expectedCash(s, loc) >= a.amount, `The drawer has only ${birr(expectedCash(s, loc))} from today.`);
		const k = id(s, "PC");
		s.slips.unshift({
			id: k,
			at: s.now,
			loc,
			to: a.to.trim(),
			what: a.what.trim(),
			acc: a.acc,
			amount: a.amount
		});
		if (loc === "office") s.float -= a.amount;
		post$1(s, div, k, `${a.what.trim()}, ${a.to.trim()}`, [[a.acc, a.amount], [1e3, -a.amount]]);
		s.money.push({
			at: s.now,
			div,
			dir: "out",
			amount: a.amount,
			text: a.what.trim(),
			ref: k,
			cash: true
		});
		log(s, who, `Paid ${birr(a.amount)} from the drawer`, k);
	},
	mark(s, who, a) {
		only(who, "timekeeper");
		need(!s.sheet, "Today was already sent.");
		need(a.marks && typeof a.marks === "object", "Nothing to mark.");
		for (const [k, m] of Object.entries(a.marks)) {
			need(s.crew.some((w) => w.id === k), "This person is not on the list.");
			need([
				0,
				.5,
				1
			].includes(m?.d), "Choose full, half or absent.");
			need(Number.isInteger(m.ot) && m.ot >= 0 && m.ot <= 4, "Extra hours must be between 0 and 4.");
			s.marks[k] = {
				d: m.d,
				ot: m.d === 1 ? m.ot : 0
			};
		}
	},
	crewAdd(s, who, a) {
		only(who, "timekeeper");
		need(!s.sheet, "Today was already sent.");
		need((a.name || "").trim().length > 2, "Write the name.");
		need(TEAMS.includes(a.team), "Choose a team.");
		posInt(a.rate, "Day pay");
		need(a.rate <= 3e3, "Day pay above 3,000 needs the project manager.");
		const k = id(s, "W").replace(" ", "");
		s.crew.push({
			id: k,
			name: a.name.trim(),
			trade: (a.trade || "").trim() || "Helper",
			team: a.team,
			rate: a.rate
		});
		log(s, who, `Added day worker ${a.name.trim()}`, k);
	},
	sheetSend(s, who) {
		only(who, "timekeeper");
		need(!s.sheet, "Today was already sent.");
		const left = s.crew.filter((w) => !s.marks[w.id]).length;
		need(!left, `${left} people are not marked yet.`);
		const days = s.crew.reduce((n, w) => n + s.marks[w.id].d, 0), amount = s.crew.reduce((n, w) => n + wage(w.rate, s.marks[w.id]), 0);
		need(amount > 0, "Nobody worked today.");
		s.sheet = {
			at: s.now,
			days,
			amount
		};
		const k = id(s, "BI");
		s.papers.unshift({
			id: k,
			batch: "Attendance",
			div: "construction",
			kind: "wages",
			doc: s.day,
			party: "Day workers",
			what: "Day wages",
			tin: true,
			acc: "5100",
			net: amount,
			vat: 0,
			wht: 0,
			at: s.now,
			due: s.now + 3 * DAY,
			by: who,
			status: "entered"
		});
		log(s, who, `Sent the attendance, ${birr(amount)}`, k);
	},
	siteOut(s, who, a) {
		only(who, "site_store");
		const k = sku(s, a.sku);
		need(k, "Choose an item.");
		posInt(a.qty, "Quantity");
		need((s.site[a.sku] || 0) >= a.qty, `The site store has only ${num(s.site[a.sku] || 0)}.`);
		need(TEAMS.includes(a.to), "Choose a team.");
		need((a.place || "").trim().length > 1, "Write where it will be used.");
		s.site[a.sku] -= a.qty;
		const n = id(s, "SI");
		s.issues.unshift({
			id: n,
			at: s.now,
			sku: a.sku,
			qty: a.qty,
			kind: "out",
			to: a.to,
			place: a.place.trim()
		});
		log(s, who, `Gave out ${num(a.qty)} ${k.name}`, n);
	},
	siteCount(s, who, a) {
		only(who, "site_store");
		const k = sku(s, a.sku);
		need(k && a.sku in s.site, "Choose an item.");
		need(Number.isInteger(a.count) && a.count >= 0 && a.count < 1e6, "Write the counted number.");
		const d = a.count - s.site[a.sku];
		if (d) need((a.why || "").trim().length > 3, "The count is different. Write why.");
		s.site[a.sku] = a.count;
		const n = id(s, "SI");
		s.issues.unshift({
			id: n,
			at: s.now,
			sku: a.sku,
			qty: d,
			kind: "count",
			to: "",
			place: d ? a.why.trim() : "Count agrees"
		});
		log(s, who, `Counted ${k.name} on the site`, n);
	},
	checkup(s, who, a) {
		only(who, "trainer");
		need(s.coached.includes(a.member), "This member trains with somebody else.");
		const m = s.members.find((x) => x.id === a.member), r = (v, lo, hi, w) => need(Number.isFinite(v) && v >= lo && v <= hi, `${w} must be between ${lo} and ${hi}.`);
		r(a.weight, 30, 250, "Weight");
		r(a.waist, 40, 200, "Waist");
		r(a.push, 0, 200, "Push ups");
		need(!s.checkups.some((c) => c.member === a.member && s.now - c.at < 6048e5), "This member was checked less than a week ago.");
		const k = id(s, "CU");
		s.checkups.unshift({
			id: k,
			member: a.member,
			at: s.now,
			weight: a.weight,
			waist: a.waist,
			push: a.push
		});
		log(s, who, `Checked ${m.name}`, k);
	},
	classCame(s, who, a) {
		only(who, "trainer");
		const c = s.classes.find((x) => x.id === a.id);
		need(c && c.trainer === role(who).person.split(" ")[0], "This class has another trainer.");
		need(c.start <= s.now, "The class has not started.");
		need(Number.isInteger(a.came) && a.came >= 0 && a.came <= c.booked, `The count must be between 0 and ${c.booked}.`);
		c.came = a.came;
		log(s, who, `${a.came} people came to ${c.name}`, c.id);
	},
	treated(s, who, a) {
		only(who, "therapist", "bath");
		const b = s.bookings.find((x) => x.id === a.id);
		need(b && b.therapist === role(who).person.split(" ")[0], "This client has another therapist.");
		need(b.status === "arrived" && !b.ready, "The desk marks the client as arrived first.");
		for (const k of Object.keys(USE[b.service])) {
			const q = a.used?.[k], x = s.supplies.find((v) => v.id === k);
			need(Number.isInteger(q) && q >= 0 && q <= 500, "Check the products used.");
			need(x.left >= q, `Only ${num(x.left)} ${x.unit} of ${x.name} is left.`);
			x.left -= q;
		}
		b.ready = s.now;
		b.note = String(a.note || "").trim().slice(0, 120) || void 0;
		log(s, who, `Finished ${b.service}`, b.id);
	},
	bankIn(s, who, a) {
		only(who, "cashier", "cashier_fitness", "showroom");
		need(who !== "showroom", `The ${role("cashier").title} takes this cash to the bank.`);
		const loc = base(who) === "showroom" ? locOf(who) : TILL[who], c = closedToday(s, loc);
		need(c, "Count and close the drawer first.");
		need(c.counted > 0, "There is no cash to take to the bank.");
		need(!s.drops.some((x) => x.loc === loc && dayKey(x.at) === s.day), "Today was already taken to the bank.");
		const ref = words(a.ref, 4, "Write the number on the bank slip.").toUpperCase();
		need(!s.drops.some((x) => x.ref === ref), "This bank slip was already used.");
		const k = id(s, "BD");
		s.drops.unshift({
			id: k,
			at: s.now,
			loc,
			amount: c.counted,
			ref,
			by: who,
			status: "sent"
		});
		log(s, who, `Took ${birr(c.counted)} to the bank, slip ${ref}`, k);
	},
	bankSeen(s, who, a) {
		const x = s.drops.find((v) => v.id === a.id);
		need(x, "Not found.");
		const d = TILLS[x.loc].div;
		pays(who, d);
		need(x.status === "sent", "This slip was already confirmed.");
		need(bal(s, d, "1000") >= x.amount, "The books do not hold that much cash.");
		x.status = "seen";
		post$1(s, d, x.id, `${TILLS[x.loc].name} cash to the bank, ${x.ref}`, [[1010, x.amount], [1e3, -x.amount]]);
		log(s, who, `Confirmed bank slip ${x.ref}`, x.id);
	},
	slipFile(s, who, a) {
		const x = s.slips.find((v) => v.id === a.id);
		need(x, "Not found.");
		only(who, BOOK[TILLS[x.loc].div]);
		need(!x.filed, "This receipt is already filed.");
		x.filed = true;
		log(s, who, `Filed the receipt of ${x.id}`, x.id);
	},
	call(s, who, a) {
		only(who, "collector", "sales_head");
		const div = who === "collector" ? "trading" : "construction", c = div === "trading" ? s.customers.find((x) => x.id === a.key) : s.units.find((x) => x.id === a.key && x.buyer);
		need(c, "Choose who was called.");
		const text = words(a.text, 4, "Write what was said.");
		if (a.promise !== void 0) need(Number.isFinite(a.promise) && a.promise >= s.now - 864e5 && a.promise <= s.now + 7776e6, "The promised day must be within 90 days.");
		const name = "buyer" in c ? c.buyer : c.name, k = id(s, "CL");
		s.calls.unshift({
			id: k,
			at: s.now,
			div,
			key: a.key,
			name,
			text,
			promise: a.promise,
			by: who
		});
		log(s, who, `Called ${name}`, k);
	},
	collect(s, who, a) {
		only(who, "collector");
		const c = s.customers.find((x) => x.id === a.key);
		need(c, "Choose a customer.");
		posInt(a.amount, "Amount");
		need(a.amount <= c.balance, `${c.name} owes only ${birr(c.balance)}.`);
		const ref = words(a.ref, 4, "Write the bank or cheque number.").toUpperCase();
		need(!s.money.some((m) => m.ref === ref) && !s.cheques.some((x) => x.id === ref), "This number was already used.");
		if (a.method === "Cheque") {
			need(Number.isFinite(a.due) && a.due >= s.now - 864e5 && a.due <= s.now + 15552e6, "Choose the date on the cheque.");
			s.cheques.unshift({
				id: ref,
				customer: c.name,
				bank: "To record",
				amount: a.amount,
				due: a.due,
				status: "held"
			});
			log(s, who, `Took a cheque of ${birr(a.amount)} from ${c.name}`, ref);
			return;
		}
		need(a.method === "Bank transfer", "Customers on credit pay by bank or cheque.");
		c.balance -= a.amount;
		if (!c.balance) c.late = 0;
		post$1(s, "trading", ref, `Paid by ${c.name}`, [[1010, a.amount], [1100, -a.amount]]);
		s.money.push({
			at: s.now,
			div: "trading",
			dir: "in",
			amount: a.amount,
			text: `Paid by ${c.name}`,
			ref
		});
		log(s, who, `${c.name} paid ${birr(a.amount)}`, ref);
	},
	buyAsk(s, who, a) {
		only(who, "foreman", "engineer", "site_store", "sup_fitness", "attendant");
		const div = role(who).div, what = words(a.what, 3, "Write what is needed."), place = words(a.place, 2, "Write where it will be used."), unit = words(a.unit, 1, "Write the unit.");
		posInt(a.qty, "Quantity");
		if (a.supply) need(div === "fitness" && s.supplies.some((x) => x.id === a.supply), "Choose a product.");
		const k = id(s, "BY");
		s.buys.unshift({
			id: k,
			div,
			supply: a.supply || void 0,
			at: s.now,
			what,
			qty: a.qty,
			unit: unit.slice(0, 20),
			place,
			by: who,
			quotes: [],
			status: "asked"
		});
		log(s, who, `Asked for ${what}`, k);
	},
	buyQuote(s, who, a) {
		const b = s.buys.find((x) => x.id === a.id);
		need(b, "Not found.");
		only(who, BUYER[b.div]);
		need(b.status === "asked", "This one already has its offers.");
		need(Array.isArray(a.quotes) && a.quotes.length === 3, "Three offers are needed.");
		b.quotes = a.quotes.map((q) => {
			const party = words(q?.party, 3, "Write the name of each supplier.");
			posInt(q.price, `The price of ${party}`);
			return {
				party: party.slice(0, 60),
				price: q.price
			};
		});
		need(new Set(b.quotes.map((q) => q.party.toLowerCase())).size === 3, "The three offers must come from different suppliers.");
		need(Math.min(...b.quotes.map((q) => q.price)) <= BUY_MAX, `Above ${birr(BUY_MAX)} this needs a contract, not a small purchase.`);
		b.status = "quoted";
		log(s, who, `Collected three offers for ${b.what}`, b.id);
	},
	buyAgree(s, who, a) {
		const b = s.buys.find((x) => x.id === a.id);
		need(b, "Not found.");
		pays(who, b.div);
		need(b.status === "quoted", "The offers are not ready.");
		const q = b.quotes[a.pick];
		need(q, "Choose one offer.");
		need(q.price <= BUY_MAX, `Above ${birr(BUY_MAX)} this needs a contract, not a small purchase.`);
		if (q.price > Math.min(...b.quotes.map((x) => x.price))) b.why = words(a.why, 4, "This is not the lowest offer. Write why.");
		b.pick = a.pick;
		b.status = q.price > 1e5 ? "boss" : "agreed";
		log(s, who, `Chose ${q.party} for ${b.what}`, b.id);
	},
	buyOk(s, who, a) {
		const b = s.buys.find((x) => x.id === a.id);
		need(b, "Not found.");
		only(who, HEAD[b.div]);
		need(b.status === "boss", "This purchase does not wait for you.");
		if (a.yes) {
			b.status = "agreed";
			log(s, who, `Agreed to buy ${b.what}`, b.id);
		} else {
			b.why = words(a.note, 4, "Write why.");
			b.status = "quoted";
			b.pick = void 0;
			log(s, who, `Sent the purchase back: ${b.why}`, b.id);
		}
	},
	buyDone(s, who, a) {
		const b = s.buys.find((x) => x.id === a.id);
		need(b, "Not found.");
		only(who, BUYER[b.div]);
		need(b.status === "agreed", "The finance head decides first.");
		const q = b.quotes[b.pick], p = paper(s, {
			div: b.div,
			kind: "goods",
			doc: a.doc,
			party: q.party,
			what: b.what,
			net: q.price,
			vat: true,
			tin: a.tin !== false
		}), k = id(s, "BI");
		s.papers.unshift({
			...p,
			id: k,
			batch: b.id,
			acc: "5200",
			at: s.now,
			due: s.now + 14 * DAY,
			by: who,
			status: "entered"
		});
		b.status = "bought";
		b.paper = k;
		if (b.supply) s.supplies.find((x) => x.id === b.supply).left += b.qty;
		log(s, who, `Bought ${b.what} from ${q.party}`, b.id);
	},
	planSet(s, who, a) {
		only(who, "foreman");
		need(TEAMS.includes(a.team), "Choose a team.");
		const work = words(a.work, 4, "Write the work of the day."), place = words(a.place, 2, "Write the floor or area."), old = s.plan.find((p) => p.team === a.team);
		need(!old?.result, "This team was already reported.");
		if (old) Object.assign(old, {
			work,
			place
		});
		else s.plan.push({
			team: a.team,
			work,
			place
		});
		log(s, who, `Planned the ${a.team}`, "Plan");
	},
	planEnd(s, who, a) {
		only(who, "foreman");
		const p = s.plan.find((x) => x.team === a.team);
		need(p && !p.result, "This team was already reported.");
		need([
			"done",
			"part",
			"no"
		].includes(a.result), "Choose how it went.");
		const note = String(a.note || "").trim().slice(0, 120);
		if (a.result !== "done") need(note.length > 3, "Write what stopped the work.");
		p.result = a.result;
		p.note = note || void 0;
		log(s, who, `${a.team}: ${a.result === "done" ? "finished" : a.result === "part" ? "partly finished" : "not started"}`, "Plan");
	},
	safe(s, who, a) {
		only(who, "foreman");
		need(SAFETY.includes(a.item), "Unknown point.");
		s.safety = s.safety.includes(a.item) ? s.safety.filter((x) => x !== a.item) : [...s.safety, a.item];
		if (s.safety.length === SAFETY.length) log(s, who, "Finished the safety check", "Safety");
	},
	quoteNew(s, who, a) {
		only(who, "seller", "showroom");
		const customer = words(a.customer, 3, "Write the name of the customer."), phone = String(a.phone || "").trim();
		need(/^(\+251|0)[79]\d{8}$/.test(phone.replace(/\s/g, "")), "Write a phone number with ten digits.");
		const tin = String(a.tin || "").trim();
		need(!tin || /^\d{10}$/.test(tin), "The tax number has ten digits.");
		need(Array.isArray(a.lines) && a.lines.length > 0 && a.lines.length <= 40, "Add at least one item.");
		need(new Set(a.lines.map((l) => l?.sku)).size === a.lines.length, "Write each item once.");
		for (const l of a.lines) {
			need(s.skus.some((k) => k.id === l?.sku), "Choose an item.");
			posInt(l.qty, "Quantity");
			need(l.qty <= 1e6, "That quantity is too large.");
			need(sku(s, l.sku).price > 0, `${sku(s, l.sku).name} has no price yet.`);
		}
		const disc = a.disc ?? 0;
		need(Number.isFinite(disc) && disc >= 0 && disc <= may(s.control, "ceo"), `The discount must be between 0 and ${may(s.control, "ceo")}%.`);
		const lines = a.lines.map((l) => ({
			sku: l.sku,
			qty: l.qty,
			price: priceFor(s, customer, l.sku)
		})), k = id(s, "PF"), boss = askWhom(s.control, who, disc).pop();
		s.quotes.unshift({
			id: k,
			at: s.now,
			by: who,
			customer,
			phone,
			tin: tin || void 0,
			doc: String(a.doc || "").trim().slice(0, 40) || void 0,
			lines,
			disc,
			...sum(lines, disc),
			until: s.now + 7 * DAY,
			status: boss ? "boss" : "sent",
			ask: boss
		});
		log(s, who, `Wrote proforma ${k} for ${customer}`, k);
		if (a.lead) closeLead(s, who, a.lead, `Proforma ${k}`);
	},
	quoteOk(s, who, a) {
		const q = s.quotes.find((x) => x.id === a.id);
		need(q?.status === "boss", "This proforma does not wait for a discount.");
		need(who === q.ask, `Only the ${role(q.ask).title} can do this.`);
		if (a.yes) {
			q.status = "sent";
			q.until = s.now + 7 * DAY;
			log(s, who, `Agreed to ${q.disc}% discount`, q.id);
		} else {
			q.why = words(a.why, 4, "Write why.");
			q.disc = Math.min(q.disc, may(s.control, q.by));
			Object.assign(q, sum(q.lines, q.disc));
			q.status = "sent";
			log(s, who, `Set the discount to ${q.disc}%`, q.id);
		}
	},
	quoteLost(s, who, a) {
		only(who, "seller", "showroom");
		const q = s.quotes.find((x) => x.id === a.id);
		need(q?.status === "sent", "This proforma is not open.");
		ours(who, q.by);
		q.why = words(a.why, 4, "Write why.");
		q.status = "lost";
		log(s, who, `${q.customer} did not buy`, q.id);
	},
	quoteAgain(s, who, a) {
		only(who, "seller", "showroom");
		const q = s.quotes.find((x) => x.id === a.id);
		need(q && expired(s, q), "This proforma is still good.");
		ours(who, q.by);
		for (const l of q.lines) l.price = priceFor(s, q.customer, l.sku);
		Object.assign(q, sum(q.lines, q.disc));
		q.until = s.now + 7 * DAY;
		log(s, who, "Renewed the proforma at the price of today", q.id);
	},
	orderNew(s, who, a) {
		only(who, "seller", "showroom");
		const q = s.quotes.find((x) => x.id === a.id);
		need(q?.status === "sent", q?.status === "boss" ? "The discount is not agreed yet." : "This proforma is not open.");
		need(!expired(s, q), "The proforma has ended. Renew it first.");
		ours(who, q.by);
		const place = words(a.place, 4, "Write where the goods must go.");
		need(Number.isFinite(a.want) && dayKey(a.want) >= s.day && a.want < s.now + 15552e6, "Choose the day of delivery.");
		need(["Bank transfer", "Credit"].includes(a.pay), "Choose how it is paid.");
		let ref;
		if (a.pay === "Credit") trust(s, q.customer, q.total);
		else {
			ref = words(a.ref, 4, "Write the bank reference from the customer.").toUpperCase();
			need(!s.orders.some((o) => o.ref === ref && o.status !== "stopped") && !s.money.some((m) => m.ref === ref), "This number was already used.");
		}
		const k = id(s, "SO");
		q.status = "won";
		s.orders.unshift({
			id: k,
			at: s.now,
			by: who,
			quote: q.id,
			customer: q.customer,
			phone: q.phone,
			place,
			want: a.want,
			pay: a.pay,
			ref,
			ok: a.pay === "Credit" ? s.now : void 0,
			lines: q.lines.map((l) => ({
				...l,
				got: 0
			})),
			disc: q.disc,
			total: q.total,
			billed: 0,
			status: "open"
		});
		log(s, who, `Sent request ${k} to the warehouse`, k);
	},
	orderPaid(s, who, a) {
		only(who, "fin_trading");
		const o = s.orders.find((x) => x.id === a.id);
		need(o?.status === "open" && !o.ok, "This order does not wait for money.");
		o.ok = s.now;
		post$1(s, "trading", o.id, `Paid before delivery by ${o.customer}`, [[1010, o.total], [2220, -o.total]]);
		s.money.push({
			at: s.now,
			div: "trading",
			dir: "in",
			amount: o.total,
			text: `Paid by ${o.customer}`,
			ref: o.ref
		});
		log(s, who, `Found the money of ${o.customer}`, o.id);
	},
	orderStop(s, who, a) {
		only(who, "seller", "showroom");
		const o = s.orders.find((x) => x.id === a.id);
		need(o?.status === "open", "This order is closed.");
		ours(who, o.by);
		need(!s.trips.some((t) => t.order === o.id && t.status !== "done"), "Goods of this order are picked or on the road.");
		o.why = words(a.why, 4, "Write why.");
		o.status = "stopped";
		if (o.ok && o.pay !== "Credit" && o.total > o.billed) o.back = { amount: o.total - o.billed };
		log(s, who, "Stopped the order", o.id);
	},
	orderBack(s, who, a) {
		only(who, "fin_trading");
		const o = s.orders.find((x) => x.id === a.id);
		need(o?.back && !o.back.paid, "Nothing has to be paid back here.");
		const ref = words(a.ref, 4, "Write the bank reference.").toUpperCase(), n = o.back.amount;
		need(!s.money.some((m) => m.ref === ref), "This number was already used.");
		need(bal(s, "trading", "1010") >= n, "Not enough money in the bank.");
		o.back.paid = s.now;
		o.back.ref = ref;
		post$1(s, "trading", o.id, `Paid back to ${o.customer}`, [[2220, n], [1010, -n]]);
		s.money.push({
			at: s.now,
			div: "trading",
			dir: "out",
			amount: n,
			text: `Paid back to ${o.customer}, ${o.id}`,
			ref
		});
		log(s, who, `Paid back ${birr(n)} to ${o.customer}`, o.id);
	},
	backIn(s, who, a) {
		only(who, "store");
		const t = s.trips.find((x) => x.id === a.id);
		need(t?.status === "done", "Only delivered goods can come back.");
		need(s.now - t.gotAt <= 14 * DAY, `Goods can come back within 14 days.`);
		const o = s.orders.find((x) => x.id === t.order);
		need(Array.isArray(a.rows) && a.rows.length === t.lines.length, "Write a number for every item.");
		const why = words(a.why, 4, "Write why it came back.");
		const L = t.lines.map((l, i) => {
			const n = a.rows[i], can = l.got - (l.back || 0);
			need(Number.isInteger(n) && n >= 0 && n <= can, `At most ${num(can)} of ${sku(s, l.sku).name} can come back.`);
			return {
				l,
				n
			};
		}).filter((x) => x.n > 0);
		need(L.length, "Write what came back.");
		const k = id(s, "RT"), v = goods(s);
		for (const { l, n } of L) {
			shelf(s, who, l.sku, n, k, `Back from ${o.customer}`, l.lot);
			l.back = (l.back || 0) + n;
		}
		const up = goods(s) - v;
		post$1(s, "trading", k, `Goods back from ${o.customer}`, [[1200, up], [5e3, -up]]);
		const total = Math.min(o.billed - s.backs.filter((b) => b.order === o.id).reduce((n, b) => n + b.total, 0), sum(L.map(({ l, n }) => ({
			sku: l.sku,
			qty: n,
			price: o.lines.find((x) => x.sku === l.sku).price
		})), o.disc).total);
		s.backs.unshift({
			id: k,
			at: s.now,
			trip: t.id,
			order: o.id,
			customer: o.customer,
			lines: L.map(({ l, n }) => ({
				sku: l.sku,
				qty: n
			})),
			total,
			why,
			status: "in"
		});
		log(s, who, `Took back goods from ${o.customer}, ${k}`, o.id);
	},
	backPay(s, who, a) {
		only(who, "fin_trading");
		const b = s.backs.find((x) => x.id === a.id);
		need(b?.status === "in", "This return was already credited.");
		const o = s.orders.find((x) => x.id === b.order), inv = s.invoices.find((v) => v.ref === b.trip && v.kind === "invoice");
		need(!inv || inv.status === "registered", "Register the invoice first.");
		const c = s.customers.find((x) => x.name === b.customer), acc = o.pay === "Credit" ? Math.min(c?.balance || 0, b.total) : 0, pay = b.total - acc, w = splitVat(b.total);
		need(bal(s, "trading", "1010") >= pay, "Not enough money in the bank.");
		if (c) {
			c.balance -= acc;
			if (!c.balance) c.late = 0;
		}
		post$1(s, "trading", b.id, `Credit note to ${b.customer}`, [
			[4e3, w.net],
			[2100, w.vat],
			[1100, -acc],
			[1010, -pay]
		]);
		if (pay) s.money.push({
			at: s.now,
			div: "trading",
			dir: "out",
			amount: pay,
			text: `Paid back to ${b.customer}, ${b.id}`,
			ref: b.id
		});
		b.status = "credited";
		invoice(s, "trading", "credit", b.customer, `Goods back, ${b.why}`, b.total, w.vat, b.id, inv?.id);
		log(s, who, `Credit note of ${birr(b.total)} to ${b.customer}`, o.id);
	},
	skuNew(s, who, a) {
		only(who, "stock");
		const c = newItem(s, a);
		log(s, who, `Added item ${sku(s, c).name}`, c);
	},
	skuLoad(s, who, a) {
		only(who, "stock");
		log(s, who, `Added ${many(a).map((r) => newItem(s, r)).length} items from a file`, "Items");
	},
	usdSet(s, who, a) {
		only(who, "importer");
		const k = s.skus.find((x) => x.id === a.sku);
		need(k, "Choose an item.");
		need(Number.isFinite(a.usd) && a.usd > 0 && a.usd <= 1e5, "Write the price of the supplier in dollars.");
		k.usd = +a.usd.toFixed(3);
		log(s, who, `Supplier price of ${k.name} is ${k.usd} dollars`, k.id);
	},
	priceSet(s, who, a) {
		only(who, "md_trading");
		const was = newPrice(s, a), k = sku(s, a.sku);
		log(s, who, `Price of ${k.name} from ${birr(was)} to ${birr(k.price)}`, k.id);
	},
	priceLoad(s, who, a) {
		only(who, "md_trading");
		const L = many(a);
		for (const r of L) newPrice(s, r);
		log(s, who, `Set ${L.length} prices from a file`, "Prices");
	},
	groupSet(s, who, a) {
		only(who, "md_trading");
		need(GROUPS.includes(a.group) && a.group !== "Retail", "Choose a price group.");
		need(Number.isFinite(a.less) && a.less >= 0 && a.less <= 30 && Number.isInteger(a.less * 2), "Write a discount in steps of a half percent.");
		const was = s.control.price[a.group] || 0;
		s.control.price[a.group] = a.less;
		log(s, who, `${a.group} price group from ${was}% to ${a.less}% below the list`, "Prices");
	},
	custNew(s, who, a) {
		only(who, "seller", "showroom");
		need(String(a.phone || "").trim(), "Write a phone number with ten digits.");
		log(s, who, `Registered customer ${newCustomer(s, a)}`, "Customers");
	},
	custLoad(s, who, a) {
		only(who, "fin_trading");
		log(s, who, `Registered ${many(a).map((r) => newCustomer(s, r)).length} customers from a file`, "Customers");
	},
	custSet(s, who, a) {
		const c = s.customers.find((x) => x.id === a.id);
		need(c, "Choose a customer.");
		if (a.group !== void 0) {
			only(who, "md_trading");
			need(GROUPS.includes(a.group), "Choose a price group.");
			c.group = a.group;
			log(s, who, `${c.name} is now in the ${a.group} price group`, c.id);
			return;
		}
		only(who, "fin_trading");
		need(Number.isInteger(a.limit) && a.limit >= 0 && a.limit <= 1e8, "Write the credit limit as a whole number.");
		const was = c.limit;
		c.limit = a.limit;
		log(s, who, `Credit limit of ${c.name} from ${birr(was)} to ${birr(a.limit)}`, c.id);
	},
	pick(s, who, a) {
		only(who, "store");
		const o = s.orders.find((x) => x.id === a.id);
		need(o?.status === "open", "This order is closed.");
		need(o.ok, "The money is not confirmed yet.");
		need(!s.trips.some((t) => t.order === o.id && t.status === "picked"), "The picked goods must be loaded first.");
		const R = a.rows;
		need(Array.isArray(R) && R.length <= 80, "Write what you picked.");
		const rows = R.filter((r) => r?.qty !== 0);
		need(rows.length, "Write what you picked.");
		const by = {}, lots = {};
		for (const r of rows) {
			need(o.lines.some((l) => l.sku === r?.sku), "This item is not in the order.");
			posInt(r.qty, "Quantity");
			by[r.sku] = (by[r.sku] || 0) + r.qty;
			if (s.lots.some((l) => l.sku === r.sku)) {
				const l = s.lots.find((x) => x.sku === r.sku && x.lot === r.lot);
				need(l, "Choose the lot of the tiles.");
				const m = rows.filter((x) => x.sku === r.sku && x.lot === r.lot).reduce((n, x) => n + x.qty, 0);
				need(l.qty - picked(s, r.sku, l.lot) >= m, `Lot ${l.lot} has only ${num(l.qty - picked(s, r.sku, l.lot))}.`);
				(lots[r.sku] ||= new Set(s.trips.filter((t) => t.order === o.id).flatMap((t) => t.lines.filter((x) => x.sku === r.sku && x.lot).map((x) => x.lot)))).add(l.lot);
			}
		}
		for (const [k, n] of Object.entries(by)) {
			need(n <= owed(s, o, k), `Only ${num(owed(s, o, k))} of ${sku(s, k).name} are still open.`);
			need(sku(s, k).stock.wh - picked(s, k) >= n, `The warehouse has only ${num(sku(s, k).stock.wh - picked(s, k))} of ${sku(s, k).name}.`);
		}
		const mix = Object.values(lots).some((x) => x.size > 1);
		need(!mix || a.mix === true, "Two lots can differ in colour. Ask the customer first.");
		const k = id(s, "DN");
		s.trips.unshift({
			id: k,
			order: o.id,
			at: s.now,
			status: "picked",
			mix: mix || void 0,
			lines: rows.map((r) => ({
				sku: r.sku,
				qty: r.qty,
				lot: s.lots.some((l) => l.sku === r.sku) ? r.lot : void 0
			}))
		});
		log(s, who, `Picked the goods, delivery note ${k}`, o.id);
	},
	tripSend(s, who, a) {
		only(who, "dispatch");
		const t = s.trips.find((x) => x.id === a.id);
		need(t?.status === "picked", "This delivery has already left.");
		need(a.checked === true, "Count the goods at the gate first.");
		const o = s.orders.find((x) => x.id === t.order), car = TRUCKS.find((x) => x.id === a.truck);
		need(car || a.truck === "Customer car", "Choose a truck.");
		if (car) {
			need(!onRoad(s, car.id), `${car.id} is still on the road.`);
			need(kgOf(s, t.lines) <= car.kg, `${car.id} carries at most ${num(car.kg)} kg.`);
		}
		t.driver = words(a.driver, 3, car ? "Write the name of the driver." : "Write the plate number of the car.");
		for (const l of t.lines) shelf(s, who, l.sku, -l.qty, t.id, `To ${o.customer}`, l.lot);
		t.truck = a.truck;
		t.status = "road";
		t.sentAt = s.now;
		log(s, who, `${a.truck} left with ${t.id}`, o.id);
	},
	tripDone(s, who, a) {
		only(who, "dispatch");
		const t = s.trips.find((x) => x.id === a.id);
		need(t?.status === "road", "This delivery is not on the road.");
		const o = s.orders.find((x) => x.id === t.order);
		need(Array.isArray(a.broken) && a.broken.length === t.lines.length, "Check the broken count.");
		const receiver = words(a.receiver, 3, "Write who received the goods."), slip = words(a.slip, 3, "Write the number of the signed slip.").toUpperCase();
		need(!s.trips.some((x) => x.slip === slip), "This number was already used.");
		t.lines.forEach((l, i) => {
			const b = a.broken[i];
			need(Number.isInteger(b) && b >= 0 && b <= l.qty, "Check the broken count.");
			l.broken = b;
			l.got = l.qty - b;
		});
		const v = goods(s), lost = t.lines.reduce((n, l) => n + l.broken * sku(s, l.sku).cost, 0);
		for (const l of t.lines) o.lines.find((x) => x.sku === l.sku).got += l.got;
		Object.assign(t, {
			status: "done",
			gotAt: s.now,
			receiver,
			slip
		});
		const down = v - goods(s), full = o.lines.every((l) => l.got === l.qty), rest = o.total - o.billed;
		const pay = full ? rest : Math.min(rest, sum(t.lines.map((l) => ({
			sku: l.sku,
			qty: l.got,
			price: o.lines.find((x) => x.sku === l.sku).price
		})), o.disc).total);
		post$1(s, "trading", t.id, `Goods delivered to ${o.customer}`, [
			[5010, lost],
			[5e3, down - lost],
			[1200, -down]
		]);
		if (pay > 0) {
			const w = splitVat(pay), c = s.customers.find((x) => x.name === o.customer);
			post$1(s, "trading", t.id, `Sale to ${o.customer}`, [
				[o.pay === "Credit" ? 1100 : 2220, pay],
				[4e3, -w.net],
				[2100, -w.vat]
			]);
			if (o.pay === "Credit") c.balance += pay;
			o.billed += pay;
			invoice(s, "trading", "invoice", o.customer, `Order ${o.id}, delivery ${t.id}`, pay, w.vat, t.id);
		}
		if (full) o.status = "done";
		const n = t.lines.reduce((x, l) => x + l.broken, 0);
		log(s, who, `Delivered ${t.id}${n ? `, ${n} broken` : ""}`, o.id);
	},
	countAsk(s, who, a) {
		only(who, "stock");
		const R = a.rows;
		need(Array.isArray(R) && R.length > 0 && R.length <= 10 && new Set(R).size === R.length, "Choose between 1 and 10 items.");
		for (const k of R) {
			need(s.skus.some((x) => x.id === k), "Choose an item.");
			need(!s.counts.some((c) => c.status !== "closed" && c.rows.some((r) => r.sku === k)), `${sku(s, k).name} is already being counted.`);
		}
		const k = id(s, "CT");
		s.counts.unshift({
			id: k,
			at: s.now,
			rows: R.map((x) => ({ sku: x })),
			status: "asked"
		});
		log(s, who, `Asked for count ${k}`, k);
	},
	countDo(s, who, a) {
		only(who, "store");
		const c = s.counts.find((x) => x.id === a.id);
		need(c?.status === "asked", "This count is finished.");
		need(Array.isArray(a.rows) && a.rows.length === c.rows.length && a.rows.every((n) => Number.isInteger(n) && n >= 0), "Write a number for every item.");
		c.rows.forEach((r, i) => {
			r.sys = sku(s, r.sku).stock.wh;
			r.got = a.rows[i];
			s.counted[r.sku] = s.now;
		});
		c.status = "counted";
		c.done = s.now;
		log(s, who, `Counted ${c.id}`, c.id);
	},
	countOk(s, who, a) {
		only(who, "stock");
		const c = s.counts.find((x) => x.id === a.id);
		need(c?.status === "counted", "This count is not ready.");
		const off = c.rows.filter((r) => r.got !== r.sys);
		if (off.length) c.note = words(a.note, 4, "Write the reason for the difference.");
		for (const r of off) {
			const k = sku(s, r.sku), d = r.got - r.sys, v = Math.abs(d) * k.cost;
			if (v > 2e4) {
				raise(s, who, "stock_adjust", "trading", `Count difference, ${k.name}`, c.note, v, {
					sku: r.sku,
					loc: "wh",
					qty: d
				}, [[k.name, `${d < 0 ? "minus" : "plus"} ${num(Math.abs(d))} ${k.unit}`], ["Location", "Main warehouse"]]);
				continue;
			}
			const g = goods(s);
			shelf(s, who, r.sku, d, c.id, "Count difference");
			const lost = g - goods(s);
			post$1(s, "trading", c.id, `Count difference, ${k.name}`, [[5010, lost], [1200, -lost]]);
		}
		c.status = "closed";
		log(s, who, `Closed count ${c.id}`, c.id);
	},
	lotSet(s, who, a) {
		only(who, "stock", "store");
		const l = s.lots.find((x) => x.lot === a.lot);
		need(l, "Not found.");
		l.shade = words(a.shade, 1, "Write the colour mark from the box.").toUpperCase();
		l.cal = words(a.cal, 1, "Write the size mark from the box.").toUpperCase();
		l.bin = words(a.bin, 1, "Write the place in the warehouse.").toUpperCase();
		log(s, who, `Wrote the marks of lot ${l.lot}`, l.lot);
	},
	reorder(s, who, a) {
		only(who, "stock");
		const k = s.skus.find((x) => x.id === a.sku);
		need(k, "Choose an item.");
		posInt(a.qty, "Quantity");
		const title = `Order ${k.name}`;
		need(!s.tasks.some((t) => t.from === who && t.title === title && t.status !== "closed"), "The Import Officer already has this one.");
		const n = id(s, "IN");
		s.tasks.unshift({
			id: n,
			from: who,
			to: "importer",
			title,
			text: `${num(a.qty)} ${k.unit}`,
			due: s.now + 3 * DAY,
			at: s.now,
			status: "sent"
		});
		log(s, who, `Asked the Import Officer to order ${k.name}`, n);
	},
	round(s, who, a) {
		only(who, "attendant");
		need(!s.rounds[0] || s.now - s.rounds[0].at > 12e5, "The last round was less than 20 minutes ago.");
		need(Number.isInteger(a.sauna) && a.sauna >= 10 && a.sauna <= 120, "Read the sauna temperature again.");
		need(Number.isInteger(a.steam) && a.steam >= 10 && a.steam <= 70, "Read the steam room temperature again.");
		need(Array.isArray(a.ok) && a.ok.every((x) => ROUND_OK.includes(x)), "Unknown point.");
		const k = id(s, "RD");
		s.rounds.unshift({
			id: k,
			at: s.now,
			sauna: a.sauna,
			steam: a.steam,
			ok: [...new Set(a.ok)]
		});
		log(s, who, "Finished a round", k);
	},
	faultNew(s, who, a) {
		only(who, "attendant", "trainer", "reception", "therapist", "bath", "sup_fitness");
		const what = words(a.what, 4, "Write what is wrong."), place = words(a.place, 3, "Write where it is."), k = id(s, "FT");
		s.faults.unshift({
			id: k,
			at: s.now,
			what,
			place,
			by: who
		});
		log(s, who, `Reported: ${what}`, k);
	},
	faultFix(s, who, a) {
		only(who, "sup_fitness");
		const f = s.faults.find((x) => x.id === a.id);
		need(f && !f.fixed, "This one is already solved.");
		f.how = words(a.how, 4, "Write how it was solved.");
		f.fixed = s.now;
		log(s, who, `Solved: ${f.what}`, f.id);
	},
	towels(s, who, a) {
		only(who, "attendant");
		posInt(a.qty, "Quantity");
		need(a.qty <= 300, "That is too much.");
		const x = s.supplies.find((v) => v.id === "towel");
		x.left += a.qty;
		log(s, who, `Added ${num(a.qty)} clean towels`, x.id);
	},
	assetNew(s, who, a) {
		const p = s.papers.find((x) => x.id === a.bill);
		books(who, p?.div);
		need(p.acc === "1500" && unlabelled(s).includes(p), "This bill already has its labels.");
		need(ready(p), "This large bill is not agreed yet.");
		const n = a.pieces ?? 1, name = words(a.name, 3, "Write what it is."), place = words(a.place, 3, "Write where it stands."), keeper = words(a.keeper, 3, "Write who looks after it.");
		need(Number.isInteger(n) && n > 0 && n <= 40, "Between 1 and 40 pieces.");
		need(typeof a.kind === "string" && Object.keys(KINDS).includes(a.kind), "Choose the kind.");
		need(Number.isInteger(a.life) && a.life >= 12 && a.life <= 480, "It stays between 1 and 40 years.");
		const one = Math.floor(p.net / n);
		let first = "";
		for (let i = 0; i < n; i++) {
			const k = id(s, "FA");
			first ||= k;
			s.assets.push({
				id: k,
				div: p.div,
				name: n > 1 ? `${name}, number ${i + 1}` : name,
				kind: a.kind,
				place,
				keeper,
				bought: p.at,
				cost: i ? one : p.net - one * (n - 1),
				life: a.life,
				worn: 0,
				status: "use",
				seen: s.now,
				seenBy: who,
				bill: p.id
			});
		}
		log(s, who, `Gave ${n} ${n === 1 ? "label" : "labels"} for ${name}`, first);
	},
	depRun(s, who, a) {
		books(who, a.div);
		const d = a.div, month = s.day.slice(0, 7);
		need(!ranFor(s, d), "The wear of this month is already written.");
		const L = ofDiv(s, d), total = L.reduce((n, x) => n + wearNow(x, s.now), 0);
		need(total > 0, "Nothing loses value this month.");
		for (const x of L) x.worn += wearNow(x, s.now);
		s.deps.unshift({
			div: d,
			month,
			amount: total,
			at: s.now,
			by: who
		});
		const k = id(s, "WE");
		post$1(s, d, k, `Wear of equipment, ${month}`, [[5300, total], [1510, -total]]);
		log(s, who, `Wrote the wear of ${month}, ${birr(total)}`, k);
	},
	assetSet(s, who, a) {
		const x = s.assets.find((v) => v.id === a.id);
		need(x && gear(who, x.div), "Only the people who keep the books of this company can do this.");
		need(x.status === "use" || x.status === "repair", "This one is leaving or already gone.");
		need(["use", "repair"].includes(a.status), "Choose the state.");
		const place = words(a.place, 3, "Write where it stands."), keeper = words(a.keeper, 3, "Write who looks after it."), note = a.status === "repair" ? words(a.note, 4, "Write what is broken.") : String(a.note || "").trim().slice(0, 120), was = x.place;
		Object.assign(x, {
			place,
			keeper,
			status: a.status,
			note: note || void 0
		});
		log(s, who, place !== was ? `Moved ${x.name} from ${was} to ${place}` : `Changed the card of ${x.name}`, x.id);
	},
	assetSeen(s, who, a) {
		const x = s.assets.find((v) => v.id === a.id);
		need(x && gear(who, x.div), "Only the people who keep the books of this company can do this.");
		need(here(x), "This one already left the company.");
		x.seen = s.now;
		x.seenBy = who;
		log(s, who, `Saw ${x.name} at ${x.place}`, x.id);
	},
	assetOut(s, who, a) {
		const x = s.assets.find((v) => v.id === a.id);
		need(x && (who === FIN[x.div] || who === "acct_" + x.div), "Only the accountant or finance head of this company can do this.");
		need(x.status === "use" || x.status === "repair", "This one is leaving or already gone.");
		const sold = a.how === "sold";
		need(sold || a.how === "gone", "Choose how it leaves.");
		const price = sold ? a.price : 0, to = sold ? words(a.to, 3, "Write who buys it.") : "", why = words(a.why, 5, "Write why it leaves.");
		if (sold) {
			posInt(price, "The price");
			need(price <= 5e8, "That amount is too large.");
		}
		x.status = "asked";
		raise(s, who, "asset_out", x.div, sold ? `Sell ${x.name}` : `Take ${x.name} off the list`, why, Math.max(price, worth(x)), {
			asset: x.id,
			price,
			to
		}, [
			["Equipment", `${x.id}, ${x.name}`],
			["Paid when it was bought", birr(x.cost)],
			["Worth in the books", birr(worth(x))],
			...sold ? [
				["Buyer", to],
				["Price before VAT", birr(price)],
				[price >= worth(x) ? "Gain" : "Loss", birr(Math.abs(price - worth(x)))]
			] : [["Loss", birr(worth(x))]]
		]);
	},
	leaveAsk(s, who, a) {
		const p = a.who ? person(s, a.who) : meIn(s, who);
		need(p, "Choose a person.");
		need(p.role === who || who === "hr", "You can ask only for yourself.");
		const K = typeof a.kind === "string" && Object.keys(KINDS$1).includes(a.kind) ? KINDS$1[a.kind] : void 0;
		if (!K) throw new RuleError("Choose the kind of leave.");
		need(okDay(a.from) && okDay(a.to) && a.from <= a.to, "The last day comes after the first day.");
		const early = a.kind === "sick" ? -30 : who === "hr" ? -30 : 0;
		need(a.from >= next(s.day, early), a.kind === "sick" ? "Sick days can be written up to 30 days back." : "Choose a day from today on.");
		need(a.from <= next(s.day, 365) && a.to <= next(a.from, 200), "That is too far away.");
		const n = count(a.kind, a.from, a.to);
		need(n > 0, "These days are free anyway.");
		if (K.max) need(n <= K.max, `${K.name}: at most ${K.max} days ${K.per}.`);
		const hit = s.leaves.find((l) => l.who === p.id && live(l) && l.from <= a.to && l.to >= a.from);
		need(!hit, `These days cross ${hit?.id}, which is already written.`);
		if (a.kind === "annual") {
			const b = balance(s, p);
			need(b.all > 0, "Annual leave begins after one year of work.");
			need(n <= b.left, `Only ${Math.max(0, b.left)} days of annual leave are left.`);
		}
		if (a.kind === "sick") need(sickUsed(s, p.id, a.to) + n <= K.max, "More than 180 sick days in 12 months. Speak with HR.");
		const note = String(a.note || "").trim().slice(0, 120);
		need(!["family", "unpaid"].includes(a.kind) || note.length > 3, "Write a short reason.");
		const l = {
			id: id(s, "LV"),
			who: p.id,
			kind: a.kind,
			from: a.from,
			to: a.to,
			days: n,
			note,
			at: s.now,
			by: who,
			status: "waiting"
		};
		s.leaves.unshift(l);
		if (!decider(p)) Object.assign(l, {
			status: "yes",
			done: s.now,
			doneBy: who
		});
		log(s, who, `Asked for ${n} ${n === 1 ? "day" : "days"} off${p.role === who ? "" : ` for ${p.name}`}`, l.id);
	},
	leaveSay(s, who, a) {
		const l = s.leaves.find((x) => x.id === a.id);
		need(l, "Not found.");
		need(l.status === "waiting", "This was already answered.");
		need(maySay(s, l, who), "This does not wait for you.");
		const p = person(s, l.who), answer = a.yes ? String(a.note || "").trim().slice(0, 120) : words(a.note, 4, "Write why, so the person can plan again.");
		Object.assign(l, {
			status: a.yes ? "yes" : "no",
			done: s.now,
			doneBy: who,
			answer: answer || void 0
		});
		log(s, who, `${a.yes ? "Agreed to" : "Said no to"} the days off of ${p.name}`, l.id);
	},
	leaveBack(s, who, a) {
		const l = s.leaves.find((x) => x.id === a.id);
		need(l, "Not found.");
		need(person(s, l.who)?.role === who || who === "hr", "Only the person or HR can take this back.");
		need(l.status === "waiting" || l.status === "yes" && l.from > s.day, "These days already began.");
		l.status = "gone";
		log(s, who, `Took back ${l.id}`, l.id);
	},
	fileAdd(s, who, a) {
		need(typeof a.ref === "string" && mayFile(s, who, a.ref), "You cannot add a file here.");
		const name = String(a.name || "").replace(/[\\/<>:"|?*\u0000-\u001f]/g, " ").trim().slice(0, 80);
		need(name, "The file needs a name.");
		need(Object.keys(TYPES).includes(a.type), "Only photos and PDF files.");
		need(Number.isInteger(a.size) && a.size > 0 && a.size <= 64e4, `This file is too large. At most ${Math.round(MAX / 1e3)} KB.`);
		need(/^[0-9a-f]{32}$/.test(a.key) && !s.files.some((f) => f.key === a.key), "Try again.");
		need(filesOf(s, a.ref).length < 12, `At most 12 files on one paper.`);
		need(s.files.length < 120, "The demonstration keeps no more files. Remove old ones first.");
		s.files.unshift({
			id: id(s, "FL"),
			key: a.key,
			ref: a.ref,
			name,
			type: a.type,
			size: a.size,
			at: s.now,
			by: who
		});
		log(s, who, `Added a file to ${a.ref}`, a.ref);
	},
	fileDel(s, who, a) {
		const f = s.files.find((x) => x.id === a.id);
		need(f, "Not found.");
		need(f.by === who, "Only the person who added it can remove it.");
		need(!settled(s, f.ref), "Somebody already agreed. The files stay with the paper.");
		s.files = s.files.filter((x) => x !== f);
		log(s, who, `Removed a file from ${f.ref}`, f.ref);
	},
	eanSet(s, who, a) {
		only(who, "stock", "store");
		const k = s.skus.find((x) => x.id === a.sku);
		need(k, "Choose an item.");
		const e = String(a.ean || "").trim(), v = /^\d{12}$/.test(e) ? "0" + e : e;
		if (!v) {
			k.ean = void 0;
			log(s, who, `Removed the box code of ${k.name}`, k.id);
			return;
		}
		need(isEan(v), "These numbers are not a complete box code. Scan it again.");
		const o = s.skus.find((x) => x.ean === v && x !== k);
		need(!o, `This code already belongs to ${o?.name}.`);
		k.ean = v;
		log(s, who, `Learned the box code of ${k.name}`, k.id);
	}
};
function tick(s, now) {
	s.now = Math.max(now, s.now);
	roll(s, dayKey(s.now));
	for (const u of s.units) if (u.status === "held" && u.until && u.until < s.now && !s.receipts.some((r) => r.unit === u.id && r.status === "sent")) Object.assign(u, {
		status: "available",
		buyer: void 0,
		source: void 0,
		until: void 0,
		disc: 0
	});
	return s;
}
function act(prev, who, a, now = Date.now()) {
	const s = tick(JSON.parse(JSON.stringify(prev)), now);
	const h = Object.prototype.hasOwnProperty.call(H, a.t) ? H[a.t] : void 0;
	if (!h) throw new RuleError("Unknown action.");
	need(!doorShut(s, who, a.t), "Your access to this work was taken away. Ask the head of your company.");
	h(s, who, a);
	return s;
}
// src/seed-days.ts
var PAST = "opening";
var rnd = (seed) => () => {
	seed = seed * 16807 % 0x7fffffff;
	return seed / 0x7fffffff;
};
var start = (t0, back) => {
	const d = new Date(t0);
	return new Date(d.getFullYear(), d.getMonth() - back, 1).getTime();
};
function spread(total, days, r, sunday) {
	const w = days.map((t) => new Date(t).getDay() === 0 ? sunday : .7 + r() * .6), all = w.reduce((a, b) => a + b, 0) || 1, out = w.map((x) => Math.round(total * x / all));
	out[w.findIndex((x) => x > 0)] += total - out.reduce((a, b) => a + b, 0);
	return out;
}
var write = (s, at, f) => {
	const now = s.now, seq = s.seq;
	s.now = at;
	f();
	s.now = now;
	s.seq = seq;
	s.journal[0].id = "JE " + (100 + s.journal.length);
};
function pastDays(s, t0) {
	const r = rnd(1907), m0 = start(t0, 0), list = (a, b) => {
		const o = [];
		for (let t = new Date(a); t.getTime() < b; t.setDate(t.getDate() + 1)) o.push(t.getTime());
		return o;
	};
	const before = list(start(t0, 1), m0), here = list(m0, t0), share = Math.max(.06, (new Date(t0).getDate() - 1) / 30), days = here.some((t) => new Date(t).getDay()) ? here : [t0];
	const put = (total, on, div, dir, text, sunday) => spread(Math.round(total), on, r, sunday).forEach((n, i) => {
		if (!n) return;
		const at = on[i] + (on[i] === t0 ? 6e4 : 18 * HOUR);
		s.money.push({
			at,
			div,
			dir,
			amount: n,
			text,
			ref: PAST
		});
		if (dir === "out" || div === "construction") return;
		const v = splitVat(n), ref = `DS ${dayKey(at).slice(2).replace(/-/g, "")}`;
		write(s, at, () => div === "trading" ? post$1(s, div, ref, "Sales of the day, all showrooms", [
			[1010, n],
			[4e3, -v.net],
			[2100, -v.vat]
		]) : post$1(s, div, ref, "Memberships and spa of the day", [
			[1010, n],
			[4100, -Math.round(v.net * .76)],
			[4110, -(v.net - Math.round(v.net * .76))],
			[2100, -v.vat]
		]));
	});
	const month = (div) => s.history[div][s.history[div].length - 1];
	put(month("trading"), before, "trading", "in", "Showroom and credit receipts", 0);
	put(month("fitness"), before, "fitness", "in", "Memberships and spa", .6);
	for (const [div, n] of [
		["trading", 61e6],
		["construction", 66e6],
		["fitness", 19e5]
	]) put(n, before, div, "out", "Payments", 0);
	put(77e6 * share, days, "trading", "in", "Showroom and credit receipts", days[0] === t0 ? 1 : 0);
	put(28e5 * share, days, "fitness", "in", "Memberships and spa", .6);
	for (const [div, n] of [
		["trading", 54e6],
		["construction", 71e6],
		["fitness", 17e5]
	]) put(n * share, days, div, "out", "Payments", days[0] === t0 ? 1 : 0);
}
function oldPapers(s, t0) {
	s.firms = {
		trading: "0000000001",
		construction: "0000000002",
		fitness: "0000000003"
	};
	s.certs.forEach((c) => {
		s.firms[c.contractor] ??= "00000007" + (11 + Object.keys(s.firms).length);
	});
	const m1 = start(t0, 1), at = (d, h = 15) => m1 + (d - 1) * DAY + h * HOUR, now = new Date(t0).getDate();
	const customs = (when, ref, vat) => write(s, when, () => post$1(s, "trading", ref, `Customs, shipment ${ref}`, [[1600, vat], [1010, -vat]]));
	customs(at(12, 11), "SH 2605", 6914e3);
	if (now > 9) customs(start(t0, 0) + 7 * DAY + 11 * HOUR, "SH 2606", 527e4);
	for (const x of s.sales) if (x.status === "done") write(s, x.at, () => post$1(s, "trading", x.id, `Sale to ${x.customer}`, [
		[x.method === "Credit" ? 1100 : x.method === "Cash" ? 1e3 : 1010, x.total],
		[4e3, -x.net],
		[2100, -(x.total - x.net)]
	]));
	const P = [
		[
			"trading",
			"service",
			"0372",
			"Sample Security",
			"Guards, the month before",
			54e3,
			"5200",
			5,
			true
		],
		[
			"trading",
			"service",
			"0402",
			"Sample Transport",
			"Trucks to the showrooms",
			86e3,
			"5210",
			18,
			true
		],
		[
			"trading",
			"goods",
			"5388",
			"Sample Print House",
			"Price lists",
			31500,
			"5230",
			21,
			true
		],
		[
			"construction",
			"goods",
			"3107",
			"Sample Cement Supplier",
			"Cement, 1,200 bags",
			138e4,
			"5200",
			9,
			true
		],
		[
			"construction",
			"service",
			"0061",
			"Sample Crane Service",
			"Crane, monthly check",
			42e3,
			"5220",
			16,
			true
		],
		[
			"construction",
			"service",
			"0019",
			"Sample Watchman",
			"Night guard of the yard",
			12e3,
			"5200",
			24,
			false
		],
		[
			"fitness",
			"service",
			"1098",
			"Sample Laundry",
			"Towels, four weeks",
			25200,
			"5220",
			14,
			true
		],
		[
			"fitness",
			"goods",
			"8671",
			"Sample Sport House",
			"Mats and small weights",
			64e3,
			"5200",
			20,
			true
		]
	];
	const no = {
		"Sample Transport": "611",
		"Sample Print House": "615",
		"Sample Security": "617",
		"Sample Sport House": "620",
		"Sample Crane Service": "613"
	};
	P.forEach(([div, kind, doc, party, what, net, acc, d, tin], i) => {
		const vat = tin ? Math.round(net * .15) : 0, wht = withheld(kind, net, tin), id = "BI " + (181 + i), pay = net + vat - wht;
		s.papers.push({
			id,
			batch: "BT 17" + i,
			div,
			kind,
			doc,
			party,
			what,
			tin,
			tno: tin ? "0000000" + (no[party] || 640 + i) : void 0,
			acc,
			net,
			vat,
			wht,
			at: at(d),
			due: at(d) + 14 * DAY,
			by: BOOK[div],
			status: "paid"
		});
		write(s, at(d), () => post$1(s, div, id, `${what}, ${party}`, [
			[acc, net],
			[1600, vat],
			[2120, -wht],
			[1010, -pay]
		]));
	});
	const run = s.payruns[0], sent = now > 9;
	for (const div of [
		"trading",
		"construction",
		"fitness"
	]) {
		const t = paySum(run.rows.filter((r) => r.div === div));
		write(s, run.at, () => post$1(s, div, run.id, `Salaries ${run.month}`, [
			[5100, t.gross + t.employer],
			[2110, -(t.tax + t.pension + t.employer)],
			[1010, -t.net]
		]));
		if (!sent) continue;
		const r = report(s, "pension", div, run.month), n = [
			"trading",
			"construction",
			"fitness"
		].indexOf(div), day = start(t0, 0) + 6 * DAY, tx = `TX ${501 + n}`;
		write(s, day + 11 * HOUR, () => post$1(s, div, tx, `Pension report ${run.month}`, [[2110, r.due], [1010, -r.due]]));
		s.filings.push({
			id: `RP ${501 + n}`,
			kind: "pension",
			div,
			month: run.month,
			due: r.due,
			mark: markOf(r),
			by: "hr",
			at: day + 9 * HOUR,
			ok: {
				by: "finance",
				at: day + 10 * HOUR
			},
			sent: {
				by: "finance",
				at: day + 11 * HOUR,
				ref: `SAMPLE ${4401 + n}`,
				tx
			}
		});
	}
}
function pastSteps(s, t0) {
	const add = (at, who, text, ref) => {
		if (at && who && at <= s.now && at >= start(t0, 1) && !s.log.some((x) => x.ref === ref && x.text === text)) s.log.push({
			at,
			role: who,
			text,
			ref
		});
	};
	for (const p of s.papers) {
		if (p.batch !== "Attendance") add(p.at, p.by, `Typed 1 papers, Br ${(p.net + p.vat).toLocaleString("en-US")}`, p.id);
		if (["posted", "paid"].includes(p.status)) add(Math.min(p.at + 2 * HOUR, s.now), ACCT[p.div], `Checked paper ${p.id} into the books`, p.id);
		if (p.status === "paid") add(p.at + 3 * DAY, FIN[p.div], `Paid ${p.id}, Br ${(p.net + p.vat - p.wht).toLocaleString("en-US")}`, p.id);
	}
	for (const o of s.orders) add(o.at, o.by, `Sent request ${o.id} to the warehouse`, o.id);
	for (const t of s.trips) {
		add(t.at, "store", `Picked the goods, delivery note ${t.id}`, t.order);
		add(t.sentAt, "dispatch", `${t.truck} left with ${t.id}`, t.order);
		add(t.gotAt, "dispatch", `Signed slip of ${t.id} is back`, t.id);
	}
	for (const r of s.reports) add(r.at, "engineer", `Sent daily report ${r.id}`, r.id);
	for (const c of s.closes) add((/* @__PURE__ */ new Date(c.day + "T18:30")).getTime(), c.by, `Closed ${TILLS[c.loc].name} cash at Br ${c.counted.toLocaleString("en-US")}`, "Cash");
	for (const c of s.counts) add(c.done, "store", `Counted ${c.id}`, c.id);
	for (const a of s.assets) add(a.seen, a.seenBy, `Saw ${a.name} at ${a.place}`, a.id);
	for (const l of s.leaves) if (l.done) add(l.done, l.doneBy, `${l.status === "yes" ? "Agreed to" : "Said no to"} the days off of ${s.people.find((p) => p.id === l.who)?.name}`, l.id);
	for (const f of s.filings) {
		add(f.at, f.by, `Prepared ${f.id}, Pension report`, f.id);
		add(f.ok?.at, f.ok?.by, `Agreed to ${f.id}, Pension report`, f.id);
		add(f.sent?.at, f.sent?.by, `Sent ${f.id}, Pension report`, f.id);
	}
	s.log = s.log.filter((x) => role(x.role)).sort((a, b) => b.at - a.at);
}
// src/seed.ts
function rng(seed) {
	return () => {
		seed |= 0;
		seed = seed + 0x6d2b79f5 | 0;
		let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
		t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
		return ((t ^ t >>> 14) >>> 0) / 4294967296;
	};
}
var FIRST = [
	"Abel",
	"Almaz",
	"Amanuel",
	"Aster",
	"Bereket",
	"Biruk",
	"Birtukan",
	"Daniel",
	"Eden",
	"Elias",
	"Eyerusalem",
	"Fikru",
	"Genet",
	"Getachew",
	"Haben",
	"Helen",
	"Kaleb",
	"Lensa",
	"Lidya",
	"Mahlet",
	"Mekdes",
	"Mikias",
	"Nahom",
	"Natnael",
	"Robel",
	"Ruth",
	"Saba",
	"Samrawit",
	"Sara",
	"Solomon",
	"Surafel",
	"Tewodros",
	"Tsion",
	"Wubit",
	"Yared",
	"Yohannes",
	"Zewdu"
];
var LAST = [
	"Abebe",
	"Alemu",
	"Assefa",
	"Ayele",
	"Bekele",
	"Demissie",
	"Desta",
	"Fikadu",
	"Gebre",
	"Girma",
	"Haile",
	"Kebede",
	"Lemma",
	"Mengistu",
	"Mulugeta",
	"Negash",
	"Regassa",
	"Tadesse",
	"Tefera",
	"Tesfaye",
	"Tolossa",
	"Worku",
	"Yilma",
	"Zeleke"
];
var SKU = [
	[
		"PPR20",
		"PPR pipe 20 mm PN20, 4 m",
		"Pipes",
		"bar",
		420,
		.0016,
		800,
		[
			2650,
			140,
			120,
			160,
			210,
			90
		]
	],
	[
		"PPR25",
		"PPR pipe 25 mm PN20, 4 m",
		"Pipes",
		"bar",
		640,
		.0025,
		1e3,
		[
			640,
			95,
			80,
			110,
			130,
			60
		]
	],
	[
		"PPR32",
		"PPR pipe 32 mm PN20, 4 m",
		"Pipes",
		"bar",
		1050,
		.0041,
		400,
		[
			980,
			60,
			45,
			50,
			70,
			40
		]
	],
	[
		"UPVC50",
		"UPVC waste pipe 50 mm, 6 m",
		"Pipes",
		"bar",
		1150,
		.007,
		300,
		[
			1240,
			40,
			35,
			42,
			55,
			38
		]
	],
	[
		"UPVC110",
		"UPVC waste pipe 110 mm, 6 m",
		"Pipes",
		"bar",
		2850,
		.024,
		300,
		[
			410,
			38,
			30,
			36,
			44,
			26
		]
	],
	[
		"HDPE63",
		"HDPE pipe 63 mm PN10",
		"Pipes",
		"metre",
		390,
		.004,
		800,
		[
			2200,
			100,
			0,
			200,
			300,
			250
		]
	],
	[
		"ELB25",
		"PPR elbow 25 mm",
		"Fittings",
		"piece",
		48,
		6e-5,
		3e3,
		[
			11800,
			640,
			520,
			700,
			980,
			430
		]
	],
	[
		"TEE25",
		"PPR tee 25 mm",
		"Fittings",
		"piece",
		62,
		8e-5,
		2500,
		[
			8900,
			520,
			410,
			560,
			740,
			380
		]
	],
	[
		"WC01",
		"Toilet, close coupled set",
		"Sanitary ware",
		"set",
		24500,
		.28,
		60,
		[
			148,
			9,
			7,
			8,
			6,
			4
		]
	],
	[
		"BAS01",
		"Wash basin with pedestal",
		"Sanitary ware",
		"set",
		11800,
		.16,
		60,
		[
			172,
			11,
			8,
			9,
			7,
			5
		]
	],
	[
		"BTH01",
		"Bathtub 170 cm, acrylic",
		"Sanitary ware",
		"piece",
		46e3,
		.72,
		12,
		[
			9,
			2,
			2,
			1,
			0,
			0
		]
	],
	[
		"SUI01",
		"Bathroom suite, five pieces",
		"Sanitary ware",
		"suite",
		68e3,
		.62,
		15,
		[
			31,
			3,
			2,
			2,
			1,
			1
		]
	],
	[
		"MIX01",
		"Basin mixer, chrome",
		"Taps and showers",
		"piece",
		6900,
		.006,
		80,
		[
			264,
			22,
			18,
			20,
			16,
			9
		]
	],
	[
		"SHW01",
		"Shower set with rail",
		"Taps and showers",
		"set",
		14200,
		.03,
		40,
		[
			96,
			8,
			7,
			6,
			5,
			3
		]
	],
	[
		"TIL60",
		"Floor tile 60 x 60 cm",
		"Tiles",
		"m²",
		1850,
		.011,
		1500,
		[
			4860,
			180,
			140,
			210,
			160,
			130
		]
	],
	[
		"TIL30",
		"Wall tile 30 x 60 cm",
		"Tiles",
		"m²",
		1580,
		.0105,
		1500,
		[
			3920,
			160,
			120,
			180,
			150,
			110
		]
	],
	[
		"WPR20",
		"Waterproofing, 20 kg bucket",
		"Waterproofing",
		"bucket",
		5400,
		.022,
		100,
		[
			310,
			24,
			18,
			22,
			30,
			16
		]
	]
];
var SHARE = {
	PPR20: .76,
	PPR25: .77,
	PPR32: .75,
	UPVC50: .73,
	UPVC110: .79,
	HDPE63: .76,
	ELB25: .63,
	TEE25: .63,
	WC01: .72,
	BAS01: .71,
	BTH01: .75,
	SUI01: .73,
	MIX01: .64,
	SHW01: .66,
	TIL30: .75,
	WPR20: .69
};
function seed(at = Date.now()) {
	const day = dayKey(at), d0 = new Date(at);
	d0.setHours(0, 0, 0, 0);
	const t0 = d0.getTime(), r = rng(2607), pick = (a) => a[Math.floor(r() * a.length)];
	const ago = (d, h = 10) => t0 - d * DAY + h * HOUR;
	const hourNow = (at - t0) / HOUR, openNow = hourNow > 8.7;
	const today = (f) => t0 + (8.5 + (Math.min(18, hourNow) - 8.5) * f) * HOUR;
	const skus = SKU.map(([id, name, cat, unit, price, vol, min, st]) => {
		const duty = cat === "Sanitary ware" ? .35 : .25, cost = Math.round(price * (SHARE[id] || .74)), tax = duty > .3 ? 1.505 : 1.394;
		return {
			id,
			name,
			cat,
			unit,
			price,
			cost,
			vol,
			min,
			duty,
			usd: +((cost - vol * (14e3 * tax + 12e3)) / (tax * 164)).toFixed(3),
			stock: {
				wh: st[0],
				sr1: st[1],
				sr2: st[2],
				sr3: st[3],
				sr4: st[4],
				sr5: st[5]
			}
		};
	});
	const boq = [
		[
			"01",
			"Excavation and shoring",
			"m³",
			62e3,
			950,
			100,
			1.02,
			0
		],
		[
			"02",
			"Concrete",
			"m³",
			27e3,
			16500,
			68,
			1.01,
			94e5
		],
		[
			"03",
			"Reinforcement steel",
			"kg",
			405e4,
			165,
			69,
			1.08,
			148e5
		],
		[
			"04",
			"Formwork",
			"m²",
			165e3,
			1250,
			66,
			1.03,
			19e5
		],
		[
			"05",
			"Block walls",
			"m²",
			78e3,
			1450,
			27,
			.98,
			21e5
		],
		[
			"06",
			"Plaster and paint",
			"m²",
			19e4,
			780,
			8,
			1,
			0
		],
		[
			"07",
			"Water and waste pipes",
			"m",
			64e3,
			780,
			22,
			.97,
			0
		],
		[
			"08",
			"Sanitary ware",
			"set",
			1150,
			48e3,
			0,
			1,
			0
		],
		[
			"09",
			"Floor and wall tiles",
			"m²",
			92e3,
			1650,
			4,
			1,
			0
		],
		[
			"10",
			"Aluminium and glass",
			"m²",
			21e3,
			11500,
			6,
			1.01,
			22e6
		],
		[
			"11",
			"Electrical work",
			"floor",
			32,
			52e5,
			18,
			1.01,
			37e5
		],
		[
			"12",
			"Lifts",
			"piece",
			6,
			28e6,
			0,
			1,
			336e5
		]
	].map(([code, name, unit, qty, rate, done, k, committed]) => ({
		code,
		name,
		unit,
		qty,
		rate,
		done,
		committed,
		variation: 0,
		onsite: 0,
		actual: Math.round(qty * rate * done / 100 * k)
	}));
	const units = [];
	for (let f = 11; f <= 27; f++) for (let p = 1; p <= 11; p++) {
		const beds = p <= 4 ? 1 : p <= 8 ? 2 : 3, area = beds === 1 ? 86 : beds === 2 ? 122 : 165;
		units.push({
			id: `${f}${String.fromCharCode(64 + p)}`,
			floor: f,
			pos: p,
			beds,
			area,
			price: Math.round(area * (115e3 + (f - 11) / 16 * 5e3) / 1e4) * 1e4,
			status: "available",
			disc: 0,
			pays: []
		});
	}
	const order = units.map((u, i) => ({
		i,
		k: r() - (u.floor < 18 ? .25 : 0)
	})).filter((x) => ![
		"14C",
		"18E",
		"21J"
	].includes(units[x.i].id)).sort((a, b) => a.k - b.k).map((x) => x.i);
	let ref = 48100;
	order.slice(0, 35).forEach((i, n) => {
		const u = units[i];
		u.status = "contracted";
		u.buyer = `${pick(FIRST)} ${pick(LAST)}`;
		u.source = pick([
			"Showroom visit",
			"Agent",
			"Telegram",
			"Referral"
		]);
		const months = 2 + Math.floor(r() * 9), lateBuyer = n % 7 === 3;
		STAGE_PLAN.slice(0, 3).map((x) => x.pct).forEach((p, j) => {
			if (j === 2 && lateBuyer) return;
			u.pays.push({
				at: ago(Math.max(3, months * 30 - j * 38), 11),
				amount: Math.round(u.price * p / 100),
				method: r() < .7 ? "Bank transfer" : "Bank payment order (CPO)",
				ref: "FT" + ref++
			});
		});
	});
	order.slice(35, 85).forEach((i, n) => {
		const u = units[i];
		u.status = "reserved";
		u.buyer = `${pick(FIRST)} ${pick(LAST)}`;
		u.source = pick([
			"Showroom visit",
			"Agent",
			"Telegram",
			"Referral",
			"Phone"
		]);
		const paid = ago(1 + Math.floor(r() * 27), 12);
		u.pays.push({
			at: openNow && n === 4 ? today(.35) : openNow && n === 9 ? today(.7) : paid,
			amount: Math.round(u.price * .05),
			method: "Bank transfer",
			ref: "FT" + ref++
		});
	});
	const planNames = Object.keys(PLANS), weights = [
		.34,
		.24,
		.14,
		.14,
		.05,
		.05,
		.04
	];
	const members = [];
	for (let i = 0; i < 418; i++) {
		let w = r(), pi = 0;
		while (pi < 6 && w > weights[pi]) {
			w -= weights[pi];
			pi++;
		}
		const plan = planNames[pi], len = PLANS[plan].days;
		const left = r() < .16 ? -Math.ceil(r() * 45) : Math.max(1, Math.ceil(r() * len));
		const end = t0 + left * DAY + 22 * HOUR, start = end - len * DAY;
		const m = {
			id: "M" + (1001 + i),
			name: `${pick(FIRST)} ${pick(LAST)}`,
			phone: "09" + String(1e7 + Math.floor(r() * 89999999)),
			plan,
			start,
			end,
			paid: PLANS[plan].price,
			visits: Math.floor(r() * 18),
			last: left > 0 ? ago(1 + Math.floor(r() * 9), 18) : end - 2 * DAY
		};
		if (left > 0 && start > at - 1728e7 && r() < .8) m.prevEnd = start;
		if (left > 20 && r() < .03) m.frozen = ago(4);
		members.push(m);
	}
	members.unshift({
		id: "M1000",
		name: "Lensa Tolossa",
		phone: "0911200300",
		plan: "Quarterly",
		start: ago(94),
		end: ago(4, 22),
		paid: 12e3,
		visits: 26,
		last: ago(5, 18)
	});
	const at9 = (h) => t0 + h * HOUR;
	const bk = (n, service, therapist, room, h, client) => ({
		id: "SP" + (410 + n),
		service,
		therapist,
		room,
		start: at9(h),
		client,
		status: at9(h) + 54e5 < at ? "done" : at9(h) < at ? "arrived" : "booked"
	});
	const bookings = [
		bk(1, "Relaxing massage", "Senait", "Massage room 1", 9, "Helen Girma"),
		bk(2, "Moroccan bath", "Rediet", "Hammam 1", 9.5, "Saba Desta"),
		bk(3, "Deep tissue massage", "Yordanos", "Massage room 2", 10, "Robel Alemu"),
		bk(4, "Hammam with scrub", "Eden", "Hammam 2", 11, "Tsion Haile"),
		bk(5, "Hot stone massage", "Senait", "Massage room 1", 13, "Mahlet Kebede"),
		bk(6, "Deep tissue massage", "Kalkidan", "Massage room 2", 14, "Daniel Worku"),
		bk(7, "Relaxing massage", "Yordanos", "Massage room 1", 16, "Ruth Assefa"),
		bk(8, "Moroccan bath", "Rediet", "Hammam 1", 17, "Genet Ayele"),
		bk(9, "Relaxing massage", "Senait", "Massage room 2", 18, "Kaleb Negash")
	];
	const classes = [
		{
			id: "C1",
			name: "Morning spin",
			start: at9(6.5),
			mins: 45,
			trainer: "Natnael",
			cap: 18,
			booked: 18,
			names: []
		},
		{
			id: "C2",
			name: "Aerobics",
			start: at9(8),
			mins: 50,
			trainer: "Lidya",
			cap: 24,
			booked: 17,
			names: []
		},
		{
			id: "C3",
			name: "Taekwondo, juniors",
			start: at9(16),
			mins: 60,
			trainer: "Biruk",
			cap: 20,
			booked: 16,
			names: []
		},
		{
			id: "C4",
			name: "Strength basics",
			start: at9(17.5),
			mins: 60,
			trainer: "Natnael",
			cap: 14,
			booked: 13,
			names: []
		},
		{
			id: "C5",
			name: "Evening spin",
			start: at9(18.75),
			mins: 45,
			trainer: "Lidya",
			cap: 18,
			booked: 15,
			names: []
		}
	];
	const s = {
		v: 14,
		firms: {},
		filings: [],
		assets: [],
		deps: [],
		people: [],
		leaves: [],
		files: [],
		control: structuredClone(START),
		day,
		now: at,
		seq: 540,
		reqs: [],
		receipts: [],
		backs: [],
		leads: [
			{
				id: "WEB 531",
				at: ago(1, 20),
				kind: "quote",
				name: "Sample Site Engineer",
				phone: "0911003301",
				note: "For a house of two floors in Semit.",
				lines: [
					{
						sku: "PPR25",
						qty: 120
					},
					{
						sku: "ELB25",
						qty: 60
					},
					{
						sku: "WC01",
						qty: 3
					}
				],
				status: "new"
			},
			{
				id: "WEB 529",
				at: ago(1, 18),
				kind: "gym",
				name: "Sample New Member",
				phone: "0911003303",
				plan: "Quarterly",
				status: "new"
			},
			{
				id: "WEB 527",
				at: ago(1, 15),
				kind: "home",
				name: "Sample Family Buyer",
				phone: "0911003302",
				beds: 3,
				floor: "high",
				visit: true,
				status: "new"
			}
		],
		skus,
		moves: [],
		interco: [],
		ships: [],
		sales: [],
		customers: [],
		cheques: [],
		closes: [],
		boq,
		reports: [],
		certs: [],
		units,
		structureFloor: 19,
		members,
		bookings,
		classes,
		checkins: [],
		papers: [],
		slips: [],
		crew: [],
		marks: {},
		sheet: null,
		site: {},
		issues: [],
		coached: [],
		checkups: [],
		supplies: [],
		float: FLOAT - 2800,
		drops: [],
		calls: [],
		buys: [],
		plan: [],
		safety: [],
		faults: [],
		rounds: [],
		quotes: [],
		orders: [],
		trips: [],
		lots: [],
		card: [],
		counts: [],
		counted: {},
		tasks: [],
		money: [],
		log: [],
		history: {
			trading: [
				584e5,
				631e5,
				607e5,
				698e5,
				742e5
			],
			construction: [],
			fitness: [
				231e4,
				242e4,
				238e4,
				265e4,
				274e4
			]
		},
		cash: {
			trading: 386e5,
			construction: 612e5,
			fitness: 315e4
		},
		standin: {},
		journal: [],
		staff: [],
		payruns: [],
		invoices: [],
		invoiceLine: true,
		feed: [],
		keys: []
	};
	const mk = (back) => {
		return dayKey(new Date(d0.getFullYear(), d0.getMonth() - back, 1).getTime()).slice(0, 7);
	};
	const allPays = units.flatMap((u) => u.pays.map((p) => ({
		...p,
		u: u.id
	})));
	s.history.construction = [
		5,
		4,
		3,
		2,
		1
	].map((b) => allPays.filter((p) => dayKey(p.at).slice(0, 7) === mk(b)).reduce((a, p) => a + p.amount, 0));
	for (const p of allPays) if ([mk(0), mk(1)].includes(dayKey(p.at).slice(0, 7))) s.money.push({
		at: p.at,
		div: "construction",
		dir: "in",
		amount: p.amount,
		text: `Buyer payment, home ${p.u}`,
		ref: "opening"
	});
	pastDays(s, t0);
	const docs = (n) => [
		"Proforma invoice",
		"Bank approval",
		"Insurance certificate",
		"Commercial invoice",
		"Packing list",
		"Bill of lading",
		"Certificate of origin",
		"Customs declaration"
	].map((x, i) => [x, i < n]);
	const local = [
		["Djibouti port and handling", 214e3],
		["Inland transport", 268e3],
		["Clearing agent", 65e3],
		["Bank fees", 88e3],
		["Unloading", 24e3]
	];
	s.ships = [
		{
			id: "SH 2607",
			supplier: "Sample supplier A",
			from: "Türkiye",
			stage: 7,
			eta: ago(1),
			rate: 164,
			orderRate: 158,
			freight: 4600,
			insurance: 160,
			local,
			lines: [
				{
					sku: "PPR25",
					qty: 9e3
				},
				{
					sku: "UPVC110",
					qty: 900
				},
				{
					sku: "ELB25",
					qty: 2e4
				},
				{
					sku: "PPR20",
					qty: 6e3
				}
			],
			docs: docs(8),
			estimate: 0,
			booked: 0
		},
		{
			id: "SH 2608",
			supplier: "Sample supplier B",
			from: "China",
			stage: 5,
			eta: ago(3),
			rate: 164,
			orderRate: 160,
			freight: 5200,
			insurance: 240,
			local,
			lines: [
				{
					sku: "WC01",
					qty: 96
				},
				{
					sku: "BAS01",
					qty: 110
				},
				{
					sku: "BTH01",
					qty: 14
				}
			],
			docs: docs(7),
			estimate: 0,
			booked: 0
		},
		{
			id: "SH 2609",
			supplier: "Sample supplier C",
			from: "India",
			stage: 3,
			eta: t0 + 12 * DAY,
			rate: 164,
			orderRate: 162,
			freight: 3900,
			insurance: 130,
			local,
			lines: [{
				sku: "TIL60",
				qty: 1450
			}, {
				sku: "TIL30",
				qty: 1200
			}],
			docs: docs(7),
			estimate: 0,
			booked: 0
		},
		{
			id: "SH 2610",
			supplier: "Sample supplier B",
			from: "China",
			stage: 2,
			eta: t0 + 34 * DAY,
			rate: 164,
			orderRate: 163,
			freight: 4800,
			insurance: 210,
			local,
			lines: [
				{
					sku: "MIX01",
					qty: 700
				},
				{
					sku: "SHW01",
					qty: 420
				},
				{
					sku: "SUI01",
					qty: 24
				}
			],
			docs: docs(6),
			estimate: 0,
			booked: 0
		}
	];
	for (const h of s.ships) {
		h.estimate = Math.round(landed(s, {
			...h,
			rate: h.orderRate
		}).total);
		h.booked = (h.stage >= 1 ? shipPay(s, h, false).stock : 0) + (h.stage >= 6 ? shipPay(s, h, true).stock : 0);
	}
	s.customers = [
		{
			id: "K1",
			name: "Sample Contractor One",
			limit: 3e6,
			balance: 184e4,
			late: 0,
			phone: "0911002307",
			group: "Project"
		},
		{
			id: "K2",
			name: "Sample Hotel Project",
			limit: 5e6,
			balance: 226e4,
			late: 0,
			phone: "0911002305",
			group: "Project"
		},
		{
			id: "K3",
			name: "Sample Hardware Shop, Adama",
			limit: 12e5,
			balance: 1065e3,
			late: 41,
			phone: "0911002309",
			group: "Trade"
		},
		{
			id: "K4",
			name: "Sample Builder Two",
			limit: 2e6,
			balance: 72e4,
			late: 12,
			phone: "0911002308",
			group: "Project"
		}
	];
	s.cheques = [
		{
			id: "CQ 118",
			customer: "Sample Contractor One",
			bank: "Bank A",
			amount: 64e4,
			due: ago(0),
			status: "held"
		},
		{
			id: "CQ 119",
			customer: "Sample Hotel Project",
			bank: "Bank B",
			amount: 115e4,
			due: t0 + 9 * DAY,
			status: "held"
		},
		{
			id: "CQ 114",
			customer: "Sample Builder Two",
			bank: "Bank C",
			amount: 31e4,
			due: ago(2),
			status: "deposited"
		},
		{
			id: "CQ 109",
			customer: "Sample Hardware Shop, Adama",
			bank: "Bank A",
			amount: 285e3,
			due: ago(8),
			status: "bounced"
		}
	];
	const sale = (n, loc, f, customer, k, qty, disc, method) => {
		const net = Math.round(skus.find((x) => x.id === k).price * qty * (1 - disc / 100)), total = Math.round(net * 1.15);
		s.sales.push({
			id: "S " + (8800 + n),
			loc,
			at: today(f),
			customer,
			sku: k,
			qty,
			disc,
			net,
			total,
			method,
			status: "done"
		});
		if (method !== "Credit" && method !== "Cheque") s.money.push({
			at: today(f),
			div: "trading",
			dir: "in",
			amount: total,
			text: `Sale S ${8800 + n}`,
			ref: "opening"
		});
	};
	if (openNow) {
		sale(1, "sr1", .2, "Walk in", "MIX01", 2, 0, "Cash");
		sale(2, "sr1", .35, "Walk in", "WC01", 1, 0, "Telebirr");
		sale(3, "sr2", .4, "Walk in", "PPR20", 60, 0, "Cash");
		sale(4, "sr3", .5, "Sample Contractor One", "UPVC50", 30, 4, "Credit");
		sale(5, "sr4", .55, "Walk in", "ELB25", 300, 0, "Cash");
		sale(6, "sr1", .7, "Walk in", "TIL60", 26, 3, "Bank transfer");
		sale(7, "sr5", .8, "Walk in", "WPR20", 6, 0, "Cash");
	}
	const yday = dayKey(t0 - DAY / 2);
	s.closes = [
		{
			loc: "sr1",
			day: yday,
			expected: 48300,
			counted: 48300,
			reason: "",
			by: "seller"
		},
		{
			loc: "sr2",
			day: yday,
			expected: 36750,
			counted: 35250,
			reason: "Change given twice, being checked",
			by: "seller2"
		},
		{
			loc: "sr3",
			day: yday,
			expected: 52100,
			counted: 52100,
			reason: "",
			by: "seller3"
		},
		{
			loc: "sr4",
			day: yday,
			expected: 91400,
			counted: 91400,
			reason: "",
			by: "seller4"
		},
		{
			loc: "sr5",
			day: yday,
			expected: 22600,
			counted: 22600,
			reason: "",
			by: "seller5"
		}
	];
	const mv = (id, to, status, d, lines, extra = {}) => ({
		id,
		to,
		status,
		at: ago(d),
		sentAt: status !== "approved" ? ago(d, 14) : void 0,
		gotAt: status === "received" ? ago(d, 17) : void 0,
		lines,
		...extra
	});
	s.moves = [
		mv("TR 311", "sr2", "approved", 1, [{
			sku: "HDPE63",
			qty: 200
		}, {
			sku: "WC01",
			qty: 4
		}]),
		mv("TR 310", "sr1", "dispatched", 1, [{
			sku: "BAS01",
			qty: 6
		}, {
			sku: "SHW01",
			qty: 4
		}]),
		mv("TR 309", "sr4", "received", 4, [{
			sku: "ELB25",
			qty: 600,
			got: 600,
			broken: 0
		}]),
		mv("TR 306", "site", "received", 9, [{
			sku: "PPR25",
			qty: 420,
			got: 420,
			broken: 0
		}, {
			sku: "UPVC110",
			qty: 90,
			got: 90,
			broken: 0
		}], {
			boq: "07",
			place: "Floor 11"
		})
	];
	const p306 = 420 * Math.round(skus[1].cost * 1.08) + 90 * Math.round(skus[4].cost * 1.08);
	s.interco = [{
		id: "IC 41",
		move: "TR 306",
		at: ago(9),
		sold: p306,
		bought: p306,
		credit: 0,
		paid: 0,
		cost: 420 * skus[1].cost + 90 * skus[4].cost
	}];
	const req = (id, type, div, by, title, why, amount, d, data, lines, doneSteps = 0) => {
		const q = {
			id,
			type,
			div,
			title,
			why,
			amount,
			by,
			at: ago(d, 9),
			steps: buildRoute(type, amount, by),
			status: "waiting",
			version: 1,
			data,
			lines
		};
		for (let i = 0; i < doneSteps; i++) Object.assign(q.steps[i], {
			status: "done",
			by: q.steps[i].role,
			at: ago(d, 11 + i),
			print: fingerprint(q),
			note: ""
		});
		if (q.steps.every((x) => x.status === "done")) q.status = "approved";
		s.reqs.push(q);
		return q;
	};
	const cert = (id, contractor, b, gross, d, done) => {
		const q = req("RQ " + id, "payment_cert", "construction", "qs", `${contractor}, certificate ${id}`, "Measured on site and agreed with the contractor.", gross, d, { cert: "IPC " + id }, certLines(gross), done);
		s.certs.push({
			id: "IPC " + id,
			contractor,
			boq: b,
			gross,
			status: q.status === "approved" ? "approved" : "waiting",
			reqId: q.id,
			at: ago(d)
		});
	};
	cert("27", "Sample Structure Contractor", "04", 786e4, 2, 4);
	cert("28", "Sample Block Work Team", "05", 142e4, 1, 2);
	cert("26", "Sample Electrical Contractor", "11", 235e4, 6, 4);
	const poLines = [{
		sku: "BTH01",
		qty: 120
	}, {
		sku: "WC01",
		qty: 320
	}], poAmt = Math.round(poLines.reduce((a, l) => a + l.qty * skus.find((k) => k.id === l.sku).usd, 0) * 164);
	req("RQ 531", "purchase_order", "trading", "importer", "Import order, bathtubs and toilets", "Bathtubs are below the safe level in every showroom.", poAmt, 1, {
		supplier: "Sample supplier B",
		from: "China",
		lines: poLines
	}, [
		["Bathtub 170 cm, acrylic", "120 pieces"],
		["Toilet, close coupled set", "320 sets"],
		["Goods at 164 birr per dollar", birr(poAmt)]
	], 2);
	req("RQ 533", "variation", "construction", "pm", "Extra waterproofing in basement 4", "Ground water was found higher than the soil report said.", 118e4, 2, { boq: "01" }, [["Extra area", "640 m²"], ["Added to budget line", "Excavation and shoring"]], 1);
	req("RQ 535", "gym_refund", "fitness", "reception", "Refund for a moved member", "The member is moving to Hawassa and asked to end an annual plan.", 14500, 0, { member: members[7].id }, [["Unused days", "Agreed with the member"], ["Paid back by", "Bank transfer"]], 1);
	req("RQ 524", "stock_adjust", "trading", "store", "Broken tiles written off", "Eleven boxes were crushed by a forklift.", 29304, 7, {
		sku: "TIL60",
		loc: "wh",
		qty: -16
	}, [["Floor tile 60 x 60 cm", "minus 16 m²"], ["Location", "Main warehouse"]], 1);
	s.reports = [{
		id: "DR 188",
		at: ago(1, 17),
		boq: "05",
		add: .5,
		workers: 164,
		text: "Block walls closed on floor 12, east side. Two mixers working.",
		status: "submitted"
	}, {
		id: "DR 187",
		at: ago(2, 17),
		boq: "02",
		add: .6,
		workers: 171,
		text: "Floor 19 slab poured, 212 m³. Test cubes taken.",
		status: "verified"
	}];
	s.tasks = [
		{
			id: "IN 61",
			from: "coo",
			to: "md_trading",
			title: "Clear shipment SH 2608 this week",
			text: "Toilets and basins are waiting at customs. Tell me what is blocking the declaration.",
			due: t0 + 2 * DAY,
			at: ago(1),
			status: "accepted"
		},
		{
			id: "IN 60",
			from: "cfo",
			to: "md_construction",
			title: "Call the late apartment buyers",
			text: "Agree a date with each one and record it.",
			due: ago(1),
			at: ago(6),
			status: "sent"
		},
		{
			id: "IN 58",
			from: "ceo",
			to: "md_fitness",
			title: "Plan the January renewal offer",
			text: "One page, with the price and the end date.",
			due: ago(2),
			at: ago(12),
			status: "done",
			proof: "Offer agreed: 10% off a half year plan when renewed before it ends."
		}
	];
	s.log = [
		{
			at: ago(1, 14),
			role: "store",
			text: "Sent TR 310 to Showroom 1",
			ref: "TR 310"
		},
		{
			at: ago(1, 11),
			role: "fin_trading",
			text: "Checked RQ 531",
			ref: "RQ 531"
		},
		{
			at: ago(2, 17),
			role: "pm",
			text: "Verified daily report DR 187",
			ref: "DR 187"
		},
		{
			at: ago(9, 17),
			role: "engineer",
			text: "Confirmed TR 306 on site",
			ref: "TR 306"
		}
	];
	const J = [
		[
			"Import officer",
			"trading",
			32e3,
			2200,
			1
		],
		[
			"Warehouse keeper",
			"trading",
			18500,
			1600,
			1
		],
		[
			"Inventory controller",
			"trading",
			24e3,
			1800,
			1
		],
		[
			"Dispatch officer",
			"trading",
			19e3,
			1700,
			1
		],
		[
			"Driver",
			"trading",
			14e3,
			1500,
			3
		],
		[
			"Showroom sales",
			"trading",
			14500,
			1500,
			5
		],
		[
			"Cashier",
			"trading",
			13800,
			1500,
			3
		],
		[
			"Finance head",
			"trading",
			45e3,
			3e3,
			1
		],
		[
			"Accountant",
			"trading",
			26e3,
			2200,
			1
		],
		[
			"Bookkeeper",
			"trading",
			16500,
			1600,
			1
		],
		[
			"Showroom supervisor",
			"trading",
			22e3,
			1800,
			5
		],
		[
			"Collection officer",
			"trading",
			17500,
			1800,
			1
		],
		[
			"Driver",
			"trading",
			12500,
			1200,
			2
		],
		[
			"Loader",
			"trading",
			8200,
			1e3,
			4
		],
		[
			"Project manager",
			"construction",
			68e3,
			4e3,
			1
		],
		[
			"Site engineer",
			"construction",
			42e3,
			3e3,
			2
		],
		[
			"Finance head",
			"construction",
			48e3,
			3e3,
			1
		],
		[
			"Accountant",
			"construction",
			27e3,
			2200,
			1
		],
		[
			"Bookkeeper",
			"construction",
			16500,
			1600,
			1
		],
		[
			"Cashier",
			"construction",
			13800,
			1500,
			1
		],
		[
			"Quantity surveyor",
			"construction",
			38e3,
			2600,
			1
		],
		[
			"Foreman",
			"construction",
			24e3,
			2e3,
			1
		],
		[
			"Purchaser",
			"construction",
			19e3,
			2400,
			1
		],
		[
			"Timekeeper",
			"construction",
			11500,
			1200,
			1
		],
		[
			"Sales manager",
			"construction",
			34e3,
			3e3,
			1
		],
		[
			"Site store keeper",
			"construction",
			17500,
			1500,
			1
		],
		[
			"Sales agent",
			"construction",
			16e3,
			2e3,
			3
		],
		[
			"Site guard",
			"construction",
			7600,
			900,
			3
		],
		[
			"Gym supervisor",
			"fitness",
			24e3,
			2e3,
			1
		],
		[
			"Finance head",
			"fitness",
			38e3,
			2600,
			1
		],
		[
			"Accountant",
			"fitness",
			24e3,
			2e3,
			1
		],
		[
			"Bookkeeper",
			"fitness",
			15500,
			1500,
			1
		],
		[
			"Cashier",
			"fitness",
			13e3,
			1400,
			2
		],
		[
			"Attendant",
			"fitness",
			9800,
			1e3,
			2
		],
		[
			"Reception",
			"fitness",
			13e3,
			1400,
			2
		],
		[
			"Trainer",
			"fitness",
			17e3,
			1500,
			3
		],
		[
			"Therapist",
			"fitness",
			14800,
			1500,
			5
		],
		[
			"Cleaner",
			"fitness",
			7200,
			900,
			3
		]
	];
	let e = 0;
	for (const [job, div, basic, transport, n] of J) for (let i = 0; i < n; i++) {
		e++;
		s.staff.push({
			id: "E" + (100 + e),
			name: `${pick(FIRST)} ${pick(LAST)}`,
			job,
			div,
			basic: basic + i * 400,
			transport,
			account: "•••• " + (2100 + e * 37),
			absent: e % 11 === 4 ? 1 : 0,
			overtime: e % 6 === 2 ? 8 : 0
		});
	}
	const last = mk(1);
	s.payruns = [{
		id: "PR " + last,
		month: last,
		status: "paid",
		at: ago(d0.getDate() + 1, 15),
		rows: s.staff.map((x) => payRow({
			...x,
			absent: 0,
			overtime: x.overtime / 2
		}))
	}];
	const inside = s.members.filter((m) => m.id !== "M1000" && !m.frozen && m.end > at + 864e5);
	for (let i = 0; i < 74 && i < inside.length; i++) {
		const h = i % 3 === 0 ? 6 + i * .618 % 1 * 3 : i % 3 === 1 ? 9 + i * .414 % 1 * 7.5 : 16.5 + i * .732 % 1 * 4, m = inside[i * 5 % inside.length];
		if (h < hourNow && !s.checkins.some((c) => c.id === m.id)) {
			const w = t0 + h * HOUR;
			s.checkins.push({
				at: w,
				id: m.id,
				ok: true,
				why: ""
			});
			m.visits++;
			m.last = w;
		}
	}
	s.checkins.sort((a, b) => b.at - a.at);
	s.sales.forEach((x, i) => {
		const v = {
			id: "INV " + (301 + i),
			div: "trading",
			at: x.at,
			kind: "invoice",
			to: x.customer,
			what: `${x.qty} ${skus.find((k) => k.id === x.sku).name}`,
			net: x.net,
			vat: x.total - x.net,
			total: x.total,
			ref: x.id,
			status: "registered"
		};
		v.reg = testReg(v);
		s.invoices.unshift(v);
	});
	s.feed = [...allPays].sort((a, b) => b.at - a.at).slice(0, 6).map((p, i) => ({
		id: "BL " + (71 + i),
		div: "construction",
		at: p.at,
		text: "Transfer received",
		ref: p.ref,
		amount: p.amount,
		status: "matched",
		note: `Home ${p.u}`
	}));
	const lateU = units.find((u) => unitOverdue(s, u) > 0);
	if (lateU) s.feed.unshift({
		id: "BL 80",
		div: "construction",
		at: ago(1, 15),
		text: `Transfer from ${lateU.buyer.split(" ")[0].toUpperCase()}`,
		ref: "FT60412",
		amount: unitOverdue(s, lateU),
		status: "open"
	});
	const lateB = units.filter((u) => unitOverdue(s, u) > 0)[1];
	if (lateB) s.receipts.push({
		id: "HP 31",
		unit: lateB.id,
		at: ago(1, 16),
		amount: unitOverdue(s, lateB),
		method: "Bank transfer",
		ref: "FT60430",
		by: "agent",
		status: "sent"
	});
	s.feed.unshift({
		id: "BL 81",
		div: "trading",
		at: ago(1, 16),
		text: "Monthly bank charge",
		ref: "CHG1224",
		amount: -1850,
		status: "open"
	});
	tradeWork(s, t0, at);
	seedAssets(s, t0);
	seedLeave(s, at);
	for (const k of s.skus) k.ean = EAN[k.id];
	for (const p of s.payruns) for (const r of p.rows) r.name = s.staff.find((e) => e.id === r.id).name;
	oldPapers(s, t0);
	opening(s);
	staffWork(s, t0, at);
	pastSteps(s, t0);
	return s;
}
function staffWork(s, t0, at) {
	const early = (d, h) => t0 - d * DAY + h * HOUR;
	[
		[
			"trading",
			"service",
			"0418",
			"Sample Transport",
			"Truck to Showroom 4",
			18500,
			true,
			true,
			"5210",
			"entered",
			1
		],
		[
			"trading",
			"goods",
			"2291",
			"Sample Stationery",
			"Receipt books and paper",
			6400,
			true,
			true,
			"5200",
			"entered",
			1
		],
		[
			"construction",
			"service",
			"0077",
			"Sample Crane Service",
			"Crane check and oil",
			42e3,
			true,
			true,
			"5220",
			"entered",
			1
		],
		[
			"fitness",
			"service",
			"1130",
			"Sample Laundry",
			"Towels, two weeks",
			12600,
			true,
			false,
			"5220",
			"entered",
			1
		],
		[
			"trading",
			"goods",
			"5512",
			"Sample Print House",
			"Showroom signs",
			27e3,
			true,
			true,
			"5230",
			"returned",
			1
		],
		[
			"construction",
			"goods",
			"3304",
			"Sample Safety Supply",
			"Helmets and gloves",
			36500,
			true,
			true,
			"5200",
			"posted",
			6
		],
		[
			"trading",
			"service",
			"0391",
			"Sample Security",
			"Guards, December",
			54e3,
			true,
			true,
			"5200",
			"posted",
			12
		],
		[
			"fitness",
			"goods",
			"8820",
			"Sample Water Supply",
			"Drinking water",
			7800,
			true,
			true,
			"5200",
			"posted",
			3
		],
		[
			"trading",
			"service",
			"0447",
			"Sample Truck Care",
			"New engine, delivery truck",
			265e3,
			true,
			true,
			"5220",
			"posted",
			2
		],
		[
			"fitness",
			"goods",
			"2207",
			"Sample Sport House",
			"Two rowing machines",
			16e4,
			true,
			true,
			"1500",
			"posted",
			2
		]
	].forEach(([div, kind, doc, party, what, net, vat, tin, acc, status, d], i) => {
		const v = vat ? Math.round(net * .15) : 0, p = {
			id: "BI " + (201 + i),
			batch: "BT 19" + d,
			div,
			kind,
			doc,
			party,
			what,
			tin,
			tno: tin && party !== "Sample Truck Care" ? "00000006" + (11 + i) : void 0,
			acc,
			net,
			vat: v,
			wht: withheld(kind, net, tin),
			at: early(d, 15),
			due: early(d, 15) + (status === "posted" ? 14 : 30) * DAY,
			by: BOOK[div],
			status,
			note: status === "returned" ? "The paper says 26,000. Please check the amount." : void 0
		};
		s.papers.push(p);
		if (status === "posted") post$1(s, div, p.id, `${what}, ${party}`, [
			[acc, net],
			[1600, v],
			[2120, -p.wht],
			[2e3, -(net + v - p.wht)]
		]);
	});
	const N = [
		"Ashenafi Tola",
		"Bekele Worku",
		"Chala Desta",
		"Desta Girma",
		"Endale Haile",
		"Fekadu Lemma",
		"Gemechu Bekele",
		"Habtamu Ayele",
		"Iyasu Tefera",
		"Jemal Abdu",
		"Kebede Alemu",
		"Lemi Regassa",
		"Mulu Tadesse",
		"Negash Kebede",
		"Obsa Tolossa",
		"Petros Yilma",
		"Roba Hassen",
		"Shimelis Assefa",
		"Tigist Bekele",
		"Worknesh Demissie"
	];
	const T = [
		[
			"Concrete team",
			"Steel fixer",
			950
		],
		[
			"Block team",
			"Mason",
			900
		],
		[
			"Pipe team",
			"Plumber",
			1e3
		],
		[
			"General help",
			"Helper",
			450
		]
	];
	s.crew = N.map((name, i) => {
		const [team, trade, rate] = T[Math.floor(i / 5)];
		return {
			id: "W" + (11 + i),
			name,
			team,
			trade: i % 5 > 2 && rate > 500 ? "Helper" : trade,
			rate: i % 5 > 2 && rate > 500 ? 450 : rate
		};
	});
	s.crew.slice(0, 5).forEach((w, i) => {
		s.marks[w.id] = {
			d: i === 3 ? .5 : 1,
			ot: 0
		};
	});
	s.site = {
		PPR25: 260,
		UPVC110: 34
	};
	s.issues = [{
		id: "SI 41",
		at: early(1, 9),
		sku: "PPR25",
		qty: 160,
		kind: "out",
		to: "Pipe team",
		place: "Floor 11"
	}, {
		id: "SI 40",
		at: early(2, 10),
		sku: "UPVC110",
		qty: 56,
		kind: "out",
		to: "Pipe team",
		place: "Floor 11"
	}];
	const mem = s.members.filter((m) => m.id !== "M1000" && !m.frozen && m.end > at + 6048e5).slice(3, 15);
	s.coached = mem.map((m) => m.id);
	mem.forEach((m, i) => {
		const w = 58 + i * 7 % 34, d = 9 + i * 11 % 41;
		s.checkups.push({
			id: "CU " + (61 + i),
			member: m.id,
			at: early(d, 17),
			weight: w,
			waist: 70 + i * 5 % 28,
			push: 8 + i * 3 % 24
		}, {
			id: "CU " + (31 + i),
			member: m.id,
			at: early(d + 35, 17),
			weight: w + 1.4,
			waist: 72 + i * 5 % 28,
			push: 6 + i * 3 % 24
		});
	});
	const y = early(1, 19), yd = dayKey(y);
	s.closes.push({
		loc: "gym",
		day: yd,
		expected: 31300,
		counted: 31300,
		reason: "",
		by: "cashier_fitness"
	}, {
		loc: "office",
		day: yd,
		expected: 37200,
		counted: 37200,
		reason: "",
		by: "cashier_construction"
	});
	s.drops = [{
		id: "BD 21",
		at: y,
		loc: "sr1",
		amount: 48300,
		ref: "DP40118",
		by: "cashier",
		status: "sent"
	}, {
		id: "BD 20",
		at: y,
		loc: "gym",
		amount: 31300,
		ref: "DP40092",
		by: "cashier_fitness",
		status: "sent"
	}];
	s.slips = [
		{
			id: "PC 32",
			at: early(1, 11),
			loc: "sr1",
			to: "Taxi driver",
			what: "Sample tiles to a customer",
			acc: "5210",
			amount: 450,
			filed: false
		},
		{
			id: "PC 31",
			at: early(1, 10),
			loc: "office",
			to: "Hardware shop",
			what: "Nails and wire",
			acc: "5200",
			amount: 2800,
			filed: false
		},
		{
			id: "PC 30",
			at: early(1, 15),
			loc: "gym",
			to: "Cleaning shop",
			what: "Mop heads",
			acc: "5220",
			amount: 620,
			filed: false
		}
	];
	s.calls = [{
		id: "CL 12",
		at: early(3, 11),
		div: "trading",
		key: "K4",
		name: "Sample Builder Two",
		text: "Will pay half by bank this week.",
		promise: t0 + 2 * DAY,
		by: "collector"
	}];
	s.buys = [
		{
			id: "BY 44",
			div: "construction",
			at: early(1, 9),
			what: "Tie wire",
			qty: 60,
			unit: "kg",
			place: "Floor 19",
			by: "foreman",
			quotes: [],
			status: "asked"
		},
		{
			id: "BY 43",
			div: "construction",
			at: early(2, 10),
			what: "Diesel for the generator",
			qty: 400,
			unit: "litres",
			place: "Site yard",
			by: "engineer",
			quotes: [
				{
					party: "Sample Fuel One",
					price: 52e3
				},
				{
					party: "Sample Fuel Two",
					price: 49600
				},
				{
					party: "Sample Fuel Three",
					price: 53200
				}
			],
			status: "quoted"
		},
		{
			id: "BY 42",
			div: "construction",
			at: early(4, 10),
			what: "Work gloves",
			qty: 80,
			unit: "pairs",
			place: "Site store",
			by: "site_store",
			quotes: [
				{
					party: "Sample Safety Supply",
					price: 14400
				},
				{
					party: "Sample Work Wear",
					price: 13200
				},
				{
					party: "Sample Market Shop",
					price: 15e3
				}
			],
			pick: 1,
			status: "agreed"
		},
		{
			id: "BY 41",
			div: "construction",
			at: early(2, 14),
			what: "Safety net for floors 19 and 20",
			qty: 420,
			unit: "m²",
			place: "Floor 19",
			by: "foreman",
			quotes: [
				{
					party: "Sample Safety Supply",
					price: 138e3
				},
				{
					party: "Sample Net Works",
					price: 151e3
				},
				{
					party: "Sample Work Wear",
					price: 146500
				}
			],
			pick: 0,
			status: "boss"
		},
		{
			id: "BY 40",
			div: "fitness",
			at: early(1, 16),
			what: "Locker keys and locks",
			qty: 24,
			unit: "pieces",
			place: "Changing rooms",
			by: "attendant",
			quotes: [],
			status: "asked"
		},
		{
			id: "BY 39",
			div: "fitness",
			at: early(3, 12),
			what: "Treadmill belt",
			qty: 1,
			unit: "piece",
			place: "Gym floor",
			by: "sup_fitness",
			quotes: [
				{
					party: "Sample Machine Care",
					price: 38500
				},
				{
					party: "Sample Sport House",
					price: 44e3
				},
				{
					party: "Sample Parts Shop",
					price: 36e3
				}
			],
			status: "quoted"
		}
	];
	const spa = s.bookings.filter((b) => b.status === "done" && dayKey(b.start) === s.day), wait = [...spa].reverse().find((b) => b.therapist !== "Senait");
	for (const [i, b] of spa.entries()) {
		if (b === wait) {
			b.status = "arrived";
			b.ready = b.start + SERVICES[b.service].mins * 6e4;
			continue;
		}
		const t = SERVICES[b.service].price, v = splitVat(t), cash = i % 2 === 0;
		b.ready = b.start;
		s.money.push({
			at: b.start + SERVICES[b.service].mins * 6e4,
			div: "fitness",
			dir: "in",
			amount: t,
			text: `${b.service}, ${b.client}`,
			ref: b.id,
			cash
		});
		post$1(s, "fitness", b.id, `${b.service}, ${b.client}`, [
			[cash ? 1e3 : 1010, t],
			[4110, -v.net],
			[2100, -v.vat]
		]);
	}
	s.plan = [
		{
			team: "Concrete team",
			work: "Steel for the next slab",
			place: "Floor 20"
		},
		{
			team: "Block team",
			work: "Block walls, west side",
			place: "Floor 12"
		},
		{
			team: "Pipe team",
			work: "Waste pipes in the shafts",
			place: "Floor 11"
		}
	];
	s.safety = ["Everybody wears a helmet and boots"];
	s.faults = [{
		id: "FT 9",
		at: early(1, 18),
		what: "Treadmill 4 stops by itself",
		place: "Gym floor",
		by: "attendant"
	}, {
		id: "FT 8",
		at: early(3, 9),
		what: "Shower 2 was leaking",
		place: "Men, changing room",
		by: "attendant",
		fixed: early(3, 15),
		how: "New seal fitted."
	}];
	if (at > t0 + 2592e4) s.rounds = [{
		id: "RD 71",
		at: t0 + 7 * HOUR,
		sauna: 82,
		steam: 44,
		ok: [
			"Floors are dry and clean",
			"Showers and lockers are clean",
			"Machines are wiped",
			"Towels are filled up"
		]
	}];
	s.supplies = [
		{
			id: "oil",
			name: "Massage oil",
			unit: "ml",
			left: 3200,
			min: 1e3
		},
		{
			id: "soap",
			name: "Black soap",
			unit: "g",
			left: 640,
			min: 800
		},
		{
			id: "scrub",
			name: "Body scrub",
			unit: "g",
			left: 2100,
			min: 600
		},
		{
			id: "glove",
			name: "Scrub glove",
			unit: "pieces",
			left: 46,
			min: 20
		},
		{
			id: "towel",
			name: "Clean towels",
			unit: "pieces",
			left: 88,
			min: 40
		}
	];
}
function tradeWork(s, t0, at) {
	const early = (d, h) => t0 - d * DAY + h * HOUR, price = (k) => s.skus.find((x) => x.id === k).price, r = rng(911);
	const Q = (id, customer, phone, d, disc, status, L, extra = {}) => {
		const lines = L.map(([sku, qty]) => ({
			sku,
			qty,
			price: price(sku)
		})), q = {
			id,
			at: early(d, 10),
			by: "seller",
			customer,
			phone,
			disc,
			lines,
			...sum(lines, disc),
			until: early(d, 10) + 7 * DAY,
			status,
			...extra
		};
		s.quotes.push(q);
		return q;
	};
	const O = (id, q, d, place, want, pay, ok, got, ref) => {
		s.orders.push({
			id,
			at: early(d, 14),
			by: "seller",
			quote: q.id,
			customer: q.customer,
			phone: q.phone,
			place,
			want: early(-want, 17),
			pay,
			ref,
			ok: ok ? early(d, 15) : void 0,
			lines: q.lines.map((l) => ({
				...l,
				got: got === "all" ? l.qty : 0
			})),
			disc: q.disc,
			total: q.total,
			billed: got === "all" ? q.total : 0,
			status: got === "all" ? "done" : "open"
		});
	};
	Q("PF 64", "Sample Guest House, Bole", "0911002301", 1, 4, "sent", [
		["WC01", 12],
		["BAS01", 12],
		["SHW01", 12],
		["TIL60", 90]
	], {
		doc: "RFQ 7",
		tin: "0000000064"
	});
	Q("PF 63", "Sample School Project", "0911002302", 1, 8, "boss", [["TIL60", 320], ["WPR20", 14]], { ask: "showroom" });
	Q("PF 62", "Sample Cafe, Piassa", "0911002303", 9, 0, "lost", [["MIX01", 6], ["BAS01", 6]], { why: "Bought a cheaper brand in Merkato." });
	O("SO 75", Q("PF 61", "Sample Clinic, Adama", "0911002304", 3, 0, "won", [
		["PPR32", 150],
		["ELB25", 400],
		["MIX01", 10]
	]), 1, "Adama, Kebele 04, clinic site", 2, "Bank transfer", false, "none", "FT81204");
	O("SO 74", Q("PF 60", "Sample Hotel Project", "0911002305", 4, 0, "won", [
		["TIL60", 260],
		["TIL30", 200],
		["WC01", 18]
	], { doc: "PO 118" }), 1, "Bole, hotel site, gate 2", 1, "Credit", true, "none");
	O("SO 73", Q("PF 59", "Sample Villa Owner", "0911002306", 5, 3, "won", [
		["SUI01", 1],
		["BTH01", 1],
		["MIX01", 4]
	]), 2, "Ayat, villa 214", 0, "Bank transfer", true, "none", "FT80977");
	O("SO 72", Q("PF 58", "Sample Contractor One", "0911002307", 5, 0, "won", [["UPVC110", 60], ["UPVC50", 80]]), 2, "Gerji, block 7", 0, "Credit", true, "none");
	O("SO 70", Q("PF 56", "Sample School Project", "0911002302", 12, 0, "won", [["TIL30", 180], ["WC01", 14]]), 9, "Kality, school site", -6, "Bank transfer", true, "all", "FT79310");
	O("SO 69", Q("PF 55", "Sample Builder Two", "0911002308", 16, 2, "won", [["WC01", 10], ["BAS01", 10]]), 14, "Summit, block 3", -12, "Credit", true, "all");
	const T = (id, order, status, when, truck, lines, extra = {}) => s.trips.push({
		id,
		order,
		at: when - HOUR,
		status,
		lines,
		...status === "picked" ? {} : {
			truck: TRUCKS[truck].id,
			driver: TRUCKS[truck].driver,
			sentAt: when
		},
		...status === "done" ? { gotAt: when + 3 * HOUR } : {},
		...extra
	});
	T("DN 53", "SO 73", "picked", early(1, 16), 0, [
		{
			sku: "SUI01",
			qty: 1
		},
		{
			sku: "BTH01",
			qty: 1
		},
		{
			sku: "MIX01",
			qty: 4
		}
	]);
	T("DN 52", "SO 72", "road", Math.max(t0, at - 54e5), 1, [{
		sku: "UPVC110",
		qty: 60
	}, {
		sku: "UPVC50",
		qty: 80
	}]);
	T("DN 51", "SO 69", "done", early(11, 10), 0, [{
		sku: "WC01",
		qty: 1,
		got: 1,
		broken: 0
	}], {
		receiver: "Mulugeta, site office",
		slip: "SL 0412"
	});
	T("DN 50", "SO 70", "done", early(7, 9), 1, [{
		sku: "TIL30",
		qty: 180,
		lot: "T30 11",
		got: 180,
		broken: 0
	}, {
		sku: "WC01",
		qty: 14,
		got: 14,
		broken: 0
	}], {
		receiver: "Tigist, store",
		slip: "SL 0417"
	});
	T("DN 49", "SO 69", "done", early(13, 9), 1, [{
		sku: "WC01",
		qty: 10,
		got: 9,
		broken: 1
	}, {
		sku: "BAS01",
		qty: 10,
		got: 10,
		broken: 0
	}], {
		receiver: "Mulugeta, site office",
		slip: "SL 0409"
	});
	const wh = (k) => s.skus.find((x) => x.id === k).stock.wh;
	s.lots = [
		{
			sku: "TIL60",
			lot: "T60 07",
			shade: "B2",
			cal: "9",
			bin: "D 01",
			qty: 3100
		},
		{
			sku: "TIL60",
			lot: "T60 09",
			shade: "B3",
			cal: "9",
			bin: "D 02",
			qty: wh("TIL60") - 3100
		},
		{
			sku: "TIL30",
			lot: "T30 11",
			shade: "A1",
			cal: "4",
			bin: "D 03",
			qty: 2600
		},
		{
			sku: "TIL30",
			lot: "T30 12",
			shade: "A1",
			cal: "5",
			bin: "D 04",
			qty: wh("TIL30") - 2600
		}
	];
	const line = (when, sku, doc, text, qty, by = "store") => s.card.push({
		at: when,
		sku,
		doc,
		text,
		qty,
		left: 0,
		by
	});
	for (const m of s.moves) if (m.sentAt) for (const l of m.lines) line(m.sentAt, l.sku, m.id, m.to === "site" ? `To the site, ${m.place}` : `To Showroom ${m.to.slice(2)}`, -l.qty);
	for (const t of s.trips) if (t.sentAt) for (const l of t.lines) line(t.sentAt, l.sku, t.id, `To ${s.orders.find((o) => o.id === t.order).customer}`, -l.qty, "dispatch");
	s.skus.forEach((k, i) => {
		if (k.id === "TEE25" || k.id === "BTH01") return;
		for (let n = 0; n < 5; n++) line(early(3 + n * 6 + i % 3, 9 + (i + n) % 7), k.id, `TR ${304 - n * 9 - i % 8}`, `To Showroom ${1 + (i + n) % 5}`, -Math.max(1, Math.round(k.min * (.08 + r() * .08))));
	});
	s.card.sort((a, b) => b.at - a.at);
	for (const k of s.skus) {
		let have = k.stock.wh;
		for (const c of s.card) if (c.sku === k.id) {
			c.left = have;
			have -= c.qty;
		}
		s.card.push({
			at: early(34, 8),
			sku: k.id,
			doc: "Opening",
			text: "Balance brought in",
			qty: have,
			left: have,
			by: "store"
		});
	}
	s.counts = [{
		id: "CT 18",
		at: early(6, 9),
		done: early(6, 15),
		status: "closed",
		rows: [
			{
				sku: "MIX01",
				sys: 282,
				got: 282
			},
			{
				sku: "ELB25",
				sys: 12400,
				got: 12360
			},
			{
				sku: "WPR20",
				sys: 318,
				got: 318
			},
			{
				sku: "SHW01",
				sys: 104,
				got: 104
			}
		],
		note: "One open box was mixed with another size."
	}];
	s.skus.forEach((k, i) => {
		s.counted[k.id] = early(8 + i * 7 % 52, 15);
	});
	for (const x of s.counts[0].rows) s.counted[x.sku] = early(6, 15);
}
// src/auth.ts
var PASS = {
	central: "central2027",
	trading: "trading2027",
	construction: "golden2027",
	fitness: "fitness2027"
};
var USER = {
	ceo: "ceo",
	cfo: "cfo",
	coo: "coo",
	finance: "finance",
	hr: "hr",
	md_trading: "trading.director",
	importer: "trading.import",
	stock: "trading.stock",
	dispatch: "trading.dispatch",
	store: "trading.warehouse",
	seller: "trading.showroom1",
	seller2: "trading.showroom2",
	showroom2: "trading.floor2",
	seller3: "trading.showroom3",
	showroom3: "trading.floor3",
	seller4: "trading.showroom4",
	showroom4: "trading.floor4",
	seller5: "trading.showroom5",
	showroom5: "trading.floor5",
	md_construction: "build.director",
	pm: "build.project",
	engineer: "build.site",
	agent: "build.homes",
	md_fitness: "fitness.director",
	reception: "fitness.desk",
	fin_trading: "trading.finance",
	fin_construction: "build.finance",
	fin_fitness: "fitness.finance",
	book_trading: "trading.books",
	book_construction: "build.books",
	book_fitness: "fitness.books",
	cashier_construction: "build.cash",
	cashier_fitness: "fitness.cash",
	showroom: "trading.floor1",
	collector: "trading.credit",
	qs: "build.measure",
	purchaser: "build.buyer",
	foreman: "build.foreman",
	sales_head: "build.sales",
	sup_fitness: "fitness.shift",
	attendant: "fitness.floor",
	bath: "fitness.bath",
	acct_trading: "trading.accounts",
	cashier: "trading.cash",
	acct_construction: "build.accounts",
	site_store: "build.store",
	timekeeper: "build.time",
	acct_fitness: "fitness.accounts",
	trainer: "fitness.trainer",
	therapist: "fitness.spa"
};
var passOf = (id) => PASS[role(id).div];
function check(user, pass) {
	const u = String(user ?? "").trim().toLowerCase(), r = ROLES.find((x) => USER[x.id] === u);
	return r && String(pass ?? "") === passOf(r.id) ? r.id : null;
}
var OTHER = "This account belongs to another company. Choose your own company first.";
var wrongUnit = (id, unit) => unit !== void 0 && unit !== role(id).div;
// src/cert-core.ts
var enc$1 = (t) => new TextEncoder().encode(t);
var ALG = {
	name: "ECDSA",
	namedCurve: "P-256"
};
var SIG = {
	name: "ECDSA",
	hash: "SHA-256"
};
var from64 = (t) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
async function verify(jwk, text, value) {
	try {
		const k = await crypto.subtle.importKey("jwk", {
			kty: jwk.kty,
			crv: jwk.crv,
			x: jwk.x,
			y: jwk.y
		}, ALG, false, ["verify"]);
		return await crypto.subtle.verify(SIG, k, from64(value), enc$1(text));
	} catch {
		return false;
	}
}
// src/scope.ts
var BOOKS = [
	"/head",
	"/fin",
	"/desk",
	"/entry",
	"/accounts",
	"/bank"
];
function scope(s, who) {
	const me = role(who), P = pagesOf(s, who), see = (p) => P.includes(p), d = me.div;
	s = {
		...s,
		...seen(s, who),
		leads: s.leads.filter((l) => LEAD[l.kind].see.includes(who)),
		crew: see("/attendance") ? s.crew : ["central", "construction"].includes(d) ? s.crew.map((w) => ({
			...w,
			rate: 0
		})) : [],
		checkups: see("/coach") ? s.checkups : []
	};
	if (!(see("/payroll") || who === "finance" || Object.values(s.standin).includes(who))) s = {
		...s,
		staff: [],
		payruns: s.payruns.map((p) => ({
			...p,
			rows: []
		})),
		reqs: s.reqs.filter((r) => r.type !== "payroll"),
		filings: s.filings.filter((f) => !SALARY.includes(f.kind))
	};
	s = {
		...s,
		files: s.files.filter((f) => mayFile(s, who, f.ref)),
		assets: see("/assets") ? s.assets : [],
		deps: see("/assets") ? s.deps : []
	};
	if (d === "central") return s;
	const own = (l) => l.filter((x) => x.div === d), trade = d === "trading", build = d === "construction", gym = d === "fitness", books = BOOKS.some(see), none = {
		trading: 0,
		construction: 0,
		fitness: 0
	}, till = (x) => (TILLS[x.loc]?.div ?? "trading") === d;
	return {
		...s,
		reqs: s.reqs.filter((r) => r.div === d || r.by === who || r.steps.some((x) => x.role === who)),
		money: own(s.money),
		journal: books ? own(s.journal) : [],
		feed: books ? own(s.feed) : [],
		papers: own(s.papers),
		invoices: own(s.invoices),
		assets: own(s.assets),
		deps: own(s.deps),
		filings: own(s.filings),
		firms: books || build ? s.firms : {},
		calls: own(s.calls),
		buys: own(s.buys),
		log: s.log.filter((x) => role(x.role).div === d),
		receipts: build ? s.receipts : [],
		backs: trade ? s.backs : [],
		tasks: s.tasks.filter((t) => t.to === who || t.from === who || role(t.to).div === d),
		closes: s.closes.filter(till),
		slips: s.slips.filter(till),
		drops: s.drops.filter(till),
		cash: {
			...none,
			[d]: s.cash[d]
		},
		history: {
			trading: [],
			construction: [],
			fitness: [],
			[d]: s.history[d]
		},
		standin: s.standin,
		skus: gym ? [] : s.skus,
		moves: gym ? [] : trade ? s.moves : s.moves.filter((m) => m.to === "site" || m.reqId || m.boq),
		interco: gym ? [] : s.interco,
		...trade ? {} : {
			ships: [],
			sales: [],
			customers: [],
			cheques: [],
			quotes: [],
			orders: [],
			trips: [],
			lots: [],
			card: [],
			counts: []
		},
		...build ? {} : {
			boq: [],
			reports: [],
			certs: [],
			units: [],
			plan: [],
			issues: [],
			safety: []
		},
		...gym ? {} : {
			members: [],
			bookings: [],
			classes: [],
			checkins: [],
			supplies: [],
			faults: [],
			rounds: [],
			coached: []
		}
	};
}
// server/api.ts
var P = "dl-demo:";
var KEEP = 864e4;
var json = (b, status = 200) => new Response(JSON.stringify(b), {
	status,
	headers: {
		"content-type": "application/json",
		"cache-control": "no-store"
	}
});
var wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function save(kv, rev, s) {
	if (!await kv.add(P + rev, JSON.stringify(s))) return false;
	await kv.set(P + "rev", String(rev));
	if (rev > 5) await kv.del(P + (rev - 5));
	return true;
}
async function wipe(kv, s) {
	for (const f of s.files || []) await kv.del(P + "file:" + f.key);
}
async function load(kv, ahead = false) {
	let rev = Number(await kv.get(P + "rev")) || 0;
	if (ahead) while (await kv.get(P + (rev + 1))) rev++;
	const raw = rev ? await kv.get(P + rev) : null, now = Date.now(), v = seed(now).v;
	const old = raw ? JSON.parse(raw) : null, go = old?.v === v;
	if (old && go && old.day >= dayKey(now)) return {
		rev,
		s: old
	};
	const s = go ? tick(old, now) : seed(now);
	if (await save(kv, rev + 1, s)) {
		if (old && !go) await wipe(kv, old);
		return {
			rev: rev + 1,
			s
		};
	}
	await wait(150);
	return load(kv, true);
}
var enc = new TextEncoder();
var b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
var HOURS = 12;
async function mac(kv, text) {
	let k = await kv.get(P + "key");
	if (!k) {
		await kv.add(P + "key", b64(crypto.getRandomValues(/* @__PURE__ */ new Uint8Array(32))));
		k = await kv.get(P + "key");
	}
	const key = await crypto.subtle.importKey("raw", enc.encode(k), {
		name: "HMAC",
		hash: "SHA-256"
	}, false, ["sign"]);
	return b64(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
}
async function issue(kv, who) {
	const t = `${who}.${Date.now() + HOURS * 36e5}`;
	return `${t}.${await mac(kv, t)}`;
}
async function bearer(req, kv) {
	const [who, end, sig, ...more] = (req.headers.get("authorization") || "").replace(/^Bearer /, "").split(".");
	if (!sig || more.length || !(Number(end) > Date.now()) || !ROLES.some((r) => r.id === who)) return null;
	const good = await mac(kv, `${who}.${end}`);
	let d = good.length ^ sig.length;
	for (let i = 0; i < good.length; i++) d |= good.charCodeAt(i) ^ (sig.charCodeAt(i) || 0);
	return d ? null : who;
}
var view = scope;
var PARTS = [
	"lines",
	"good",
	"broken",
	"cert",
	"jwk",
	"rows",
	"marks",
	"used",
	"quotes",
	"ok"
];
function clean(a) {
	if (!a || typeof a !== "object" || Array.isArray(a) || typeof a.t !== "string") return false;
	return Object.entries(a).every(([k, v]) => v === null || typeof v === "number" || typeof v === "boolean" || typeof v === "string" && v.length <= (k === "sig" ? 8e3 : 600) || PARTS.includes(k) && typeof v === "object");
}
var BLOB = P + "file:";
async function store(kv, who, f) {
	if (typeof f?.data !== "string" || typeof f.ref !== "string" || typeof f.name !== "string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(f.data)) return json({ error: "Not readable." }, 400);
	const b = Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0)), type = sniff(b);
	if (!type) return json({ error: "Only photos and PDF files." }, 415);
	const key = [...crypto.getRandomValues(/* @__PURE__ */ new Uint8Array(16))].map((x) => x.toString(16).padStart(2, "0")).join("");
	let put = false;
	for (let i = 0; i < 6; i++) {
		const { rev, s } = await load(kv, i > 1), now = Math.max(Date.now(), s.now);
		let next;
		try {
			next = act(tick(s, now), who, {
				t: "fileAdd",
				ref: f.ref,
				name: f.name,
				type,
				size: b.length,
				key
			}, now);
		} catch (e) {
			if (put) await kv.del(BLOB + key);
			return json({
				error: e instanceof RuleError ? e.message : "That step is not possible.",
				rev,
				state: view(s, who)
			}, 409);
		}
		if (!put) {
			await kv.add(BLOB + key, f.data);
			put = true;
		}
		if (await save(kv, rev + 1, next)) return json({
			rev: rev + 1,
			state: view(next, who)
		});
		await wait(60 + Math.random() * 160);
	}
	await kv.del(BLOB + key);
	return json({ error: "Many people are saving at once. Try again." }, 503);
}
async function handle(req, kv) {
	if (!kv) return json({ off: true }, 501);
	try {
		if (req.method === "GET") {
			const who = await bearer(req, kv);
			if (!who) return json({ error: "Please sign in again." }, 401);
			const key = new URL(req.url).searchParams.get("file");
			if (key) {
				const { s } = await load(kv), f = s.files.find((x) => x.key === key);
				if (!f || !mayFile(s, who, f.ref)) return json({ error: "This file is not here." }, 404);
				const data = await kv.get(BLOB + key);
				return data ? json({
					type: f.type,
					data
				}) : json({ error: "This file is not here any more." }, 404);
			}
			const have = Number(new URL(req.url).searchParams.get("rev")) || 0;
			if (have && Number(await kv.get(P + "rev")) === have) return json({ rev: have });
			const x = await load(kv);
			return json({
				rev: x.rev,
				state: view(x.s, who)
			});
		}
		if (req.method !== "POST") return json({ error: "Not allowed." }, 405);
		const text = await req.text();
		if (text.length > (text.startsWith("{\"file\":") ? 9e5 : 24e3)) return json({ error: "That is too large." }, 413);
		let b;
		try {
			b = JSON.parse(text);
		} catch {
			return json({ error: "Not readable." }, 400);
		}
		if (b?.login) {
			const id = check(b.login.user, b.login.pass);
			if (!id) {
				await wait(400);
				return json({ error: "The user name or password is not right." }, 403);
			}
			if (wrongUnit(id, b.login.unit)) return json({ error: OTHER }, 403);
			const x = await load(kv);
			return json({
				who: id,
				token: await issue(kv, id),
				rev: x.rev,
				state: view(x.s, id)
			});
		}
		if (b?.enquiry) {
			for (let i = 0; i < 6; i++) {
				const { rev, s } = await load(kv, i > 1), now = Math.max(Date.now(), s.now);
				let next;
				try {
					next = enquire(tick(s, now), b.enquiry, now);
				} catch (e) {
					return json({ error: e instanceof WebError ? e.message : "This could not be sent." }, 409);
				}
				if (await save(kv, rev + 1, next)) return json({ id: next.leads[0].id });
				await wait(60 + Math.random() * 160);
			}
			return json({ error: "Many people are writing at once. Try again." }, 503);
		}
		const who = await bearer(req, kv), a = b?.action;
		let gone = "";
		if (!who) return json({ error: "Please sign in again." }, 401);
		if (b?.file) return await store(kv, who, b.file);
		if (!clean(a) || a.t === "fileAdd") return json({ error: "Not a valid step." }, 400);
		for (let i = 0; i < 6; i++) {
			const { rev, s } = await load(kv, i > 1), now = Math.max(Date.now(), s.now);
			let next;
			if (a.t === "reset") {
				if (who !== "ceo") return json({
					error: "Only the Chief Executive Officer can start the data again for everybody.",
					rev,
					state: view(s, who)
				}, 403);
				next = seed(Date.now());
			} else {
				if (a.t === "decide" && a.cert) {
					const r = s.reqs.find((x) => x.id === a.id), k = s.keys.find((x) => x.serial === a.cert.serial);
					if (!r || !k || !await verify(k.jwk, signText(r), String(a.cert.value))) return json({
						error: "The signature does not match this request. Open it again and sign.",
						rev,
						state: view(s, who)
					}, 409);
				}
				if (a.t === "fileDel") gone = s.files.find((x) => x.id === a.id)?.key || "";
				try {
					next = act(tick(s, now), who, a, now);
				} catch (e) {
					return json({
						error: e instanceof RuleError ? e.message : "That step is not possible.",
						rev,
						state: view(s, who)
					}, 409);
				}
			}
			if (await save(kv, rev + 1, next)) {
				if (gone) await kv.del(BLOB + gone);
				if (a.t === "reset") await wipe(kv, s);
				return json({
					rev: rev + 1,
					state: view(next, who)
				});
			}
			await wait(60 + Math.random() * 160);
		}
		return json({ error: "Many people are saving at once. Try again." }, 503);
	} catch (e) {
		console.error(e);
		return json({ error: "The shared data is not reachable." }, 503);
	}
}
function redis(url, token) {
	if (!url || !token) return null;
	const run = async (...cmd) => {
		const r = await fetch(url, {
			method: "POST",
			headers: { authorization: `Bearer ${token}` },
			body: JSON.stringify(cmd)
		});
		if (!r.ok) throw new Error("Store answered " + r.status);
		return (await r.json()).result;
	};
	return {
		get: (k) => run("GET", k),
		add: async (k, v) => await run("SET", k, v, "NX", "EX", KEEP) === "OK",
		set: async (k, v) => {
			await run("SET", k, v);
		},
		del: async (k) => {
			await run("DEL", k);
		}
	};
}
// server/state.ts
process.env.TZ = "Africa/Addis_Ababa";
var kv = () => redis(process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL, process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN);
var GET = (r) => handle(r, kv());
var POST = (r) => handle(r, kv());
export { GET, POST };
