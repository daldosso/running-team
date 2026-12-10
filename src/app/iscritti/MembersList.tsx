"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Edit2 } from "lucide-react";
import type { Member } from "@/lib/db/schema";
import { deleteMember, deleteMembers, updateMember } from "@/app/actions/members";
import {
  clearTablePreferences,
  saveTablePreferences,
} from "@/app/actions/table-preferences";
import {
  exportMembersAsCSV,
  importMembersFromCSV,
} from "@/app/actions/members-import-export";

const COLUMN_LABELS = [
  "",
  "Nome",
  "Tessera",
  "Codice Fiscale",
  "Cat.",
  "Status",
  "Materiale 2026",
  "Spedizione",
  "Genere",
  "Email",
  "Telefono",
  "Anno Iscrizione",
  "Pagamento",
  "",
];

const DEFAULT_COLUMN_WIDTHS = [
  132, // Selezione + Avatar
  220, // Nome
  110, // Tessera
  190, // Codice Fiscale
  80, // Cat.
  140, // Status
  170, // Materiale 2026
  130, // Spedizione
  90, // Genere
  220, // Email
  130, // Telefono
  130, // Anno Iscrizione
  140, // Pagamento
  80, // Azioni
];

const ITEMS_PER_PAGE_OPTIONS = [10, 25, 50, 100];
const PAYMENT_STATUS_OPTIONS = [
  { value: "", label: "Tutti" },
  { value: "pending", label: "In attesa" },
  { value: "completed", label: "Completato" },
  { value: "failed", label: "Fallito" },
  { value: "refunded", label: "Rimborsato" },
];
const PAYMENT_STATUS_LABELS = new Map(
  PAYMENT_STATUS_OPTIONS.filter((item) => item.value).map((item) => [item.value, item.label] as const)
);

const getAnnoIscrizione = (member: Member) =>
  member.annoIscrizione ?? (member.createdAt ? new Date(member.createdAt).getFullYear() : null);

const getPaymentStatus = (
  member: Member,
  latestPaymentByMember?: Map<
    string,
    {
      status: string;
      amount: string;
      paidAt: Date | null;
      createdAt: Date;
    }
  >
) => member.paymentStatus ?? latestPaymentByMember?.get(member.id)?.status ?? null;

const getPaymentLabel = (status: string | null) =>
  status ? PAYMENT_STATUS_LABELS.get(status) ?? status : "—";

type ImportFeedback = {
  message: string;
  details?: string[];
};

const normalizeColumnOrder = (order?: number[]) => {
  const base = COLUMN_LABELS.map((_, index) => index);
  if (!order || order.length === 0) return base;
  const filtered = order.filter(
    (value) =>
      Number.isFinite(value) &&
      Number.isInteger(value) &&
      value >= 0 &&
      value < base.length
  );
  const withoutFixed = filtered.filter((value) => value !== 0 && value !== 13);
  const used = new Set(withoutFixed);
  const normalized = [0, ...withoutFixed];
  base.forEach((index) => {
    if (index === 0 || index === 13) return;
    if (!used.has(index)) normalized.push(index);
  });
  normalized.push(13);
  return normalized;
};

const normalizeColumnWidths = (widths?: number[]) => {
  const next = DEFAULT_COLUMN_WIDTHS.map((value, index) => {
    const candidate = widths?.[index];
    if (typeof candidate !== "number" || !Number.isFinite(candidate)) return value;
    return Math.max(80, Math.round(candidate));
  });
  return next;
};

const getSortableValue = (
  member: Member,
  index: number,
  latestPaymentByMember?: Map<
    string,
    {
      status: string;
      amount: string;
      paidAt: Date | null;
      createdAt: Date;
    }
  >
) => {
  switch (index) {
    case 1:
      return `${member.firstName ?? ""} ${member.lastName ?? ""}`.trim();
    case 2:
      return member.tessera ?? "";
    case 3:
      return member.codiceFiscale ?? "";
    case 4:
      return member.categoria ?? "";
    case 5:
      return member.status ?? "";
    case 6:
      return member.materiale2026Consegna ?? "";
    case 7:
      return member.spedizione ?? "";
    case 8:
      return member.genere ?? "";
    case 9:
      return member.email ?? "";
    case 10:
      return member.phone ?? "";
    case 11:
      return getAnnoIscrizione(member)?.toString() ?? "";
    case 12:
      return getPaymentStatus(member, latestPaymentByMember) ?? "";
    default:
      return "";
  }
};

export function MembersList({
  members: list,
  latestPaymentByMember,
  memberOptions,
  initialColumnOrder,
  initialColumnWidths,
  initialSortColumn,
  initialSortDirection,
  initialSearchQuery,
}: {
  members: Member[];
  latestPaymentByMember?: Map<string, {
    status: string;
    amount: string;
    paidAt: Date | null;
    createdAt: Date;
  }>;
  memberOptions?: {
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
  initialColumnOrder?: number[];
  initialColumnWidths?: number[];
  initialSortColumn?: number | null;
  initialSortDirection?: "asc" | "desc";
  initialSearchQuery?: string;
}) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"profilo" | "dettagli">("profilo");
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [colWidths, setColWidths] = useState<number[]>(
    () => normalizeColumnWidths(initialColumnWidths)
  );
  const [columnOrder, setColumnOrder] = useState<number[]>(
    () => normalizeColumnOrder(initialColumnOrder)
  );
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [sortState, setSortState] = useState<{
    index: number | null;
    direction: "asc" | "desc";
  }>({
    index: typeof initialSortColumn === "number" ? initialSortColumn : null,
    direction: initialSortDirection ?? "asc",
  });
  const [searchTerm, setSearchTerm] = useState(initialSearchQuery ?? "");
  const [debouncedSearch, setDebouncedSearch] = useState(
    initialSearchQuery ?? ""
  );
  const resizeRef = useRef<{
    index: number;
    startX: number;
    startWidth: number;
  } | null>(null);
  const dragRef = useRef<number | null>(null);
  const didMountRef = useRef(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importFeedback, setImportFeedback] = useState<ImportFeedback | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isDeletingSelected, setIsDeletingSelected] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);
  const tableScrollRef = useRef<HTMLDivElement | null>(null);
  const [filters, setFilters] = useState<{
    status: string | null;
    genere: string | null;
    annoIscrizione: number | null;
    payment: string | null;
  }>({
    status: null,
    genere: null,
    annoIscrizione: null,
    payment: null,
  });
  const hasActiveFilters = Boolean(
    filters.status || filters.genere || filters.annoIscrizione || filters.payment
  );

  const readImportFileAsCSV = async (file: File): Promise<string> => {
    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith(".csv")) {
      return await file.text();
    }

    if (lowerName.endsWith(".xlsx") || lowerName.endsWith(".xls")) {
      const XLSX = await import("xlsx");
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: "array" });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        throw new Error("Nessun foglio trovato nel file Excel.");
      }
      const worksheet = workbook.Sheets[firstSheetName];
      return XLSX.utils.sheet_to_csv(worksheet);
    }

    throw new Error("Formato file non supportato. Usa CSV o Excel.");
  };

  const renderImportFeedback = () => {
    if (!importFeedback) return null;

    return (
      <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
        <p className="font-medium">{importFeedback.message}</p>
        {importFeedback.details && importFeedback.details.length > 0 ? (
          <ul className="mt-1 list-disc space-y-1 pl-4">
            {importFeedback.details.map((detail, index) => (
              <li key={`${detail}-${index}`}>{detail}</li>
            ))}
          </ul>
        ) : null}
      </div>
    );
  };

  useEffect(() => {
    didMountRef.current = true;
  }, []);

  useEffect(() => {
    if (!didMountRef.current) return;
    const timeout = window.setTimeout(() => {
      void saveTablePreferences("iscritti", {
        columnOrder,
        columnWidths: colWidths,
        sortColumn: sortState.index,
        sortDirection: sortState.direction,
        searchQuery: searchTerm,
      });
    }, 500);
    return () => window.clearTimeout(timeout);
  }, [columnOrder, colWidths, sortState, searchTerm]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchTerm]);

  const filteredList = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();
    let result = list;

    // Applica search
    if (query) {
      result = result.filter((member) => {
        const fields = [
          member.firstName,
          member.lastName,
          member.email,
          member.phone,
          member.tessera,
          member.codiceFiscale,
          member.categoria,
          member.status,
          member.materiale2026Consegna,
          member.spedizione,
          member.genere,
          member.luogoNascita,
          member.indirizzo,
          member.cap,
          member.citta,
          member.prov,
          member.notes,
        ];
        return fields.some((value) =>
          (value ?? "").toLowerCase().includes(query)
        );
      });
    }

    // Applica filtri
    if (filters.status) {
      result = result.filter((m) => m.status === filters.status);
    }
    if (filters.genere) {
      result = result.filter((m) => m.genere === filters.genere);
    }
    if (filters.annoIscrizione) {
      result = result.filter((m) =>
        getAnnoIscrizione(m) === filters.annoIscrizione
      );
    }
    if (filters.payment) {
      result = result.filter((m) =>
        getPaymentStatus(m, latestPaymentByMember) === filters.payment
      );
    }

    return result;
  }, [list, debouncedSearch, filters, latestPaymentByMember]);

  const sortedList = useMemo(() => {
    if (sortState.index === null) return filteredList;
    const sortIndex = sortState.index;
    const next = [...filteredList];
    const direction = sortState.direction === "asc" ? 1 : -1;
    next.sort((a, b) => {
      const valueA = getSortableValue(a, sortIndex, latestPaymentByMember);
      const valueB = getSortableValue(b, sortIndex, latestPaymentByMember);
      return valueA.localeCompare(valueB, "it", { sensitivity: "base" }) * direction;
    });
    return next;
  }, [filteredList, latestPaymentByMember, sortState]);

  const totalPages = Math.max(1, Math.ceil(sortedList.length / itemsPerPage));

  const paginatedList = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return sortedList.slice(startIndex, startIndex + itemsPerPage);
  }, [currentPage, itemsPerPage, sortedList]);

  const visibleMemberIds = useMemo(
    () => paginatedList.map((member) => member.id),
    [paginatedList]
  );

  const selectedVisibleCount = useMemo(
    () => visibleMemberIds.filter((id) => selectedIds.includes(id)).length,
    [visibleMemberIds, selectedIds]
  );

  const allVisibleSelected =
    visibleMemberIds.length > 0 && selectedVisibleCount === visibleMemberIds.length;

  useEffect(() => {
    const handleMove = (event: MouseEvent) => {
      if (!resizeRef.current) return;
      const { index, startX, startWidth } = resizeRef.current;
      const delta = event.clientX - startX;
      const nextWidth = Math.max(80, startWidth + delta);
      setColWidths((prev) => {
        if (prev[index] === nextWidth) return prev;
        const next = [...prev];
        next[index] = nextWidth;
        return next;
      });
    };

    const handleUp = () => {
      resizeRef.current = null;
      document.body.classList.remove("select-none");
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
  }, []);

  useEffect(() => {
    if (!editingId) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setEditingId(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editingId]);

  useEffect(() => {
    if (!editingId) return;
    const current = list.find((m) => m.id === editingId);
    setActiveTab("profilo");
    setPhotoPreview(current?.photoUrl ? `/api/members/photo/${current.id}` : null);
    setPhotoError(null);
  }, [editingId, list]);

  useEffect(() => {
    setSelectedIds((prev) => prev.filter((id) => list.some((member) => member.id === id)));
  }, [list]);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, filters]);

  useEffect(() => {
    setCurrentPage((prev) => Math.min(prev, totalPages));
  }, [totalPages]);

  useEffect(() => {
    setCurrentPage(1);
  }, [itemsPerPage]);

  const uploadMemberPhoto = async (memberId: string, file: File) => {
    setPhotoUploading(true);
    setPhotoError(null);
    try {
      const formData = new FormData();
      formData.set("memberId", memberId);
      formData.set("file", file);
      const res = await fetch("/api/members/photo", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as { ok?: boolean; url?: string; error?: string };
      if (!res.ok) {
        setPhotoError(data.error || "Upload fallito");
        return;
      }
      setPhotoPreview(
        data.url ? `/api/members/photo/${memberId}?t=${Date.now()}` : null
      );
      router.refresh();
    } catch {
      setPhotoError("Upload fallito");
    } finally {
      setPhotoUploading(false);
    }
  };

  const removeMemberPhoto = async (memberId: string) => {
    setPhotoUploading(true);
    setPhotoError(null);
    try {
      const res = await fetch("/api/members/photo", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setPhotoError(data.error || "Operazione non riuscita");
        return;
      }
      setPhotoPreview(null);
      router.refresh();
    } catch {
      setPhotoError("Operazione non riuscita");
    } finally {
      setPhotoUploading(false);
    }
  };

  const statusRingClass = (status?: string | null) => {
    const normalized = status?.trim().toLowerCase();
    switch (normalized) {
      case "attivo":
      case "attiva":
      case "active":
        return "ring-2 ring-emerald-500/70";
      case "in sospeso":
      case "pending":
        return "ring-2 ring-amber-500/70";
      case "scaduto":
      case "scaduta":
      case "inactive":
        return "ring-2 ring-rose-500/70";
      default:
        return "ring-1 ring-zinc-200 dark:ring-zinc-700";
    }
  };

  const materialBadgeClass = (value?: string | null) => {
    const normalized = value?.trim().toLowerCase();
    if (normalized === "con") {
      return "border-emerald-400/30 bg-emerald-500/12 text-emerald-300";
    }
    if (normalized === "non") {
      return "border-zinc-400/20 bg-zinc-500/10 text-zinc-300";
    }
    return "border-zinc-400/20 bg-zinc-500/10 text-zinc-300";
  };

  const isDraggableColumn = (index: number) => index !== 0 && index !== 13;
  const isDroppableColumn = (index: number) => index !== 0 && index !== 13;
  const isSortableColumn = (index: number) => index >= 1 && index <= 12;
  const isEmpty = list.length === 0;
  const hasNoResults = !isEmpty && sortedList.length === 0;
  const pageStart = sortedList.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const pageEnd = Math.min(currentPage * itemsPerPage, sortedList.length);

  const toggleMemberSelection = (memberId: string) => {
    setSelectedIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  };

  const toggleVisibleSelection = () => {
    setSelectedIds((prev) => {
      if (allVisibleSelected) {
        return prev.filter((id) => !visibleMemberIds.includes(id));
      }

      return Array.from(new Set([...prev, ...visibleMemberIds]));
    });
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0 || isDeletingSelected) return;
    const count = selectedIds.length;
    const confirmed = confirm(
      `Eliminare ${count} ${count === 1 ? "iscritto selezionato" : "iscritti selezionati"}?`
    );
    if (!confirmed) return;

    setIsDeletingSelected(true);
    try {
      const result = await deleteMembers(selectedIds);
      if (!result.ok) {
        alert(result.error || "Eliminazione multipla fallita");
        return;
      }
      if (editingId && selectedIds.includes(editingId)) {
        setEditingId(null);
      }
      setSelectedIds([]);
      router.refresh();
    } finally {
      setIsDeletingSelected(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-col gap-2 border-b border-zinc-200 px-3 py-2 text-xs text-zinc-500 dark:border-zinc-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Cerca iscritti..."
            className="h-8 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm text-zinc-700 shadow-sm placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 sm:w-64"
          />
          {searchTerm ? (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              className="rounded-md px-2 py-1 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              Pulisci
            </button>
          ) : null}
          <span className="text-zinc-400">
            {filteredList.length} / {list.length} iscritti
          </span>
        </div>
        <button
          type="button"
          onClick={async () => {
            await clearTablePreferences("iscritti");
            setColumnOrder(normalizeColumnOrder(undefined));
            setColWidths(normalizeColumnWidths(undefined));
            setSortState({ index: null, direction: "asc" });
            setSearchTerm("");
          }}
          className="rounded-md px-2 py-1 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
        >
          Ripristina colonne
        </button>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-xs text-zinc-500">
            <span>Righe</span>
            <select
              value={itemsPerPage}
              onChange={(event) => setItemsPerPage(Number(event.target.value))}
              className="h-8 rounded-md border border-zinc-200 bg-white px-2 text-sm text-zinc-700 shadow-sm focus:border-zinc-400 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              {ITEMS_PER_PAGE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={async () => {
              const result = await exportMembersAsCSV();
              if (!result.ok) {
                alert("Export fallito: " + result.error);
                return;
              }
              const blob = new Blob([result.csv!], { type: "text/csv" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = result.fileName!;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="rounded-md px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            ↓ Export CSV
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            disabled={isImporting}
            className="rounded-md px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-60 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            {isImporting ? "Importando..." : "↑ Import CSV/XLSX"}
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            style={{ display: "none" }}
            onChange={async (e) => {
              const file = e.currentTarget.files?.[0];
              if (!file) return;
              setIsImporting(true);
              setImportFeedback(null);
              try {
                const content = await readImportFileAsCSV(file);
                const result = await importMembersFromCSV(content);
                if (!result.ok) {
                  setImportFeedback({
                    message: result.error || "Errore sconosciuto",
                    details: "details" in result && Array.isArray(result.details) ? result.details : [],
                  });
                } else {
                  if (result.errors?.length) {
                    setImportFeedback({
                      message:
                        result.message ||
                        `Import completato con ${result.errors.length} ${result.errors.length === 1 ? "errore" : "errori"}.`,
                      details: result.errors,
                    });
                  }
                  alert(
                    `Import completato: ${result.imported} nuovi iscritti, ${result.updated ?? 0} aggiornati.${result.errors ? " " + result.errors.length + " errori." : ""}`
                  );
                  router.refresh();
                }
              } catch (err) {
                const error = err as Error;
                setImportFeedback({
                  message: "Import fallito",
                  details: [error.message],
                });
              } finally {
                setIsImporting(false);
                e.currentTarget.value = "";
              }
            }}
          />
        </div>
      </div>
      {renderImportFeedback()}
      {isEmpty ? (
        <p className="rounded-xl border border-dashed border-zinc-300 py-8 text-center text-zinc-500 dark:border-zinc-600">
          Nessun iscritto. Aggiungi il primo con &quot;+ Nuovo iscritto&quot; oppure importa un file.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-800/40">
            <div className="text-zinc-500 dark:text-zinc-400">
              {selectedIds.length > 0
                ? `${selectedIds.length} selezionati`
                : "Seleziona più iscritti per eliminarli in blocco"}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleVisibleSelection}
                className="rounded-md px-2 py-1 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
              >
                {allVisibleSelected ? "Deseleziona visibili" : "Seleziona visibili"}
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                disabled={selectedIds.length === 0 || isDeletingSelected}
                className="rounded-md px-2 py-1 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 disabled:cursor-not-allowed disabled:opacity-60 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
              >
                Pulisci selezione
              </button>
              <button
                type="button"
                onClick={handleDeleteSelected}
                disabled={selectedIds.length === 0 || isDeletingSelected}
                className="rounded-md bg-red-600 px-2 py-1 font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-red-700 dark:hover:bg-red-600"
              >
                {isDeletingSelected ? "Elimino..." : "Elimina selezionati"}
              </button>
            </div>
          </div>
          <div className="border-b border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-800/50">
            <button
              type="button"
              onClick={() => setFilterOpen(!filterOpen)}
              className="text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
            >
              {filterOpen ? "▼ Filtri" : "▶ Filtri"}
            </button>
            {filterOpen && (
              <div className="mt-3 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setFilters({
                        status: null,
                        genere: null,
                        annoIscrizione: null,
                        payment: null,
                      })
                    }
                    disabled={!hasActiveFilters}
                    className="rounded-md border border-zinc-200 px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                  >
                    Pulisci filtri
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
                  <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                Status
              </label>
              <select
                value={filters.status || ""}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    status: e.target.value || null,
                  }))
                }
                className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              >
                <option value="">— Tutti —</option>
                {(memberOptions?.statusOptions || []).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                Genere
              </label>
              <select
                value={filters.genere || ""}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    genere: e.target.value || null,
                  }))
                }
                className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              >
                <option value="">— Tutti —</option>
                {(memberOptions?.genereOptions || []).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                Anno Iscrizione
              </label>
              <select
                value={filters.annoIscrizione || ""}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    annoIscrizione: e.target.value ? parseInt(e.target.value) : null,
                  }))
                }
                className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              >
                <option value="">— Tutti —</option>
                {Array.from(
                  new Set(
                    list
                      .map((m) => getAnnoIscrizione(m))
                      .filter((y) => y !== null)
                  )
                )
                  .sort((a, b) => (b ?? 0) - (a ?? 0))
                  .map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                Pagamento
              </label>
              <select
                value={filters.payment || ""}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    payment: e.target.value || null,
                  }))
                }
                className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
              >
                <option value="">— Tutti —</option>
                {PAYMENT_STATUS_OPTIONS.slice(1).map((status) => (
                  <option key={status.value} value={status.value}>
                    {status.label}
                  </option>
                ))}
              </select>
            </div>
            </div>
          </div>
        )}
      </div>
      <div ref={tableScrollRef} className="overflow-x-auto">
        <table className="min-w-[1800px] w-full table-fixed text-left text-sm whitespace-nowrap">
        <thead>
          <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/50">
            {columnOrder.map((colIndex) => {
              const label = COLUMN_LABELS[colIndex];
              const isSticky = colIndex === 13;
              const isDraggable = isDraggableColumn(colIndex);
              const isDroppable = isDroppableColumn(colIndex);
              const isSortable = isSortableColumn(colIndex);
              const isSorted = sortState.index === colIndex;
              const isDragOver = dragOverIndex === colIndex && isDroppable;
              const isSelectionColumn = colIndex === 0;
              return (
                <th
                  key={`col-${colIndex}`}
                  style={{ width: colWidths[colIndex] }}
                  draggable={isDraggable}
                  onDragStart={(event) => {
                    if (!isDraggable) return;
                    dragRef.current = colIndex;
                    setDragOverIndex(null);
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", String(colIndex));
                  }}
                  onDragOver={(event) => {
                    if (!isDroppable) return;
                    if (dragRef.current === null || dragRef.current === colIndex) return;
                    event.preventDefault();
                    setDragOverIndex(colIndex);
                  }}
                  onDragLeave={() => {
                    if (dragOverIndex === colIndex) setDragOverIndex(null);
                  }}
                  onDrop={(event) => {
                    if (!isDroppable) return;
                    event.preventDefault();
                    const from = dragRef.current;
                    if (from === null || from === colIndex) return;
                    setColumnOrder((prev) => {
                      if (!prev.includes(from)) return prev;
                      const next = prev.filter((i) => i !== from);
                      const targetPos = next.indexOf(colIndex);
                      if (targetPos === -1) return prev;
                      next.splice(targetPos, 0, from);
                      return next;
                    });
                    dragRef.current = null;
                    setDragOverIndex(null);
                  }}
                  onDragEnd={() => {
                    dragRef.current = null;
                    setDragOverIndex(null);
                  }}
                  className={`group relative px-4 py-3 font-medium${
                    isSticky ? " sticky right-0 z-10 bg-zinc-50 dark:bg-zinc-800/50" : ""
                  }${isDraggable ? " cursor-grab" : ""}${
                    isDragOver ? " ring-2 ring-inset ring-zinc-400/60" : ""
                  }`}
                >
                  {isSelectionColumn ? (
                    <label className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleVisibleSelection}
                        aria-label="Seleziona tutti gli iscritti visibili"
                        className="h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-400 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100"
                      />
                      <span className="select-none">Sel.</span>
                    </label>
                  ) : isSortable ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSortState((prev) => {
                          if (prev.index === colIndex) {
                            return {
                              index: colIndex,
                              direction: prev.direction === "asc" ? "desc" : "asc",
                            };
                          }
                          return { index: colIndex, direction: "asc" };
                        });
                      }}
                      className="inline-flex items-center gap-1 text-left"
                    >
                      <span className="select-none">{label}</span>
                      <span className="text-[10px] text-zinc-400">
                        {isSorted ? (sortState.direction === "asc" ? "▲" : "▼") : "↕"}
                      </span>
                    </button>
                  ) : (
                    <span className="select-none">{label}</span>
                  )}
                  {label ? (
                    <button
                      type="button"
                      draggable={false}
                      onMouseDown={(event) => {
                        resizeRef.current = {
                          index: colIndex,
                          startX: event.clientX,
                          startWidth: colWidths[colIndex],
                        };
                        document.body.classList.add("select-none");
                      }}
                      className="absolute right-0 top-0 h-full w-2 cursor-col-resize"
                      aria-label={`Ridimensiona colonna ${label}`}
                    />
                  ) : null}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {paginatedList.map((m) => {
            const isEditing = editingId === m.id;
            const serverPhoto = m.photoUrl ? `/api/members/photo/${m.id}` : null;
            const currentPhoto = isEditing ? photoPreview ?? serverPhoto : serverPhoto;

            const cells = [
              <td
                key={`avatar-${m.id}`}
                className="px-4 py-3"
                style={{ width: colWidths[0], minWidth: colWidths[0] }}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(m.id)}
                    onChange={() => toggleMemberSelection(m.id)}
                    aria-label={`Seleziona ${m.firstName} ${m.lastName}`}
                    className="h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-400 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={() => setEditingId(m.id)}
                    className={`flex h-10 w-10 min-h-10 min-w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-200 bg-zinc-100 text-[10px] font-semibold leading-none text-zinc-500 transition hover:scale-[1.02] hover:shadow-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 ${statusRingClass(
                      m.status
                    )}`}
                    aria-label={`Modifica ${m.firstName} ${m.lastName}`}
                    title="Modifica iscritto"
                  >
                    {currentPhoto ? (
                      <img
                        src={currentPhoto}
                        alt={`${m.firstName} ${m.lastName}`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span>
                        {`${m.firstName?.[0] ?? ""}${m.lastName?.[0] ?? ""}`.toUpperCase()}
                      </span>
                    )}
                  </button>
                </div>
              </td>,
              <td key={`nome-${m.id}`} className="px-4 py-3" style={{ width: colWidths[1] }}>
                {m.firstName} {m.lastName}
              </td>,
              <td
                key={`tessera-${m.id}`}
                className="px-4 py-3 text-zinc-600 dark:text-zinc-400"
                style={{ width: colWidths[2] }}
              >
                {m.tessera ?? "—"}
              </td>,
              <td
                key={`cf-${m.id}`}
                className="px-4 py-3 text-zinc-600 dark:text-zinc-400"
                style={{ width: colWidths[3] }}
              >
                {m.codiceFiscale ?? "—"}
              </td>,
              <td
                key={`cat-${m.id}`}
                className="px-4 py-3 text-zinc-600 dark:text-zinc-400"
                style={{ width: colWidths[4] }}
              >
                {m.categoria ?? "—"}
              </td>,
              <td
                key={`status-${m.id}`}
                className="px-4 py-3 text-zinc-600 dark:text-zinc-400"
                style={{ width: colWidths[5] }}
              >
                {m.status ?? "—"}
              </td>,
              <td
                key={`materiale-${m.id}`}
                className="px-4 py-3 text-zinc-600 dark:text-zinc-400"
                style={{ width: colWidths[6] }}
              >
                {m.materiale2026Consegna ? (
                  <span
                    className={`inline-flex min-w-[3.25rem] items-center justify-center rounded-md border px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] ${materialBadgeClass(
                      m.materiale2026Consegna
                    )}`}
                  >
                    {m.materiale2026Consegna}
                  </span>
                ) : (
                  "—"
                )}
              </td>,
              <td
                key={`spedizione-${m.id}`}
                className="px-4 py-3 text-zinc-600 dark:text-zinc-400"
                style={{ width: colWidths[7] }}
              >
                {m.spedizione ?? "—"}
              </td>,
              <td
                key={`genere-${m.id}`}
                className="px-4 py-3 text-zinc-600 dark:text-zinc-400"
                style={{ width: colWidths[8] }}
              >
                {m.genere ?? "—"}
              </td>,
              <td
                key={`email-${m.id}`}
                className="px-4 py-3 text-zinc-600 dark:text-zinc-400"
                style={{ width: colWidths[9] }}
              >
                {m.email}
              </td>,
              <td
                key={`telefono-${m.id}`}
                className="px-4 py-3 text-zinc-600 dark:text-zinc-400"
                style={{ width: colWidths[10] }}
              >
                {m.phone ?? "—"}
              </td>,
              <td
                key={`anno-iscrizione-${m.id}`}
                className="px-4 py-3 text-zinc-600 dark:text-zinc-400"
                style={{ width: colWidths[11] }}
              >
                {getAnnoIscrizione(m)?.toString() ?? "—"}
              </td>,
              <td
                key={`pagamento-${m.id}`}
                className="px-4 py-3 text-zinc-600 dark:text-zinc-400"
                style={{ width: colWidths[12] }}
              >
                {getPaymentLabel(getPaymentStatus(m, latestPaymentByMember))}
              </td>,
              <td
                key={`azioni-${m.id}`}
                className="sticky right-0 z-10 bg-white px-4 py-3 dark:bg-zinc-900"
                style={{ width: colWidths[13] }}
              >
                {!isEditing ? (
                  <div className="flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setEditingId(m.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-zinc-500 transition-colors hover:border-zinc-200 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-white"
                      aria-label="Modifica iscritto"
                    >
                      <Edit2 size={16} />
                    </button>
                    <form
                      action={async () => {
                        await deleteMember(m.id);
                      }}
                      onSubmit={(e) => {
                        if (!confirm("Eliminare questo iscritto?")) e.preventDefault();
                      }}
                    >
                      <button
                        type="submit"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-red-500 transition-colors hover:border-red-200/60 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:border-red-900/60 dark:hover:bg-red-950/30 dark:hover:text-red-300"
                        aria-label="Elimina iscritto"
                      >
                        <Trash2 size={16} />
                      </button>
                    </form>
                  </div>
                ) : (
                  <span className="text-xs text-zinc-500">In modifica</span>
                )}
              </td>,
            ];

            return (
              <Fragment key={m.id}>
                <tr
                  className="cursor-pointer border-b border-zinc-100 transition-colors duration-150 hover:bg-zinc-100/70 last:border-0 dark:border-zinc-800 dark:hover:bg-zinc-800/45"
                  onDoubleClick={() => setEditingId(m.id)}
                >
                  {columnOrder.map((colIndex) => cells[colIndex])}
                </tr>
                {isEditing && (
                  <tr>
                    <td colSpan={14} className="p-0">
                      <div className="fixed inset-0 z-50">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="absolute inset-0 bg-black/50"
                          aria-label="Chiudi modifica iscritto"
                        />
                        <div className="absolute inset-x-0 top-6 mx-auto w-full max-w-5xl px-4 sm:px-6">
                          <form
                            action={async (fd) => {
                              await updateMember(m.id, {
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
                            annoIscrizione: (fd.get("annoIscrizione") as string) || undefined,
                            materiale2026Consegna:
                              (fd.get("materiale2026Consegna") as string) || undefined,
                            spedizione: (fd.get("spedizione") as string) || undefined,
                            genere: (fd.get("genere") as string) || undefined,
                            paymentStatus: (fd.get("paymentStatus") as string) || undefined,
                            tagliaMagliaCotone:
                              (fd.get("tagliaMagliaCotone") as string) || undefined,
                            tagliaMagliaSolar:
                              (fd.get("tagliaMagliaSolar") as string) || undefined,
                            tagliaMagliaPulsar:
                              (fd.get("tagliaMagliaPulsar") as string) || undefined,
                            tagliaCanottaSolar:
                              (fd.get("tagliaCanottaSolar") as string) || undefined,
                            tagliaCanottaPulsar:
                              (fd.get("tagliaCanottaPulsar") as string) || undefined,
                            tagliaFelpaSolar:
                              (fd.get("tagliaFelpaSolar") as string) || undefined,
                            tagliaFelpaPulsar:
                              (fd.get("tagliaFelpaPulsar") as string) || undefined,
                            tagliaTshirtBorealis: (fd.get("tagliaTshirtBorealis") as string) || undefined,
                            tagliaCanottaBorealis: (fd.get("tagliaCanottaBorealis") as string) || undefined,
                            tagliaLongSlaveBorealis: (fd.get("tagliaLongSlaveBorealis") as string) || undefined,
                            manicottiBorealis: (fd.get("manicottiBorealis") as string) || undefined,
                            fasciaBorealis: (fd.get("fasciaBorealis") as string) || undefined,
                            notes: (fd.get("notes") as string) || undefined,
                              });
                              setEditingId(null);
                            }}
                            className="relative mx-auto max-h-[80vh] w-full overflow-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900 sm:p-8"
                          >
                            <div className="mb-4 flex items-start justify-between">
                              <div>
                                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                  Modifica iscritto
                                </p>
                                <p className="text-xs text-zinc-500">
                                  {m.firstName} {m.lastName}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="rounded-md p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                aria-label="Chiudi"
                              >
                                <svg
                                  viewBox="0 0 24 24"
                                  className="h-4 w-4"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="1.8"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                >
                                  <path d="M6 6l12 12" />
                                  <path d="M18 6l-12 12" />
                                </svg>
                              </button>
                            </div>
                                                                            <div className="mb-6 flex gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-700">
                              <button
                                type="button"
                                onClick={() => setActiveTab("profilo")}
                                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                  activeTab === "profilo"
                                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                                    : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-300 dark:hover:text-white"
                                }`}
                              >
                                Profilo
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveTab("dettagli")}
                                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                  activeTab === "dettagli"
                                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                                    : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-300 dark:hover:text-white"
                                }`}
                              >
                                Dettagli
                              </button>
                            </div>

                            {activeTab === "profilo" ? (
                              <div key="profilo" className="space-y-5">
                                <div className="grid gap-6 md:grid-cols-[190px_1fr]">
                                  <div>
                                    <div className="flex h-36 w-36 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 text-xs text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800">
                                      {currentPhoto ? (
                                        <img
                                          src={currentPhoto}
                                          alt={`Foto ${m.firstName} ${m.lastName}`}
                                          className="h-full w-full object-cover"
                                        />
                                      ) : (
                                        <span>Nessuna foto</span>
                                      )}
                                    </div>
                                    <div className="mt-3 space-y-2">
                                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                        Immagine iscritto
                                      </label>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        onChange={(event) => {
                                          const file = event.target.files?.[0];
                                          if (file) void uploadMemberPhoto(m.id, file);
                                          event.currentTarget.value = "";
                                        }}
                                        className="block w-full text-xs text-zinc-600 file:mr-3 file:rounded-lg file:border-0 file:bg-zinc-200 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-zinc-800 hover:file:bg-zinc-300 dark:text-zinc-300 dark:file:bg-zinc-700 dark:file:text-zinc-100 dark:hover:file:bg-zinc-600"
                                      />
                                      {photoError && (
                                        <p className="text-xs text-red-600 dark:text-red-400">{photoError}</p>
                                      )}
                                      <div className="flex gap-2">
                                        {currentPhoto && (
                                          <button
                                            type="button"
                                            onClick={() => void removeMemberPhoto(m.id)}
                                            disabled={photoUploading}
                                            className="rounded-md border border-zinc-300 px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-600 dark:text-zinc-200 dark:hover:bg-zinc-800"
                                          >
                                            Rimuovi foto
                                          </button>
                                        )}
                                        {photoUploading && (
                                          <span className="text-xs text-zinc-500">Aggiornamento…</span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="space-y-5">
                                    <div className="grid gap-5 md:grid-cols-2">
                                      <div>
                                        <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                          Nome
                                        </label>
                                        <input
                                          name="firstName"
                                          required
                                          defaultValue={m.firstName}
                                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                        />
                                      </div>
                                      <div>
                                        <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                          Cognome
                                        </label>
                                        <input
                                          name="lastName"
                                          required
                                          defaultValue={m.lastName}
                                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                        />
                                      </div>
                                    </div>
                                    <div>
                                      <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                        Email
                                      </label>
                                      <input
                                        name="email"
                                        type="email"
                                        required
                                        defaultValue={m.email}
                                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                      />
                                    </div>
                                    <div className="grid gap-5 md:grid-cols-2">
                                      <div>
                                        <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                          Telefono
                                        </label>
                                        <input
                                          name="phone"
                                          type="tel"
                                          defaultValue={m.phone ?? ""}
                                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                        />
                                      </div>
                                      <div>
                                        <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                          Data di nascita
                                        </label>
                                        <input
                                          name="birthDate"
                                          type="date"
                                          defaultValue={m.birthDate ?? ""}
                                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                        />
                                      </div>
                                    </div>
                                  </div>
                                </div>
                                <div className="grid gap-5 md:grid-cols-2">
                                  <div>
                                    <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                      Tessera
                                    </label>
                                    <input
                                      name="tessera"
                                      defaultValue={m.tessera ?? ""}
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                    />
                                  </div>
                                  <div>
                                    <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                      Codice Fiscale
                                    </label>
                                    <input
                                      name="codiceFiscale"
                                      defaultValue={m.codiceFiscale ?? ""}
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                    />
                                  </div>
                                </div>
                                <div className="grid gap-5 md:grid-cols-2">
                                  <div>
                                    <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                      Luogo nascita
                                    </label>
                                    <input
                                      name="luogoNascita"
                                      defaultValue={m.luogoNascita ?? ""}
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                    />
                                  </div>
                                  <div>
                                    <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                      Categoria (Cat.)
                                    </label>
                                    <input
                                      name="categoria"
                                      defaultValue={m.categoria ?? ""}
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                    />
                                  </div>
                                </div>
                                <div className="grid gap-5 md:grid-cols-2">
                                  <div>
                                    <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                      Straniero
                                    </label>
                                    <input
                                      name="straniero"
                                      defaultValue={m.straniero ?? ""}
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                    />
                                  </div>
                                  <div>
                                    <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                      Genere
                                    </label>
                                    <input
                                      name="genere"
                                      defaultValue={m.genere ?? ""}
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                    />
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div key="dettagli" className="space-y-5">
                                <div className="grid gap-5 md:grid-cols-2">
                                  <div>
                                    <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                      Status
                                    </label>
                                    <input
                                      name="status"
                                      defaultValue={m.status ?? ""}
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                    />
                                  </div>
                                  <div>
                                    <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                      Anno iscrizione
                                    </label>
                                    <input
                                      name="annoIscrizione"
                                      type="number"
                                      min="1900"
                                      max="3000"
                                      defaultValue={m.annoIscrizione ?? ""}
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                    />
                                  </div>
                                </div>
                                <div className="grid gap-5 md:grid-cols-2">
                                  <div>
                                    <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                      Materiale 2026 consegnato
                                    </label>
                                    <input
                                      name="materiale2026Consegna"
                                      defaultValue={m.materiale2026Consegna ?? ""}
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                    />
                                  </div>
                                  <div>
                                    <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                      Pagamento
                                    </label>
                                    <select
                                      name="paymentStatus"
                                      defaultValue={m.paymentStatus ?? ""}
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                    >
                                      {PAYMENT_STATUS_OPTIONS.map((status) => (
                                        <option key={status.value || "blank"} value={status.value}>
                                          {status.label}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                                <div className="grid gap-5 md:grid-cols-2">
                                  <div>
                                    <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                      Spedizione
                                    </label>
                                    <input
                                      name="spedizione"
                                      defaultValue={m.spedizione ?? ""}
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                    />
                                  </div>
                                  <div>
                                    <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                      Indirizzo
                                    </label>
                                    <input
                                      name="indirizzo"
                                      defaultValue={m.indirizzo ?? ""}
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                    />
                                  </div>
                                </div>
                                <div className="grid gap-5 md:grid-cols-3">
                                  <div>
                                    <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                      CAP
                                    </label>
                                    <input
                                      name="cap"
                                      defaultValue={m.cap ?? ""}
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                    />
                                  </div>
                                  <div>
                                    <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                      Città
                                    </label>
                                    <input
                                      name="citta"
                                      defaultValue={m.citta ?? ""}
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                    />
                                  </div>
                                  <div>
                                    <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                      Prov.
                                    </label>
                                    <input
                                      name="prov"
                                      defaultValue={m.prov ?? ""}
                                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                    />
                                  </div>
                                </div>

                                <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-5 dark:border-zinc-800 dark:bg-zinc-900">
                                  <p className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                    Taglie
                                  </p>
                                  <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                                    <div>
                                      <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                        Maglia cotone
                                      </label>
                                      <select
                                        name="tagliaMagliaCotone"
                                        defaultValue={m.tagliaMagliaCotone ?? ""}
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
                                        defaultValue={m.tagliaMagliaSolar ?? ""}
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
                                        defaultValue={m.tagliaMagliaPulsar ?? ""}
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
                                        defaultValue={m.tagliaCanottaSolar ?? ""}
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
                                        defaultValue={m.tagliaCanottaPulsar ?? ""}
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
                                        defaultValue={m.tagliaFelpaSolar ?? ""}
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
                                        defaultValue={m.tagliaFelpaPulsar ?? ""}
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
                                    {[ ["tagliaTshirtBorealis", "T-shirt BOREALIS", m.tagliaTshirtBorealis], ["tagliaCanottaBorealis", "Canotta BOREALIS", m.tagliaCanottaBorealis], ["tagliaLongSlaveBorealis", "Long Slave BOREALIS", m.tagliaLongSlaveBorealis] ].map(([name, label, value]) => (
                                      <div key={name as string}>
                                        <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">{label}</label>
                                        <select name={name as string} defaultValue={(value as string | null) ?? ""} className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white">
                                          <option value="">— Seleziona —</option>{memberOptions?.tagliaBorealisOptions.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                                        </select>
                                      </div>
                                    ))}
                                    {[ ["manicottiBorealis", "Manicotti BOREALIS", m.manicottiBorealis], ["fasciaBorealis", "Fascia BOREALIS", m.fasciaBorealis] ].map(([name, label, value]) => (
                                      <div key={name as string}>
                                        <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">{label}</label>
                                        <select name={name as string} defaultValue={(value as string | null) ?? ""} className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white">
                                          <option value="">— Seleziona —</option><option value="SI">SI</option><option value="NO">NO</option>
                                        </select>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                                <div>
                                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                    Note
                                  </label>
                                  <textarea
                                    name="notes"
                                    rows={2}
                                    defaultValue={m.notes ?? ""}
                                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white"
                                  />
                                </div>
                              </div>
                            )}
                            <div className="mt-5 flex gap-2">
                              <button
                                type="submit"
                                className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                              >
                                Salva
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium dark:border-zinc-600"
                              >
                                Annulla
                              </button>
                            </div>
                      </form>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
        </table>
      </div>
      {hasNoResults ? (
        <div className="border-t border-zinc-200 bg-zinc-50 px-3 py-6 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/40 dark:text-zinc-400">
          Nessun iscritto trovato con i filtri correnti.
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 bg-zinc-50 px-3 py-3 text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-800/40 dark:text-zinc-300">
          <span>
            Mostrando {pageStart}-{pageEnd} di {sortedList.length} iscritti
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Precedente
            </button>
            <span className="min-w-24 text-center text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Pagina {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Successiva
            </button>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
}
