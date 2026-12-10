"use client";

import { useState } from "react";
import { createMember } from "@/app/actions/members";

type MemberOptions = {
  statusOptions: string[];
  genereOptions: string[];
  materiale2026Options: string[];
  spedizioneOptions: string[];
  tagliaMagliaCotoneOptions: string[];
  tagliaMagliaSolarOptions: string[];
  tagliaMagliaPulsarOptions: string[];
  tagliaCanottaSolarOptions: string[];
  tagliaCanottaPulsarOptions: string[];
  tagliaFelpaSolarOptions: string[];
  tagliaFelpaPulsarOptions: string[];
  tagliaBorealisOptions: string[];
};

export function MemberForm({
  memberOptions,
  className = "",
}: {
  memberOptions?: MemberOptions;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const currentYear = new Date().getFullYear();
  const paymentStatusOptions = [
    { value: "", label: "— Seleziona —" },
    { value: "pending", label: "In attesa" },
    { value: "completed", label: "Completato" },
    { value: "failed", label: "Fallito" },
    { value: "refunded", label: "Rimborsato" },
  ];

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
      >
        {open ? "Annulla" : "+ Nuovo iscritto"}
      </button>
      {open && (
        <form
          action={async (fd) => {
            await createMember({
              firstName: fd.get("firstName") as string,
              lastName: fd.get("lastName") as string,
              email: fd.get("email") as string,
              phone: (fd.get("phone") as string) || undefined,
              birthDate: (fd.get("birthDate") as string) || undefined,
              tessera: (fd.get("tessera") as string) || undefined,
              luogoNascita: (fd.get("luogoNascita") as string) || undefined,
              codiceFiscale: (fd.get("codiceFiscale") as string) || undefined,
              categoria: (fd.get("categoria") as string) || undefined,
              straniero: (fd.get("straniero") as string) || undefined,
              indirizzo: (fd.get("indirizzo") as string) || undefined,
              cap: (fd.get("cap") as string) || undefined,
              citta: (fd.get("citta") as string) || undefined,
              prov: (fd.get("prov") as string) || undefined,
              status: (fd.get("status") as string) || undefined,
              materiale2026Consegna: (fd.get("materiale2026Consegna") as string) || undefined,
              spedizione: (fd.get("spedizione") as string) || undefined,
              genere: (fd.get("genere") as string) || undefined,
              annoIscrizione: (fd.get("annoIscrizione") as string) || undefined,
              paymentStatus: (fd.get("paymentStatus") as string) || undefined,
              tagliaMagliaCotone: (fd.get("tagliaMagliaCotone") as string) || undefined,
              tagliaMagliaSolar: (fd.get("tagliaMagliaSolar") as string) || undefined,
              tagliaMagliaPulsar: (fd.get("tagliaMagliaPulsar") as string) || undefined,
              tagliaCanottaSolar: (fd.get("tagliaCanottaSolar") as string) || undefined,
              tagliaCanottaPulsar: (fd.get("tagliaCanottaPulsar") as string) || undefined,
              tagliaFelpaSolar: (fd.get("tagliaFelpaSolar") as string) || undefined,
              tagliaFelpaPulsar: (fd.get("tagliaFelpaPulsar") as string) || undefined,
              tagliaTshirtBorealis: (fd.get("tagliaTshirtBorealis") as string) || undefined,
              tagliaCanottaBorealis: (fd.get("tagliaCanottaBorealis") as string) || undefined,
              tagliaLongSlaveBorealis: (fd.get("tagliaLongSlaveBorealis") as string) || undefined,
              manicottiBorealis: (fd.get("manicottiBorealis") as string) || undefined,
              fasciaBorealis: (fd.get("fasciaBorealis") as string) || undefined,
              notes: (fd.get("notes") as string) || undefined,
            });
            setOpen(false);
          }}
          className="mt-4 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Nome
              </label>
              <input
                name="firstName"
                required
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Cognome
              </label>
              <input
                name="lastName"
                required
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              />
            </div>
          </div>
          <div className="mt-4">
            <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Email
            </label>
            <input
              name="email"
              type="email"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
            />
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Telefono
              </label>
              <input
                name="phone"
                type="tel"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Data di nascita
              </label>
              <input
                name="birthDate"
                type="date"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              />
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Tessera
              </label>
              <input
                name="tessera"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Codice Fiscale
              </label>
              <input
                name="codiceFiscale"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              />
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Luogo nascita
              </label>
              <input
                name="luogoNascita"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Categoria (Cat.)
              </label>
              <input
                name="categoria"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              />
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Straniero
              </label>
              <input
                name="straniero"
                placeholder="S/N"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Genere
              </label>
              <select
                name="genere"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              >
                <option value="">— Seleziona —</option>
                {memberOptions?.genereOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Status
              </label>
              <select
                name="status"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              >
                <option value="">— Seleziona —</option>
                {memberOptions?.statusOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Anno iscrizione
              </label>
              <input
                name="annoIscrizione"
                type="number"
                min="1900"
                max="3000"
                defaultValue={currentYear}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              />
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Materiale 2026 consegnato
              </label>
              <select
                name="materiale2026Consegna"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              >
                <option value="">— Seleziona —</option>
                  {memberOptions?.materiale2026Options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Pagamento
              </label>
              <select
                name="paymentStatus"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              >
                {paymentStatusOptions.map((opt) => (
                  <option key={opt.value || "blank"} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Spedizione
              </label>
              <select
                name="spedizione"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              >
                <option value="">— Seleziona —</option>
                {memberOptions?.spedizioneOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Indirizzo
              </label>
              <input
                name="indirizzo"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              />
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                CAP
              </label>
              <input
                name="cap"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Città
              </label>
              <input
                name="citta"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Prov.
              </label>
              <input
                name="prov"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              />
            </div>
          </div>

          <div className="mt-6 rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Taglie
            </p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  Maglia cotone
                </label>
                <select
                  name="tagliaMagliaCotone"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                >
                  <option value="">— Seleziona —</option>
                  {memberOptions?.tagliaMagliaCotoneOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  Maglia Solar
                </label>
                <select
                  name="tagliaMagliaSolar"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                >
                  <option value="">— Seleziona —</option>
                  {memberOptions?.tagliaMagliaSolarOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  Maglia Pulsar
                </label>
                <select
                  name="tagliaMagliaPulsar"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                >
                  <option value="">— Seleziona —</option>
                  {memberOptions?.tagliaMagliaPulsarOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  Canotta Solar
                </label>
                <select
                  name="tagliaCanottaSolar"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                >
                  <option value="">— Seleziona —</option>
                  {memberOptions?.tagliaCanottaSolarOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  Canotta Pulsar
                </label>
                <select
                  name="tagliaCanottaPulsar"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                >
                  <option value="">— Seleziona —</option>
                  {memberOptions?.tagliaCanottaPulsarOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  Felpa Solar
                </label>
                <select
                  name="tagliaFelpaSolar"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                >
                  <option value="">— Seleziona —</option>
                  {memberOptions?.tagliaFelpaSolarOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  Felpa Pulsar
                </label>
                <select
                  name="tagliaFelpaPulsar"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                >
                  <option value="">— Seleziona —</option>
                  {memberOptions?.tagliaFelpaPulsarOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              {[ ["tagliaTshirtBorealis", "T-shirt BOREALIS"], ["tagliaCanottaBorealis", "Canotta BOREALIS"], ["tagliaLongSlaveBorealis", "Long Slave BOREALIS"] ].map(([name, label]) => (
                <div key={name}>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">{label}</label>
                  <select name={name} className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white">
                    <option value="">— Seleziona —</option>
                    {memberOptions?.tagliaBorealisOptions.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                </div>
              ))}
              {[ ["manicottiBorealis", "Manicotti BOREALIS"], ["fasciaBorealis", "Fascia BOREALIS"] ].map(([name, label]) => (
                <div key={name}>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">{label}</label>
                  <select name={name} className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white">
                    <option value="">— Seleziona —</option><option value="SI">SI</option><option value="NO">NO</option>
                  </select>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4">
            <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Note
            </label>
            <textarea
              name="notes"
              rows={2}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
            />
          </div>
          <div className="mt-4 flex gap-2">
            <button
              type="submit"
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Salva
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium dark:border-zinc-600"
            >
              Annulla
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
