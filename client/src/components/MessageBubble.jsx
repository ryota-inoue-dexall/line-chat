/**
 * Escape HTML to prevent XSS.
 */
function escapeHtml(str) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" };
  return str.replace(/[&<>"']/g, (c) => map[c]);
}

function formatTime(isoString) {
  const d = new Date(isoString);
  return d.toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" });
}

export default function MessageBubble({ msg, isMine }) {
  if (msg.type === "system") {
    return (
      <div className="system-msg">
        <span>{escapeHtml(msg.text)}</span>
      </div>
    );
  }

  const side = isMine ? "mine" : "theirs";

  return (
    <div className={`msg-row ${side}`}>
      <div className="msg-content">
        {!isMine && <div className="msg-name">{escapeHtml(msg.userName)}</div>}
        <div className="bubble">{escapeHtml(msg.text)}</div>
        <div className="msg-time">{formatTime(msg.ts)}</div>
      </div>
    </div>
  );
}
