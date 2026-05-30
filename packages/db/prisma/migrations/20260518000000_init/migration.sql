-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- Enable pgvector for future semantic dedupe embeddings.
CREATE EXTENSION IF NOT EXISTS vector;

-- CreateTable
CREATE TABLE "TodoItem" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "priority" TEXT NOT NULL DEFAULT 'P3',
    "type" TEXT NOT NULL DEFAULT '整理',
    "category" TEXT,
    "dueAt" TIMESTAMP(3),
    "links" JSONB NOT NULL DEFAULT '[]',
    "sourceRawText" TEXT,
    "sourceSessionId" TEXT,
    "sourceDocId" TEXT,
    "createdVia" TEXT NOT NULL DEFAULT 'manual',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "archivedAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "embedding" vector,

    CONSTRAINT "TodoItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarkdownDocument" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceSessionId" TEXT,
    "tags" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "MarkdownDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentTodoLink" (
    "workspaceId" TEXT NOT NULL,
    "docId" TEXT NOT NULL,
    "todoId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentTodoLink_pkey" PRIMARY KEY ("docId","todoId")
);

-- CreateTable
CREATE TABLE "ChatSession" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "skillId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChatSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatMessage" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "messageType" TEXT NOT NULL DEFAULT 'text',
    "payload" JSONB,
    "agentRunId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentActionPlan" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "sessionId" TEXT,
    "agentRunId" TEXT,
    "userMessageId" TEXT,
    "userMessage" TEXT NOT NULL,
    "understanding" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "riskLevel" TEXT NOT NULL DEFAULT 'low',
    "requiresConfirmation" BOOLEAN NOT NULL DEFAULT true,
    "confirmationTokenHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmedAt" TIMESTAMP(3),
    "executedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "AgentActionPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentAction" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "actionPlanId" TEXT NOT NULL,
    "actionType" TEXT NOT NULL,
    "targetId" TEXT,
    "payload" JSONB NOT NULL,
    "previewText" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "result" JSONB,
    "error" TEXT,
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "executedAt" TIMESTAMP(3),

    CONSTRAINT "AgentAction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentRun" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "harnessRunId" TEXT,
    "beeloopRunId" TEXT,
    "agentId" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "actorUserId" TEXT NOT NULL DEFAULT 'unknown',
    "input" JSONB NOT NULL DEFAULT '{}',
    "context" JSONB,
    "error" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentRunEvent" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "agentRunId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentRunEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentToolCall" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "agentRunId" TEXT NOT NULL,
    "toolName" TEXT NOT NULL,
    "input" JSONB NOT NULL DEFAULT '{}',
    "output" JSONB,
    "status" TEXT NOT NULL,
    "deniedReason" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentToolCall_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DedupeMatch" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "candidateHash" TEXT NOT NULL,
    "candidatePayload" JSONB NOT NULL,
    "existingTodoId" TEXT,
    "similarity" DECIMAL(65,30),
    "reason" TEXT,
    "matchedFields" JSONB NOT NULL DEFAULT '[]',
    "suggestedAction" TEXT NOT NULL,
    "userDecision" TEXT,
    "actionPlanId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "DedupeMatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdvisorSkill" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shortName" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "bestFor" JSONB NOT NULL DEFAULT '[]',
    "style" TEXT NOT NULL,
    "disclaimer" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "AdvisorSkill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PriorityConfig" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "PriorityConfig_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "TypeConfig" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "description" TEXT,

    CONSTRAINT "TypeConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentBehaviorConfig" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "dedupeThreshold" DECIMAL(65,30) NOT NULL DEFAULT 0.82,
    "writeConfirmationRequired" BOOLEAN NOT NULL DEFAULT true,
    "deleteSecondConfirm" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "AgentBehaviorConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "actorUserId" TEXT,
    "eventType" TEXT NOT NULL,
    "targetType" TEXT,
    "targetId" TEXT,
    "payload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IdempotencyKey" (
    "key" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "agentRunId" TEXT,
    "toolCallId" TEXT,
    "actionPlanId" TEXT,
    "response" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "IdempotencyKey_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "TodoItem_workspaceId_status_priority_idx" ON "TodoItem"("workspaceId", "status", "priority");

-- CreateIndex
CREATE INDEX "TodoItem_workspaceId_type_idx" ON "TodoItem"("workspaceId", "type");

-- CreateIndex
CREATE INDEX "TodoItem_workspaceId_dueAt_idx" ON "TodoItem"("workspaceId", "dueAt");

-- CreateIndex
CREATE INDEX "MarkdownDocument_workspaceId_sourceType_idx" ON "MarkdownDocument"("workspaceId", "sourceType");

-- CreateIndex
CREATE INDEX "MarkdownDocument_workspaceId_updatedAt_idx" ON "MarkdownDocument"("workspaceId", "updatedAt");

-- CreateIndex
CREATE INDEX "DocumentTodoLink_workspaceId_todoId_idx" ON "DocumentTodoLink"("workspaceId", "todoId");

-- CreateIndex
CREATE INDEX "ChatMessage_workspaceId_sessionId_createdAt_idx" ON "ChatMessage"("workspaceId", "sessionId", "createdAt");

-- CreateIndex
CREATE INDEX "ChatMessage_workspaceId_agentRunId_idx" ON "ChatMessage"("workspaceId", "agentRunId");

-- CreateIndex
CREATE INDEX "AgentActionPlan_workspaceId_sessionId_idx" ON "AgentActionPlan"("workspaceId", "sessionId");

-- CreateIndex
CREATE INDEX "AgentActionPlan_workspaceId_status_idx" ON "AgentActionPlan"("workspaceId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "AgentAction_idempotencyKey_key" ON "AgentAction"("idempotencyKey");

-- CreateIndex
CREATE INDEX "AgentRun_workspaceId_sessionId_idx" ON "AgentRun"("workspaceId", "sessionId");

-- CreateIndex
CREATE INDEX "AgentRun_workspaceId_status_idx" ON "AgentRun"("workspaceId", "status");

-- CreateIndex
CREATE INDEX "AgentRun_workspaceId_beeloopRunId_idx" ON "AgentRun"("workspaceId", "beeloopRunId");

-- CreateIndex
CREATE INDEX "AgentRunEvent_workspaceId_agentRunId_createdAt_idx" ON "AgentRunEvent"("workspaceId", "agentRunId", "createdAt");

-- CreateIndex
CREATE INDEX "AgentRunEvent_workspaceId_eventType_idx" ON "AgentRunEvent"("workspaceId", "eventType");

-- CreateIndex
CREATE UNIQUE INDEX "AgentToolCall_idempotencyKey_key" ON "AgentToolCall"("idempotencyKey");

-- CreateIndex
CREATE INDEX "AgentToolCall_workspaceId_agentRunId_idx" ON "AgentToolCall"("workspaceId", "agentRunId");

-- CreateIndex
CREATE INDEX "AgentToolCall_workspaceId_toolName_idx" ON "AgentToolCall"("workspaceId", "toolName");

-- CreateIndex
CREATE INDEX "IdempotencyKey_workspaceId_status_idx" ON "IdempotencyKey"("workspaceId", "status");

-- CreateIndex
CREATE INDEX "IdempotencyKey_workspaceId_agentRunId_idx" ON "IdempotencyKey"("workspaceId", "agentRunId");

-- AddForeignKey
ALTER TABLE "AgentAction" ADD CONSTRAINT "AgentAction_actionPlanId_fkey" FOREIGN KEY ("actionPlanId") REFERENCES "AgentActionPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentRunEvent" ADD CONSTRAINT "AgentRunEvent_agentRunId_fkey" FOREIGN KEY ("agentRunId") REFERENCES "AgentRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentToolCall" ADD CONSTRAINT "AgentToolCall_agentRunId_fkey" FOREIGN KEY ("agentRunId") REFERENCES "AgentRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;
