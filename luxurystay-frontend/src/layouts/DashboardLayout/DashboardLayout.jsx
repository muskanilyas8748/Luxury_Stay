import { useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import { useAuth } from "../../hooks/useAuth";
import { getMenu, roleConfig } from "../../app/roleConfig";
import { filterGuestMenu, useGuestAccess } from "../../hooks/useGuestAccess";

import ConfirmDialog from "../../components/common/ConfirmDialog/ConfirmDialog";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

import backgroundImage from "../../assets/images/background.webp";
import styles from "./DashboardLayout.module.css";

const COLLAPSE_KEY = "luxurystay_sidebar_collapsed";

const readCollapsed = () => {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
};

const writeCollapsed = (value) => {
  try {
    localStorage.setItem(COLLAPSE_KEY, value ? "1" : "0");
  } catch {
    // Storage can be blocked (private mode); the sidebar still works without it.
  }
};

export default function DashboardLayout({ children }) {
  const { user, role, logout, actionLoading } = useAuth();

  const { pathname } = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [drawerAt, setDrawerAt] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const config = roleConfig[role];
  const { hasCheckedIn } = useGuestAccess();
  const menu = filterGuestMenu(getMenu(role), role, hasCheckedIn);

  const drawerOpen = drawerAt === pathname;

  useEffect(() => {
    if (!drawerOpen) return undefined;

    document.body.classList.add("no-scroll");

    const onKey = (event) => {
      if (event.key === "Escape") setDrawerAt(null);
    };

    window.addEventListener("keydown", onKey);

    return () => {
      document.body.classList.remove("no-scroll");
      window.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    writeCollapsed(next);
  };

  const askLogout = () => {
    setDrawerAt(null);
    setConfirmOpen(true);
  };

  const handleLogout = async () => {
    await logout();
    toast.success("You have been signed out.");
    navigate("/login", { replace: true });
  };

  return (
    <div
      className={styles.shell}
      data-collapsed={collapsed}
      style={{
        "--dashboard-background": `url("${backgroundImage}")`,
      }}
    >
      <a href="#dashboard-main" className="skip-link">
        Skip to content
      </a>

      <div className={styles.aurora} aria-hidden="true">
        <span className={styles.blobA} />
        <span className={styles.blobB} />
      </div>

      <Sidebar
        menu={menu}
        roleLabel={config?.label ?? "Staff"}
        homePath={config?.basePath ?? "/"}
        user={user}
        collapsed={collapsed}
        open={drawerOpen}
        onClose={() => setDrawerAt(null)}
        onToggleCollapse={toggleCollapsed}
        onLogout={askLogout}
      />

      <div
        className={styles.scrim}
        data-open={drawerOpen}
        onClick={() => setDrawerAt(null)}
        aria-hidden="true"
      />

      <div className={styles.body}>
        <Topbar
          user={user}
          roleLabel={config?.label ?? "Staff"}
          basePath={config?.basePath ?? "/"}
          menu={menu}
          onOpenDrawer={() => setDrawerAt(pathname)}
          onLogout={askLogout}
        />

        <main
          id="dashboard-main"
          className={styles.main}
          tabIndex={-1}
        >
          <div key={pathname} className={styles.view}>
            {children ?? <Outlet />}
          </div>
        </main>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        variant="warning"
        title="Sign out?"
        message="You will need to sign in again to access your dashboard."
        confirmText="Sign out"
        loading={actionLoading}
        onConfirm={handleLogout}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}