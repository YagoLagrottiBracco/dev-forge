
import { describe, it, expect, beforeEach, vi, type Mock } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { AgentService } from './agent.service';
import { PrismaService } from '../prisma/prisma.service';
import { EventsGateway } from '../gateway/events.gateway';
import { VectorStoreService } from '../vector-store/vector-store.service';
import { ConfigService } from '@nestjs/config';
import { CoderNode } from './nodes/coder.node';
import { ArchitectNode } from './nodes/architect.node';
import { QAVisionNode } from './nodes/qa-vision.node';
import { SecurityNode } from './nodes/security.node';
import { FileSystemTool } from './tools/filesystem.tool';
import { GitTool } from './tools/git.tool';
import { CommandTool } from './tools/command.tool';
import { CodebaseSearchTool } from './tools/codebase-search.tool';
import { PaymentService } from '../payment/payment.service';
import { NotificationService } from '../notification/notification.service';

vi.mock('../vector-store/vector-store.service', () => {
    class MockVectorStoreService {
        indexCodebase = () => Promise.resolve();
    }
    return {
        __esModule: true,
        VectorStoreService: MockVectorStoreService,
        default: { VectorStoreService: MockVectorStoreService }
    };
});

describe('AgentService', () => {
    let service: AgentService;
    let prisma: any;
    let gateway: any;
    let paymentService: any;

    beforeEach(async () => {
        prisma = {
            task: {
                findUnique: vi.fn(),
                findUniqueOrThrow: vi.fn(),
                update: vi.fn(),
            },
            agentRun: {
                create: vi.fn(),
                update: vi.fn(),
                findFirst: vi.fn(),
            },
            spec: {
                findUnique: vi.fn(),
                findUniqueOrThrow: vi.fn(),
                update: vi.fn(),
            },
            agentLog: {
                create: vi.fn(),
            },
        };

        gateway = {
            emitTaskUpdated: vi.fn(),
            emitAgentLog: vi.fn(),
            emitApprovalRequired: vi.fn(),
            emitTaskCompleted: vi.fn(),
        };

        paymentService = {
            checkCredits: vi.fn().mockResolvedValue(true),
            deductCredit: vi.fn().mockResolvedValue(true),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                AgentService,
                { provide: PrismaService, useValue: prisma },
                { provide: EventsGateway, useValue: gateway },
                { provide: VectorStoreService, useValue: { indexCodebase: vi.fn() } },
                { provide: ConfigService, useValue: { get: vi.fn() } },
                { provide: CoderNode, useValue: { run: vi.fn(), createNode: vi.fn() } },
                { provide: ArchitectNode, useValue: { run: vi.fn(), createNode: vi.fn() } },
                { provide: QAVisionNode, useValue: { run: vi.fn(), createNode: vi.fn() } },
                { provide: SecurityNode, useValue: { run: vi.fn(), createNode: vi.fn() } },
                { provide: FileSystemTool, useValue: {} },
                { provide: GitTool, useValue: {} },
                { provide: CommandTool, useValue: {} },
                { provide: CodebaseSearchTool, useValue: {} },
                { provide: PaymentService, useValue: paymentService },
                { provide: NotificationService, useValue: { sendNotification: vi.fn() } },
            ],
        }).compile();

        service = module.get<AgentService>(AgentService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('resumeAfterApproval', () => {
        it('should launch multiple threads if subtasks exist', async () => {
            const taskId = 'task-1';
            const mockTask = {
                id: taskId,
                projectId: 'proj-1',
                status: 'WAITING_FOR_APPROVAL',
                project: {
                    agentConfig: {
                        provider: 'anthropic',
                        model: 'claude-3-5'
                    }
                }
            };
            const mockRun = { id: 'run-1', taskId, status: 'WAITING_FOR_APPROVAL', config: {} };
            const mockSpec = {
                taskId,
                subTasks: [
                    { id: 'sub-1', role: 'frontend', goal: 'Fix UI' },
                    { id: 'sub-2', role: 'backend', goal: 'Fix API' }
                ],
                filesToCreate: []
            };

            prisma.task.findUnique.mockResolvedValue(mockTask);
            prisma.task.findUniqueOrThrow.mockResolvedValue(mockTask);
            prisma.agentRun.findFirst.mockResolvedValue(mockRun);
            prisma.spec.findUnique.mockResolvedValue(mockSpec);
            prisma.spec.findUniqueOrThrow.mockResolvedValue(mockSpec);
            prisma.task.update.mockResolvedValue(mockTask);
            prisma.agentRun.update.mockResolvedValue(mockRun);

            // Spy on runAgentThread
            const runThreadSpy = vi.spyOn(service as any, 'runAgentThread').mockResolvedValue(undefined);

            await service.resumeAfterApproval(taskId, true, 'Go ahead');

            expect(prisma.task.update).toHaveBeenCalledWith({
                where: { id: taskId },
                data: { status: 'CODING' }
            });

            expect(runThreadSpy).toHaveBeenCalledTimes(2);
            expect(runThreadSpy).toHaveBeenCalledWith(
                mockTask,
                mockRun.id,
                expect.objectContaining({ subTaskId: 'sub-1', role: 'frontend' })
            );
            expect(runThreadSpy).toHaveBeenCalledWith(
                mockTask,
                mockRun.id,
                expect.objectContaining({ subTaskId: 'sub-2', role: 'backend' })
            );
        });
    });
});
