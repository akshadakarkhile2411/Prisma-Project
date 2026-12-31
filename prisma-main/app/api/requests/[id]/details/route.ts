import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiError, apiSuccess } from "@/lib/api/response";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const updateDetailsSchema = z.object({
  customerName: z.string().trim().min(2).max(100),
  customerPhone: z.string().trim().max(30).optional().nullable(),
  orderNumber: z.string().trim().min(1).max(100),
  itemName: z.string().trim().min(1).max(200),
  itemSku: z.string().trim().max(100).optional().nullable(),
  quantity: z.number().int().positive().max(1000),
  reason: z.enum([
    "DAMAGED",
    "WRONG_ITEM",
    "SIZE_ISSUE",
    "NOT_AS_DESCRIBED",
    "CHANGED_MIND",
  ]),
  description: z.string().trim().max(2000).optional().nullable(),
});

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body: unknown = await request.json();
    const parsed = updateDetailsSchema.safeParse(body);

    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        parsed.error.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; "),
        400
      );
    }

    const input = parsed.data;
    const itemKey = input.itemSku?.trim()
      ? `SKU:${input.itemSku.trim().toLowerCase()}`
      : `NAME:${input.itemName.trim().toLowerCase()}`;

    const existing = await prisma.returnRequest.findFirst({
      where: {
        OR: [{ id }, { reference: id }],
        deletedAt: null,
      },
    });

    if (!existing) {
      return apiError("RETURN_NOT_FOUND", "Return request not found.", 404);
    }

    if (existing.status !== "OPEN" && existing.status !== "IN_REVIEW") {
      return apiError(
        "DETAILS_LOCKED",
        `Details cannot be edited when status is ${existing.status}.`,
        409
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.customer.update({
        where: { id: existing.customerId },
        data: {
          name: input.customerName,
          phone: input.customerPhone ?? null,
        },
      });

      const result = await tx.returnRequest.updateMany({
        where: {
          id: existing.id,
          status: { in: ["OPEN", "IN_REVIEW"] },
          deletedAt: null,
        },
        data: {
          orderNumber: input.orderNumber,
          itemName: input.itemName,
          itemSku: input.itemSku ?? null,
          itemKey,
          quantity: input.quantity,
          reason: input.reason,
          description: input.description ?? null,
        },
      });

      if (result.count === 0) {
        throw new Error("DETAILS_LOCKED");
      }

      return tx.returnRequest.findUnique({
        where: { id: existing.id },
        include: {
          customer: true,
          notes: { orderBy: { createdAt: "asc" } },
        },
      });
    });

    return apiSuccess(updated);
  } catch (error) {
    if (error instanceof Error && error.message === "DETAILS_LOCKED") {
      return apiError(
        "DETAILS_LOCKED",
        "Details cannot be edited because the request is no longer OPEN or IN_REVIEW.",
        409
      );
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return apiError(
        "ACTIVE_RETURN_ALREADY_EXISTS",
        "An active return request already exists for this item.",
        409
      );
    }

    console.error("Update return details error:", error);
    return apiError(
      "INTERNAL_SERVER_ERROR",
      "Unable to update return details.",
      500
    );
  }
}
