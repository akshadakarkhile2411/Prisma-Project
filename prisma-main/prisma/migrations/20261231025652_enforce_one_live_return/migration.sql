CREATE UNIQUE INDEX "ReturnRequest_one_live_item_per_order_customer"
ON "ReturnRequest" ("customerId", "orderNumber", "itemKey")
WHERE "deletedAt" IS NULL
AND "status" NOT IN ('REJECTED', 'COMPLETED');