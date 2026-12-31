"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { StatusBadge, formatReason } from "@/components/ui/StatusBadge";
import type { ReturnReason, ReturnRequestItem, ReturnStatus } from "@/types/return";

interface SummaryData {
  total: number;
  statusCounts: Record<ReturnStatus, number>;
  reasonCounts: Record<ReturnReason, number>;
  totalRefundAmount: number;
  refundStatusesIncluded: ReturnStatus[];
  recentRequests: ReturnRequestItem[];
}

export default function OverviewPage() {
  const [data, setData] = useState<SummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/requests/summary", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json?.error?.message || "Failed to load dashboard.");
      }
      setData(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchSummary();
    });
  }, [fetchSummary]);

  const metrics: Array<{ label: string; value: number; href: string }> = data
    ? [
        { label: "Total Active", value: data.total, href: "/requests" },
        { label: "Open", value: data.statusCounts.OPEN, href: "/requests?status=OPEN" },
        {
          label: "In Review",
          value: data.statusCounts.IN_REVIEW,
          href: "/requests?status=IN_REVIEW",
        },
        {
          label: "Approved",
          value: data.statusCounts.APPROVED,
          href: "/requests?status=APPROVED",
        },
        {
          label: "Rejected",
          value: data.statusCounts.REJECTED,
          href: "/requests?status=REJECTED",
        },
        {
          label: "Completed",
          value: data.statusCounts.COMPLETED,
          href: "/requests?status=COMPLETED",
        },
      ]
    : [];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Operations Overview"
        description="Live return metrics, refund totals, and recent activity."
        actions={
          <button
            type="button"
            onClick={fetchSummary}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        }
      />

      {error ? (
        <Card className="border-rose-200 bg-rose-50">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-medium text-rose-800">{error}</p>
            <button
              type="button"
              onClick={fetchSummary}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-700"
            >
              Retry
            </button>
          </div>
        </Card>
      ) : null}

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx} className="animate-pulse">
              <div className="h-4 w-24 rounded bg-slate-200" />
              <div className="mt-3 h-8 w-16 rounded bg-slate-200" />
            </Card>
          ))}
        </div>
      ) : null}

      {data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {metrics.map((m) => (
              <Link key={m.label} href={m.href} className="group block">
                <Card className="transition-colors group-hover:border-slate-300">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    {m.label}
                  </p>
                  <p className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
                    {m.value}
                  </p>
                </Card>
              </Link>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-1">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Total Refund Amount
              </p>
              <p className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
                ${data.totalRefundAmount.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                Includes <span className="font-medium">APPROVED</span> and{" "}
                <span className="font-medium">COMPLETED</span> requests with{" "}
                <span className="font-medium">REFUND</span> resolution.
              </p>

              <div className="mt-6 border-t border-border pt-4">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  By Reason
                </p>
                <div className="mt-3 space-y-2">
                  {(Object.keys(data.reasonCounts) as ReturnReason[]).map(
                    (reason) => (
                      <div
                        key={reason}
                        className="flex items-center justify-between text-sm"
                      >
                        <span className="text-muted-foreground">
                          {formatReason(reason)}
                        </span>
                        <span className="font-mono font-medium text-foreground">
                          {data.reasonCounts[reason]}
                        </span>
                      </div>
                    )
                  )}
                </div>
              </div>
            </Card>

            <Card className="lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-foreground">
                  Recent Return Requests
                </h2>
                <Link
                  href="/requests"
                  className="inline-flex items-center gap-1 text-sm font-medium text-foreground hover:underline"
                >
                  <span>View all</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              {data.recentRequests.length === 0 ? (
                <p className="mt-6 text-sm text-muted-foreground">
                  No active return requests yet.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-border">
                  {data.recentRequests.map((req) => (
                    <Link
                      key={req.id}
                      href={`/requests/${req.id}`}
                      className="flex flex-col gap-2 py-3.5 transition-colors hover:bg-surface-muted/60 sm:flex-row sm:items-center sm:justify-between sm:px-2 sm:rounded-lg"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-sm font-medium text-foreground">
                          {req.reference}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {req.customer.name} · Order {req.orderNumber} ·{" "}
                          {req.itemName}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <StatusBadge status={req.status} />
                        <span className="text-xs text-muted-foreground">
                          {new Date(req.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
