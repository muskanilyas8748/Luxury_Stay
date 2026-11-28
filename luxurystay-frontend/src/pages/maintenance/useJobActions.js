import { useCallback, useState } from "react";
import toast from "react-hot-toast";

import { getErrorMessage } from "../../api/axiosInstance";
import {
  acceptMaintenanceRequest,
  completeMaintenanceRequest,
  startMaintenanceRequest,
} from "../../api/maintenanceApi";

import { idOf } from "./maintenanceUtils";

export function useJobActions(onChanged) {
  const [busy, setBusy] = useState({ id: null, kind: null });
  const [completing, setCompleting] = useState(null);
  const [completeError, setCompleteError] = useState("");

  const run = useCallback(
    async (request, kind, call) => {
      const id = idOf(request);
      if (!id || busy.id) return false;

      setBusy({ id, kind });
      try {
        const response = await call(id);
        toast.success(response?.message || "Done.");
        await onChanged?.();
        return true;
      } catch (error) {
        toast.error(getErrorMessage(error));
        await onChanged?.();
        return false;
      } finally {
        setBusy({ id: null, kind: null });
      }
    },
    [busy.id, onChanged]
  );

  const accept = useCallback(
    (request) => run(request, "accept", acceptMaintenanceRequest),
    [run]
  );

  const start = useCallback(
    (request) => run(request, "start", startMaintenanceRequest),
    [run]
  );

  const askComplete = useCallback((request) => {
    setCompleteError("");
    setCompleting(request);
  }, []);

  const closeComplete = useCallback(() => {
    setCompleting(null);
    setCompleteError("");
  }, []);

  const complete = useCallback(
    async (payload) => {
      const id = idOf(completing);
      if (!id || busy.id) return;

      setBusy({ id, kind: "complete" });
      setCompleteError("");
      try {
        const response = await completeMaintenanceRequest(id, payload);
        toast.success(response?.message || "Maintenance request resolved.");
        setCompleting(null);
        await onChanged?.();
      } catch (error) {
        setCompleteError(getErrorMessage(error));
      } finally {
        setBusy({ id: null, kind: null });
      }
    },
    [busy.id, completing, onChanged]
  );

  return {
    busyId: busy.id,
    busyKind: busy.kind,
    completing,
    completeError,
    saving: busy.kind === "complete",
    accept,
    start,
    askComplete,
    closeComplete,
    complete,
  };
}
