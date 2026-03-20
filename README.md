# FreelanceTime Pro 🕒

> **A High-Precision Time Tracking & Workspace Management System for Modern Teams.**

FreelanceTime Pro is not just a timer; it is a **disciplined workspace** designed to bridge the trust gap between global organizations and independent freelancers. It combines minimalist design with an unyielding workflow to ensure every minute worked is a minute accounted for.

---

## 🎯 The Vision
To create a "Frictionless yet Disciplined" environment. We believe that professional freedom (freelancing) requires professional accountability. By enforcing real-time reporting and providing multi-currency transparency, we turn "hours worked" into "value delivered."

---

## ⚡ The Pain Points We Solve

### 1. The "Ghosting" Report Gap
* **The Problem:** Freelancers often finish a task but forget to document what they did until days later. This leads to vague reports like "Worked on UI," which frustrates managers.
* **Our Solution (The Report Lock):** When a session ends, the dashboard is **blurred and locked**. The freelancer *must* submit a descriptive report before they can start a new task or exit the workspace. 

### 2. Currency Complexity & Conversion Friction
* **The Problem:** A freelancer in Vietnam wants to see ₫ (VND), but the US-based organization needs to track the budget in $ (USD). Manual conversion is tedious and prone to error.
* **Our Solution:** Real-time multi-currency support. The system captures the exchange rate at the moment of session completion, satisfying both the freelancer's wallet and the company's ledger.

### 3. Administrative Blind Spots
* **The Problem:** Managers often don't know who is currently active or if a project is nearing its budget limit until the end of the month.
* **Our Solution:** Instant Slack/Discord notifications. Organizations receive automated "Check-in" and "Check-out" alerts, providing a heartbeat for the remote team.

### 4. Visual Overload (The "Ugly Tool" Fatigue)
* **The Problem:** Most B2B tracking tools are cluttered, boxy, and uninspiring.
* **Our Solution:** A **Modern Minimalist Bento-Grid** interface. With 16px rounded corners, smooth transitions, and a sophisticated "Deep Slate" dark mode, the tool feels like a premium workspace rather than a surveillance utility.

---

## 🏗️ Core Features

### For Freelancers (Users)
* **Smart Timer:** Manual start/stop or fixed-shift presets (2h, 3h, 4h) with countdowns.
* **Bento Dashboard:** High-level overview of daily earnings and active integrations.
* **Mandatory Rich-Text Reporting:** A focused, distraction-free modal that appears instantly post-session.

### For Organizations (Admins)
* **Departmental Hierarchy:** Organize freelancers into groups (Dev, Design, Marketing).
* **Centralized Timesheets:** One-click approval/rejection of work logs.
* **Automated Webhooks:** Direct integration with Slack/Discord for team-wide transparency.

---

## 🎨 Design Philosophy
* **Minimalism:** No unnecessary borders; use soft shadows and white space to define hierarchy.
* **Fluidity:** 16px border-radius on all containers for a soft, modern aesthetic.
* **Accessibility:** A professional **Light Mode** and a high-contrast **Deep Slate Dark Mode**.
* **The "Blur" Effect:** Utilizing `backdrop-filter: blur()` to create focus during the reporting phase.

---

## 🛠️ Tech Stack
* **Frontend:** Next.js 15 (App Router), Tailwind CSS, Framer Motion.
* **UI Components:** shadcn/ui (Radix UI).
* **Backend:** PostgreSQL, Prisma ORM, Next.js API Routes.
* **Integrations:** Slack Webhooks, Discord Webhooks, ExchangeRate API.

---

© 2026 FreelanceTime Pro. Built for the future of work.