import { useEffect, useState } from "react";
import { SITTING_CAT } from "../lib/cats";

// Глобальное событие «голос принят»: котик танцует и говорит реплику.
const EVENT = "polls:cat-dance";
const PHRASES = ["Голос принят! Мур", "Мур, засчитано!", "Котик одобряет"];

export function celebrate() {
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function CornerCat() {
  const [run, setRun] = useState(0);
  useEffect(() => {
    const on = () => setRun((n) => n + 1);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  useEffect(() => {
    if (!run) return;
    const t = window.setTimeout(() => setRun(0), 3700);
    return () => window.clearTimeout(t);
  }, [run]);
  return (
    <>
      {run > 0 && (
        <div className="cat-say" role="status" key={run} data-testid="cat-say">
          {PHRASES[(run - 1) % PHRASES.length]}
        </div>
      )}
      <img src={SITTING_CAT} alt="" className={`corner-cat${run ? " dance" : ""}`} key={`cat${run}`} data-testid="corner-cat" />
    </>
  );
}
