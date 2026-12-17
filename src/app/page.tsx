import { getSession } from "@/lib/auth";
import { getOrganizationId } from "@/lib/org-context";
import { db } from "@/lib/db";
import { members, payments } from "@/lib/db/schema";
import { and, eq, gte, sql } from "drizzle-orm";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getSession();
  if (session?.role === "runner") {
    redirect("/gare");
  }

  if (!session) return <LandingPage />;

  const orgId = await getOrganizationId();

  if (!orgId) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-800 dark:bg-amber-950/30">
        <h2 className="mb-2 font-semibold text-amber-800 dark:text-amber-200">
          Organizzazione non configurata
        </h2>
        <p className="mb-4 text-sm text-amber-700 dark:text-amber-300">
          Imposta <code className="rounded bg-amber-200 px-1 dark:bg-amber-900">ORG_ID</code> in{" "}
          <code className="rounded bg-amber-200 px-1 dark:bg-amber-900">.env</code> oppure crea
          un&apos;organizzazione con POST /api/seed e usa l&apos;id restituito.
        </p>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Per sviluppo: avvia il progetto, chiama <code>POST /api/seed</code> e copia{" "}
          <code>organizationId</code> in <code>.env</code> come <code>ORG_ID=...</code>.
        </p>
      </div>
    );
  }

  const [membersCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(members)
    .where(eq(members.organizationId, orgId));
  const [paymentsCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(payments)
    .where(eq(payments.organizationId, orgId));
  const [paidSum] = await db
    .select({ total: sql<string>`coalesce(sum(amount), 0)` })
    .from(payments)
    .where(
      and(
        eq(payments.organizationId, orgId),
        eq(payments.status, "completed")
      )
    );

  const total = Number(paidSum?.total ?? 0);
  const countMembers = Number(membersCount?.count ?? 0);
  const countPayments = Number(paymentsCount?.count ?? 0);

  const monthsBack = 6;
  const monthFormatter = new Intl.DateTimeFormat("it-IT", { month: "short" });
  const monthKeys = Array.from({ length: monthsBack }, (_, index) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - (monthsBack - 1 - index));
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    return { key, label: monthFormatter.format(date) };
  });
  const seriesStart = new Date();
  seriesStart.setDate(1);
  seriesStart.setMonth(seriesStart.getMonth() - (monthsBack - 1));

  const membersMonthly = await db
    .select({
      month: sql<string>`to_char(date_trunc('month', ${members.createdAt}), 'YYYY-MM')`,
      count: sql<number>`count(*)`,
    })
    .from(members)
    .where(and(eq(members.organizationId, orgId), gte(members.createdAt, seriesStart)))
    .groupBy(sql`1`)
    .orderBy(sql`1`);

  const revenueMonthly = await db
    .select({
      month: sql<string>`to_char(date_trunc('month', ${payments.createdAt}), 'YYYY-MM')`,
      total: sql<string>`coalesce(sum(${payments.amount}), 0)`,
    })
    .from(payments)
    .where(
      and(
        eq(payments.organizationId, orgId),
        eq(payments.status, "completed"),
        gte(payments.createdAt, seriesStart)
      )
    )
    .groupBy(sql`1`)
    .orderBy(sql`1`);

  const paymentsByStatus = await db
    .select({
      status: payments.status,
      count: sql<number>`count(*)`,
    })
    .from(payments)
    .where(eq(payments.organizationId, orgId))
    .groupBy(payments.status);

  const membersSeries = monthKeys.map(({ key }) => {
    const match = membersMonthly.find((row) => row.month === key);
    return match ? Number(match.count) : 0;
  });
  const revenueSeries = monthKeys.map(({ key }) => {
    const match = revenueMonthly.find((row) => row.month === key);
    return match ? Number(match.total) : 0;
  });
  const maxMembers = Math.max(1, ...membersSeries);
  const maxRevenue = Math.max(1, ...revenueSeries);
  const statusTotal = paymentsByStatus.reduce((acc, row) => acc + Number(row.count), 0);
  const statusEntries = paymentsByStatus.map((row) => ({
    status: row.status,
    count: Number(row.count),
    pct: statusTotal ? Math.round((Number(row.count) / statusTotal) * 100) : 0,
  }));

  return (
    <div>
      <h1 className="mb-8 text-2xl font-bold tracking-tight">
        Dashboard
      </h1>
      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          href="/iscritti"
          className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm transition hover:border-zinc-300 hover:shadow dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
        >
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
            Iscritti
          </p>
          <p className="mt-1 text-3xl font-bold">{countMembers}</p>
        </Link>
        <Link
          href="/pagamenti"
          className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm transition hover:border-zinc-300 hover:shadow dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
        >
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
            Pagamenti
          </p>
          <p className="mt-1 text-3xl font-bold">{countPayments}</p>
        </Link>
        <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
            Incassato
          </p>
          <p className="mt-1 text-3xl font-bold">
            € {total.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-zinc-500">Iscritti · ultimi 6 mesi</p>
              <p className="text-lg font-semibold">Andamento iscrizioni</p>
            </div>
            <div className="text-right text-sm text-zinc-500">
              Totale periodo
              <div className="text-lg font-semibold text-zinc-900">{membersSeries.reduce((a, b) => a + b, 0)}</div>
            </div>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
            <div className="flex h-32 items-end gap-2">
              {membersSeries.map((value, index) => (
                <div key={monthKeys[index].key} className="flex-1">
                  <div
                    className="w-full rounded-full bg-gradient-to-t from-[color:var(--accent-strong)] to-[color:var(--accent)]"
                    style={{ height: `${Math.max(8, Math.round((value / maxMembers) * 100))}%` }}
                    title={`${value} iscritti`}
                  />
                </div>
              ))}
            </div>
            <div className="mt-3 flex justify-between text-xs text-zinc-500">
              {monthKeys.map((month) => (
                <span key={month.key} className="w-full text-center">
                  {month.label}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-sm font-medium text-zinc-500">Incassi · ultimi 6 mesi</p>
          <p className="mb-4 text-lg font-semibold">Totale incassi</p>
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
            <div className="flex h-32 items-end gap-2">
              {revenueSeries.map((value, index) => (
                <div key={monthKeys[index].key} className="flex-1">
                  <div
                    className="w-full rounded-full bg-gradient-to-t from-[color:var(--success)] to-[color:var(--accent)]"
                    style={{ height: `${Math.max(8, Math.round((value / maxRevenue) * 100))}%` }}
                    title={`€ ${value.toLocaleString("it-IT", { maximumFractionDigits: 0 })}`}
                  />
                </div>
              ))}
            </div>
            <div className="mt-3 flex justify-between text-xs text-zinc-500">
              {monthKeys.map((month) => (
                <span key={month.key} className="w-full text-center">
                  {month.label}
                </span>
              ))}
            </div>
          </div>
          <div className="mt-4 text-sm text-zinc-500">
            Totale periodo:{" "}
            <span className="font-semibold text-zinc-900">
              € {revenueSeries.reduce((a, b) => a + b, 0).toLocaleString("it-IT", { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-zinc-500">Pagamenti · stato</p>
            <p className="text-lg font-semibold">Distribuzione pagamenti</p>
          </div>
          <div className="text-sm text-zinc-500">Totale: {statusTotal}</div>
        </div>
        <div className="space-y-3">
          {statusEntries.map((entry) => (
            <div key={entry.status} className="grid grid-cols-[120px_1fr_48px] items-center gap-3">
              <div className="text-sm font-medium text-zinc-600">{entry.status}</div>
              <div className="h-2 w-full rounded-full bg-zinc-100">
                <div
                  className="h-2 rounded-full bg-gradient-to-r from-[color:var(--accent-strong)] to-[color:var(--accent)]"
                  style={{ width: `${entry.pct}%` }}
                />
              </div>
              <div className="text-right text-sm text-zinc-500">{entry.pct}%</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function LandingPage() {
  const features = [
    { number: "01", title: "Una squadra, finalmente in ordine", text: "Anagrafica iscritti, rinnovi e informazioni sempre aggiornate. Tutto quello che serve al direttivo, in un unico posto.", icon: "↗" },
    { number: "02", title: "Gare senza messaggi infiniti", text: "Pubblica le gare, raccogli le adesioni e coordina i passaggi in auto. La logistica diventa parte della corsa.", icon: "⌁" },
    { number: "03", title: "Pagamenti sotto controllo", text: "Tieni traccia delle quote e dei pagamenti con una panoramica chiara, senza fogli sparsi o conti da ricostruire.", icon: "€" },
    { number: "04", title: "La vita del team, condivisa", text: "Eventi, comunicazioni e foto: un punto di riferimento semplice per chi corre e per chi organizza.", icon: "✳" },
  ];

  return (
    <main className="rt-landing">
      <header className="rt-header">
        <Link href="/" className="rt-brand" aria-label="Running Team home">
          <Image src="/running-team-logo.png" alt="Running Team" width={164} height={164} priority />
          <span>RUNNING<span>TEAM</span></span>
        </Link>
        <nav aria-label="Navigazione principale">
          <a href="#prodotto">Il prodotto</a><a href="#vantaggi">Perché funziona</a>
          <Link className="rt-login" href="/login">Accedi <span>↗</span></Link>
        </nav>
      </header>

      <section className="rt-hero">
        <div className="rt-hero-copy">
          <div className="rt-eyebrow"><span /> IL TUO TEAM, IN MOVIMENTO</div>
          <h1>Meno gestione.<br /><em>Più corsa.</em></h1>
          <p>La piattaforma pensata per le squadre di running: iscritti, gare, pagamenti e vita di squadra, finalmente tutti al passo.</p>
          <div className="rt-actions"><a className="rt-primary" href="#prodotto">Scopri cosa puoi fare <span>↓</span></a><Link className="rt-secondary" href="/login">Accedi al tuo team <span>↗</span></Link></div>
          <div className="rt-proof"><div className="rt-proof-mark">RT</div><span>Un solo spazio per tutto quello<br />che tiene unita la squadra.</span></div>
        </div>
        <div className="rt-hero-art" aria-label="Logo Running Team">
          <div className="rt-orbit rt-orbit-one" /><div className="rt-orbit rt-orbit-two" />
          <div className="rt-art-glow" />
          <Image src="/running-team-logo.png" alt="Runner stilizzato del logo Running Team" width={720} height={720} priority className="rt-main-logo" />
          <div className="rt-float rt-float-top"><span>↗</span> LA SQUADRA<br /><b>VA PIÙ FORTE</b></div>
          <div className="rt-float rt-float-bottom"><i /> TUTTO IL TEAM. UN SOLO PASSO.</div>
          <div className="rt-vertical">BUILT FOR RUNNING TEAMS</div>
        </div>
        <div className="rt-scroll">SCOPRI IL PRODOTTO <span>↓</span></div>
      </section>

      <section className="rt-strip" aria-label="Funzionalità"><span>ISCRITTI</span><i /> <span>GARE</span><i /> <span>PAGAMENTI</span><i /> <span>EVENTI</span><i /> <span>FOTO</span></section>

      <section className="rt-product" id="prodotto">
        <div className="rt-section-heading"><div><div className="rt-eyebrow"><span /> IL GESTIONALE CHE CORRE CON TE</div><h2>La squadra corre.<br /><em>Tu tieni il ritmo.</em></h2></div><p>Running Team riunisce in un’unica piattaforma il lavoro quotidiano di chi organizza e l’esperienza di chi fa parte della squadra.</p></div>
        <div className="rt-feature-grid" id="vantaggi">{features.map((item) => <article className="rt-feature" key={item.number}><div className="rt-feature-top"><span>{item.number} / 04</span><b>{item.icon}</b></div><h3>{item.title}</h3><p>{item.text}</p><div className="rt-feature-line" /></article>)}</div>
      </section>

      <section className="rt-cta"><div className="rt-cta-mark">RT</div><div><div className="rt-eyebrow"><span /> SI PARTE DA QUI</div><h2>Pronti a correre<br />come <em>una squadra?</em></h2></div><Link href="/login" className="rt-primary">Entra in Running Team <span>↗</span></Link></section>
      <footer className="rt-footer"><Link href="/" className="rt-footer-brand">RUNNING <span>TEAM</span></Link><span>Fatto per chi corre insieme.</span><Link href="/login">Area riservata ↗</Link></footer>
    </main>
  );
}
