import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Modal } from "./Modal";
import { extractCode } from "../lib/code";
import { IconArrow, IconQr } from "./Icons";

export function CodeForm({ onDone, autoFocus }: { onDone?: () => void; autoFocus?: boolean }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = extractCode(value);
    if (!code) {
      setError("Код — 8 латинских букв и цифр, например k7Rm2xQa.");
      return;
    }
    onDone?.();
    navigate(`/p/${code}`);
  };
  return (
    <form onSubmit={submit} className="stack" style={{ gap: 6 }}>
      <label style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, minHeight: 56, padding: "0 6px 0 16px", display: "flex", alignItems: "center", gap: 8 }}>
        <span className="sr-only">Код опроса</span>
        <input
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError("");
          }}
          placeholder="Например, k7Rm2xQa"
          autoFocus={autoFocus}
          aria-label="Код опроса"
          style={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: "transparent", fontWeight: 700, fontSize: 17, letterSpacing: 1 }}
        />
        <button type="submit" aria-label="Открыть опрос" style={{ flex: "none", width: 44, height: 44, borderRadius: 12, border: 0, background: "var(--accent)", color: "var(--on-accent)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <IconArrow />
        </button>
      </label>
      {error && <p className="error">{error}</p>}
    </form>
  );
}

export function QrScanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let stream: MediaStream | null = null;
    let frame = 0;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    // Распознаватель QR (~130 КБ) грузится отдельным файлом, только когда открыта камера.
    let decode: typeof import("jsqr").default | null = null;
    import("jsqr").then((m) => (decode = m.default)).catch(() => setError("Не удалось загрузить сканер. Введите код вручную."));
    const tick = () => {
      const v = video.current;
      if (decode && v && ctx && v.readyState === v.HAVE_ENOUGH_DATA) {
        canvas.width = v.videoWidth;
        canvas.height = v.videoHeight;
        ctx.drawImage(v, 0, 0);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const found = decode(img.data, img.width, img.height);
        const code = found && extractCode(found.data);
        if (code) {
          onCode(code);
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    };
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: "environment" } })
      .then((s) => {
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          video.current.play().catch(() => {});
        }
        frame = requestAnimationFrame(tick);
      })
      .catch(() => setError("Нет доступа к камере. Введите код вручную."));
    if (!navigator.mediaDevices) setError("Камера недоступна в этом браузере. Введите код вручную.");
    return () => {
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onCode]);
  return error ? <p className="notice">{error}</p> : <video ref={video} muted playsInline style={{ width: "100%", borderRadius: 18, background: "#000" }} aria-label="Камера для QR-кода" />;
}

export function CodeModal({ onClose }: { onClose: () => void }) {
  const [scan, setScan] = useState(false);
  const navigate = useNavigate();
  return (
    <Modal title="Пройти опрос по коду" onClose={onClose}>
      <CodeForm onDone={onClose} autoFocus />
      {scan ? (
        <QrScanner
          onCode={(code) => {
            onClose();
            navigate(`/p/${code}`);
          }}
        />
      ) : (
        <button className="btn btn--secondary" onClick={() => setScan(true)}>
          <IconQr />
          Сканировать QR-код
        </button>
      )}
    </Modal>
  );
}
