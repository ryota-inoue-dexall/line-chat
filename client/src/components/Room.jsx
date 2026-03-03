import { useState, useRef, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import useSocket from "../hooks/useSocket.js";
import NameModal from "./NameModal.jsx";
import MessageBubble from "./MessageBubble.jsx";

function formatDate(isoString) {
  const d = new Date(isoString);
  return d.toLocaleDateString("ja-JP", { year: "numeric", month: "long", day: "numeric", weekday: "short" });
}

export default function Room() {
  const { roomId } = useParams();
  const [userName, setUserName] = useState(() => localStorage.getItem("chat_name") || null);
  const [text, setText] = useState("");
  const messagesRef = useRef(null);
  const textareaRef = useRef(null);
  const autoScrollRef = useRef(true);

  const { messages, myUserId, connected, error, sendMessage } = useSocket(roomId, userName);

  // Auto-scroll logic
  const handleScroll = useCallback(() => {
    const el = messagesRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    autoScrollRef.current = atBottom;
  }, []);

  useEffect(() => {
    if (autoScrollRef.current && messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [messages]);

  // Send
  const handleSend = () => {
    if (!text.trim()) return;
    sendMessage(text);
    setText("");
    autoScrollRef.current = true;
    // refocus and reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.focus();
    }
  };

  const handleKeyDown = (e) => {
    // Enter without Shift to send (PC), Shift+Enter for newline
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  // Auto-resize textarea
  const handleInput = (e) => {
    setText(e.target.value);
    const el = e.target;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 120) + "px";
  };

  // Copy room URL
  const copyUrl = () => {
    navigator.clipboard.writeText(window.location.href).then(
      () => alert("URLをコピーしました"),
      () => {}
    );
  };

  // Show name modal if not set
  if (!userName) {
    return <NameModal onSubmit={setUserName} />;
  }

  // Build messages with date separators
  const rendered = [];
  let lastDate = "";
  for (const msg of messages) {
    if (msg.ts) {
      const d = formatDate(msg.ts);
      if (d !== lastDate) {
        lastDate = d;
        rendered.push(
          <div className="date-separator" key={`date-${d}`}>
            <span>{d}</span>
          </div>
        );
      }
    }
    rendered.push(
      <MessageBubble
        key={`${msg.ts}-${msg.userId || "sys"}-${rendered.length}`}
        msg={msg}
        isMine={msg.userId === myUserId}
      />
    );
  }

  return (
    <div className="chat-container">
      {/* Header */}
      <div className="chat-header">
        <div>
          <h1>トークルーム</h1>
          <div className="room-id">ID: {roomId}</div>
        </div>
        <button onClick={copyUrl}>URL共有</button>
      </div>

      {/* Messages */}
      <div className="messages" ref={messagesRef} onScroll={handleScroll}>
        {rendered}
      </div>

      {/* Error toast */}
      {error && <div className="error-toast">{error}</div>}

      {/* Input bar */}
      <div className="input-bar">
        <textarea
          ref={textareaRef}
          rows={1}
          placeholder="メッセージを入力…"
          value={text}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
        />
        <button className="send-btn" onClick={handleSend} disabled={!text.trim() || !connected}>
          &#9654;
        </button>
      </div>
    </div>
  );
}
