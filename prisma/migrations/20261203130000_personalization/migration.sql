-- DropIndex
DROP INDEX "CartItem_cartId_variantId_key";

-- AlterTable
ALTER TABLE "CartItem" ADD COLUMN     "personalization" JSONB,
ADD COLUMN     "personalizationKey" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "personalization" JSONB,
ADD COLUMN     "personalizationFee" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "isPersonalizable" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "personalizationFee" DECIMAL(12,2);

-- CreateIndex
CREATE UNIQUE INDEX "CartItem_cartId_variantId_personalizationKey_key" ON "CartItem"("cartId", "variantId", "personalizationKey");


-- Personalisation fees can never be negative.
ALTER TABLE "Product" ADD CONSTRAINT "Product_personalizationFee_nonnegative" CHECK ("personalizationFee" IS NULL OR "personalizationFee" >= 0);
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_personalizationFee_nonnegative" CHECK ("personalizationFee" >= 0);
