import { useState } from "react";
import { api, ApiError } from "../api/client";
import { Modal } from "./Modal";
import { useToast } from "./Toast";

export function ReportModal({ target, onClose }: { target: { poll_slug: string } | { comment_id: number }; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const toast = useToast();
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api("/reports", { body: { ...target, reason: reason.trim() } });
      toast("Жалоба отправлена модераторам");
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось отправить жалобу.");
    }
  };
  return (
    <Modal title={"poll_slug" in target ? "Пожаловаться на опрос" : "Пожаловаться на комментарий"} onClose={onClose}>
      <form onSubmit={send} className="stack">
        <label className="field">
          <span>Причина</span>
          <textarea className="textarea" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} required placeholder="Что нарушает правила?" />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn btn--primary" disabled={!reason.trim()}>
          Отправить жалобу
        </button>
      </form>
    </Modal>
  );
}
