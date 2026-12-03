/**
 * Removes development sample data before launch:
 *   npm run db:purge-samples
 *
 * Deletes products flagged `isSample = true` (and their variants/images via
 * cascade) plus the sample WELCOME10 discount. Products that already appear on
 * orders are archived instead of deleted so order history stays intact.
 */
import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function main() {
  const samples = await prisma.product.findMany({
    where: { isSample: true },
    select: { id: true, name: true, _count: { select: { orderItems: true } } },
  });

  const withOrders = samples.filter((product) => product._count.orderItems > 0).map((product) => product.id);
  const withoutOrders = samples.filter((product) => product._count.orderItems === 0).map((product) => product.id);

  if (withOrders.length > 0) {
    await prisma.product.updateMany({ where: { id: { in: withOrders } }, data: { status: "ARCHIVED" } });
  }
  const deleted = await prisma.product.deleteMany({ where: { id: { in: withoutOrders } } });

  const discount = await prisma.discount.findUnique({
    where: { code: "WELCOME10" },
    select: { id: true, _count: { select: { usages: true } } },
  });
  if (discount && discount._count.usages === 0) {
    await prisma.discount.delete({ where: { id: discount.id } });
  } else if (discount) {
    await prisma.discount.update({ where: { id: discount.id }, data: { isActive: false } });
  }

  console.info(`Deleted ${deleted.count} sample products, archived ${withOrders.length} with order history.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
