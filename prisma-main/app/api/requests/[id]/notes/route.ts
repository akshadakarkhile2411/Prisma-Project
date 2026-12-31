
import { prisma } from "@/lib/db";
import { apiSuccess, apiError } from "@/lib/api/response";
import { NextRequest } from "next/server";
import { z } from "zod";

const noteSchema = z.object({
    content: z.string().trim().min(1).max(2000),
    authorName: z.string().trim().min(1).max(100),
});

type RouteContext = {
    params: Promise<{ id: string }>;
};

export async function POST(
    request: NextRequest,
    context: RouteContext
) {
    try {
        const { id } = await context.params;

        const body = await request.json();
        const parsed = noteSchema.safeParse(body);

        if (!parsed.success) {
            return apiError(
                "VALIDATION_ERROR",
                "Note content and author name are required.",
                400
            );
        }

        const returnRequest = await prisma.returnRequest.findFirst({
            where: {
                OR: [{ id }, { reference: id }],
                deletedAt: null,
            },
        });

        if (!returnRequest) {
            return apiError(
                "RETURN_NOT_FOUND",
                "Return request not found.",
                404
            );
        }

        const note = await prisma.returnNote.create({
            data: {
                returnRequestId: returnRequest.id,
                content: parsed.data.content,
                authorName: parsed.data.authorName,
            },
        });

        return apiSuccess(note, 201);
    } catch (error) {
        console.error("Create note error:", error);

        return apiError(
            "INTERNAL_SERVER_ERROR",
            "Unable to add note.",
            500
        );
    }
}
