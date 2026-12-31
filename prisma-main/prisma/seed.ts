
import {
    PrismaClient,
    ReturnReason,
    ReturnStatus,
    Resolution,
    Prisma,
} from "@prisma/client";

const prisma = new PrismaClient();

const customers = [
    { name: "Aarav Sharma", email: "aarav@example.com" },
    { name: "Priya Patel", email: "priya@example.com" },
    { name: "Rohan Mehta", email: "rohan@example.com" },
    { name: "Sneha Kulkarni", email: "sneha@example.com" },
    { name: "Aditya Joshi", email: "aditya@example.com" },
    { name: "Neha Desai", email: "neha@example.com" },
    { name: "Ishaan Shah", email: "ishaan@example.com" },
    { name: "Ananya Rao", email: "ananya@example.com" },
    { name: "Kabir Verma", email: "kabir@example.com" },
    { name: "Meera Nair", email: "meera@example.com" },
];

const reasons: ReturnReason[] = [
    ReturnReason.DAMAGED,
    ReturnReason.WRONG_ITEM,
    ReturnReason.SIZE_ISSUE,
    ReturnReason.NOT_AS_DESCRIBED,
    ReturnReason.CHANGED_MIND,
];

const statuses: ReturnStatus[] = [
    ReturnStatus.OPEN,
    ReturnStatus.IN_REVIEW,
    ReturnStatus.APPROVED,
    ReturnStatus.REJECTED,
    ReturnStatus.COMPLETED,
];

const resolutions: Resolution[] = [
    Resolution.REFUND,
    Resolution.REPLACEMENT,
    Resolution.STORE_CREDIT,
];

async function main() {
    console.log("Starting ReturnDesk database seed...");

    const savedCustomers = [];

    for (const customer of customers) {
        const saved = await prisma.customer.upsert({
            where: { email: customer.email },
            update: { name: customer.name },
            create: customer,
        });

        savedCustomers.push(saved);
    }

    for (let i = 0; i < 30; i++) {
        const customer = savedCustomers[i % savedCustomers.length];
        const status = statuses[Math.floor(i / 6)];
        const reason = reasons[i % reasons.length];

        const hasDecision =
            status === ReturnStatus.APPROVED ||
            status === ReturnStatus.COMPLETED;

        const resolution = hasDecision
            ? resolutions[i % resolutions.length]
            : null;

        const refundAmount =
            resolution === Resolution.REFUND
                ? new Prisma.Decimal(499 + i * 100)
                : null;

        const reference = `RD-2026-${String(i + 1).padStart(5, "0")}`;

        const request = await prisma.returnRequest.upsert({
            where: { reference },
            update: {
                status,
                reason,
                resolution,
                refundAmount,
            },
            create: {
                reference,
                customerId: customer.id,
                orderNumber: `ORD-2026-${String(i + 1).padStart(5, "0")}`,
                itemName: [
                    "Wireless Headphones",
                    "Running Shoes",
                    "Smart Watch",
                    "Cotton T-Shirt",
                    "Laptop Backpack",
                    "Bluetooth Speaker",
                ][i % 6],
                itemSku: `SKU-${1000 + i}`,
                itemKey: `SKU-${1000 + i}`,
                quantity: 1,
                reason,
                description: `Sample return request for ${reason.toLowerCase().replaceAll("_", " ")}.`,
                status,
                resolution,
                refundAmount,
            },
        });

        // Add a sample note once, without duplicating it on reruns.
        const noteCount = await prisma.returnNote.count({
            where: { returnRequestId: request.id },
        });

        if (noteCount === 0 && i % 2 === 0) {
            await prisma.returnNote.create({
                data: {
                    returnRequestId: request.id,
                    content: "Sample note: Request reviewed by the support team.",
                    authorName: "ReturnDesk Admin",
                },
            });
        }
    }

    console.log("Successfully seeded 10 customers and 30 return requests.");
}

main()
    .catch((error) => {
        console.error("Seed failed:", error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
