/*
  Warnings:

  - Added the required column `itemsTotal` to the `Order` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Order" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CHO_COC',
    "userId" TEXT NOT NULL,
    "itemsTotal" INTEGER NOT NULL,
    "shippingFee" INTEGER NOT NULL DEFAULT 0,
    "total" INTEGER NOT NULL,
    "depositAmount" INTEGER NOT NULL,
    "remainingAmount" INTEGER NOT NULL,
    "paymentMethod" TEXT NOT NULL DEFAULT 'COD',
    "depositChannel" TEXT NOT NULL DEFAULT 'TIMO',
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
INSERT INTO "new_Order" ("code", "completedAt", "createdAt", "depositAmount", "depositApprovedAt", "depositChannel", "depositDeclaredAt", "depositProofUrl", "id", "makingStartedAt", "note", "payerName", "paymentMethod", "remainingAmount", "shippedAt", "shippingAddress", "shippingName", "shippingPhone", "status", "total", "updatedAt", "userId") SELECT "code", "completedAt", "createdAt", "depositAmount", "depositApprovedAt", "depositChannel", "depositDeclaredAt", "depositProofUrl", "id", "makingStartedAt", "note", "payerName", "paymentMethod", "remainingAmount", "shippedAt", "shippingAddress", "shippingName", "shippingPhone", "status", "total", "updatedAt", "userId" FROM "Order";
DROP TABLE "Order";
ALTER TABLE "new_Order" RENAME TO "Order";
CREATE UNIQUE INDEX "Order_code_key" ON "Order"("code");
CREATE TABLE "new_Product" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "imagesJson" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "wholesalePrice" INTEGER,
    "wholesaleQty" INTEGER,
    "weightGram" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Product" ("category", "createdAt", "description", "id", "imagesJson", "isActive", "name", "price", "quantity", "slug", "updatedAt", "wholesalePrice", "wholesaleQty") SELECT "category", "createdAt", "description", "id", "imagesJson", "isActive", "name", "price", "quantity", "slug", "updatedAt", "wholesalePrice", "wholesaleQty" FROM "Product";
DROP TABLE "Product";
ALTER TABLE "new_Product" RENAME TO "Product";
CREATE UNIQUE INDEX "Product_slug_key" ON "Product"("slug");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
