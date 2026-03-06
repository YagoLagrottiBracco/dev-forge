<div align="center">

# 🤖 Dev Forge

**Autonomous AI agent that reads your task, architects, codes, tests, reviews and ships — while you stay in control.**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?style=flat-square&logo=nestjs)](https://nestjs.com/)
[![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=next.js)](https://nextjs.org/)
[![LangGraph](https://img.shields.io/badge/LangGraph-latest-1C3C3C?style=flat-square&logo=langchain)](https://langchain-ai.github.io/langgraphjs/)
[![pnpm](https://img.shields.io/badge/pnpm-9.15-F69220?style=flat-square&logo=pnpm)](https://pnpm.io/)
[![Turborepo](https://img.shields.io/badge/Turborepo-2.x-EF4444?style=flat-square&logo=turborepo)](https://turbo.build/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16+pgvector-336791?style=flat-square&logo=postgresql)](https://www.postgresql.org/)

</div>

---

## 📖 Table of Contents

- [What is Dev Forge?](#-what-is-dev-forge)
- [Architecture Overview](#-architecture-overview)
- [The AI Agent Pipeline](#-the-ai-agent-pipeline)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Data Models](#-data-models)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [Available Scripts](#-available-scripts)
- [API Reference](#-api-reference)
- [Human-in-the-Loop Controls](#-human-in-the-loop-controls)
- [Cost Tracking](#-cost-tracking)
- [Integrations](#-integrations)

---

## 🧠 What is Dev Forge?

**Dev Forge** is a self-hosted, AI-powered software development platform. You describe a task in plain language, and a multi-step LLM agent autonomously:

1. **Architects** a technical specification (Mermaid diagram + file plan)
2. **Awaits your approval** before writing a single line of code
3. **Codes** all required files on a dedicated Git branch
4. **Runs QA** using a vision-capable LLM and Puppeteer screenshots
5. **Audits security** for common vulnerabilities
6. **Presents a diff** for your final code review before merging

All of this is orchestrated through a beautiful Kanban-style web dashboard with real-time updates via WebSockets.

---

## 🏗️ Architecture Overview

Dev Forge is a **Turborepo monorepo** composed of three packages:

```
protocolo_dev_fantasma/
├── apps/
│   ├── api/          # NestJS backend (agent engine, REST API, WebSocket)
│   └── web/          # Next.js 15 frontend (dashboard)
└── packages/
    └── shared/       # Shared TypeScript types and utilities
```

```mermaid
graph TD
    User["👤 User (Browser)"]
    Web["🌐 Next.js Web App\n(Port 3000)"]
    API["⚙️ NestJS API\n(Port 4000, Fastify)"]
    Queue["📋 BullMQ Queue\n(Redis)"]
    Agent["🤖 LangGraph Agent\nPipeline"]
    DB["🗄️ PostgreSQL\n(pgvector)"]
    Redis["🔄 Redis"]
    LLM["🧠 LLM Providers\n(Anthropic / OpenAI)"]
    Stripe["💳 Stripe"]
    Notif["📣 Slack / Telegram"]

    User --> Web
    Web -- "REST + WebSocket" --> API
    API -- "enqueue jobs" --> Queue
    Queue --> Agent
    Agent <--> LLM
    Agent <--> DB
    API <--> DB
    API <--> Redis
    API --> Notif
    API --> Stripe
```

---

## 🤖 The AI Agent Pipeline

The agent is built on **LangGraph** and runs as a stateful directed graph. Each node is a specialist LLM call with access to filesystem, git, and shell tools.

### Task Lifecycle

```
TODO → ARCHITECTING → APPROVAL → CODING → QA_GEN → QA → CODE_REVIEW → DONE
                          ↑_______________|                        |
                          (re-architect on rejection)   (human approves diff)
```

### Nodes

| Node | File | Responsibility |
|------|------|----------------|
| **Architect** | `architect.node.ts` | Generates a Mermaid graph, file plan, technical requirements, and sub-tasks from the task description |
| **Coder** | `coder.node.ts` | Iterates through each sub-task, writes code files on a dedicated git branch using file & shell tools |
| **QA Vision** | `qa-vision.node.ts` | Uses a vision LLM with Puppeteer screenshots to validate the implementation visually and functionally |
| **Security** | `security.node.ts` | Audits written code for common security vulnerabilities (OWASP-style checks) |

### Tools available to the Agent

| Tool | File | Description |
|------|------|-------------|
| **Filesystem** | `filesystem.tool.ts` | Read, write, and list files in the project directory |
| **Git** | `git.tool.ts` | Stage, commit, branch, diff via `simple-git` |
| **Command** | `command.tool.ts` | Execute shell commands (linters, package installs, etc.) |
| **Codebase Search** | `codebase-search.tool.ts` | Semantic search over the project's vector store (pgvector) |

### LangGraph State

The shared `TaskStateAnnotation` in `state.ts` carries all data between nodes:

```typescript
{
  taskInput, taskId, projectId, projectPath, taskBranch,
  spec,                  // Mermaid graph + file plan from Architect
  approvalStatus,        // null | true | false — human gate
  rejectionFeedback,     // General or per-file feedback
  filesModified,         // Files written by Coder
  qaResult,             // { passed, feedback, screenshotPath }
  securityCheckResult,   // { passed, issues[] }
  currentError,          // For self-healing retry loops
  retryCount,
  runId
}
```

---

## 🛠️ Tech Stack

### Backend (`apps/api`)

| Technology | Purpose |
|------------|---------|
| **NestJS 11** (Fastify) | HTTP server, dependency injection, modular architecture |
| **LangGraph** | Stateful multi-agent graph orchestration |
| **LangChain** | LLM abstraction (Anthropic & OpenAI) |
| **BullMQ** | Distributed job queue for agent runs |
| **Prisma 6** | Type-safe ORM and database migrations |
| **PostgreSQL 16 + pgvector** | Primary database + semantic vector search |
| **Redis 7** | Queue broker + caching |
| **Socket.IO** | Real-time log streaming to the dashboard |
| **Passport + JWT** | Authentication |
| **Bcrypt** | Password hashing |
| **Stripe** | Subscription & credits billing |
| **Puppeteer** | Headless browser for visual QA screenshots |
| **simple-git** | Git automation from the agent |
| **Vitest** | Unit testing |

### Frontend (`apps/web`)

| Technology | Purpose |
|------------|---------|
| **Next.js 15** (App Router) | React full-stack framework |
| **React 19** | UI library |
| **Tailwind CSS 4** | Utility-first styling |
| **shadcn/ui + Radix UI** | Accessible component primitives |
| **@dnd-kit** | Drag-and-drop Kanban board |
| **Socket.IO Client** | Real-time agent log streaming |
| **Recharts** | Analytics and cost charts |
| **Mermaid** | Renders architectural diagrams inline |
| **react-markdown + highlight.js** | Markdown rendering with syntax highlighting |
| **Sonner** | Toast notifications |

### Shared (`packages/shared`)

TypeScript types and interfaces shared between API and Web, ensuring end-to-end type safety across the monorepo.

---

## 📁 Project Structure

```
apps/api/src/
├── agent/
│   ├── nodes/
│   │   ├── architect.node.ts       # Spec generation LLM node
│   │   ├── coder.node.ts           # Code writing LLM node
│   │   ├── qa-vision.node.ts       # Visual QA LLM node
│   │   └── security.node.ts        # Security audit LLM node
│   ├── tools/
│   │   ├── filesystem.tool.ts      # File I/O tools
│   │   ├── git.tool.ts             # Git operations
│   │   ├── command.tool.ts         # Shell execution
│   │   └── codebase-search.tool.ts # Vector search
│   ├── memory/                     # LangGraph checkpointing
│   ├── providers/                  # LLM provider factory
│   ├── state.ts                    # LangGraph state schema
│   ├── agent.service.ts            # Graph compilation & execution
│   └── agents.controller.ts        # REST endpoints for agent control
├── approval/                       # Human-in-the-loop approval endpoints
├── auth/                           # JWT authentication
├── gateway/                        # WebSocket gateway (Socket.IO)
├── notification/                   # Slack & Telegram notifications
├── payment/                        # Stripe webhooks & subscriptions
├── projects/                       # Project CRUD
├── queue/                          # BullMQ job processors
├── tasks/                          # Task CRUD & status management
├── users/                          # User management
├── vector-store/                   # pgvector indexing & search
└── prisma/                         # Prisma service

apps/web/src/
├── app/
│   ├── (auth)/                     # Login & register pages
│   ├── page.tsx                    # Dashboard / Kanban board
│   ├── projects/                   # Project detail pages
│   ├── tasks/                      # Task detail & agent run logs
│   ├── agents/                     # Agent configuration UI
│   └── settings/                   # User settings & integrations
├── components/                     # Reusable UI components
├── context/                        # React context providers
└── lib/                            # API client utilities
```

---

## 🗄️ Data Models

### Core Entities

```
User ─────────────────────────────────────────────────
  │  id, email, password, name, role
  │
  ├── SystemSettings (1:1)
  │     credits, plan, stripeCustomerId
  │     slackWebhookUrl, telegramBotToken
  │     openaiApiKey, anthropicApiKey, githubToken
  │
  └── Project (1:N)
        id, name, description, pathToLocalRepo
        gitDefaultBranch, maxConcurrentAgents
        │
        ├── AgentConfig (1:1)
        │     Architect LLM: provider, model, temp, maxTokens
        │     Coder LLM:     provider, model, temp, maxTokens
        │     Vision LLM:    provider, model, temp, maxTokens
        │
        ├── ArchitecturalDecision (1:N)
        │     title, content, tags
        │
        └── Task (1:N)
              id, title, description
              status: TODO → ARCHITECTING → APPROVAL → CODING
                      → QA_GEN → QA → CODE_REVIEW → DONE | FAILED
              priority: LOW | MEDIUM | HIGH | CRITICAL
              assignedBranch
              promptTokens, completionTokens, estimatedCost
              │
              ├── Spec (1:1)
              │     mermaidGraph, technicalRequirements
              │     filesToCreate, subTasks
              │     approved, rejectionFeedback, version
              │
              └── AgentRun (1:N)
                    status: RUNNING | WAITING_APPROVAL |
                            WAITING_CODE_REVIEW | COMPLETED | FAILED
                    logs, stepsCompleted, currentNode
                    checkpointData, locksHeld, reviewDiff
                    promptTokens, completionTokens, estimatedCost
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** ≥ 20
- **pnpm** 9.15+ — `npm install -g pnpm`
- **Docker** (for PostgreSQL + Redis)
- An **Anthropic** or **OpenAI** API key

### 1. Clone & install dependencies

```bash
git clone <your-repo-url>
cd protocolo_dev_fantasma
pnpm install
```

### 2. Start infrastructure

```bash
docker-compose up -d
```

This starts:
- **PostgreSQL 16** with pgvector on port `5433`
- **Redis 7** on port `6379`

### 3. Configure environment

```bash
cp .env.example .env
# Edit .env with your API keys and paths (see Environment Variables section)
```

### 4. Set up the database

```bash
pnpm db:generate   # Generate Prisma client
pnpm db:push       # Sync schema to database (no migrations file created)
# or
pnpm db:migrate    # Apply migrations (generates migration files)
```

### 5. Start development servers

```bash
pnpm dev
```

Turborepo will start both apps in parallel:
- **API** → [http://localhost:4000](http://localhost:4000)
- **Web** → [http://localhost:3000](http://localhost:3000)

---

## 🔐 Environment Variables

Copy `.env.example` to `.env` at the repo root. The API also reads from its own `apps/api/.env` (same variables).

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://devforge:devforge@localhost:5433/devforge?schema=public` |
| `REDIS_URL` | Redis connection string | `redis://localhost:6379` |
| `PROJECTS_BASE_PATH` | Root directory where local repos live | `./projects` |
| `API_PORT` | Port for the NestJS API | `4000` |
| `WEB_PORT` | Port for the Next.js app | `3000` |
| `OPENAI_API_KEY` | OpenAI API key for GPT models | `sk-...` |
| `ANTHROPIC_API_KEY` | Anthropic API key for Claude models | `sk-ant-...` |

> **Note:** Per-user API keys (Anthropic, OpenAI, GitHub token) can also be set via the Settings page in the dashboard and are stored encrypted in the database under `SystemSettings`.

---

## 📜 Available Scripts

Run these from the **repository root**:

| Script | Description |
|--------|-------------|
| `pnpm dev` | Start all apps in development mode (with hot-reload) |
| `pnpm build` | Build all apps for production |
| `pnpm lint` | Run TypeScript type-check across all apps |
| `pnpm db:generate` | Regenerate Prisma client after schema changes |
| `pnpm db:migrate` | Run Prisma migrations (creates migration files) |
| `pnpm db:push` | Push schema changes directly (no migration files) |

Run these from within **`apps/api`**:

| Script | Description |
|--------|-------------|
| `pnpm dev` | Start API in watch mode |
| `pnpm build` | Build API (`nest build`) |
| `pnpm start` | Start compiled API (`node dist/main.js`) |
| `pnpm test` | Run unit tests with Vitest |

---

## 🌐 API Reference

All routes are prefixed with `/api`. Authentication uses **Bearer JWT** tokens.

### Auth

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/auth/register` | Register a new user |
| `POST` | `/api/auth/login` | Login and receive JWT |
| `GET` | `/api/auth/me` | Get current user profile |

### Projects

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/projects` | List all projects |
| `POST` | `/api/projects` | Create a project |
| `GET` | `/api/projects/:id` | Get project details |
| `PATCH` | `/api/projects/:id` | Update project |
| `DELETE` | `/api/projects/:id` | Delete project |
| `GET` | `/api/projects/:id/config` | Get agent config |
| `PUT` | `/api/projects/:id/config` | Update agent config |

### Tasks

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/tasks?projectId=` | List tasks for a project |
| `POST` | `/api/tasks` | Create a new task |
| `GET` | `/api/tasks/:id` | Get task details (with spec & runs) |
| `PATCH` | `/api/tasks/:id` | Update task fields |
| `DELETE` | `/api/tasks/:id` | Delete a task |
| `POST` | `/api/tasks/:id/run` | **Trigger agent run** for a task |

### Agent Control

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/agents/:runId/approve` | Approve architecture spec |
| `POST` | `/api/agents/:runId/reject` | Reject spec with feedback |
| `POST` | `/api/agents/:runId/review/approve` | Approve final code diff |
| `POST` | `/api/agents/:runId/review/reject` | Reject code with per-file feedback |

### Payment

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/payment/webhook` | Stripe webhook endpoint |
| `POST` | `/api/payment/checkout` | Create Stripe checkout session |

### WebSocket Events

Connect to `ws://localhost:4000` with Socket.IO.

| Event (server → client) | Payload | Description |
|--------------------------|---------|-------------|
| `agent:log` | `{ runId, message, level }` | Real-time agent step log |
| `agent:status` | `{ runId, status, taskId }` | Agent run status update |
| `task:updated` | `{ taskId, status }` | Task status change |

---

## 👁️ Human-in-the-Loop Controls

Dev Forge is built around **two mandatory human checkpoints**:

### Checkpoint 1 — Architecture Approval

After the **Architect node** generates the spec, the agent pauses at `WAITING_APPROVAL`. The dashboard shows:

- A rendered **Mermaid diagram** of the proposed architecture
- A list of **files to be created** with descriptions
- **Technical requirements** JSON
- **Sub-tasks** the Coder will execute

You can **Approve** to proceed to coding, or **Reject** with written feedback (general or per-file) to trigger a re-architect loop.

### Checkpoint 2 — Code Review

After **QA** and **Security** pass, the agent pauses at `WAITING_CODE_REVIEW`. The dashboard shows:

- A **full git diff** of every file changed on the task branch
- Security audit results
- QA vision feedback (with screenshot if available)

You can **Approve** to complete the task or **Reject** with specific per-file feedback to trigger a re-code loop.

---

## 💸 Cost Tracking

Every `AgentRun` and `Task` tracks:

- `promptTokens` — Tokens sent to LLMs
- `completionTokens` — Tokens received from LLMs
- `estimatedCost` — Running USD cost estimate

These are aggregated in the dashboard's analytics view with **Recharts** graphs, giving you full visibility into AI spending per project and per task.

---

## 🔔 Integrations

Configure these in **Settings → Integrations** (stored in `SystemSettings`):

| Integration | Fields | Use |
|-------------|--------|-----|
| **Slack** | `slackWebhookUrl` | Receive notifications when agent checkpoints or completes |
| **Telegram** | `telegramBotToken` + `telegramChatId` | Same as Slack via Telegram bot |
| **GitHub** | `githubToken` | Future: auto-open PRs on task completion |
| **OpenAI** | `openaiApiKey` | Per-user key (overrides global key) |
| **Anthropic** | `anthropicApiKey` | Per-user key (overrides global key) |

---

## 📦 Packages Shared

`packages/shared` exposes types consumed by both `apps/api` and `apps/web`, keeping the entire stack type-safe end-to-end without duplicating interface definitions.

---

## 📝 License

Private project — all rights reserved.
