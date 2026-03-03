import { useState } from "react";

export default function NameModal({ onSubmit }) {
  const [name, setName] = useState(() => localStorage.getItem("chat_name") || "");

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    localStorage.setItem("chat_name", trimmed);
    onSubmit(trimmed);
  };

  return (
    <div className="modal-overlay">
      <form className="modal" onSubmit={handleSubmit}>
        <h2>表示名を入力</h2>
        <input
          type="text"
          placeholder="名前（最大30文字）"
          maxLength={30}
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" disabled={!name.trim()}>
          入室する
        </button>
      </form>
    </div>
  );
}
