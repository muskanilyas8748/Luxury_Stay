import { useEffect } from "react";
import { Navigate, Outlet } from "react-router-dom";
import toast from "react-hot-toast";

import PageLoader from "../components/common/PageLoader/PageLoader";
import { LOCKED_NOTICE, useGuestAccess } from "../hooks/useGuestAccess";

/*
  Guards the guest dashboard pages. Until the guest has been checked in at
  least once, they are sent to "Book a Room" instead.
*/
export default function GuestCheckInRoute() {
  const { checking, hasCheckedIn } = useGuestAccess();

  const locked = !checking && !hasCheckedIn;

  useEffect(() => {
    if (locked) toast(LOCKED_NOTICE, { id: "guest-locked", icon: "🔒" });
  }, [locked]);

  if (checking) return <PageLoader />;
  if (locked) return <Navigate to="/guest/book" replace />;

  return <Outlet />;
}