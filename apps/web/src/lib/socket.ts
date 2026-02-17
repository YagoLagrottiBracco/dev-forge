import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function getSocket(): Socket {
    if (!socket) {
        socket = io(process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:4000', {
            transports: ['websocket'],
            autoConnect: true,
        });

        socket.on('connect', () => {
            console.log('🔌 WebSocket connected');
        });

        socket.on('disconnect', () => {
            console.log('🔌 WebSocket disconnected');
        });
    }

    return socket;
}

export function joinTaskRoom(taskId: string) {
    const s = getSocket();
    s.emit('task:join', { taskId });
}

export function leaveTaskRoom(taskId: string) {
    const s = getSocket();
    s.emit('task:leave', { taskId });
}

export function joinProjectRoom(projectId: string) {
    const s = getSocket();
    s.emit('project:join', { projectId });
}

export function leaveProjectRoom(projectId: string) {
    const s = getSocket();
    s.emit('project:leave', { projectId });
}
