import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  AlertCircle,
  BedDouble,
  BellRing,
  Check,
  CheckCircle2,
  Clock3,
  ConciergeBell,
  ImageOff,
  Inbox,
  Lock,
  Minus,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Wrench,
  XCircle,
} from "lucide-react";

import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import {
  cancelMyServiceRequest,
  createMyMaintenanceRequest,
  createMyServiceRequest,
  getMyMaintenanceRequests,
  getMyReservations,
  getMyServiceRequests,
  getServiceCatalog,
  mediaUrl,
} from "../../api/guestApi";
import { formatCurrency, formatDateTime } from "../../utils/formatters";

import Modal from "../../components/common/Modal/Modal";
import Button from "../../components/common/Button/Button";
import ConfirmDialog from "../../components/common/ConfirmDialog/ConfirmDialog";

import styles from "./RequestService.module.css";

const SUPPORTED_SERVICES = [
  "room_service",
  "food_order",
  "laundry",
  "airport_pickup",
  "wake_up_call",
  "spa",
  "extra_bed",
  "other",
];

const PRIORITIES = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Normal" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

const ISSUE_CATEGORIES = [
  { value: "electrical", label: "Electrical" },
  { value: "plumbing", label: "Plumbing" },
  { value: "air_conditioning", label: "Air conditioning" },
  { value: "furniture", label: "Furniture" },
  { value: "appliance", label: "Appliance" },
  { value: "internet", label: "Internet" },
  { value: "other", label: "Other" },
];

const STATUS = {
  pending: { label: "Received", tone: "warn", step: 0 },
  assigned: { label: "Assigned", tone: "info", step: 1 },
  accepted: { label: "Accepted", tone: "info", step: 1 },
  in_progress: { label: "In progress", tone: "info", step: 2 },
  completed: { label: "Completed", tone: "good", step: 3 },
  cancelled: { label: "Cancelled", tone: "bad", step: -1 },
};

const TABS = [
  { key: "services", label: "Concierge", icon: ConciergeBell },
  { key: "issue", label: "Report an issue", icon: Wrench },
  { key: "requests", label: "My requests", icon: Inbox },
];

const idOf = (row) => row?._id ?? row?.id ?? "";

const titleCase = (value) =>
  String(value ?? "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const load = async () => {
  const [reservations, catalog, services, issues] = await Promise.allSettled([
    getMyReservations(),
    getServiceCatalog(),
    getMyServiceRequests(),
    getMyMaintenanceRequests(),
  ]);

  if ([reservations, catalog, services, issues].every((r) => r.status === "rejected")) {
    throw reservations.reason;
  }

  const list = (result, key) =>
    result.status === "fulfilled" && Array.isArray(result.value?.[key]) ? result.value[key] : [];

  return {
    reservations: list(reservations, "reservations"),
    catalog: list(catalog, "services"),
    services: list(services, "requests"),
    issues: list(issues, "requests"),
    catalogFailed: catalog.status === "rejected",
  };
};

function Photo({ src, alt }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span className={styles.photoFallback} aria-hidden="true">
        <ImageOff size={24} strokeWidth={1.3} />
      </span>
    );
  }

  return <img src={src} alt={alt} loading="lazy" className={styles.photoImg} onError={() => setFailed(true)} />;
}

function Priority({ value, onChange }) {
  return (
    <div className={styles.priority} role="radiogroup" aria-label="Priority">
      {PRIORITIES.map((item) => (
        <button
          key={item.value}
          type="button"
          role="radio"
          aria-checked={value === item.value}
          data-level={item.value}
          className={value === item.value ? styles.priorityOn : styles.priorityOff}
          onClick={() => onChange(item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

function Progress({ status }) {
  const step = STATUS[status]?.step ?? 0;
  if (step < 0) return null;

  return (
    <ol className={styles.progress} aria-label="Progress">
      {["Received", "Accepted", "In progress", "Done"].map((label, index) => (
        <li key={label} data-done={index <= step} data-current={index === step}>
          <span>{index < step || step === 3 ? <Check size={10} strokeWidth={3} /> : null}</span>
          {label}
        </li>
      ))}
    </ol>
  );
}

export default function RequestService() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((item) => item.key === params.get("tab")) ? params.get("tab") : "services";

  const { data, loading, error, refetch } = useFetch(load, []);

  const stay = useMemo(
    () => data?.reservations.find((item) => item.status === "checked_in") ?? null,
    [data]
  );

  const [service, setService] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [priority, setPriority] = useState("medium");
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);
  const [serviceError, setServiceError] = useState("");

  const [issue, setIssue] = useState({ title: "", category: "other", priority: "medium", description: "" });
  const [issueError, setIssueError] = useState("");
  const [reporting, setReporting] = useState(false);

  const [filter, setFilter] = useState("all");
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const setTab = (key) => {
    const next = new URLSearchParams(params);
    next.set("tab", key);
    setParams(next, { replace: true });
  };

  const requests = useMemo(() => {
    if (!data) return [];

    return [
      ...data.services.map((item) => ({
        key: `s-${idOf(item)}`,
        id: idOf(item),
        kind: "service",
        number: item.requestNumber,
        title: titleCase(item.serviceType),
        text: item.description,
        quantity: item.quantity,
        price: item.price,
        totalAmount: item.totalAmount,
        priority: item.priority,
        status: item.status,
        room: item.room?.roomNumber,
        at: item.requestedAt || item.createdAt,
      })),
      ...data.issues.map((item) => ({
        key: `m-${idOf(item)}`,
        id: idOf(item),
        kind: "issue",
        number: item.requestNumber,
        title: item.title,
        text: item.description,
        category: item.category,
        priority: item.priority,
        status: item.status,
        room: item.room?.roomNumber,
        resolution: item.resolutionNotes,
        at: item.reportedAt || item.createdAt,
      })),
    ].sort((a, b) => new Date(b.at) - new Date(a.at));
  }, [data]);

  const shownRequests = requests.filter((item) => filter === "all" || item.kind === filter);
  const openCount = requests.filter((item) => ["pending", "assigned", "accepted", "in_progress"].includes(item.status)).length;

  const openService = (item) => {
    setService(item);
    setQuantity(1);
    setPriority("medium");
    setDetails("");
    setServiceError("");
  };

  const closeService = () => {
    if (!sending) setService(null);
  };

  const submitService = async () => {
    if (!service || sending) return;

    if (service.serviceType === "other" && !details.trim()) {
      setServiceError("Please describe what you need.");
      return;
    }

    setSending(true);
    setServiceError("");

    try {
      const response = await createMyServiceRequest({
        serviceType: service.serviceType,
        quantity,
        priority,
        description: details.trim(),
      });
      toast.success(response.message || "Your request has been sent.");
      setService(null);
      await refetch();
      setTab("requests");
    } catch (err) {
      setServiceError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const submitIssue = async (event) => {
    event.preventDefault();
    if (reporting) return;

    const title = issue.title.trim();
    const description = issue.description.trim();

    if (title.length < 2 || title.length > 100) {
      setIssueError("Please give the issue a short title (2 to 100 characters).");
      return;
    }
    if (description.length < 3) {
      setIssueError("Please describe the problem so our team knows what to look for.");
      return;
    }

    setReporting(true);
    setIssueError("");

    try {
      const response = await createMyMaintenanceRequest({
        title,
        description,
        category: issue.category,
        priority: issue.priority,
      });
      toast.success(response.message || "Your issue has been reported.");
      setIssue({ title: "", category: "other", priority: "medium", description: "" });
      await refetch();
      setTab("requests");
    } catch (err) {
      setIssueError(getErrorMessage(err));
    } finally {
      setReporting(false);
    }
  };

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);

    try {
      const response = await cancelMyServiceRequest(cancelTarget.id);
      toast.success(response.message || "Your request has been cancelled.");
      setCancelTarget(null);
      await refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  if (loading && !data) {
    return (
      <div className={styles.page} aria-busy="true" aria-label="Loading services">
        <div className={`${styles.skel} ${styles.skelHead}`} />
        <div className={styles.grid}>
          {[0, 1, 2].map((n) => (
            <div key={n} className={`${styles.skel} ${styles.skelCard}`} />
          ))}
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className={styles.page}>
        <div className={styles.empty} role="alert">
          <AlertCircle size={32} strokeWidth={1.2} />
          <h2>We could not load this page</h2>
          <p>{error}</p>
          <Button leftIcon={<RefreshCw size={15} />} onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const locked = !stay;

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <span className={styles.headGlow} aria-hidden="true" />
        <span className={styles.headGrid} aria-hidden="true" />
        <span className={styles.headDust} aria-hidden="true" />
        <span className={styles.headSq1} aria-hidden="true" />
        <span className={styles.headSq2} aria-hidden="true" />
        <span className={styles.headSq3} aria-hidden="true" />
        <span className={styles.headRailTop} aria-hidden="true" />
        <span className={styles.headRailBottom} aria-hidden="true" />
        <span className={styles.headCornerTL} aria-hidden="true" />
        <span className={styles.headCornerBR} aria-hidden="true" />
        <div>
          <p className={styles.eyebrow}>
            <span className={styles.eyebrowMark} aria-hidden="true" />
            <Sparkles size={13} /> Concierge
          </p>
          <h1>
            At your <em>service</em>
          </h1>
          <p className={styles.sub}>
            Ask for anything during your stay, or tell us if something needs attention. Our team
            responds around the clock.
          </p>
        </div>

        <div className={styles.stayCard} data-locked={locked}>
          <span className={styles.stayIcon}>{locked ? <Lock size={18} /> : <BedDouble size={18} />}</span>
          {locked ? (
            <p>
              <strong>Available during your stay</strong>
              Requests open once you are checked in.
            </p>
          ) : (
            <p>
              <strong>Room {stay.room?.roomNumber}</strong>
              {stay.room?.roomType?.name ?? "Your suite"} · checked in
            </p>
          )}
        </div>
      </header>

      {data?.catalogFailed && (
        <p className={styles.notice} role="status">
          <AlertCircle size={15} /> The service menu could not be loaded.
          <button type="button" onClick={() => refetch()}>
            Retry
          </button>
        </p>
      )}

      <div className={styles.tabs} role="tablist" aria-label="Sections">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            className={tab === item.key ? styles.tabActive : styles.tab}
            onClick={() => setTab(item.key)}
          >
            <item.icon size={15} />
            {item.label}
            {item.key === "requests" && openCount > 0 && <span>{openCount}</span>}
          </button>
        ))}
      </div>

      {tab === "services" && (
        <section aria-label="Concierge services">
          {locked && (
            <p className={styles.lockNote}>
              <Lock size={14} /> You can browse the menu now. To place a request you need to be checked in.{" "}
              <Link to="/guest/bookings">View my bookings</Link>
            </p>
          )}

          {data.catalog.length === 0 ? (
            <div className={styles.empty}>
              <ConciergeBell size={32} strokeWidth={1.2} />
              <h2>No services listed</h2>
              <p>The hotel has not published any services yet. Please call the front desk.</p>
            </div>
          ) : (
            <div className={styles.grid}>
              {data.catalog.map((item, index) => {
                const supported = SUPPORTED_SERVICES.includes(item.serviceType);
                return (
                  <article
                    key={idOf(item)}
                    className={styles.card}
                    style={{ "--delay": `${Math.min(index, 8) * 55}ms` }}
                  >
                    <div className={styles.media}>
                      <Photo src={mediaUrl(item.imageUrl)} alt={item.name} />
                      <span className={styles.shade} aria-hidden="true" />
                    </div>
                    <div className={styles.cardBody}>
                      <h2>{item.name}</h2>
                      <p>{item.description || "Ask our team and we will take care of it."}</p>
                      <span className={styles.priceTag}>
                        {Number(item.price) > 0 ? `${formatCurrency(item.price)} / unit` : "Complimentary"}
                      </span>
                      <Button
                        size="sm"
                        leftIcon={supported ? <BellRing size={14} /> : <Clock3 size={14} />}
                        disabled={locked || !supported}
                        onClick={() => openService(item)}
                      >
                        {supported ? (locked ? "Check in to request" : "Request") : "Ask front desk"}
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {tab === "issue" && (
        <section className={styles.formWrap} aria-label="Report an issue">
          <form className={styles.form} onSubmit={submitIssue} noValidate>
            <div className={styles.formHead}>
              <span className={styles.stayIcon}>
                <Wrench size={18} />
              </span>
              <div>
                <h2>Something not right?</h2>
                <p>Tell us what is wrong in your room and our maintenance team will follow up.</p>
              </div>
            </div>

            {locked && (
              <p className={styles.lockNote}>
                <Lock size={14} /> Issues can be reported while you are checked in.
              </p>
            )}

            <fieldset disabled={locked || reporting} className={styles.fieldset}>
              <label className={styles.field}>
                <span>Title</span>
                <input
                  value={issue.title}
                  maxLength={100}
                  onChange={(e) => setIssue({ ...issue, title: e.target.value })}
                  placeholder="e.g. Air conditioner is not cooling"
                />
              </label>

              <div className={styles.field}>
                <span>Category</span>
                <div className={styles.chips}>
                  {ISSUE_CATEGORIES.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={issue.category === item.value}
                      className={issue.category === item.value ? styles.chipOn : styles.chip}
                      onClick={() => setIssue({ ...issue, category: item.value })}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.field}>
                <span>Priority</span>
                <Priority value={issue.priority} onChange={(value) => setIssue({ ...issue, priority: value })} />
              </div>

              <label className={styles.field}>
                <span>Describe the problem</span>
                <textarea
                  rows={5}
                  value={issue.description}
                  maxLength={1000}
                  onChange={(e) => setIssue({ ...issue, description: e.target.value })}
                  placeholder="What happened, and since when?"
                />
                <small>{issue.description.length}/1000</small>
              </label>
            </fieldset>

            {issueError && (
              <p className={styles.formError} role="alert">
                <AlertCircle size={15} /> {issueError}
              </p>
            )}

            <Button type="submit" size="lg" leftIcon={<Send size={15} />} loading={reporting} disabled={locked}>
              Report issue
            </Button>
          </form>
        </section>
      )}

      {tab === "requests" && (
        <section aria-label="My requests" className={styles.requests}>
          <div className={styles.chips}>
            {[
              ["all", "All"],
              ["service", "Services"],
              ["issue", "Issues"],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={filter === key}
                className={filter === key ? styles.chipOn : styles.chip}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {shownRequests.length === 0 ? (
            <div className={styles.empty}>
              <Inbox size={32} strokeWidth={1.2} />
              <h2>No requests yet</h2>
              <p>Your service requests and reported issues will be tracked here.</p>
            </div>
          ) : (
            <ul className={styles.timeline}>
              {shownRequests.map((item, index) => {
                const status = STATUS[item.status] ?? { label: titleCase(item.status), tone: "muted" };
                return (
                  <li
                    key={item.key}
                    className={styles.request}
                    style={{ "--delay": `${Math.min(index, 8) * 45}ms` }}
                  >
                    <span className={styles.requestIcon}>
                      {item.kind === "issue" ? <Wrench size={17} /> : <ConciergeBell size={17} />}
                    </span>

                    <div className={styles.requestMain}>
                      <div className={styles.requestTop}>
                        <h3>{item.title}</h3>
                        <span className={`${styles.pill} ${styles[`pill_${status.tone}`]}`}>{status.label}</span>
                      </div>

                      <p className={styles.requestMeta}>
                        {item.number} · {item.room ? `Room ${item.room} · ` : ""}
                        {formatDateTime(item.at)}
                        {item.kind === "service" && item.quantity > 1 ? ` · Qty ${item.quantity}` : ""}
                        {item.priority && item.priority !== "medium" ? ` · ${titleCase(item.priority)} priority` : ""}
                      </p>

                      {item.kind === "service" && Number(item.totalAmount) > 0 && (
                        <p className={styles.requestPrice}>
                          {formatCurrency(item.totalAmount)}
                          {item.quantity > 1 ? ` (${item.quantity} × ${formatCurrency(item.price)})` : ""}
                        </p>
                      )}

                      {item.text && <p className={styles.requestText}>{item.text}</p>}
                      {item.resolution && (
                        <p className={styles.resolution}>
                          <CheckCircle2 size={14} /> {item.resolution}
                        </p>
                      )}

                      <Progress status={item.status} />

                      {item.kind === "service" && item.status === "pending" && (
                        <button
                          type="button"
                          className={styles.cancelBtn}
                          onClick={() => setCancelTarget(item)}
                        >
                          <XCircle size={14} /> Cancel request
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <Modal
        open={Boolean(service)}
        onClose={closeService}
        size="md"
        title={service?.name ?? "Request service"}
        subtitle={stay ? `Delivered to room ${stay.room?.roomNumber}` : ""}
        closeOnOverlay={!sending}
        footer={
          <>
            <Button variant="secondary" onClick={closeService} disabled={sending}>
              Cancel
            </Button>
            <Button leftIcon={<Send size={15} />} loading={sending} onClick={submitService}>
              Send request
            </Button>
          </>
        }
      >
        {service && (
          <div className={styles.modalBody}>
            {service.description && <p className={styles.modalDesc}>{service.description}</p>}

            <div className={styles.field}>
              <span>Quantity</span>
              <div className={styles.stepper}>
                <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} disabled={quantity <= 1} aria-label="Decrease quantity">
                  <Minus size={15} />
                </button>
                <strong>{quantity}</strong>
                <button type="button" onClick={() => setQuantity((q) => Math.min(20, q + 1))} disabled={quantity >= 20} aria-label="Increase quantity">
                  <Plus size={15} />
                </button>
              </div>
            </div>

            <div className={styles.priceBox}>
              <span>
                {Number(service.price) > 0
                  ? `${formatCurrency(service.price)} × ${quantity}`
                  : "Complimentary service"}
              </span>
              {Number(service.price) > 0 && (
                <strong>Total {formatCurrency(Number(service.price) * quantity)}</strong>
              )}
            </div>

            <div className={styles.field}>
              <span>Priority</span>
              <Priority value={priority} onChange={setPriority} />
            </div>

            <label className={styles.field}>
              <span>
                {service.serviceType === "other" ? "What do you need?" : "Details (optional)"}
              </span>
              <textarea
                rows={4}
                value={details}
                maxLength={500}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Timing, preferences, allergies…"
              />
              <small>{details.length}/500</small>
            </label>

            {serviceError && (
              <p className={styles.formError} role="alert">
                <AlertCircle size={15} /> {serviceError}
              </p>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        variant="danger"
        title="Cancel this request?"
        message={cancelTarget ? `${cancelTarget.title} (${cancelTarget.number}) will be withdrawn.` : ""}
        confirmText="Yes, cancel"
        cancelText="Keep it"
        loading={cancelling}
        onConfirm={confirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}