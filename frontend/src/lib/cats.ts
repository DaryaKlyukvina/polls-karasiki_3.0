// Котики разного окраса отмечают варианты ответа на шкалах результатов.
export const CATS = ["ginger", "black", "gray", "calico", "cream"].map((c) => `/cats/cat-${c}.svg`);
export const SITTING_CAT = "/cats/cat-sitting.svg";
export const LOGO_CAT = CATS[0];
export const TINTS = ["var(--t0)", "var(--t1)", "var(--t2)", "var(--t3)", "var(--t4)"];

export const catFor = (i: number) => CATS[i % CATS.length];
export const tintFor = (i: number) => TINTS[i % TINTS.length];
/** Котик на главной для опроса: стабильный по id. */
export const catForPoll = (id: number) => CATS[id % CATS.length];
