import { Check, X } from "lucide-react";
import type { ReturnStatus } from "@/types/return";

const STEPS: Array<{ key: ReturnStatus; label: string }> = [
  { key: "OPEN", label: "Open" },
  { key: "IN_REVIEW", label: "In Review" },
  { key: "APPROVED", label: "Approved" },
  { key: "COMPLETED", label: "Completed" },
];

const ORDER: Record<ReturnStatus, number> = {
  OPEN: 0,
  IN_REVIEW: 1,
  APPROVED: 2,
  REJECTED: 2,
  COMPLETED: 3,
};

export function LifecycleStepper({ status }: { status: ReturnStatus }) {
  const currentIdx = ORDER[status] ?? 0;
  const isRejected = status === "REJECTED";

  return (
    <div aria-label="Return lifecycle progress" className="w-full py-2">
      <div className="flex items-center justify-between">
        {STEPS.map((step, idx) => {
          const isDecisionStep = idx === 2;
          const label = isDecisionStep && isRejected ? "Rejected" : step.label;
          const completed =
            idx < currentIdx || (status === "COMPLETED" && idx === 3);
          const active = idx === currentIdx && status !== "COMPLETED";

          return (
            <div key={step.key} className="flex flex-1 items-center last:flex-none">
              <div className="flex flex-col items-center gap-1.5">
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold transition-colors ${
                    isDecisionStep && isRejected
                      ? "border-rose-600 bg-rose-600 text-white"
                      : completed
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : active
                          ? "border-accent bg-accent text-accent-foreground"
                          : "border-border bg-surface text-muted-foreground"
                  }`}
                >
                  {isDecisionStep && isRejected ? (
                    <X className="h-3.5 w-3.5" />
                  ) : completed ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    idx + 1
                  )}
                </div>
                <span
                  className={`text-[11px] font-medium ${
                    active || completed || (isDecisionStep && isRejected)
                      ? "text-foreground"
                      : "text-muted-foreground"
                  }`}
                >
                  {label}
                </span>
              </div>

              {idx < STEPS.length - 1 ? (
                <div
                  className={`mx-2 mb-5 h-0.5 flex-1 ${
                    idx < currentIdx ? "bg-emerald-600" : "bg-border"
                  }`}
                />
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
