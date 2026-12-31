
import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiSuccess, apiError } from "@/lib/api/response";
import { NextRequest } from "next/server";

type RouteContext = {
    params: Promise<{ id: string }>;
};

export async function GET(
    request: NextRequest,
    context: RouteContext
) {
    try {
        const { id } = await context.params;

        const returnRequest = await prisma.returnRequest.findFirst({
            where: {
                OR: [
                    { id },
                    { reference: id },
                ],
                deletedAt: null,
            },
            include: {
                customer: true,
                notes: {
                    orderBy: {
                        createdAt: "asc",
                    },
                },
            },
        });

        if (!returnRequest) {
            return apiError(
                "RETURN_NOT_FOUND",
                "Return request not found.",
                404
            );
        }

        return apiSuccess(returnRequest);
    } catch (error) {
        console.error("Get return details error:", error);

        return apiError(
            "INTERNAL_SERVER_ERROR",
            "Unable to fetch return details.",
            500
        );
    }
}

const updateStatusSchema = z.object({
    status: z.enum(["IN_REVIEW", "APPROVED", "REJECTED", "COMPLETED"]),
    resolution: z.enum(["REFUND", "REPLACEMENT", "STORE_CREDIT"]).optional(),
    refundAmount: z.number().positive().optional(),
});

export async function PATCH(
    request: NextRequest,
    context: RouteContext
) {
    try {
        const { id } = await context.params;

        const body = await request.json();
        const parsed = updateStatusSchema.safeParse(body);

        if (!parsed.success) {
            return apiError(
                "VALIDATION_ERROR",
                "Invalid status update data.",
                400
            );
        }

        const { status, resolution, refundAmount } = parsed.data;

        const existing = await prisma.returnRequest.findFirst({
            where: {
                OR: [{ id }, { reference: id }],
                deletedAt: null,
            },
        });

        if (!existing) {
            return apiError(
                "RETURN_NOT_FOUND",
                "Return request not found.",
                404
            );
        }

        const allowedTransitions: Record<string, string[]> = {
            OPEN: ["IN_REVIEW"],
            IN_REVIEW: ["APPROVED", "REJECTED"],
            APPROVED: ["COMPLETED"],
            REJECTED: [],
            COMPLETED: [],
        };

        if (!allowedTransitions[existing.status]?.includes(status)) {
            return apiError(
                "INVALID_STATUS_TRANSITION",
                `Cannot change status from ${existing.status} to ${status}.`,
                409
            );
        }

        if (status === "APPROVED") {
            if (!resolution) {
                return apiError(
                    "RESOLUTION_REQUIRED",
                    "Resolution is required for approval.",
                    400
                );
            }

            if (resolution === "REFUND" && (!refundAmount || refundAmount <= 0)) {
                return apiError(
                    "INVALID_REFUND_AMOUNT",
                    "A refund amount greater than zero is required.",
                    400
                );
            }

            if (resolution !== "REFUND" && refundAmount !== undefined) {
                return apiError(
                    "INVALID_REFUND_AMOUNT",
                    "Refund amount is only allowed for refund resolution.",
                    400
                );
            }
        }

        const updated = await prisma.$transaction(async (tx) => {
            const result = await tx.returnRequest.updateMany({
                where: {
                    id: existing.id,
                    status: existing.status,
                    deletedAt: null,
                },
                data: {
                    status,
                    ...(status === "APPROVED"
                        ? {
                              resolution,
                              refundAmount:
                                  resolution === "REFUND" ? refundAmount : null,
                          }
                        : {}),
                },
            });

            if (result.count === 0) {
                throw new Error("CONCURRENT_STATUS_CONFLICT");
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
        if (
            error instanceof Error &&
            error.message === "CONCURRENT_STATUS_CONFLICT"
        ) {
            return apiError(
                "INVALID_STATUS_TRANSITION",
                "Return request status was modified concurrently. Please refresh and try again.",
                409
            );
        }

        console.error("Update return status error:", error);

        return apiError(
            "INTERNAL_SERVER_ERROR",
            "Unable to update return status.",
            500
        );
    }
}

export async function DELETE(
    _request: NextRequest,
    context: RouteContext
) {
    try {
        const { id } = await context.params;

        const existing = await prisma.returnRequest.findFirst({
            where: {
                OR: [{ id }, { reference: id }],
                deletedAt: null,
            },
        });

        if (!existing) {
            return apiError(
                "RETURN_NOT_FOUND",
                "Return request not found.",
                404
            );
        }

        if (existing.status !== "OPEN" && existing.status !== "REJECTED") {
            return apiError(
                "DELETE_NOT_ALLOWED",
                `Only OPEN or REJECTED requests can be archived. Current status: ${existing.status}.`,
                409
            );
        }

        const result = await prisma.returnRequest.updateMany({
            where: {
                id: existing.id,
                status: { in: ["OPEN", "REJECTED"] },
                deletedAt: null,
            },
            data: {
                deletedAt: new Date(),
            },
        });

        if (result.count === 0) {
            return apiError(
                "DELETE_NOT_ALLOWED",
                "Return request could not be archived because its state changed.",
                409
            );
        }

        return apiSuccess({ id: existing.id, archived: true });
    } catch (error) {
        console.error("Delete return request error:", error);

        return apiError(
            "INTERNAL_SERVER_ERROR",
            "Unable to archive return request.",
            500
        );
    }
}

