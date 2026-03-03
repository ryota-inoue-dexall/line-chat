import { useNavigate } from "react-router-dom";

export default function Home() {
  const navigate = useNavigate();

  const createRoom = async () => {
    try {
      const res = await fetch("/api/rooms", { method: "POST" });
      const { roomId } = await res.json();
      navigate(`/room/${roomId}`);
    } catch {
      alert("ルームの作成に失敗しました");
    }
  };

  return (
    <div className="home">
      <h1>トークルーム</h1>
      <p>名前を入れるだけで参加できるチャット</p>
      <button onClick={createRoom}>新しいルームを作成</button>
    </div>
  );
}
