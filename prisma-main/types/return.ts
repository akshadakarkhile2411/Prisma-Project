export type ReturnStatus =
  | "OPEN"
  | "IN_REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "COMPLETED";

export type ReturnReason =
  | "DAMAGED"
  | "WRONG_ITEM"
  | "SIZE_ISSUE"
  | "NOT_AS_DESCRIBED"
  | "CHANGED_MIND";

export type Resolution = "REFUND" | "REPLACEMENT" | "STORE_CREDIT";

export interface CustomerSummary {
  id: string;
  name: string;
  email: string;
  phone: string | null;
}

export interface ReturnNoteItem {
  id: string;
  returnRequestId: string;
  content: string;
  authorName: string;
  createdAt: string;
}

export interface ReturnRequestItem {
  id: string;
  reference: string;
  customerId: string;
  customer: CustomerSummary;
  orderNumber: string;
  itemName: string;
  itemSku: string | null;
  itemKey: string;
  quantity: number;
  reason: ReturnReason;
  description: string | null;
  status: ReturnStatus;
  resolution: Resolution | null;
  refundAmount: string | number | null;
  notes?: ReturnNoteItem[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}
