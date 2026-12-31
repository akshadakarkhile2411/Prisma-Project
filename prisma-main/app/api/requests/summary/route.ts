import { prisma } from "@/lib/db";
import { apiError, apiSuccess } from "@/lib/api/response";

export async function GET() {
  try {
    const [statusGroups, reasonGroups, refundAggregate, recentRequests] =
      await prisma.$transaction([
        prisma.returnRequest.groupBy({
          by: ["status"],
          where: { deletedAt: null },
          orderBy: { status: "asc" },
          _count: { _all: true },
        }),
        prisma.returnRequest.groupBy({
          by: ["reason"],
          where: { deletedAt: null },
          orderBy: { reason: "asc" },
          _count: { _all: true },
        }),
        prisma.returnRequest.aggregate({
          where: {
            deletedAt: null,
            status: { in: ["APPROVED", "COMPLETED"] },
            resolution: "REFUND",
          },
          _sum: { refundAmount: true },
        }),
        prisma.returnRequest.findMany({
          where: { deletedAt: null },
          include: { customer: true },
          orderBy: { createdAt: "desc" },
          take: 5,
        }),
      ]);

    const statusCounts: Record<string, number> = {
      OPEN: 0,
      IN_REVIEW: 0,
      APPROVED: 0,
      REJECTED: 0,
      COMPLETED: 0,
    };

    let total = 0;
    for (const row of statusGroups) {
      const count =
        typeof row._count === "object" && row._count ? (row._count._all ?? 0) : 0;
      statusCounts[row.status] = count;
      total += count;
    }

    const reasonCounts: Record<string, number> = {
      DAMAGED: 0,
      WRONG_ITEM: 0,
      SIZE_ISSUE: 0,
      NOT_AS_DESCRIBED: 0,
      CHANGED_MIND: 0,
    };

    for (const row of reasonGroups) {
      const count =
        typeof row._count === "object" && row._count ? (row._count._all ?? 0) : 0;
      reasonCounts[row.reason] = count;
    }

    return apiSuccess({
      total,
      statusCounts,
      reasonCounts,
      totalRefundAmount: Number(refundAggregate._sum.refundAmount ?? 0),
      refundStatusesIncluded: ["APPROVED", "COMPLETED"],
      recentRequests,
    });
  } catch (error) {
    console.error("Get summary error:", error);
    return apiError(
      "INTERNAL_SERVER_ERROR",
      "Unable to fetch dashboard summary.",
      500
    );
  }
}
