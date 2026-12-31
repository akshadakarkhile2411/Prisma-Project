"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Search, X, ChevronLeft, ChevronRight, Plus, Download } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { StatusBadge, formatReason } from "@/components/ui/StatusBadge";
import type { ReturnRequestItem } from "@/types/return";

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

function RequestsListContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlStatus = searchParams.get("status") || "";
  const urlReason = searchParams.get("reason") || "";
  const urlSort = searchParams.get("sort") || "newest";
  const urlPage = Math.max(1, Number(searchParams.get("page")) || 1);
  const urlSearch = searchParams.get("search") || "";

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [requests, setRequests] = useState<ReturnRequestItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const updateParams = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") {
          next.delete(key);
        } else {
          next.set(key, value);
        }
      }
      const qs = next.toString();
      router.push(qs ? `/requests?${qs}` : "/requests");
    },
    [router, searchParams]
  );

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput.trim() !== urlSearch) {
        updateParams({ search: searchInput.trim() || null, page: "1" });
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput, urlSearch, updateParams]);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (urlSearch) params.set("search", urlSearch);
      if (urlStatus) params.set("status", urlStatus);
      if (urlReason) params.set("reason", urlReason);
      if (urlSort) params.set("sort", urlSort);
      params.set("page", String(urlPage));
      params.set("limit", "10");

      const res = await fetch(`/api/requests?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json?.error?.message || "Failed to load requests.");
      }
      setRequests(json.data.requests);
      setPagination(json.data.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load requests.");
    } finally {
      setLoading(false);
    }
  }, [urlSearch, urlStatus, urlReason, urlSort, urlPage]);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchRequests();
    });
  }, [fetchRequests]);

  const hasFilters = Boolean(
    urlSearch || urlStatus || urlReason || urlSort !== "newest"
  );

  function handleExportCsv() {
    if (requests.length === 0) return;
    const headers = [
      "Reference",
      "Customer Name",
      "Customer Email",
      "Order Number",
      "Item Name",
      "SKU",
      "Quantity",
      "Reason",
      "Status",
      "Resolution",
      "Refund Amount",
      "Created At",
    ];
    const escapeCell = (val: unknown) => {
      const str = String(val ?? "");
      return `"${str.replaceAll('"', '""')}"`;
    };
    const rows = requests.map((r) =>
      [
        r.reference,
        r.customer.name,
        r.customer.email,
        r.orderNumber,
        r.itemName,
        r.itemSku ?? "",
        r.quantity,
        r.reason,
        r.status,
        r.resolution ?? "",
        r.refundAmount ?? "",
        r.createdAt,
      ]
        .map(escapeCell)
        .join(",")
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `returndesk-export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Return Requests"
        description="Search, filter, and manage customer return requests."
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={requests.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span>Export CSV</span>
            </button>
            <Link
              href="/requests/new"
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              <span>New Return</span>
            </Link>
          </div>
        }
      />

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search reference, order #, customer name or email..."
              aria-label="Search return requests"
              className="w-full rounded-lg border border-border bg-surface py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-slate-400 focus:outline-none"
            />
          </div>

          <select
            value={urlStatus}
            onChange={(e) =>
              updateParams({ status: e.target.value || null, page: "1" })
            }
            aria-label="Filter by status"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-slate-400 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="OPEN">Open</option>
            <option value="IN_REVIEW">In Review</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="COMPLETED">Completed</option>
          </select>

          <div className="flex gap-2">
            <select
              value={urlReason}
              onChange={(e) =>
                updateParams({ reason: e.target.value || null, page: "1" })
              }
              aria-label="Filter by reason"
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-slate-400 focus:outline-none"
            >
              <option value="">All Reasons</option>
              <option value="DAMAGED">Damaged</option>
              <option value="WRONG_ITEM">Wrong Item</option>
              <option value="SIZE_ISSUE">Size Issue</option>
              <option value="NOT_AS_DESCRIBED">Not as Described</option>
              <option value="CHANGED_MIND">Changed Mind</option>
            </select>

            <select
              value={urlSort}
              onChange={(e) => updateParams({ sort: e.target.value, page: "1" })}
              aria-label="Sort order"
              className="rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-slate-400 focus:outline-none"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
            </select>
          </div>
        </div>

        {hasFilters ? (
          <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
            <span className="text-xs text-muted-foreground">
              Showing {pagination.total} matching request
              {pagination.total === 1 ? "" : "s"}
            </span>
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                router.push("/requests");
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-foreground hover:underline"
            >
              <X className="h-3.5 w-3.5" />
              <span>Clear filters</span>
            </button>
          </div>
        ) : null}
      </Card>

      {error ? (
        <Card className="border-rose-200 bg-rose-50">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-medium text-rose-800">{error}</p>
            <button
              type="button"
              onClick={fetchRequests}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-700"
            >
              Retry
            </button>
          </div>
        </Card>
      ) : null}

      <Card className="overflow-hidden p-0">
        {loading ? (
          <div className="divide-y divide-border p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex animate-pulse items-center justify-between py-4">
                <div className="space-y-2">
                  <div className="h-4 w-32 rounded bg-slate-200" />
                  <div className="h-3 w-48 rounded bg-slate-200" />
                </div>
                <div className="h-6 w-20 rounded-full bg-slate-200" />
              </div>
            ))}
          </div>
        ) : requests.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-foreground">
              No return requests found
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try adjusting your search or filter criteria, or create a new return.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-border bg-surface-muted text-xs font-medium uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {requests.map((req) => (
                  <tr
                    key={req.id}
                    className="transition-colors hover:bg-surface-muted/50"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-medium text-foreground">
                      <Link href={`/requests/${req.id}`} className="hover:underline">
                        {req.reference}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">
                        {req.customer.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {req.customer.email}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-foreground">
                      {req.orderNumber}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-foreground">{req.itemName}</p>
                      <p className="text-xs text-muted-foreground">
                        Qty: {req.quantity}
                        {req.itemSku ? ` · ${req.itemSku}` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {formatReason(req.reason)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={req.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(req.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/requests/${req.id}`}
                        className="rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface-muted"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 ? (
          <div className="flex items-center justify-between border-t border-border px-4 py-3">
            <p className="text-xs text-muted-foreground">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total}{" "}
              total)
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() =>
                  updateParams({ page: String(pagination.page - 1) })
                }
                className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface-muted disabled:opacity-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() =>
                  updateParams({ page: String(pagination.page + 1) })
                }
                className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface-muted disabled:opacity-50"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : null}
      </Card>
    </div>
  );
}

export default function RequestsPage() {
  return (
    <Suspense fallback={<div className="text-sm text-muted-foreground">Loading...</div>}>
      <RequestsListContent />
    </Suspense>
  );
}
