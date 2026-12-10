"use server";

import { db } from "@/lib/db";
import { members } from "@/lib/db/schema";
import { getOrganizationId } from "@/lib/org-context";
import { revalidatePath } from "next/cache";
import { eq, and, inArray } from "drizzle-orm";

type MemberPaymentStatus = "pending" | "completed" | "failed" | "refunded";

export type MemberFormData = {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  birthDate?: string;
  tessera?: string;
  luogoNascita?: string;
  codiceFiscale?: string;
  categoria?: string;
  straniero?: string;
  indirizzo?: string;
  cap?: string;
  citta?: string;
  prov?: string;
  status?: string;
  materiale2026Consegna?: string;
  spedizione?: string;
  genere?: string;
  annoIscrizione?: string;
  paymentStatus?: string;
  tagliaMagliaCotone?: string;
  tagliaMagliaSolar?: string;
  tagliaMagliaPulsar?: string;
  tagliaCanottaSolar?: string;
  tagliaCanottaPulsar?: string;
  tagliaFelpaSolar?: string;
  tagliaFelpaPulsar?: string;
  tagliaTshirtBorealis?: string;
  tagliaCanottaBorealis?: string;
  tagliaLongSlaveBorealis?: string;
  manicottiBorealis?: string;
  fasciaBorealis?: string;
  notes?: string;
};

const normalizeInput = (value: unknown) => {
  if (value === null || value === undefined) return undefined;
  if (value === "$undefined") return undefined;
  if (typeof value !== "string") return String(value);
  return value;
};

const normalizeRequired = (value: unknown) => {
  const raw = normalizeInput(value);
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const normalizeOptional = (value: unknown) => {
  const raw = normalizeInput(value);
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const normalizeYear = (value: unknown) => {
  const raw = normalizeInput(value);
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(parsed) || parsed < 1900 || parsed > 3000) {
    return null;
  }
  return parsed;
};

const normalizePaymentStatus = (
  value: unknown
): MemberPaymentStatus | null | undefined => {
  const raw = normalizeInput(value);
  if (raw === undefined) return undefined;
  const normalized = raw.trim().toLowerCase();
  if (!normalized) return null;
  if (["pending", "in attesa", "attesa"].includes(normalized)) return "pending";
  if (["completed", "completato", "pagato", "paid", "ok"].includes(normalized)) return "completed";
  if (["failed", "fallito", "errore", "ko"].includes(normalized)) return "failed";
  if (["refunded", "rimborsato"].includes(normalized)) return "refunded";
  return null;
};

export async function createMember(formData: MemberFormData) {
  const orgId = await getOrganizationId();
  if (!orgId) return { ok: false, error: "Organizzazione non specificata" };

  const firstName = normalizeRequired(formData.firstName);
  const lastName = normalizeRequired(formData.lastName);
  const emailRaw = normalizeOptional(formData.email);
  const email = emailRaw?.toLowerCase() ?? "";
  if (!firstName || !lastName) {
    return { ok: false, error: "Nome e cognome sono obbligatori" };
  }

  await db.insert(members).values({
    organizationId: orgId,
    firstName,
    lastName,
    email,
    phone: normalizeOptional(formData.phone) ?? null,
    birthDate: formData.birthDate || null,
    tessera: normalizeOptional(formData.tessera) ?? null,
    luogoNascita: normalizeOptional(formData.luogoNascita) ?? null,
    codiceFiscale: normalizeOptional(formData.codiceFiscale) ?? null,
    categoria: normalizeOptional(formData.categoria) ?? null,
    straniero: normalizeOptional(formData.straniero) ?? null,
    indirizzo: normalizeOptional(formData.indirizzo) ?? null,
    cap: normalizeOptional(formData.cap) ?? null,
    citta: normalizeOptional(formData.citta) ?? null,
    prov: normalizeOptional(formData.prov) ?? null,
    status: normalizeOptional(formData.status) ?? null,
    materiale2026Consegna: normalizeOptional(formData.materiale2026Consegna) ?? null,
    spedizione: normalizeOptional(formData.spedizione) ?? null,
    genere: normalizeOptional(formData.genere) ?? null,
    annoIscrizione:
      normalizeYear(formData.annoIscrizione) ?? new Date().getFullYear(),
    paymentStatus: normalizePaymentStatus(formData.paymentStatus) ?? null,
    tagliaMagliaCotone: normalizeOptional(formData.tagliaMagliaCotone) ?? null,
    tagliaMagliaSolar: normalizeOptional(formData.tagliaMagliaSolar) ?? null,
    tagliaMagliaPulsar: normalizeOptional(formData.tagliaMagliaPulsar) ?? null,
    tagliaCanottaSolar: normalizeOptional(formData.tagliaCanottaSolar) ?? null,
    tagliaCanottaPulsar: normalizeOptional(formData.tagliaCanottaPulsar) ?? null,
    tagliaFelpaSolar: normalizeOptional(formData.tagliaFelpaSolar) ?? null,
    tagliaFelpaPulsar: normalizeOptional(formData.tagliaFelpaPulsar) ?? null,
    tagliaTshirtBorealis: normalizeOptional(formData.tagliaTshirtBorealis) ?? null,
    tagliaCanottaBorealis: normalizeOptional(formData.tagliaCanottaBorealis) ?? null,
    tagliaLongSlaveBorealis: normalizeOptional(formData.tagliaLongSlaveBorealis) ?? null,
    manicottiBorealis: normalizeOptional(formData.manicottiBorealis) ?? null,
    fasciaBorealis: normalizeOptional(formData.fasciaBorealis) ?? null,
    notes: normalizeOptional(formData.notes) ?? null,
  });
  revalidatePath("/");
  revalidatePath("/iscritti");
  return { ok: true };
}

export async function updateMember(id: string, formData: MemberFormData) {
  const orgId = await getOrganizationId();
  if (!orgId) return { ok: false, error: "Organizzazione non specificata" };

  const [current] = await db
    .select()
    .from(members)
    .where(and(eq(members.id, id), eq(members.organizationId, orgId)));
  if (!current) return { ok: false, error: "Iscritto non trovato" };

  const nextFirstName = normalizeRequired(formData.firstName);
  const nextLastName = normalizeRequired(formData.lastName);
  const nextEmailRaw = normalizeOptional(formData.email);
  const nextEmail = nextEmailRaw?.toLowerCase() ?? "";

  if (nextFirstName === null || nextLastName === null) {
    return { ok: false, error: "Nome e cognome sono obbligatori" };
  }

  await db
    .update(members)
    .set({
      firstName: nextFirstName ?? current.firstName,
      lastName: nextLastName ?? current.lastName,
      email: nextEmail,
      phone: normalizeOptional(formData.phone) ?? current.phone,
      birthDate: formData.birthDate ?? current.birthDate,
      tessera: normalizeOptional(formData.tessera) ?? current.tessera,
      luogoNascita: normalizeOptional(formData.luogoNascita) ?? current.luogoNascita,
      codiceFiscale: normalizeOptional(formData.codiceFiscale) ?? current.codiceFiscale,
      categoria: normalizeOptional(formData.categoria) ?? current.categoria,
      straniero: normalizeOptional(formData.straniero) ?? current.straniero,
      indirizzo: normalizeOptional(formData.indirizzo) ?? current.indirizzo,
      cap: normalizeOptional(formData.cap) ?? current.cap,
      citta: normalizeOptional(formData.citta) ?? current.citta,
      prov: normalizeOptional(formData.prov) ?? current.prov,
      status: normalizeOptional(formData.status) ?? current.status,
      materiale2026Consegna:
        normalizeOptional(formData.materiale2026Consegna) ??
        current.materiale2026Consegna,
      spedizione: normalizeOptional(formData.spedizione) ?? current.spedizione,
      genere: normalizeOptional(formData.genere) ?? current.genere,
      annoIscrizione: normalizeYear(formData.annoIscrizione) ?? current.annoIscrizione,
      paymentStatus:
        normalizePaymentStatus(formData.paymentStatus) ?? current.paymentStatus,
      tagliaMagliaCotone:
        normalizeOptional(formData.tagliaMagliaCotone) ?? current.tagliaMagliaCotone,
      tagliaMagliaSolar:
        normalizeOptional(formData.tagliaMagliaSolar) ?? current.tagliaMagliaSolar,
      tagliaMagliaPulsar:
        normalizeOptional(formData.tagliaMagliaPulsar) ?? current.tagliaMagliaPulsar,
      tagliaCanottaSolar:
        normalizeOptional(formData.tagliaCanottaSolar) ?? current.tagliaCanottaSolar,
      tagliaCanottaPulsar:
        normalizeOptional(formData.tagliaCanottaPulsar) ?? current.tagliaCanottaPulsar,
      tagliaFelpaSolar:
        normalizeOptional(formData.tagliaFelpaSolar) ?? current.tagliaFelpaSolar,
      tagliaFelpaPulsar:
        normalizeOptional(formData.tagliaFelpaPulsar) ?? current.tagliaFelpaPulsar,
      tagliaTshirtBorealis:
        normalizeOptional(formData.tagliaTshirtBorealis) ?? current.tagliaTshirtBorealis,
      tagliaCanottaBorealis:
        normalizeOptional(formData.tagliaCanottaBorealis) ?? current.tagliaCanottaBorealis,
      tagliaLongSlaveBorealis:
        normalizeOptional(formData.tagliaLongSlaveBorealis) ?? current.tagliaLongSlaveBorealis,
      manicottiBorealis:
        normalizeOptional(formData.manicottiBorealis) ?? current.manicottiBorealis,
      fasciaBorealis:
        normalizeOptional(formData.fasciaBorealis) ?? current.fasciaBorealis,
      notes: normalizeOptional(formData.notes) ?? current.notes,
      updatedAt: new Date(),
    })
    .where(and(eq(members.id, id), eq(members.organizationId, orgId)));
  revalidatePath("/");
  revalidatePath("/iscritti");
  return { ok: true };
}

export async function deleteMember(id: string) {
  const orgId = await getOrganizationId();
  if (!orgId) return { ok: false, error: "Organizzazione non specificata" };

  await db
    .delete(members)
    .where(and(eq(members.id, id), eq(members.organizationId, orgId)));
  revalidatePath("/");
  revalidatePath("/iscritti");
  return { ok: true };
}

export async function deleteMembers(ids: string[]) {
  const orgId = await getOrganizationId();
  if (!orgId) return { ok: false, error: "Organizzazione non specificata" };

  const normalizedIds = Array.from(
    new Set(ids.map((id) => id.trim()).filter((id) => id.length > 0))
  );

  if (normalizedIds.length === 0) {
    return { ok: false, error: "Nessun iscritto selezionato" };
  }

  await db
    .delete(members)
    .where(
      and(
        eq(members.organizationId, orgId),
        inArray(members.id, normalizedIds)
      )
    );

  revalidatePath("/");
  revalidatePath("/iscritti");
  return { ok: true, deleted: normalizedIds.length };
}
