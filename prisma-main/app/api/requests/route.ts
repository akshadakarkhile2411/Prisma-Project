
import { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { apiError, apiSuccess } from "@/lib/api/response";

const createRequestSchema = z.object({
    customerName: z.string().trim().min(2).max(100),
    customerEmail: z.string().trim().email().max(255),
    customerPhone: z.string().trim().max(30).optional(),

    orderNumber: z.string().trim().min(1).max(100),
    itemName: z.string().trim().min(1).max(200),
    itemSku: z.string().trim().max(100).optional(),
    quantity: z.number().int().positive().max(1000),

    reason: z.enum([
        "DAMAGED",
        "WRONG_ITEM",
        "SIZE_ISSUE",
        "NOT_AS_DESCRIBED",
        "CHANGED_MIND",
    ]),

    description: z.string().trim().max(2000).optional(),
});

function makeReference() {
    const year = new Date().getFullYear();
    const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();

    return `RD-${year}-${suffix}`;
}

export async function POST(request: NextRequest) {
    try {
        const body: unknown = await request.json();
        const parsed = createRequestSchema.safeParse(body);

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
        const email = input.customerEmail.toLowerCase();

        // Derive item identity on the server.
        const itemKey = input.itemSku?.trim()
            ? `SKU:${input.itemSku.trim().toLowerCase()}`
            : `NAME:${input.itemName.trim().toLowerCase()}`;

        const result = await prisma.$transaction(async (tx) => {
            const customer = await tx.customer.upsert({
                where: { email },
                update: {
                    name: input.customerName,
                    phone: input.customerPhone,
                },
                create: {
                    name: input.customerName,
                    email,
                    phone: input.customerPhone,
                },
            });

            const existing = await tx.returnRequest.findFirst({
                where: {
                    customerId: customer.id,
                    orderNumber: input.orderNumber,
                    itemKey,
                    deletedAt: null,
                    status: {
                        notIn: ["REJECTED", "COMPLETED"],
                    },
                },
                select: { id: true },
            });

            if (existing) {
                throw new Error("ACTIVE_RETURN_ALREADY_EXISTS");
            }

            const created = await tx.returnRequest.create({
                data: {
                    reference: makeReference(),
                    customerId: customer.id,
                    orderNumber: input.orderNumber,
                    itemName: input.itemName,
                    itemSku: input.itemSku,
                    itemKey,
                    quantity: input.quantity,
                    reason: input.reason,
                    description: input.description,
                },
                include: {
                    customer: true,
                },
            });

            return created;
        });

        return apiSuccess(
            {
                id: result.id,
                reference: result.reference,
                orderNumber: result.orderNumber,
                itemName: result.itemName,
                quantity: result.quantity,
                reason: result.reason,
                status: result.status,
                customer: {
                    name: result.customer.name,
                    email: result.customer.email,
                },
                createdAt: result.createdAt,
            },
            201
        );
    } catch (error) {
        if (
            error instanceof Error &&
            error.message === "ACTIVE_RETURN_ALREADY_EXISTS"
        ) {
            return apiError(
                "ACTIVE_RETURN_ALREADY_EXISTS",
                "An active return request already exists for this item.",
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

        console.error("Create return request error:", error);

        return apiError(
            "INTERNAL_SERVER_ERROR",
            "Something went wrong while creating the return request.",
            500
        );
    }
}

const listQuerySchema = z.object({
    search: z.string().trim().max(100).optional().default(""),
    status: z
        .enum(["OPEN", "IN_REVIEW", "APPROVED", "REJECTED", "COMPLETED"])
        .optional(),
    reason: z
        .enum([
            "DAMAGED",
            "WRONG_ITEM",
            "SIZE_ISSUE",
            "NOT_AS_DESCRIBED",
            "CHANGED_MIND",
        ])
        .optional(),
    sort: z.enum(["newest", "oldest"]).optional().default("newest"),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(10),
});

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const parsedQuery = listQuerySchema.safeParse({
            search: searchParams.get("search") ?? undefined,
            status: searchParams.get("status") || undefined,
            reason: searchParams.get("reason") || undefined,
            sort: searchParams.get("sort") || undefined,
            page: searchParams.get("page") || undefined,
            limit: searchParams.get("limit") || undefined,
        });

        if (!parsedQuery.success) {
            return apiError(
                "VALIDATION_ERROR",
                parsedQuery.error.issues
                    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
                    .join("; "),
                400
            );
        }

        const { search, status, reason, sort, page, limit } = parsedQuery.data;

        const where: {
            deletedAt: null;
            OR?: Array<Record<string, unknown>>;
            status?: string;
            reason?: string;
        } = {
            deletedAt: null,
        };

        if (search) {
            where.OR = [
                { reference: { contains: search, mode: "insensitive" } },
                { orderNumber: { contains: search, mode: "insensitive" } },
                {
                    customer: {
                        name: { contains: search, mode: "insensitive" },
                    },
                },
                {
                    customer: {
                        email: { contains: search, mode: "insensitive" },
                    },
                },
            ];
        }

        if (status) {
            where.status = status;
        }

        if (reason) {
            where.reason = reason;
        }

        const orderBy =
            sort === "oldest"
                ? { createdAt: "asc" as const }
                : { createdAt: "desc" as const };

        const [requests, total] = await prisma.$transaction([
            prisma.returnRequest.findMany({
                where: where as never,
                include: {
                    customer: true,
                    notes: {
                        orderBy: { createdAt: "asc" },
                    },
                },
                orderBy,
                skip: (page - 1) * limit,
                take: limit,
            }),
            prisma.returnRequest.count({ where: where as never }),
        ]);

        return apiSuccess({
            requests,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        });
    } catch (error) {
        console.error("Get return requests error:", error);

        return apiError(
            "INTERNAL_SERVER_ERROR",
            "Unable to fetch return requests.",
            500
        );
    }
}
