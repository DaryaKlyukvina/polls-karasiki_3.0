import { useEffect, useState } from "react";
import { Modal } from "./Modal";
import { pollUrl } from "../lib/code";
import { useToast } from "./Toast";

export function ShareModal({ slug, onClose }: { slug: string; onClose: () => void }) {
  const url = pollUrl(slug);
  const [qr, setQr] = useState("");
  const toast = useToast();
  useEffect(() => {
    // Генератор QR подгружается при первом открытии окна «Поделиться».
    let alive = true;
    import("qrcode")
      .then((QRCode) => QRCode.toDataURL(url, { width: 480, margin: 1, color: { dark: "#2A2C33", light: "#FFFFFF" } }))
      .then((data) => alive && setQr(data))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [url]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast("Ссылка скопирована");
    } catch {
      toast("Не удалось скопировать — выделите ссылку вручную");
    }
  };
  return (
    <Modal title="Поделиться опросом" onClose={onClose}>
      <div className="card" style={{ alignItems: "center" }}>
        {qr ? <img src={qr} alt={`QR-код опроса ${slug}`} style={{ width: 240, height: 240, borderRadius: 12 }} data-testid="qr" /> : <div style={{ width: 240, height: 240 }} />}
        <p className="muted small">Код опроса</p>
        <p style={{ fontSize: 28, fontWeight: 800, letterSpacing: 2 }} data-testid="share-code">{slug}</p>
      </div>
      <input className="input" readOnly value={url} aria-label="Ссылка на опрос" onFocus={(e) => e.target.select()} />
      <button className="btn btn--primary" onClick={copy}>
        Скопировать ссылку
      </button>
    </Modal>
  );
}
