"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Lock, Trash2, Send, Copy } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LifecycleStepper } from "@/components/ui/LifecycleStepper";
import { StatusBadge, formatReason } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import type { Resolution, ReturnReason, ReturnRequestItem } from "@/types/return";

function RequestDetailContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { showToast } = useToast();

  const [data, setData] = useState<ReturnRequestItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit details state
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editOrder, setEditOrder] = useState("");
  const [editItem, setEditItem] = useState("");
  const [editSku, setEditSku] = useState("");
  const [editQty, setEditQty] = useState("1");
  const [editReason, setEditReason] = useState<ReturnReason>("DAMAGED");
  const [editDesc, setEditDesc] = useState("");
  const [savingDetails, setSavingDetails] = useState(false);

  // Lifecycle state
  const [actionPending, setActionPending] = useState(false);
  const [approveOpen, setApproveOpen] = useState(false);
  const [resolution, setResolution] = useState<Resolution>("REFUND");
  const [refundAmount, setRefundAmount] = useState("");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Notes state
  const [noteAuthor, setNoteAuthor] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [addingNote, setAddingNote] = useState(false);

  const syncEditFields = useCallback((req: ReturnRequestItem) => {
    setEditName(req.customer.name);
    setEditPhone(req.customer.phone || "");
    setEditOrder(req.orderNumber);
    setEditItem(req.itemName);
    setEditSku(req.itemSku || "");
    setEditQty(String(req.quantity));
    setEditReason(req.reason);
    setEditDesc(req.description || "");
  }, []);

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/requests/${id}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json?.error?.message || "Failed to load return details.");
      }
      setData(json.data);
      syncEditFields(json.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load return details."
      );
    } finally {
      setLoading(false);
    }
  }, [id, syncEditFields]);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchDetail();
    });
  }, [fetchDetail]);

  async function handleSaveDetails(e: FormEvent) {
    e.preventDefault();
    if (!data) return;
    setSavingDetails(true);
    try {
      const res = await fetch(`/api/requests/${data.id}/details`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: editName,
          customerPhone: editPhone.trim() || null,
          orderNumber: editOrder,
          itemName: editItem,
          itemSku: editSku.trim() || null,
          quantity: Number(editQty),
          reason: editReason,
          description: editDesc.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json?.error?.message || "Failed to update details.");
      }
      setData(json.data);
      syncEditFields(json.data);
      setEditing(false);
      showToast("Return details updated.", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to update details.",
        "error"
      );
    } finally {
      setSavingDetails(false);
    }
  }

  async function handleStatusTransition(payload: {
    status: "IN_REVIEW" | "APPROVED" | "REJECTED" | "COMPLETED";
    resolution?: Resolution;
    refundAmount?: number;
  }) {
    if (!data) return;
    setActionPending(true);
    try {
      const res = await fetch(`/api/requests/${data.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json?.error?.message || "Status update failed.");
      }
      setData(json.data);
      setApproveOpen(false);
      setRejectOpen(false);
      setCompleteOpen(false);
      showToast(`Status updated to ${json.data.status}.`, "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Status update failed.",
        "error"
      );
    } finally {
      setActionPending(false);
    }
  }

  async function handleSoftDelete() {
    if (!data) return;
    setActionPending(true);
    try {
      const res = await fetch(`/api/requests/${data.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json?.error?.message || "Failed to archive request.");
      }
      showToast("Return request archived.", "success");
      router.push("/requests");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to archive request.",
        "error"
      );
      setActionPending(false);
    }
  }

  async function handleAddNote(e: FormEvent) {
    e.preventDefault();
    if (!data) return;
    setAddingNote(true);
    try {
      const res = await fetch(`/api/requests/${data.id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          authorName: noteAuthor,
          content: noteContent,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json?.error?.message || "Failed to add note.");
      }
      setNoteContent("");
      await fetchDetail();
      showToast("Note added.", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to add note.",
        "error"
      );
    } finally {
      setAddingNote(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-64 animate-pulse rounded bg-slate-200" />
        <Card className="h-48 animate-pulse bg-slate-100">
          <span className="sr-only">Loading...</span>
        </Card>
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card className="border-rose-200 bg-rose-50">
        <p className="text-sm font-medium text-rose-800">
          {error || "Return request not found."}
        </p>
        <Link
          href="/requests"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-rose-900 underline"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Requests</span>
        </Link>
      </Card>
    );
  }

  const canEdit = data.status === "OPEN" || data.status === "IN_REVIEW";
  const canDelete = data.status === "OPEN" || data.status === "REJECTED";

  return (
    <div className="space-y-6">
      <PageHeader
        title={data.reference}
        description={`Order ${data.orderNumber} · Created ${new Date(
          data.createdAt
        ).toLocaleString()}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={data.status} />
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(data.reference);
                showToast(`Copied ${data.reference}`, "success");
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy RMA</span>
            </button>
            <Link
              href="/requests"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground hover:bg-surface-muted"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </Link>
          </div>
        }
      />

      <Card className="py-4">
        <LifecycleStepper status={data.status} />
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <div className="flex items-center justify-between border-b border-border pb-4">
              <h2 className="text-base font-semibold text-foreground">
                Request Details
              </h2>
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => {
                    syncEditFields(data);
                    setEditing((prev) => !prev);
                  }}
                  className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                >
                  {editing ? "Cancel Edit" : "Edit Details"}
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Locked ({data.status})</span>
                </span>
              )}
            </div>

            {editing && canEdit ? (
              <form onSubmit={handleSaveDetails} className="mt-4 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground">
                      Customer Name
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground">
                      Phone
                    </label>
                    <input
                      type="tel"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground">
                      Order Number
                    </label>
                    <input
                      type="text"
                      required
                      value={editOrder}
                      onChange={(e) => setEditOrder(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground">
                      Item Name
                    </label>
                    <input
                      type="text"
                      required
                      value={editItem}
                      onChange={(e) => setEditItem(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground">
                      SKU
                    </label>
                    <input
                      type="text"
                      value={editSku}
                      onChange={(e) => setEditSku(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground">
                      Quantity
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={1000}
                      value={editQty}
                      onChange={(e) => setEditQty(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground">
                      Reason
                    </label>
                    <select
                      value={editReason}
                      onChange={(e) => setEditReason(e.target.value as ReturnReason)}
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                    >
                      <option value="DAMAGED">Damaged</option>
                      <option value="WRONG_ITEM">Wrong Item</option>
                      <option value="SIZE_ISSUE">Size Issue</option>
                      <option value="NOT_AS_DESCRIBED">Not as Described</option>
                      <option value="CHANGED_MIND">Changed Mind</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground">
                    Description
                  </label>
                  <textarea
                    rows={3}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="submit"
                    disabled={savingDetails}
                    className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-foreground hover:bg-slate-800 disabled:opacity-50"
                  >
                    {savingDetails ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            ) : (
              <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">Customer</dt>
                  <dd className="mt-0.5 font-medium text-foreground">
                    {data.customer.name}
                  </dd>
                  <dd className="text-xs text-muted-foreground">
                    {data.customer.email}
                    {data.customer.phone ? ` · ${data.customer.phone}` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Order & Item</dt>
                  <dd className="mt-0.5 font-medium text-foreground">
                    {data.itemName} (x{data.quantity})
                  </dd>
                  <dd className="font-mono text-xs text-muted-foreground">
                    {data.orderNumber}
                    {data.itemSku ? ` · SKU: ${data.itemSku}` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Reason</dt>
                  <dd className="mt-0.5 text-foreground">
                    {formatReason(data.reason)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">
                    Resolution & Refund
                  </dt>
                  <dd className="mt-0.5 text-foreground">
                    {data.resolution
                      ? data.resolution === "REFUND"
                        ? `REFUND ($${Number(data.refundAmount ?? 0).toFixed(2)})`
                        : data.resolution
                      : "Pending decision"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">Description</dt>
                  <dd className="mt-0.5 text-foreground">
                    {data.description || "No description provided."}
                  </dd>
                </div>
              </dl>
            )}
          </Card>

          {/* Notes Timeline */}
          <Card>
            <h2 className="text-base font-semibold text-foreground">
              Internal Notes
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Append-only audit trail available at every lifecycle stage.
            </p>

            <div className="mt-4 space-y-3">
              {!data.notes || data.notes.length === 0 ? (
                <p className="text-sm text-muted-foreground">No notes yet.</p>
              ) : (
                data.notes.map((note) => (
                  <div
                    key={note.id}
                    className="rounded-lg border border-border bg-surface-muted/50 p-3"
                  >
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">
                        {note.authorName}
                      </span>
                      <span>{new Date(note.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="mt-1.5 text-sm text-foreground">
                      {note.content}
                    </p>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleAddNote}
              className="mt-5 space-y-3 border-t border-border pt-4"
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  placeholder="Your name"
                  value={noteAuthor}
                  onChange={(e) => setNoteAuthor(e.target.value)}
                  className="rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Add an internal note..."
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  className="rounded-lg border border-border bg-surface px-3 py-2 text-sm sm:col-span-2"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={addingNote}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-accent-foreground hover:bg-slate-800 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{addingNote ? "Adding..." : "Add Note"}</span>
                </button>
              </div>
            </form>
          </Card>
        </div>

        {/* Lifecycle & Archive Sidebar */}
        <div className="space-y-6">
          <Card>
            <h2 className="text-base font-semibold text-foreground">
              Lifecycle Actions
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Only legal transitions for {data.status} are shown.
            </p>

            <div className="mt-4 flex flex-col gap-2.5">
              {data.status === "OPEN" ? (
                <button
                  type="button"
                  disabled={actionPending}
                  onClick={() =>
                    handleStatusTransition({ status: "IN_REVIEW" })
                  }
                  className="w-full rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-foreground hover:bg-slate-800 disabled:opacity-50"
                >
                  Move to In Review
                </button>
              ) : null}

              {data.status === "IN_REVIEW" ? (
                <>
                  <button
                    type="button"
                    disabled={actionPending}
                    onClick={() => setApproveOpen(true)}
                    className="w-full rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    Approve Return
                  </button>
                  <button
                    type="button"
                    disabled={actionPending}
                    onClick={() => setRejectOpen(true)}
                    className="w-full rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                  >
                    Reject Return
                  </button>
                </>
              ) : null}

              {data.status === "APPROVED" ? (
                <button
                  type="button"
                  disabled={actionPending}
                  onClick={() => setCompleteOpen(true)}
                  className="w-full rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-foreground hover:bg-slate-800 disabled:opacity-50"
                >
                  Mark Completed
                </button>
              ) : null}

              {data.status === "REJECTED" || data.status === "COMPLETED" ? (
                <p className="text-sm text-muted-foreground">
                  This request is in a final state ({data.status}).
                </p>
              ) : null}
            </div>
          </Card>

          {canDelete ? (
            <Card className="border-rose-200">
              <h2 className="text-sm font-semibold text-rose-800">
                Archive Request
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Eligible for soft-deletion while {data.status}.
              </p>
              <button
                type="button"
                disabled={actionPending}
                onClick={() => setDeleteOpen(true)}
                className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
                <span>Archive Request</span>
              </button>
            </Card>
          ) : null}
        </div>
      </div>

      {/* Approve Dialog */}
      <ConfirmDialog
        open={approveOpen}
        title="Approve Return Request"
        description="Select a resolution. Refund requires an amount greater than zero."
        confirmLabel="Approve"
        pending={actionPending}
        onCancel={() => setApproveOpen(false)}
        onConfirm={() => {
          const amt = Number(refundAmount);
          if (resolution === "REFUND" && (!amt || amt <= 0)) {
            showToast("Refund amount must be greater than zero.", "error");
            return;
          }
          handleStatusTransition({
            status: "APPROVED",
            resolution,
            ...(resolution === "REFUND" ? { refundAmount: amt } : {}),
          });
        }}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-muted-foreground">
              Resolution
            </label>
            <select
              value={resolution}
              onChange={(e) => setResolution(e.target.value as Resolution)}
              className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
            >
              <option value="REFUND">Refund</option>
              <option value="REPLACEMENT">Replacement</option>
              <option value="STORE_CREDIT">Store Credit</option>
            </select>
          </div>
          {resolution === "REFUND" ? (
            <div>
              <label className="block text-xs font-medium text-muted-foreground">
                Refund Amount ($)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                placeholder="0.00"
                className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              />
            </div>
          ) : null}
        </div>
      </ConfirmDialog>

      {/* Reject Dialog */}
      <ConfirmDialog
        open={rejectOpen}
        title="Reject Return Request"
        description="Rejecting is a final state and cannot be undone."
        confirmLabel="Reject"
        confirmVariant="danger"
        pending={actionPending}
        onCancel={() => setRejectOpen(false)}
        onConfirm={() => handleStatusTransition({ status: "REJECTED" })}
      />

      {/* Complete Dialog */}
      <ConfirmDialog
        open={completeOpen}
        title="Complete Return Request"
        description="Confirm that the approved resolution has been fulfilled."
        confirmLabel="Mark Completed"
        pending={actionPending}
        onCancel={() => setCompleteOpen(false)}
        onConfirm={() => handleStatusTransition({ status: "COMPLETED" })}
      />

      {/* Soft-Delete Dialog */}
      <ConfirmDialog
        open={deleteOpen}
        title="Archive Return Request"
        description="This record will be archived (soft-deleted) and hidden from normal lists, not permanently deleted."
        confirmLabel="Archive"
        confirmVariant="danger"
        pending={actionPending}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleSoftDelete}
      />
    </div>
  );
}

export default function RequestDetailPage() {
  return (
    <Suspense fallback={<div className="text-sm text-muted-foreground">Loading...</div>}>
      <RequestDetailContent />
    </Suspense>
  );
}
