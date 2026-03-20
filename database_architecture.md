# FreelanceTime Pro: Database Architecture Design

As a Senior Database Architect, I have designed this PostgreSQL schema to handle the hierarchical complexity, multi-currency accounting, and rigorous reporting workflows required by FreelanceTime Pro.

## 1. Entity Relationship Diagram (ERD)

Here is the high-level ERD illustrating the relationships between Organizations, Projects, Users, and Work Sessions.

```mermaid
erDiagram
    ORGANISATION ||--o{ PROJECT : "owns"
    ORGANISATION ||--o{ ORG_MEMBER : "has"
    USER ||--o{ ORG_MEMBER : "belongs to"
    USER ||--o{ PROJECT_MEMBER : "assigned to"
    PROJECT ||--o{ PROJECT_MEMBER : "includes"
    USER ||--o{ WORK_SESSION : "logs"
    PROJECT ||--o{ WORK_SESSION : "tracks"
    ORGANISATION ||--o{ WORK_SESSION : "aggregates"

    ORGANISATION {
        String id PK
        String name
        String base_currency
        Json settings "Slack/Discord webhooks"
    }

    USER {
        String id PK
        String email
        String full_name
        String timezone
        Float default_hourly_rate
        String default_currency
    }

    PROJECT {
        String id PK
        String org_id FK
        String name
        String description
        String status "ACTIVE, ARCHIVED"
        Float budget_limit
    }

    PROJECT_MEMBER {
        String id PK
        String user_id FK
        String project_id FK
        String role "PROJECT_MANAGER, FREELANCER"
        Float hourly_rate
        String currency
    }

    WORK_SESSION {
        String id PK
        String user_id FK
        String project_id FK
        String org_id FK
        DateTime start_time
        DateTime end_time
        String status "RUNNING, PENDING_REPORT, COMPLETED, REJECTED"
        Int duration_seconds
        Float hourly_rate_at_timestamp
        String local_currency_code
        Float local_amount
        Float exchange_rate_to_base
        Float base_amount
        String report_content
        Json metadata "Browser, OS, Audit Trial"
    }
```

## 2. Prisma Schema Definition

This [schema.prisma](file:///s:/freelancer-pro/src/prisma/schema.prisma) comprehensively maps the requirements. It separates `OrgRole` and `ProjectRole` to provide fine-grained, scoped permissions. Furthermore, financial snapshots are meticulously locked in on the `WorkSession` model to prevent historical data mutations due to shifting currency exchanges.

```prisma
// This is a proposed upgrade to the existing schema.

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// -----------------------------------------------------------------------------
// ENUMS
// -----------------------------------------------------------------------------
enum OrgRole {
  ORG_ADMIN
  ORG_MEMBER
}

enum ProjectRole {
  PROJECT_MANAGER
  FREELANCER
}

enum ProjectStatus {
  ACTIVE
  ARCHIVED
}

enum SessionStatus {
  RUNNING
  PENDING_REPORT
  COMPLETED
  REJECTED
}

// -----------------------------------------------------------------------------
// MODELS
// -----------------------------------------------------------------------------
model Organisation {
  id             String         @id @default(cuid())
  name           String
  baseCurrency   String         @default("USD") @map("base_currency")
  settings       Json?          // { slackWebhook, discordWebhook, etc. }
  createdAt      DateTime       @default(now()) @map("created_at")
  updatedAt      DateTime       @updatedAt @map("updated_at")

  members        OrgMember[]
  projects       Project[]
  workSessions   WorkSession[]

  @@map("organisations")
}

model User {
  id                  String           @id @default(cuid())
  email               String           @unique
  fullName            String?          @map("full_name")
  timezone            String           @default("UTC")
  defaultHourlyRate   Float            @default(0) @map("default_hourly_rate")
  defaultCurrency     String           @default("USD") @map("default_currency")
  createdAt           DateTime         @default(now()) @map("created_at")
  updatedAt           DateTime         @updatedAt @map("updated_at")

  orgMemberships      OrgMember[]
  projectMemberships  ProjectMember[]
  workSessions        WorkSession[]

  @@map("users")
}

model OrgMember {
  id             String       @id @default(cuid())
  userId         String       @map("user_id")
  orgId          String       @map("org_id")
  role           OrgRole      @default(ORG_MEMBER)
  createdAt      DateTime     @default(now()) @map("created_at")

  user           User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  organisation   Organisation @relation(fields: [orgId], references: [id], onDelete: Cascade)

  @@unique([userId, orgId])
  @@map("org_members")
}

model Project {
  id             String          @id @default(cuid())
  orgId          String          @map("org_id")
  name           String
  description    String?
  status         ProjectStatus   @default(ACTIVE)
  budgetLimit    Float?          @map("budget_limit")
  createdAt      DateTime        @default(now()) @map("created_at")
  updatedAt      DateTime        @updatedAt @map("updated_at")

  organisation   Organisation    @relation(fields: [orgId], references: [id], onDelete: Cascade)
  members        ProjectMember[]
  workSessions   WorkSession[]

  @@map("projects")
}

model ProjectMember {
  id             String       @id @default(cuid())
  userId         String       @map("user_id")
  projectId      String       @map("project_id")
  role           ProjectRole  @default(FREELANCER)
  
  // Specific overrides for this user inside this project
  hourlyRate     Float?       @map("hourly_rate")
  currency       String?      
  
  createdAt      DateTime     @default(now()) @map("created_at")

  user           User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  project        Project      @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@unique([userId, projectId])
  @@map("project_members")
}

model WorkSession {
  id                       String        @id @default(cuid())
  userId                   String        @map("user_id")
  projectId                String?       @map("project_id")
  orgId                    String        @map("org_id")
  
  startTime                DateTime      @map("start_time")
  endTime                  DateTime?     @map("end_time")
  status                   SessionStatus @default(RUNNING)
  durationSeconds          Int?          @map("duration_seconds")
  
  // Financial Snapshot Core
  hourlyRateAtTimestamp    Float?        @map("hourly_rate_at_timestamp")
  localCurrencyCode        String?       @map("local_currency_code")
  localAmount              Float?        @map("local_amount")
  exchangeRateToBase       Float?        @map("exchange_rate_to_base")
  baseAmount               Float?        @map("base_amount")
  
  // Compliance & Auditing
  reportContent            String?       @map("report_content")
  metadata                 Json?         // Analytics / Hardware Audit logs
  
  createdAt                DateTime      @default(now()) @map("created_at")
  updatedAt                DateTime      @updatedAt @map("updated_at")

  user                     User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  project                  Project?      @relation(fields: [projectId], references: [id], onDelete: Cascade)
  organisation             Organisation  @relation(fields: [orgId], references: [id], onDelete: Cascade)

  // Critical indexes for analytical query performance
  @@index([startTime])
  @@index([userId])
  @@index([projectId])
  @@index([orgId])
  @@map("work_sessions")
}
```

## 3. Database Constraints
While Prisma handles standard foreign keys and referential integrity nicely, it lacks native support for conditional unique constraints. We must ensure that **a user can only have ONE active (RUNNING) session at any given time**.

You should enforce this directly in PostgreSQL using a Partial Unique Index. You can add this migration manually using Prisma's `prisma migrate dev --create-only`.

```sql
-- Migration: Enforce strict single concurrent execution lock
CREATE UNIQUE INDEX "unique_running_session_per_user" 
ON "work_sessions" ("user_id") 
WHERE "status" = 'RUNNING';
```
*Why this is critical:* This guarantees at the database level that race conditions in your Next.js API Routes cannot result in double-tracking constraints. If a user double-clicks the "Start" button, the DB will instantly reject the second insertion.

## 4. Advanced Database Views for High-Speed Analytics

To prevent your Next.js server from doing heavily redundant math on every dashboard load, we shift the calculation burden into PostgreSQL Materialized Views or standard Views.

### View A: `vw_project_financial_summary`
This view aggregates real-time burn rates against limits to help ORG_ADMINS rapidly identify projects going over budget.

```sql
CREATE OR REPLACE VIEW vw_project_financial_summary AS
SELECT 
    p.id AS project_id,
    p.name AS project_name,
    p.budget_limit,
    COALESCE(SUM(ws.duration_seconds) / 3600.0, 0) AS total_hours_logged,
    COALESCE(SUM(ws.base_amount), 0) AS total_base_spent,
    (p.budget_limit - COALESCE(SUM(ws.base_amount), 0)) AS remaining_budget,
    CASE 
        WHEN p.budget_limit IS NULL THEN 'NO_LIMIT'
        WHEN COALESCE(SUM(ws.base_amount), 0) >= p.budget_limit THEN 'EXCEEDED'
        WHEN COALESCE(SUM(ws.base_amount), 0) >= (p.budget_limit * 0.8) THEN 'WARNING'
        ELSE 'HEALTHY'
    END AS budget_health_status
FROM projects p
LEFT JOIN work_sessions ws 
    ON p.id = ws.project_id AND ws.status IN ('COMPLETED', 'PENDING_REPORT')
GROUP BY 
    p.id, p.name, p.budget_limit;
```

### View B: `vw_freelancer_earnings_monthly`
This serves the Freelancer Dashboard, aggregating their daily/weekly earnings precisely using their local currency, avoiding expensive on-the-fly currency rate calculations.

```sql
CREATE OR REPLACE VIEW vw_freelancer_earnings_monthly AS
SELECT 
    ws.user_id,
    u.full_name,
    DATE_TRUNC('month', ws.end_time) AS earning_month,
    ws.local_currency_code,
    COALESCE(SUM(ws.local_amount), 0) AS total_earnings_local,
    COALESCE(SUM(ws.base_amount), 0) AS total_earnings_base,
    COUNT(ws.id) AS total_sessions,
    COALESCE(SUM(ws.duration_seconds) / 3600.0, 0) AS total_billable_hours
FROM work_sessions ws
JOIN users u ON ws.user_id = u.id
WHERE ws.status = 'COMPLETED'
GROUP BY 
    ws.user_id, 
    u.full_name, 
    DATE_TRUNC('month', ws.end_time),
    ws.local_currency_code;
```

> **Pro-Tip regarding Views + Prisma:** Prisma doesn't perfectly introspect SQL views yet. If you rely on these views, run `prisma db pull` after creating them in the DB to automatically scaffold read-only models in your Prisma Schema, allowing you to seamlessly fetch analytics directly using `prisma.vw_project_financial_summary.findMany()`.
