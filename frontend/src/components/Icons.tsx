// Иконки — простые штриховые SVG (декоративные, aria-hidden).
const P = { "aria-hidden": true, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, viewBox: "0 0 24 24" };
const s = (n = 20) => ({ width: n, height: n });

export const IconMoon = () => <svg {...P} {...s()}><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>;
export const IconSun = () => <svg {...P} {...s()}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>;
export const IconHome = () => <svg {...P} {...s(22)}><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>;
export const IconList = () => <svg {...P} {...s(22)}><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" /></svg>;
export const IconUser = () => <svg {...P} {...s(22)}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>;
export const IconPlus = ({ size = 22 }: { size?: number }) => <svg {...P} {...s(size)} strokeWidth={2.4}><path d="M12 5v14M5 12h14" /></svg>;
export const IconQr = ({ size = 20 }: { size?: number }) => <svg {...P} {...s(size)}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM20 14v1M14 20h1M18 18h3v3" /></svg>;
export const IconArrow = () => <svg {...P} {...s()}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
export const IconBack = () => <svg {...P} {...s()}><path d="M15 18l-6-6 6-6" /></svg>;
export const IconNext = () => <svg {...P} {...s()}><path d="M9 18l6-6-6-6" /></svg>;
export const IconCheck = () => <svg {...P} {...s(16)} strokeWidth={3}><path d="M5 12l5 5 9-10" /></svg>;
export const IconDown = () => <svg {...P} {...s()}><path d="M6 9l6 6 6-6" /></svg>;
export const IconUp = () => <svg {...P} {...s()}><path d="M18 15l-6-6-6 6" /></svg>;
export const IconShare = () => <svg {...P} {...s()}><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" /><path d="M16 6l-4-4-4 4" /><path d="M12 2v13" /></svg>;
export const IconRetry = () => <svg {...P} {...s()}><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 3v6h6" /></svg>;
export const IconChat = () => <svg {...P} {...s()}><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>;
export const IconFile = () => <svg {...P} {...s(18)}><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z" /><path d="M14 3v5h5" /><path d="M12 12v6M9 15l3 3 3-3" /></svg>;
export const IconClock = () => <svg {...P} {...s()}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
export const IconLock = () => <svg {...P} {...s(26)}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>;
export const IconFlag = () => <svg {...P} {...s(26)}><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></svg>;
export const IconTrash = () => <svg {...P} {...s(18)}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>;
export const IconClose = () => <svg {...P} {...s()}><path d="M6 6l12 12M18 6L6 18" /></svg>;
export const IconHeart = ({ filled }: { filled?: boolean }) => <svg {...P} {...s(16)} fill={filled ? "currentColor" : "none"}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>;
