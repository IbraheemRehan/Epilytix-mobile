import { io, Socket } from 'socket.io-client';
import { store } from '../store';

import Constants from 'expo-constants';

const isProd = !__DEV__;
const BASE_URL = isProd
  ? 'https://epilytixbackend.onrender.com'
  : (() => {
      const debuggerHost = Constants.expoConfig?.hostUri;
      const HOST_IP = debuggerHost ? debuggerHost.split(':')[0] : 'localhost';
      return `http://${HOST_IP}:4000`;
    })();


let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    const token = store.getState().auth.token;
    socket = io(BASE_URL, {
      auth: { token },
      transports: ['websocket'],
      autoConnect: false,
    });
  }
  return socket;
}

export function connectSocket(): void {
  const s = getSocket();
  if (!s.connected) {
    s.connect();
  }
}

export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function joinConversation(conversationId: string): void {
  getSocket().emit('conversation:join', conversationId);
}

export function leaveConversation(conversationId: string): void {
  getSocket().emit('conversation:leave', conversationId);
}

export function sendSocketMessage(conversationId: string, content: string): void {
  getSocket().emit('message:send', { conversationId, content });
}

export function emitTypingStart(conversationId: string): void {
  getSocket().emit('typing:start', conversationId);
}

export function emitTypingStop(conversationId: string): void {
  getSocket().emit('typing:stop', conversationId);
}
