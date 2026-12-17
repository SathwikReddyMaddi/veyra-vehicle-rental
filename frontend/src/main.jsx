import React, { lazy, Suspense, useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { HelmetProvider, Helmet } from "react-helmet-async";
import { QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig, motion } from "framer-motion";
import { Bell, Menu, ArrowUpRight, Heart } from "lucide-react";
import { client, session, useData, act, preview } from "./lib/api";
import { Toast, Skeleton, Modal } from "./components/ui";
const Home = lazy(() => import("./features/vehicles/Home"));
import "./styles/tokens.css";
import "./styles/site.css";
const Account = lazy(() => import("./features/auth/Account")),
  Fleet = lazy(() => import("./features/vehicles/Fleet")),
  Trip = lazy(() => import("./features/booking/Trip")),
  Desk = lazy(() => import("./features/owner/Desk")),
  List = lazy(() => import("./features/owner/List")),
  Admin = lazy(() => import("./features/admin/Admin"));
export const Logo = () => (
  <Link className="logo" to="/">
    <img src="/mark.svg" alt="" />
    VEYRA
  </Link>
);
function App() {
  const loc = useLocation(),
    nav = useNavigate(),
    { data: user, isLoading } = useData("me/"),
    { data: content = [] } = useData("content/"),
    { data: notes = [] } = useData("inbox/", !!user, 25000);
  const [menu, set] = useState(false),
    [bell, show] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
    set(false);
  }, [loc.pathname]);
  const path = loc.pathname.split("/")[1],
    props = { user, content, path };
  function guard(component) {
    return isLoading ? (
      <Skeleton />
    ) : user ? (
      component
    ) : (
      <Account {...props} path="login" next={loc.pathname + loc.search} />
    );
  }
  return (
    <>
      <Helmet>
        <title>
          {path ? path[0].toUpperCase() + path.slice(1) + " · " : ""}Veyra — Car
          & Bike Rentals
        </title>
        <meta
          name="description"
          content="Reserve distinctive cars and bikes from local hosts across India."
        />
      </Helmet>
      <header>
        <Logo />
        <nav className={menu ? "open" : ""} onClick={() => set(false)}>
          <Link to="/vehicles">Explore vehicles</Link>
          <Link to="/#how">How it works</Link>
          <Link to="/support">Support</Link>
          {user && (
            <>
              <Link to="/bookings">My trips</Link>
              {user.owner && <Link to="/owner">Host desk</Link>}
              {user.is_staff && <Link to="/admin">Admin</Link>}
              <button
                className="icon"
                onClick={async () => {
                  await act("auth/logout/");
                  session("");
                  nav("/");
                }}
              >
                Log out
              </button>
            </>
          )}
        </nav>
        <div className="actions">
          {user && (
            <>
              <Link aria-label="Saved" to="/vehicles?saved=yes">
                <Heart size={19} />
              </Link>
              <button
                aria-label="Notifications"
                className="icon"
                onClick={() => {
                  show(true);
                  act("inbox/", {});
                }}
              >
                <Bell size={19} />
                {notes.filter((n) => !n.read).length || ""}
              </button>
            </>
          )}
          <Link to={user ? "/profile" : "/login"}>
            {user?.first_name || "Log in"}
          </Link>
          <Link className="btn outline listLink" to="/list">
            List Your Vehicle <ArrowUpRight size={17} />
          </Link>
          <button
            className="icon toggle"
            aria-label="Menu"
            onClick={() => set(!menu)}
          >
            <Menu />
          </button>
        </div>
      </header>
      {preview && (
        <div
          role="status"
          style={{
            background: "var(--green)",
            color: "white",
            padding: "9px 5%",
            textAlign: "center",
            fontSize: 14,
          }}
        >
          Preview · Browse sample vehicles. Live availability, sign-in and
          bookings are offline.
        </div>
      )}
      {bell && (
        <Modal close={() => show(false)}>
          <h3>Notifications</h3>
          {notes.length
            ? notes.map((n) => <p key={n.id}>{n.text}</p>)
            : "You’re all caught up."}
        </Modal>
      )}
      <motion.main
        key={loc.pathname}
        initial={{ opacity: 0.4 }}
        animate={{ opacity: 1 }}
      >
        <Suspense fallback={<Skeleton />}>
          <Routes>
            <Route path="/" element={<Home {...props} />} />
            <Route path="/vehicles" element={<Fleet {...props} />} />
            <Route path="/vehicles/:id" element={<Trip {...props} />} />
            <Route path="/checkout/:id" element={guard(<Trip {...props} />)} />
            {["bookings", "owner", "bookings/:id"].map((x) => (
              <Route
                key={x}
                path={"/" + x}
                element={guard(<Desk {...props} />)}
              />
            ))}
            <Route path="/admin" element={guard(<Admin {...props} />)} />
            <Route path="/list" element={guard(<List {...props} />)} />
            <Route path="/profile" element={guard(<Account {...props} />)} />
            <Route path="*" element={<Account {...props} />} />
          </Routes>
        </Suspense>
      </motion.main>
      <footer className="spread">
        <Logo />
        <div className="actions">
          {["About", "Support", "Terms", "Privacy", "Cancellation"].map((x) => (
            <Link key={x} to={"/" + x.toLowerCase()}>
              {x}
            </Link>
          ))}
        </div>
        <small>© 2026 Veyra India</small>
      </footer>
      <Toast />
    </>
  );
}
class Boundary extends React.Component {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <section>
        <h2>We hit a detour.</h2>
        <a className="btn" href="/">
          Return home
        </a>
      </section>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById("root")).render(
  <Boundary>
    <HelmetProvider>
      <QueryClientProvider client={client}>
        <BrowserRouter
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <MotionConfig reducedMotion="user">
            <App />
          </MotionConfig>
        </BrowserRouter>
      </QueryClientProvider>
    </HelmetProvider>
  </Boundary>,
);
