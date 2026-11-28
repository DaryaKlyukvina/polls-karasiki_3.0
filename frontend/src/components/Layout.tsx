import { NavLink, Link, Outlet, useLocation } from "react-router-dom";
import { useTheme } from "../theme/ThemeContext";
import { LOGO_CAT } from "../lib/cats";
import { IconHome, IconList, IconMoon, IconPlus, IconQr, IconSun, IconUser } from "./Icons";
import { CornerCat } from "./CornerCat";
import { Suspense, useState } from "react";
import { Spinner } from "./Misc";
import { CodeModal } from "./CodeModal";

export function Header() {
  const { theme, toggle } = useTheme();
  return (
    <header className="header">
      <Link to="/" className="logo">
        <img src={LOGO_CAT} alt="" />
        Опросики
      </Link>
      <button className="icon-btn" onClick={toggle} aria-label={theme === "light" ? "Включить тёмную тему" : "Включить светлую тему"} data-testid="theme-toggle">
        {theme === "light" ? <IconMoon /> : <IconSun />}
      </button>
    </header>
  );
}

export function Layout() {
  const [codeOpen, setCodeOpen] = useState(false);
  const loc = useLocation();
  return (
    <div className="app">
      {/* Пока грузится файл страницы, меню снизу остаётся на месте. */}
      <Suspense
        fallback={
          <main className="page">
            <Header />
            <Spinner />
          </main>
        }
      >
        <Outlet />
      </Suspense>
      <CornerCat />
      <div className="tabbar-wrap">
        <nav className="tabbar" aria-label="Основное меню">
          <NavLink to="/" end className={({ isActive }) => `tab${isActive ? " active" : ""}`}>
            <IconHome />
            Главная
          </NavLink>
          <NavLink to="/me" className={({ isActive }) => `tab${isActive && !loc.search.includes("tab=settings") ? " active" : ""}`}>
            <IconList />
            Мои
          </NavLink>
          <NavLink to="/create" className="tab-create" aria-label="Создать опрос">
            <IconPlus />
          </NavLink>
          <button className="tab" onClick={() => setCodeOpen(true)}>
            <IconQr size={22} />
            Код
          </button>
          <NavLink to="/me?tab=settings" className={() => `tab${loc.pathname === "/me" && loc.search.includes("tab=settings") ? " active" : ""}`}>
            <IconUser />
            Профиль
          </NavLink>
        </nav>
      </div>
      {codeOpen && <CodeModal onClose={() => setCodeOpen(false)} />}
    </div>
  );
}
