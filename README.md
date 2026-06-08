<div align="center">

# Dev Forge

**Self-hosted platform that turns a plain-language task into production-ready code — with human approval gates at every critical step.**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?style=flat-square&logo=nestjs)](https://nestjs.com/)
[![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=next.js)](https://nextjs.org/)
[![LangGraph](https://img.shields.io/badge/LangGraph-latest-1C3C3C?style=flat-square&logo=langchain)](https://langchain-ai.github.io/langgraphjs/)
[![License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)
[![Build](https://img.shields.io/badge/build-passing-brightgreen?style=flat-square)](#getting-started)

</div>

---

## Overview

Dev Forge is a self-hosted AI development platform built around a stateful multi-agent pipeline. You describe a task in natural language; the system architects a solution, waits for your approval, writes every required file on a dedicated Git branch, runs QA using a vision-capable model and Puppeteer, performs an OWASP-oriented security audit, and presents a unified diff for a final code review — all visible in real time through a Kanban dashboard.

The system is designed around a core constraint: **agents propose, humans decide**. No code is written before the architecture is approved, and no branch is merged before the diff is reviewed. This makes the automation useful without making it opaque.

---

## Table of Contents

- [Architecture](#architecture)
- [Agent Pipeline](#agent-pipeline)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Data Model](#data-model)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [API Endpoints](#api-endpoints)
- [WebSocket Events](#websocket-events)
- [Design Decisions](#design-decisions)

---

## Architecture

Dev Forge is a **Turborepo monorepo** with three packages:

```
dev-forge/
├── apps/
│   ├── api/        # NestJS 11 + Fastify — agent engine, REST API, WebSocket gateway
│   └── web/        # Next.js 15 — Kanban dashboard, approval flows, analytics
└── packages/
    └── shared/     # TypeScript types shared across the stack
```

```
┌─────────────┐        REST + Socket.IO        ┌──────────────────────┐
│  Next.js 15 │ ─────────────────────────────► │   NestJS 11 (API)    │
│  (Browser)  │ ◄─────────────────────────────  │   Port 4000          │
└─────────────┘        real-time events         └──────────┬───────────┘
                                                           │
                                           ┌──────────────▼────────────┐
                                           │     BullMQ Job Queue       │
                                           │     (Redis-backed)         │
                                           └──────────────┬─────────────┘
                                                          │
                                           ┌─────────────▼──────────────┐
                                           │   LangGraph Agent Pipeline  │
                                           │   Architect → Coder →       │
                                           │   QA Vision → Security      │
                                           └──────┬──────────────┬───────┘
                                                  │              │
                                         ┌────────▼───┐  ┌──────▼──────┐
                                         │ PostgreSQL  │  │  Anthropic  │
                                         │ + pgvector  │  │  / OpenAI   │
                                         └────────────┘  └─────────────┘
```

---

## Agent Pipeline

The agent runs as a **LangGraph stateful directed graph**. Each node is a specialist LLM invocation with access to a curated tool set. The graph suspends at human checkpoints and resumes on approval.

### Task lifecycle

```
TODO ──► ARCHITECTING ──► APPROVAL ──► CODING ──► QA_GEN ──► QA ──► CODE_REVIEW ──► DONE
                               ▲                                              │
                               └──────────────── reject (re-architect) ───────┘
```

### Nodes

| Node | File | Responsibility |
|---|---|---|
| **Architect** | `architect.node.ts` | Generates a Mermaid architecture diagram, file plan, technical requirements, and sub-task decomposition |
| **Coder** | `coder.node.ts` | Writes each file on a dedicated Git branch; supports per-file feedback loops |
| **QA Vision** | `qa-vision.node.ts` | TDD-style validation using a vision LLM and Puppeteer screenshots |
| **Security** | `security.node.ts` | OWASP-oriented audit of all files written in the current run |

### Agent tools

| Tool | File | Capability |
|---|---|---|
| **Filesystem** | `filesystem.tool.ts` | Read, write, list files within the project directory |
| **Git** | `git.tool.ts` | Branch creation, file staging, commits, and diff generation via `simple-git` |
| **Command** | `command.tool.ts` | Shell execution (package installs, linters, test runners) |
| **Codebase Search** | `codebase-search.tool.ts` | Semantic search over the project's pgvector index for relevant context |

### Shared graph state

All nodes read from and write to `TaskStateAnnotation` (`state.ts`):

```typescript
interface TaskState {
  taskInput: string;
  taskId: string;
  projectId: string;
  projectPath: string;
  taskBranch: string;
  spec: SpecDTO | null;                          // output of Architect node
  approvalStatus: boolean | null;                // human gate 1
  rejectionFeedback: string | null;
  specificFeedback: Record<string, string> | null; // per-file feedback
  feedbackType: 'general' | 'specific';
  filesModified: string[];                       // output of Coder node
  qaResult: { passed: boolean; feedback: string; screenshotPath?: string };
  securityCheckResult: { passed: boolean; issues: string[] };
  currentError: string | null;                   // for self-healing retries
  retryCount: number;
  runId: string;
}
```

---

## Tech Stack

### Backend (`apps/api`)

| Technology | Purpose |
|---|---|
| NestJS 11 + Fastify | HTTP server, dependency injection, modular architecture |
| LangGraph | Stateful multi-agent graph with checkpoint-based suspension and resumption |
| LangChain | LLM provider abstraction (Anthropic Claude + OpenAI GPT) |
| BullMQ | Distributed job queue for durable agent execution |
| Prisma 6 | Type-safe ORM with schema-driven migrations |
| PostgreSQL 16 + pgvector | Primary datastore with semantic vector search for agent context |
| Redis 7 | BullMQ broker and application cache |
| Socket.IO | Real-time event streaming to the dashboard |
| Passport + JWT | Authentication and route guards |
| Stripe | Subscription management and credit-based billing |
| Puppeteer | Headless Chromium for visual QA screenshots |
| simple-git | Programmatic Git operations within agent tool calls |
| Vitest | Unit test runner |

### Frontend (`apps/web`)

| Technology | Purpose |
|---|---|
| Next.js 15 (App Router) | Full-stack React framework |
| React 19 | UI rendering |
| Tailwind CSS 4 | Utility-first styling |
| shadcn/ui + Radix UI | Accessible, unstyled component primitives |
| @dnd-kit | Drag-and-drop for Kanban column transitions |
| Socket.IO Client | Real-time agent log streaming |
| Recharts | Cost and usage analytics charts |
| Mermaid | In-browser rendering of architecture diagrams from the Architect node |
| react-markdown + highlight.js | Markdown and code diff rendering |

### Shared (`packages/shared`)

Canonical TypeScript types (`TaskDTO`, `AgentRunDTO`, `SpecDTO`, WebSocket event payloads) consumed by both apps, enforcing a single source of truth across the API contract.

---

## Project Structure

```
apps/api/src/
├── agent/
│   ├── nodes/
│   │   ├── architect.node.ts
│   │   ├── coder.node.ts
│   │   ├── qa-vision.node.ts
│   │   └── security.node.ts
│   ├── tools/
│   │   ├── filesystem.tool.ts
│   │   ├── git.tool.ts
│   │   ├── command.tool.ts
│   │   └── codebase-search.tool.ts
│   ├── memory/              # LangGraph checkpoint persistence
│   ├── providers/           # LLM provider factory (Anthropic / OpenAI)
│   ├── state.ts             # TaskStateAnnotation definition
│   ├── agent.service.ts     # Graph compilation and run orchestration
│   └── agents.controller.ts # REST surface for human checkpoint actions
├── approval/                # Approval and rejection endpoints
├── auth/                    # JWT strategy and guards
├── gateway/                 # Socket.IO event gateway
├── notification/            # Slack and Telegram notification service
├── payment/                 # Stripe webhook handler and checkout
├── projects/                # Project and AgentConfig CRUD
├── queue/                   # BullMQ processor and job definitions
├── tasks/                   # Task CRUD and status machine
├── users/                   # User profile management
├── vector-store/            # pgvector indexing and similarity search
└── prisma/                  # Prisma client service

apps/web/src/
├── app/
│   ├── (auth)/              # Login and registration routes
│   ├── page.tsx             # Kanban dashboard
│   ├── projects/            # Project detail pages
│   ├── tasks/               # Task detail and run log viewer
│   ├── agents/              # Per-project agent configuration
│   └── settings/            # Account, billing, and integrations
├── components/
│   ├── kanban/              # Board, card, column, terminal, code review modal
│   ├── agents/              # Agent configuration components
│   ├── layout/              # App shell and navigation
│   └── ui/                  # shadcn/ui primitives
├── context/                 # Auth, Settings, Notification React contexts
└── lib/                     # Typed API client
```

---

## Data Model

```
User
├── SystemSettings (1:1)
│   ├── credits, plan, stripeCustomerId, subscriptionStatus
│   └── slackWebhookUrl, telegramBotToken, openaiApiKey, anthropicApiKey, githubToken
│
└── Project (1:N)
    ├── AgentConfig (1:1)
    │   └── Architect / Coder / Vision: provider, model, temperature, maxTokens
    │
    ├── ArchitecturalDecision (1:N)
    │   └── title, content, tags  — long-term memory injected into Architect context
    │
    └── Task (1:N)
        ├── status: TODO → ARCHITECTING → APPROVAL → CODING → QA_GEN → QA → CODE_REVIEW → DONE | FAILED
        ├── priority: LOW | MEDIUM | HIGH | CRITICAL
        ├── assignedBranch, promptTokens, completionTokens, estimatedCost
        │
        ├── Spec (1:1)
        │   ├── mermaidGraph, technicalRequirements, filesToCreate, subTasks
        │   └── approved, rejectionFeedback, version
        │
        └── AgentRun (1:N)
            ├── status: RUNNING | WAITING_APPROVAL | WAITING_CODE_REVIEW | COMPLETED | FAILED
            ├── logs[], stepsCompleted, currentNode
            ├── checkpointData, reviewDiff
            └── promptTokens, completionTokens, estimatedCost
```

---

## Getting Started

### Prerequisites

- Node.js ≥ 20
- pnpm 9.15+ (`npm install -g pnpm`)
- Docker (PostgreSQL + Redis)
- An Anthropic or OpenAI API key

### 1. Clone and install

```bash
git clone https://github.com/your-username/dev-forge.git
cd dev-forge
pnpm install
```

### 2. Start infrastructure

```bash
docker-compose up -d
```

Starts PostgreSQL 16 with pgvector on port `5433` and Redis 7 on port `6379`.

### 3. Configure environment

```bash
cp .env.example .env
# Fill in DATABASE_URL, REDIS_URL, and at least one LLM API key
```

### 4. Initialize the database

```bash
pnpm db:generate   # Generate Prisma client
pnpm db:push       # Apply schema (dev — no migration files)
# or
pnpm db:migrate    # Apply schema with versioned migration files
```

### 5. Start development servers

```bash
pnpm dev
```

Turborepo starts both apps in parallel:

- API → `http://localhost:4000`
- Web → `http://localhost:3000`

---

## Environment Variables

| Variable | Description | Example |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://devforge:devforge@localhost:5433/devforge?schema=public` |
| `REDIS_URL` | Redis connection string | `redis://localhost:6379` |
| `PROJECTS_BASE_PATH` | Root directory where local repositories live | `./projects` |
| `API_PORT` | NestJS API port | `4000` |
| `WEB_PORT` | Next.js app port | `3000` |
| `OPENAI_API_KEY` | OpenAI API key (global fallback) | `sk-...` |
| `ANTHROPIC_API_KEY` | Anthropic API key (global fallback) | `sk-ant-...` |
| `STRIPE_SECRET_KEY` | Stripe secret key (optional) | `sk_live_...` |

Per-user API key overrides (Anthropic, OpenAI, GitHub token) are stored in `SystemSettings` and configured via the Settings UI.

---

## API Endpoints

All routes require a `Bearer` JWT unless noted. Token is issued by `POST /api/auth/login`.

### Authentication

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/auth/register` | Create a new user account |
| `POST` | `/api/auth/login` | Authenticate and receive a JWT |
| `GET` | `/api/auth/me` | Return the authenticated user's profile |

### Projects

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/projects` | List all projects for the authenticated user |
| `POST` | `/api/projects` | Create a project |
| `GET` | `/api/projects/:id` | Get project details |
| `PATCH` | `/api/projects/:id` | Update project metadata |
| `DELETE` | `/api/projects/:id` | Delete a project |
| `GET` | `/api/projects/:id/config` | Get per-project agent configuration |
| `PUT` | `/api/projects/:id/config` | Update agent configuration |

### Tasks

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/tasks?projectId=` | List tasks for a project |
| `POST` | `/api/tasks` | Create a task |
| `GET` | `/api/tasks/:id` | Get task details including spec and run history |
| `PATCH` | `/api/tasks/:id` | Update task fields |
| `DELETE` | `/api/tasks/:id` | Delete a task |
| `POST` | `/api/tasks/:id/run` | Enqueue an agent run for the task |

### Agent Control (human checkpoint actions)

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/agents/:runId/approve` | Approve the architecture spec; agent proceeds to coding |
| `POST` | `/api/agents/:runId/reject` | Reject the spec with feedback; triggers re-architect |
| `POST` | `/api/agents/:runId/review/approve` | Approve the code diff; task moves to DONE |
| `POST` | `/api/agents/:runId/review/reject` | Reject the diff with per-file feedback; triggers re-code |

### Payment

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/payment/checkout` | Create a Stripe checkout session |
| `POST` | `/api/payment/webhook` | Stripe webhook receiver (subscription lifecycle) |

---

## WebSocket Events

Connect to `ws://localhost:4000` via Socket.IO.

| Event | Direction | Payload | Description |
|---|---|---|---|
| `agent:log` | server → client | `{ runId, message, level }` | Streaming agent execution log |
| `agent:status` | server → client | `{ runId, status, taskId }` | Agent run status change |
| `task:updated` | server → client | `{ taskId, status }` | Task status change (drives Kanban card moves) |
| `task:created` | server → client | `TaskDTO` | New task added to the board |
| `task:deleted` | server → client | `{ taskId }` | Task removed from the board |

---

## Design Decisions

### LangGraph for agent orchestration

The agent pipeline requires stateful, suspendable execution — the graph must pause at `WAITING_APPROVAL`, persist its state, and resume when the user acts. LangGraph's checkpoint mechanism handles this natively, including crash recovery. A hand-rolled state machine would require rebuilding this infrastructure; LangGraph also provides the tool-binding and provider-abstraction layer that LangChain offers, eliminating significant boilerplate.

### BullMQ for job queuing

Agent runs are long-lived (seconds to minutes) and must survive API restarts. BullMQ provides durable, Redis-backed job persistence with built-in retry semantics and concurrency control. Concurrency is intentionally set to 1 per project to prevent concurrent runs from creating Git lock conflicts when writing to the same repository.

### Monorepo with Turborepo and shared types

The `packages/shared` package is the contract between API and frontend. Sharing `TaskDTO`, `AgentRunDTO`, and WebSocket event types as a single source of truth eliminates an entire class of API drift bugs — if the API changes a field name, the frontend fails to compile rather than silently breaking at runtime. Turborepo's remote caching also reduces CI build time when only one app changes.

### PostgreSQL with pgvector instead of a dedicated vector database

The project already requires PostgreSQL for relational data. Adding a separate vector store (Pinecone, Qdrant) would introduce another operational dependency and a consistency boundary between relational and vector data. pgvector colocates vector embeddings alongside the records they represent, simplifies the deployment footprint, and is sufficient for the retrieval patterns used here (top-k similarity search over a single project's codebase).

### Fastify as the NestJS adapter instead of Express

NestJS supports both. Fastify's serialization pipeline and lower per-request overhead are measurable at scale, and NestJS adapts to it without API changes. The switch is a configuration-level decision that costs nothing architecturally and improves throughput under load.

### Two mandatory human checkpoints

Fully autonomous code generation creates two distinct failure modes: bad architecture that makes the code unsalvageable, and bad code that ships with bugs or security issues. By suspending the agent at both the architecture approval and the final diff review, the system ensures human judgment is applied before either phase of irreversible work. Both checkpoints also support structured rejection feedback — per-file notes in the code review, which the Coder node consumes on the next iteration without discarding the valid files from the prior run.

### React Context over a global state library

The frontend's shared state (authentication, user settings, notifications) is small and changes infrequently. React Context with co-located reducers is sufficient and avoids adding Redux or Zustand as a dependency for state that doesn't benefit from their optimizations. Socket.IO events drive real-time card updates directly from the gateway without going through a global store.

---

## License

MIT
