-- AlterTable
ALTER TABLE "Product" ADD COLUMN "wholesalePrice" INTEGER;
ALTER TABLE "Product" ADD COLUMN "wholesaleQty" INTEGER;

-- AlterTable
ALTER TABLE "User" ADD COLUMN "address" TEXT;
ALTER TABLE "User" ADD COLUMN "phone" TEXT;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Order" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CHO_COC',
    "userId" TEXT NOT NULL,
    "total" INTEGER NOT NULL,
    "depositAmount" INTEGER NOT NULL,
    "remainingAmount" INTEGER NOT NULL,
    "paymentMethod" TEXT NOT NULL DEFAULT 'COD',
    "depositChannel" TEXT NOT NULL DEFAULT 'TECHCOMBANK',
    "shippingName" TEXT NOT NULL,
    "shippingPhone" TEXT NOT NULL,
    "shippingAddress" TEXT NOT NULL,
    "note" TEXT,
    "payerName" TEXT,
    "depositProofUrl" TEXT,
    "depositDeclaredAt" DATETIME,
    "depositApprovedAt" DATETIME,
    "makingStartedAt" DATETIME,
    "shippedAt" DATETIME,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Order" ("code", "completedAt", "createdAt", "depositAmount", "depositApprovedAt", "depositChannel", "depositDeclaredAt", "depositProofUrl", "id", "makingStartedAt", "note", "payerName", "remainingAmount", "shippedAt", "shippingAddress", "shippingName", "shippingPhone", "status", "total", "updatedAt", "userId") SELECT "code", "completedAt", "createdAt", "depositAmount", "depositApprovedAt", "depositChannel", "depositDeclaredAt", "depositProofUrl", "id", "makingStartedAt", "note", "payerName", "remainingAmount", "shippedAt", "shippingAddress", "shippingName", "shippingPhone", "status", "total", "updatedAt", "userId" FROM "Order";
DROP TABLE "Order";
ALTER TABLE "new_Order" RENAME TO "Order";
CREATE UNIQUE INDEX "Order_code_key" ON "Order"("code");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
