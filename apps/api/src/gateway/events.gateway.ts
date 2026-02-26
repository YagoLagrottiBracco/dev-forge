import { Logger } from '@nestjs/common';
import {
    WebSocketGateway,
    WebSocketServer,
    SubscribeMessage,
    OnGatewayConnection,
    OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { WS_EVENTS, AgentLogPayload } from '@dev-forge/shared';
import { AgentLogEntry } from '@dev-forge/shared';

/**
 * WebSocket gateway for real-time agent log streaming.
 * Clients join task-specific rooms to receive live updates.
 */
@WebSocketGateway({
    cors: {
        origin: '*',
    },
})
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
    private readonly logger = new Logger(EventsGateway.name);

    @WebSocketServer()
    server: Server;

    handleConnection(client: Socket) {
        this.logger.log(`Client connected: ${client.id}`);
    }

    handleDisconnect(client: Socket) {
        this.logger.log(`Client disconnected: ${client.id}`);
    }

    @SubscribeMessage(WS_EVENTS.JOIN_TASK)
    handleJoinTask(client: Socket, payload: { taskId: string }) {
        const room = `task:${payload.taskId}`;
        client.join(room);
        this.logger.log(`Client ${client.id} joined room ${room}`);
    }

    @SubscribeMessage(WS_EVENTS.LEAVE_TASK)
    handleLeaveTask(client: Socket, payload: { taskId: string }) {
        const room = `task:${payload.taskId}`;
        client.leave(room);
        this.logger.log(`Client ${client.id} left room ${room}`);
    }

    @SubscribeMessage(WS_EVENTS.JOIN_PROJECT)
    handleJoinProject(client: Socket, payload: { projectId: string }) {
        const room = `project:${payload.projectId}`;
        client.join(room);
        this.logger.log(`Client ${client.id} joined project room ${room}`);
    }

    @SubscribeMessage(WS_EVENTS.LEAVE_PROJECT)
    handleLeaveProject(client: Socket, payload: { projectId: string }) {
        const room = `project:${payload.projectId}`;
        client.leave(room);
        this.logger.log(`Client ${client.id} left project room ${room}`);
    }

    emitTaskCreated(projectId: string, task: any) {
        this.server.to(`project:${projectId}`).emit(WS_EVENTS.TASK_CREATED, {
            projectId,
            task,
        });
    }

    emitTaskUpdated(projectId: string, task: any) {
        this.server.to(`project:${projectId}`).emit(WS_EVENTS.TASK_UPDATED, {
            projectId,
            taskId: task.id,
            task,
        });
    }

    emitTaskDeleted(projectId: string, taskId: string) {
        this.server.to(`project:${projectId}`).emit(WS_EVENTS.TASK_DELETED, {
            projectId,
            taskId,
        });
    }

    /**
     * Emit an agent log entry to all clients watching a task.
     */
    emitAgentLog(taskId: string, runId: string, entry: AgentLogEntry) {
        this.server.to(`task:${taskId}`).emit(WS_EVENTS.AGENT_LOG, {
            taskId,
            runId,
            entry,
        } as AgentLogPayload);
    }

    /**
     * Emit an agent thought (a real-time token from the LLM).
     */
    emitAgentThought(taskId: string, node: string, token: string) {
        this.server.to(`task:${taskId}`).emit('AGENT_THOUGHT', {
            taskId,
            node,
            token,
        });
    }

    /**
     * Emit agent status change.
     */
    emitAgentStatus(taskId: string, runId: string, status: string, node: string) {
        this.server.to(`task:${taskId}`).emit(WS_EVENTS.AGENT_STATUS, {
            taskId,
            runId,
            status,
            node,
        });
    }

    /**
     * Emit approval required event.
     */
    emitApprovalRequired(taskId: string, runId: string, spec: any) {
        this.server.to(`task:${taskId}`).emit(WS_EVENTS.APPROVAL_REQUIRED, {
            taskId,
            runId,
            specId: spec.id,
            mermaidGraph: spec.mermaidGraph,
            filesToCreate: spec.filesToCreate,
        });
    }

    /**
     * Emit task completed event.
     */
    emitTaskCompleted(taskId: string, runId: string, success: boolean) {
        this.server.to(`task:${taskId}`).emit(WS_EVENTS.TASK_COMPLETED, {
            taskId,
            runId,
            success,
            summary: success ? 'Task completed successfully' : 'Task failed',
        });
    }

    /**
     * Emit a custom event to a specific client socket.
     */
    emitToClient(socketId: string, event: string, payload: any) {
        this.server.to(socketId).emit(event, payload);
    }
}
