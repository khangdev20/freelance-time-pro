/*
  Warnings:

  - You are about to drop the column `discord_webhook` on the `organisations` table. All the data in the column will be lost.
  - You are about to drop the column `slack_webhook` on the `organisations` table. All the data in the column will be lost.
  - You are about to drop the column `currency_code` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `hourly_rate` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `name` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `org_id` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `role` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `cost_in_base_currency` on the `work_sessions` table. All the data in the column will be lost.
  - You are about to drop the column `cost_in_local_currency` on the `work_sessions` table. All the data in the column will be lost.
  - You are about to drop the `groups` table. If the table is not empty, all the data it contains will be lost.
  - Made the column `org_id` on table `work_sessions` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateEnum
CREATE TYPE "OrgRole" AS ENUM ('ORG_ADMIN', 'ORG_MEMBER');

-- CreateEnum
CREATE TYPE "ProjectRole" AS ENUM ('PROJECT_MANAGER', 'FREELANCER');

-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('ACTIVE', 'ARCHIVED');

-- AlterEnum
ALTER TYPE "SessionStatus" ADD VALUE 'REJECTED';

-- DropForeignKey
ALTER TABLE "groups" DROP CONSTRAINT "groups_org_id_fkey";

-- DropForeignKey
ALTER TABLE "users" DROP CONSTRAINT "users_org_id_fkey";

-- DropForeignKey
ALTER TABLE "work_sessions" DROP CONSTRAINT "work_sessions_org_id_fkey";

-- DropForeignKey
ALTER TABLE "work_sessions" DROP CONSTRAINT "work_sessions_user_id_fkey";

-- DropIndex
DROP INDEX "work_sessions_status_idx";

-- AlterTable
ALTER TABLE "organisations" DROP COLUMN "discord_webhook",
DROP COLUMN "slack_webhook",
ADD COLUMN     "settings" JSONB;

-- AlterTable
ALTER TABLE "users" DROP COLUMN "currency_code",
DROP COLUMN "hourly_rate",
DROP COLUMN "name",
DROP COLUMN "org_id",
DROP COLUMN "role",
ADD COLUMN     "default_currency" TEXT NOT NULL DEFAULT 'USD',
ADD COLUMN     "default_hourly_rate" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "full_name" TEXT,
ADD COLUMN     "timezone" TEXT NOT NULL DEFAULT 'UTC';

-- AlterTable
ALTER TABLE "work_sessions" DROP COLUMN "cost_in_base_currency",
DROP COLUMN "cost_in_local_currency",
ADD COLUMN     "base_amount" DOUBLE PRECISION,
ADD COLUMN     "exchange_rate_to_base" DOUBLE PRECISION,
ADD COLUMN     "hourly_rate_at_timestamp" DOUBLE PRECISION,
ADD COLUMN     "local_amount" DOUBLE PRECISION,
ADD COLUMN     "local_currency_code" TEXT,
ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "project_id" TEXT,
ALTER COLUMN "org_id" SET NOT NULL;

-- DropTable
DROP TABLE "groups";

-- DropEnum
DROP TYPE "Role";

-- CreateTable
CREATE TABLE "org_members" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "role" "OrgRole" NOT NULL DEFAULT 'ORG_MEMBER',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "org_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "ProjectStatus" NOT NULL DEFAULT 'ACTIVE',
    "budget_limit" DOUBLE PRECISION,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_members" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "role" "ProjectRole" NOT NULL DEFAULT 'FREELANCER',
    "hourly_rate" DOUBLE PRECISION,
    "currency" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_members_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "org_members_user_id_org_id_key" ON "org_members"("user_id", "org_id");

-- CreateIndex
CREATE UNIQUE INDEX "project_members_user_id_project_id_key" ON "project_members"("user_id", "project_id");

-- CreateIndex
CREATE INDEX "work_sessions_start_time_idx" ON "work_sessions"("start_time");

-- CreateIndex
CREATE INDEX "work_sessions_project_id_idx" ON "work_sessions"("project_id");

-- AddForeignKey
ALTER TABLE "org_members" ADD CONSTRAINT "org_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_members" ADD CONSTRAINT "org_members_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_sessions" ADD CONSTRAINT "work_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_sessions" ADD CONSTRAINT "work_sessions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_sessions" ADD CONSTRAINT "work_sessions_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organisations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
