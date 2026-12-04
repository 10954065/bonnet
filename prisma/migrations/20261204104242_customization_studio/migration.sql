-- CreateEnum
CREATE TYPE "CustomizationStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "CustomizationOptionKind" AS ENUM ('SIZE', 'LINING', 'PATTERN', 'EXTRA');

-- CreateTable
CREATE TABLE "ProductCustomization" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "status" "CustomizationStatus" NOT NULL DEFAULT 'DRAFT',
    "construction" JSONB NOT NULL,
    "modelUrl" TEXT,
    "modelBaseCircumferenceCm" DECIMAL(5,1),
    "modelVerified" BOOLEAN NOT NULL DEFAULT false,
    "materialZones" JSONB NOT NULL DEFAULT '{}',
    "textures" JSONB NOT NULL DEFAULT '{}',
    "camera" JSONB NOT NULL DEFAULT '{}',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductCustomization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomizationOption" (
    "id" TEXT NOT NULL,
    "customizationId" TEXT NOT NULL,
    "kind" "CustomizationOptionKind" NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "priceDelta" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "hex" TEXT,
    "data" JSONB NOT NULL DEFAULT '{}',
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomizationOption_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProductCustomization_productId_key" ON "ProductCustomization"("productId");

-- CreateIndex
CREATE INDEX "CustomizationOption_customizationId_kind_sortOrder_idx" ON "CustomizationOption"("customizationId", "kind", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "CustomizationOption_customizationId_kind_code_key" ON "CustomizationOption"("customizationId", "kind", "code");

-- AddForeignKey
ALTER TABLE "ProductCustomization" ADD CONSTRAINT "ProductCustomization_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomizationOption" ADD CONSTRAINT "CustomizationOption_customizationId_fkey" FOREIGN KEY ("customizationId") REFERENCES "ProductCustomization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Option prices can never be negative.
ALTER TABLE "CustomizationOption" ADD CONSTRAINT "CustomizationOption_priceDelta_nonnegative" CHECK ("priceDelta" >= 0);
