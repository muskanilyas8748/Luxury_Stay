import { useEffect, useSyncExternalStore } from "react";

import { getMyAccess } from "../api/guestApi";
import { useAuth } from "./useAuth";
import { ROLES } from "../utils/constants";

/*
  A guest can sign in and book a room straight away, but the dashboard
  (overview, service requests, feedback) opens only after the first check-in.
  The backend is the real gate; this hook only mirrors it so the menu and the
  routes behave the same way.
*/

export const GUEST_LOCKED_PATHS = [
  "/guest",
  "/guest/services",
  "/guest/feedback",
];

export const LOCKED_NOTICE =
  "Your dashboard unlocks after your first check-in. You can book a room in the meantime.";

let snapshot = { userId: null, loading: false, loaded: false, hasCheckedIn: false };
const listeners = new Set();

const publish = (next) => {
  snapshot = { ...snapshot, ...next };
  listeners.forEach((listener) => listener());
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const getSnapshot = () => snapshot;

const refreshGuestAccess = async (userId) => {
  if (snapshot.loading && snapshot.userId === userId) return;

  if (snapshot.userId !== userId) {
    snapshot = { userId, loading: false, loaded: false, hasCheckedIn: false };
  }

  publish({ loading: true });

  try {
    const response = await getMyAccess();
    publish({ hasCheckedIn: Boolean(response?.hasCheckedIn), loaded: true, loading: false });
  } catch {
    publish({ loaded: true, loading: false });
  }
};

export function useGuestAccess() {
  const { user } = useAuth();
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const userId = user?.id ?? user?._id ?? null;
  const isGuest = user?.role === ROLES.GUEST;
  const mine = isGuest && state.userId === userId;

  useEffect(() => {
    if (!isGuest || !userId) return;
    if (mine && (snapshot.loading || snapshot.hasCheckedIn)) return;

    refreshGuestAccess(userId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGuest, userId]);

  // Picks up a check-in done by the front desk while the guest is already signed in.
  useEffect(() => {
    if (!isGuest || !userId || (mine && state.hasCheckedIn)) return undefined;

    const recheck = () => {
      if (!snapshot.loading) refreshGuestAccess(userId);
    };

    const timer = setInterval(recheck, 60000);
    window.addEventListener("focus", recheck);

    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", recheck);
    };
  }, [isGuest, userId, mine, state.hasCheckedIn]);

  return {
    checking: isGuest && !(mine && state.loaded),
    hasCheckedIn: isGuest ? Boolean(mine && state.hasCheckedIn) : true,
  };
}

// Before the first check-in a guest sees only: Book a Room, My Bookings, Invoices, My Profile.
export const filterGuestMenu = (menu, role, hasCheckedIn) => {
  if (role !== ROLES.GUEST || hasCheckedIn) return menu;
  return menu.filter((item) => !GUEST_LOCKED_PATHS.includes(item.path));
};