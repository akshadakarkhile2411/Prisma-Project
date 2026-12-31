import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import type { ReturnReason, ReturnStatus } from "@/types/return";

const STATUS_META: Record<
  ReturnStatus,
  { label: string; variant: BadgeVariant }
> = {
  OPEN: { label: "Open", variant: "info" },
  IN_REVIEW: { label: "In Review", variant: "warning" },
  APPROVED: { label: "Approved", variant: "success" },
  REJECTED: { label: "Rejected", variant: "danger" },
  COMPLETED: { label: "Completed", variant: "neutral" },
};

const REASON_LABELS: Record<ReturnReason, string> = {
  DAMAGED: "Damaged",
  WRONG_ITEM: "Wrong Item",
  SIZE_ISSUE: "Size Issue",
  NOT_AS_DESCRIBED: "Not as Described",
  CHANGED_MIND: "Changed Mind",
};

export function StatusBadge({ status }: { status: ReturnStatus }) {
  const meta = STATUS_META[status] ?? { label: status, variant: "neutral" };
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}

export function formatReason(reason: ReturnReason): string {
  return REASON_LABELS[reason] ?? reason;
}
