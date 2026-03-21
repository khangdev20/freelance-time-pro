-- CreateEnum
CREATE TYPE "CurrencyCode" AS ENUM ('USD', 'EUR', 'VND');

-- AlterTable
ALTER TABLE "projects"
ADD COLUMN "currency" "CurrencyCode" NOT NULL DEFAULT 'USD';

