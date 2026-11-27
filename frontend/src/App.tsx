import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { isStaff, useAuth } from "./auth/AuthContext";
import { Layout, Header } from "./components/Layout";
import { Spinner } from "./components/Misc";
import Home from "./pages/Home";
import Catalog from "./pages/Catalog";
import { Login, Register } from "./pages/Auth";
import PollPage from "./pages/PollPage";
import Constructor from "./pages/Constructor";
import Profile, { PublicUserPage } from "./pages/Profile";
import { AdminUsers, Moderation } from "./pages/Staff";
import { Link } from "react-router-dom";

function RequireAuth({ children, role }: { children: ReactNode; role?: "staff" | "admin" }) {
  const { profile, loading } = useAuth();
  const loc = useLocation();
  if (loading)
    return (
      <main className="page">
        <Header />
        <Spinner />
      </main>
    );
  if (!profile) return <Navigate to="/login" replace state={{ back: loc.pathname + loc.search }} />;
  if ((role === "staff" && !isStaff(profile)) || (role === "admin" && profile.role !== "admin"))
    return (
      <main className="page">
        <Header />
        <p className="alert">Раздел доступен только модераторам и администраторам.</p>
      </main>
    );
  return <>{children}</>;
}

function NotFound() {
  return (
    <main className="page">
      <Header />
      <section className="card">
        <h1 className="title-xl">Страница не найдена</h1>
        <Link className="btn btn--primary" to="/">
          На главную
        </Link>
      </section>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="polls" element={<Catalog />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="p/:slug" element={<PollPage />} />
        <Route path="p/:slug/edit" element={<RequireAuth><Constructor /></RequireAuth>} />
        <Route path="create" element={<RequireAuth><Constructor /></RequireAuth>} />
        <Route path="me" element={<RequireAuth><Profile /></RequireAuth>} />
        <Route path="u/:id" element={<PublicUserPage />} />
        <Route path="moderation" element={<RequireAuth role="staff"><Moderation /></RequireAuth>} />
        <Route path="admin/users" element={<RequireAuth role="admin"><AdminUsers /></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
