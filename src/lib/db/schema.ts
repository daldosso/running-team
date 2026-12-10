import {
  pgTable,
  text,
  integer,
  timestamp,
  uuid,
  decimal,
  pgEnum,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// Ruoli utente nell'organizzazione
export const userRoleEnum = pgEnum("user_role", [
  "owner",
  "admin",
  "runner",
]);

// Stato pagamento
export const paymentStatusEnum = pgEnum("payment_status", [
  "pending",
  "completed",
  "failed",
  "refunded",
]);

// Organizzazioni (company / squadre) - multi-tenant
export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// Utenti (admin delle company)
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"),
  name: text("name"),
  memberId: uuid("member_id").references(() => members.id, {
    onDelete: "set null",
  }),
  // org di default/attiva iniziale (per compatibilità e onboarding semplice)
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  role: userRoleEnum("role").notNull().default("runner"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// Token di reset password (uso one-time).
export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
});

// Registro delle richieste applicative, senza query string o payload.
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    organizationId: uuid("organization_id").references(() => organizations.id, {
      onDelete: "set null",
    }),
    username: text("username"),
    method: text("method").notNull(),
    path: text("path").notNull(),
    ipAddress: text("ip_address"),
    city: text("city"),
    region: text("region"),
    country: text("country"),
    latitude: text("latitude"),
    longitude: text("longitude"),
    userAgent: text("user_agent"),
    result: text("result"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("audit_logs_created_at_idx").on(table.createdAt),
    index("audit_logs_user_created_at_idx").on(table.userId, table.createdAt),
    index("audit_logs_org_created_at_idx").on(table.organizationId, table.createdAt),
  ]
);

// Membership utente ↔ organizzazione (multi-tenant vero)
export const organizationMembers = pgTable(
  "organization_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: userRoleEnum("role").notNull().default("runner"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("org_members_org_idx").on(table.organizationId),
    index("org_members_user_idx").on(table.userId),
    uniqueIndex("org_members_unique").on(table.organizationId, table.userId),
  ]
);

// Preferenze tabellari (ordine colonne, larghezza, ecc.)
export const userTablePreferences = pgTable(
  "user_table_preferences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tableKey: text("table_key").notNull(),
    columnOrder: text("column_order"),
    columnWidths: text("column_widths"),
    sortColumn: text("sort_column"),
    sortDirection: text("sort_direction"),
    searchQuery: text("search_query"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("user_table_prefs_org_idx").on(table.organizationId),
    index("user_table_prefs_user_idx").on(table.userId),
    uniqueIndex("user_table_prefs_unique").on(
      table.organizationId,
      table.userId,
      table.tableKey
    ),
  ]
);

// Preferenze tabellari per organizzazione (fallback anonimi)
export const organizationTablePreferences = pgTable(
  "organization_table_preferences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    tableKey: text("table_key").notNull(),
    columnOrder: text("column_order"),
    columnWidths: text("column_widths"),
    sortColumn: text("sort_column"),
    sortDirection: text("sort_direction"),
    searchQuery: text("search_query"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("org_table_prefs_org_idx").on(table.organizationId),
    uniqueIndex("org_table_prefs_unique").on(
      table.organizationId,
      table.tableKey
    ),
  ]
);

// Iscritti (membri della squadra di corsa)
export const members = pgTable(
  "members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    birthDate: text("birth_date"),
    // Campi aggiuntivi profilo iscritto
    tessera: text("tessera"),
    luogoNascita: text("luogo_nascita"),
    codiceFiscale: text("codice_fiscale"),
    categoria: text("categoria"),
    straniero: text("straniero"),
    indirizzo: text("indirizzo"),
    cap: text("cap"),
    citta: text("citta"),
    prov: text("prov"),
    status: text("status"),
    materiale2026Consegna: text("materiale_2026_consegnato"),
    spedizione: text("spedizione"),
    genere: text("genere"),
    annoIscrizione: integer("anno_iscrizione"),
    paymentStatus: paymentStatusEnum("payment_status"),
    photoUrl: text("photo_url"),
    // Taglie
    tagliaMagliaCotone: text("taglia_maglia_cotone"),
    tagliaMagliaSolar: text("taglia_maglia_solar"),
    tagliaMagliaPulsar: text("taglia_maglia_pulsar"),
    tagliaCanottaSolar: text("taglia_canotta_solar"),
    tagliaCanottaPulsar: text("taglia_canotta_pulsar"),
    tagliaFelpaSolar: text("taglia_felpa_solar"),
    tagliaFelpaPulsar: text("taglia_felpa_pulsar"),
    tagliaTshirtBorealis: text("taglia_tshirt_borealis"),
    tagliaCanottaBorealis: text("taglia_canotta_borealis"),
    tagliaLongSlaveBorealis: text("taglia_long_slave_borealis"),
    manicottiBorealis: text("manicotti_borealis"),
    fasciaBorealis: text("fascia_borealis"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("members_org_idx").on(table.organizationId),
    index("members_email_org_idx").on(table.email, table.organizationId),
  ]
);

// Pagamenti (quota iscrizione, rinnovi, ecc.)
export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    memberId: uuid("member_id").references(() => members.id, {
      onDelete: "set null",
    }),
    amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
    currency: text("currency").notNull().default("EUR"),
    status: paymentStatusEnum("status").notNull().default("pending"),
    description: text("description"),
    stripePaymentId: text("stripe_payment_id"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("payments_org_idx").on(table.organizationId),
    index("payments_member_idx").on(table.memberId),
  ]
);

// Gare (calendario corse)
export const races = pgTable(
  "races",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    raceDate: text("race_date").notNull(), // YYYY-MM-DD
    type: text("type").notNull(), // CROSS, STRADA, MEZZA, TRAIL, ...
    name: text("name").notNull(),
    location: text("location").notNull(),
    province: text("province"), // VA, MI, NO, MB, ...
    distance: text("distance"), // "6/3", "21.097", "42.195"
    time: text("time"), // "9.30", "14.30"
    infoUrl: text("info_url"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("races_org_idx").on(table.organizationId),
    index("races_date_idx").on(table.raceDate),
  ]
);

// Partecipazione iscritto → gara (chi partecipa a quale gara)
export const raceParticipants = pgTable(
  "race_participants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    raceId: uuid("race_id")
      .notNull()
      .references(() => races.id, { onDelete: "cascade" }),
    memberId: uuid("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("race_participants_race_idx").on(table.raceId),
    index("race_participants_member_idx").on(table.memberId),
  ]
);

// Car sharing: autista o passeggero per una gara
export const carSharingRoleEnum = pgEnum("car_sharing_role", ["driver", "passenger"]);

export const carSharing = pgTable(
  "car_sharing",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    raceId: uuid("race_id")
      .notNull()
      .references(() => races.id, { onDelete: "cascade" }),
    memberId: uuid("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    role: carSharingRoleEnum("role").notNull(),
    seatsAvailable: text("seats_available"), // solo per driver: "2", "3"...
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("car_sharing_race_idx").on(table.raceId),
    index("car_sharing_member_idx").on(table.memberId),
    uniqueIndex("car_sharing_race_member_unique").on(table.raceId, table.memberId),
  ]
);

// Foto condivise (galleria)
export const photos = pgTable(
  "photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    raceId: uuid("race_id").references(() => races.id, { onDelete: "set null" }),
    memberId: uuid("member_id").references(() => members.id, { onDelete: "set null" }),
    url: text("url").notNull(),
    filename: text("filename").notNull(),
    caption: text("caption"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("photos_org_idx").on(table.organizationId),
    index("photos_race_idx").on(table.raceId),
  ]
);

// Eventi (allenamenti, riunioni, serate, ecc.)
export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    date: text("date").notNull(), // YYYY-MM-DD
    time: text("time"), // HH:MM
    location: text("location"),
    raceId: uuid("race_id").references(() => races.id, { onDelete: "set null" }),
    pdfUrl: text("pdf_url"),
    pdfFilename: text("pdf_filename"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("events_org_idx").on(table.organizationId),
    index("events_date_idx").on(table.date),
  ]
);

// Partecipazione iscritto → evento
export const eventParticipants = pgTable(
  "event_participants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    memberId: uuid("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("event_participants_event_idx").on(table.eventId),
    index("event_participants_member_idx").on(table.memberId),
  ]
);

export type Organization = typeof organizations.$inferSelect;
export type NewOrganization = typeof organizations.$inferInsert;
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type OrganizationMember = typeof organizationMembers.$inferSelect;
export type NewOrganizationMember = typeof organizationMembers.$inferInsert;
export type UserTablePreference = typeof userTablePreferences.$inferSelect;
export type NewUserTablePreference = typeof userTablePreferences.$inferInsert;
export type OrganizationTablePreference =
  typeof organizationTablePreferences.$inferSelect;
export type NewOrganizationTablePreference =
  typeof organizationTablePreferences.$inferInsert;
export type Member = typeof members.$inferSelect;
export type NewMember = typeof members.$inferInsert;
export type Payment = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;
export type Race = typeof races.$inferSelect;
export type NewRace = typeof races.$inferInsert;
export type RaceParticipant = typeof raceParticipants.$inferSelect;
export type NewRaceParticipant = typeof raceParticipants.$inferInsert;
export type CarSharing = typeof carSharing.$inferSelect;
export type NewCarSharing = typeof carSharing.$inferInsert;
export type Photo = typeof photos.$inferSelect;
export type NewPhoto = typeof photos.$inferInsert;
export type Event = typeof events.$inferSelect;
export type NewEvent = typeof events.$inferInsert;
export type EventParticipant = typeof eventParticipants.$inferSelect;
export type NewEventParticipant = typeof eventParticipants.$inferInsert;

export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;
export type NewPasswordResetToken = typeof passwordResetTokens.$inferInsert;
export type AuditLog = typeof auditLogs.$inferSelect;
export type NewAuditLog = typeof auditLogs.$inferInsert;
