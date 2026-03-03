import { useEffect, useRef, useState, useCallback } from "react";
import { io } from "socket.io-client";

/**
 * Custom hook for Socket.IO connection.
 * In production the client connects to the same origin (relative path).
 * In dev, Vite proxies /socket.io to localhost:3001.
 */
export default function useSocket(roomId, userName) {
  const [messages, setMessages] = useState([]);
  const [myUserId, setMyUserId] = useState(null);
  const [error, setError] = useState(null);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef(null);

  useEffect(() => {
    if (!roomId || !userName) return;

    // Retrieve or create a persistent user ID
    let uid = localStorage.getItem("chat_uid");
    if (!uid) {
      uid = crypto.randomUUID?.() || Math.random().toString(36).slice(2, 14);
      localStorage.setItem("chat_uid", uid);
    }

    const socket = io({
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("join", { roomId, name: userName, uid });
    });

    socket.on("disconnect", () => setConnected(false));

    socket.on("history", ({ messages: history, userId }) => {
      setMyUserId(userId);
      setMessages(history);
    });

    socket.on("message", (msg) => {
      setMessages((prev) => [...prev, msg]);
    });

    socket.on("error_msg", ({ text }) => {
      setError(text);
      setTimeout(() => setError(null), 3000);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [roomId, userName]);

  const sendMessage = useCallback(
    (text) => {
      if (socketRef.current && text.trim()) {
        socketRef.current.emit("message", { text: text.trim() });
      }
    },
    []
  );

  return { messages, myUserId, connected, error, sendMessage };
}
