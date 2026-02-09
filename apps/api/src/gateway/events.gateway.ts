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
}
