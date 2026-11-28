import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ConciergeBell, Plus, RefreshCw, UserPlus, X } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import api, { getErrorMessage } from "../../api/axiosInstance";
import {
  Badge, Btn, Chips, Confirm, EmptyState, ErrorState, Field, FormGrid, Input, Modal, Notice, Page, PageHeader, Pager, Person,
  SearchBox, Select, Skeleton, Textarea,
} from "./DeskKit";
import {
  PRIORITIES, SERVICE_TYPES, compact, deskApi, idOf, matches, money, norm, showMoment, statusLabel, titleCase, toneOf,
} from "./receptionUtils";
import { managerApi, serviceRequestsApi } from "../../api/managerApi";
import styles from "./ServiceRequests.module.css";

const PAGE_SIZE = 10;
const ASSIGNEE_ROLES = ["housekeeping"];
const CLOSED = ["completed", "cancelled"];

const loadData = async () => {
  const [services, stays] = await Promise.allSettled([deskApi.services({}), deskApi.stays({ status: "checked_in" })]);
  if (services.status === "rejected") throw services.reason;
  return { services: services.value, stays: stays.status === "fulfilled" ? stays.value : [] };
};

const FILTERS = [
  { value: "open", label: "Open" },
  { value: "all", label: "All" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export default function ServiceRequests() {
  const { data, loading, error, refetch } = useFetch(loadData, []);
  const [filter, setFilter] = useState("open");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [cancelling, setCancelling] = useState(null);
  const [assigning, setAssigning] = useState(null);
  const [busy, setBusy] = useState(false);

  const services = useMemo(() => data?.services ?? [], [data]);

  const filtered = useMemo(
    () =>
      services.filter((s) => {
        const st = norm(s.status);
        if (filter === "open" && CLOSED.includes(st)) return false;
        if (filter !== "open" && filter !== "all" && st !== filter) return false;
        return matches(query, s.requestNumber, s.guest?.name, s.room?.roomNumber, s.serviceType);
      }),
    [services, filter, query]
  );

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const chips = FILTERS.map((f) => ({
    ...f,
    count: f.value === "all" ? services.length : f.value === "open" ? services.filter((s) => !CLOSED.includes(norm(s.status))).length : services.filter((s) => norm(s.status) === f.value).length,
  }));

  const cancel = async () => {
    setBusy(true);
    try {
      const result = await deskApi.cancelService(idOf(cancelling));
      toast.success(result?.message || "Request cancelled.");
      setCancelling(null);
      await refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const assign = async (staffId) => {
    const result = await serviceRequestsApi.assign(idOf(assigning), staffId);
    toast.success(result?.message || "Request assigned.");
    setAssigning(null);
    await refetch();
  };

  if (error && !data) {
    return (
      <Page>
        <PageHeader eyebrow="Front desk" title="Service" accent="requests" />
        <ErrorState message={error} onRetry={() => refetch()} />
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader
        eyebrow="Front desk"
        title="Service"
        accent="requests"
        subtitle="Log what in-house guests ask for and assign it to staff. Completed, priced services are added to the bill at check-out."
        actions={
          <>
            <Btn variant="ghost" icon={RefreshCw} onClick={() => refetch()} loading={loading && Boolean(data)}>Refresh</Btn>
            <Btn icon={Plus} onClick={() => setCreating(true)}>New request</Btn>
          </>
        }
      />

      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <SearchBox value={query} onChange={(v) => { setQuery(v); setPage(1); }} placeholder="Guest, room or request number" />
          <Chips options={chips} value={filter} onChange={(v) => { setFilter(v); setPage(1); }} label="Request status" />
        </div>

        {loading && !data ? (
          <Skeleton rows={5} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={ConciergeBell}
            title="No service requests"
            text={services.length ? "Nothing matches this filter." : "Requests you log for guests will appear here."}
            action={<Btn icon={Plus} onClick={() => setCreating(true)}>New request</Btn>}
          />
        ) : (
          <>
            <ul className={styles.list}>
              {rows.map((s) => {
                const st = norm(s.status);
                return (
                  <li key={idOf(s)} className={styles.item}>
                    <Person name={s.guest?.name ?? "Guest"} sub={`${s.requestNumber} · ${s.room?.roomNumber ? `Room ${s.room.roomNumber}` : "No room"}`} />
                    <div className={styles.what}>
                      <strong>{titleCase(s.serviceType)}</strong>
                      <small>{s.description || "No details"}</small>
                    </div>
                    <div className={styles.amount}>
                      <strong>{Number(s.totalAmount) > 0 ? money(s.totalAmount) : "No charge"}</strong>
                      <small>{s.quantity} × {money(s.price)}</small>
                    </div>
                    <div className={styles.state}>
                      <Badge tone={toneOf(s.status)}>{statusLabel(s.status)}</Badge>
                      <Badge tone={toneOf(s.priority)}>{titleCase(s.priority)}</Badge>
                    </div>
                    <div className={styles.when}>
                      <small>{showMoment(s.requestedAt)}</small>
                      {s.assignedTo?.name && <small>→ {s.assignedTo.name}</small>}
                    </div>
                    <div className={styles.end}>
                      {!CLOSED.includes(st) && (
                        <>
                          <button type="button" className={styles.assignBtn} onClick={() => setAssigning(s)} aria-label="Assign staff" title={s.assignedTo ? "Re-assign" : "Assign staff"}><UserPlus size={16} /></button>
                          <button type="button" onClick={() => setCancelling(s)} aria-label="Cancel request" title="Cancel request"><X size={16} /></button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            <Pager page={current} pages={pages} total={filtered.length} onPage={setPage} noun="requests" />
          </>
        )}
      </section>

      {creating && (
        <CreateModal
          stays={data?.stays ?? []}
          onClose={() => setCreating(false)}
          onDone={async () => { setCreating(false); setFilter("open"); await refetch(); }}
        />
      )}

      {assigning && (
        <AssignModal
          title={assigning.assignedTo ? "Re-assign to another staff member" : "Assign to a staff member"}
          subtitle={`${assigning.requestNumber} · ${titleCase(assigning.serviceType)}`}
          roles={ASSIGNEE_ROLES}
          currentId={idOf(assigning.assignedTo) ?? ""}
          onSubmit={assign}
          onClose={() => setAssigning(null)}
        />
      )}

      <Confirm
        open={Boolean(cancelling)}
        title={`Cancel ${cancelling?.requestNumber ?? "request"}?`}
        text="The guest's request is withdrawn and the team stops working on it."
        confirmLabel="Cancel request"
        busy={busy}
        onConfirm={cancel}
        onCancel={() => setCancelling(null)}
      />
    </Page>
  );
}

function CreateModal({ stays, onClose, onDone }) {
  const [form, setForm] = useState({ stay: stays[0] ? idOf(stays[0]) : "", serviceType: "room_service", description: "", quantity: "1", price: "", priority: "medium", notes: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [prices, setPrices] = useState({});
  const [priceEdited, setPriceEdited] = useState(false);
  const set = (k) => (e) => {
    if (k === "price") setPriceEdited(true);
    setForm((f) => ({ ...f, [k]: e.target.value }));
  };

  useEffect(() => {
    let alive = true;
    api
      .get("/service-catalog")
      .then((res) => {
        if (!alive) return;
        const map = {};
        (res.data?.services ?? []).forEach((svc) => { map[svc.serviceType] = Number(svc.price) || 0; });
        setPrices(map);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const catalogPrice = prices[form.serviceType];
  const priceValue = priceEdited ? form.price : catalogPrice > 0 ? String(catalogPrice) : "";

  const stay = stays.find((s) => idOf(s) === form.stay);
  const total = (Number(form.quantity) || 0) * (Number(priceValue) || 0);

  const save = async () => {
    const next = {};
    if (!stay) next.stay = "Choose an in-house guest.";
    const qty = Number(form.quantity);
    if (!Number.isInteger(qty) || qty < 1) next.quantity = "Quantity must be at least 1.";
    if (priceValue !== "" && !(Number(priceValue) >= 0)) next.price = "Enter a valid price.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const result = await deskApi.createService(
        compact({
          guest: idOf(stay.guest), room: idOf(stay.room), stay: idOf(stay), serviceType: form.serviceType,
          description: form.description.trim(), quantity: qty, price: priceValue === "" ? undefined : Number(priceValue), priority: form.priority, notes: form.notes.trim(),
        })
      );
      toast.success(result?.message || "Service request created.");
      await onDone();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal open size="lg" title="New service request" subtitle="For a guest who is currently checked in." onClose={saving ? undefined : onClose}
      footer={<><Btn variant="ghost" onClick={onClose} disabled={saving}>Cancel</Btn><Btn icon={ConciergeBell} onClick={save} loading={saving} disabled={stays.length === 0}>Create request</Btn></>}>
      {stays.length === 0 ? (
        <Notice tone="warn">No guest is checked in right now, so there is nobody to log a request for.</Notice>
      ) : (
        <FormGrid>
          <Field label="Guest" required error={errors.stay} span="2">
            {(id) => (
              <Select id={id} value={form.stay} onChange={set("stay")}>
                {stays.map((s) => <option key={idOf(s)} value={idOf(s)}>{s.guest?.name} · Room {s.room?.roomNumber}</option>)}
              </Select>
            )}
          </Field>
          <Field label="Service">{(id) => <Select id={id} value={form.serviceType} onChange={set("serviceType")}>{SERVICE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</Select>}</Field>
          <Field label="Priority">{(id) => <Select id={id} value={form.priority} onChange={set("priority")}>{PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</Select>}</Field>
          <Field label="Quantity" error={errors.quantity}>{(id) => <Input id={id} type="number" min="1" value={form.quantity} onChange={set("quantity")} />}</Field>
          <Field label="Price each (PKR)" error={errors.price} hint={total > 0 ? `Total ${money(total)} · price comes from the service catalogue, you can change it.` : "No catalogue price set for this service. Type 0 for a free service."}>
            {(id) => <Input id={id} type="number" min="0" step="1" value={priceValue} onChange={set("price")} />}
          </Field>
          <Field label="Details" span="2">{(id) => <Textarea id={id} rows={2} value={form.description} onChange={set("description")} placeholder="2 club sandwiches, no onions" />}</Field>
          <Field label="Internal notes" span="2">{(id) => <Input id={id} value={form.notes} onChange={set("notes")} />}</Field>
        </FormGrid>
      )}
    </Modal>
  );
}

function AssignModal({ title, subtitle, roles, currentId, onSubmit, onClose }) {
  const { data, loading, error } = useFetch(() => managerApi.staff({ isActive: "true" }), []);
  const [selected, setSelected] = useState(currentId ?? "");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const options = useMemo(
    () =>
      (data?.staff ?? [])
        .filter((member) => roles.includes(member.role))
        .map((member) => ({
          value: idOf(member),
          label: `${member.name} · ${titleCase(member.role)} · ${member.openWork?.total ?? 0} open`,
        })),
    [data, roles]
  );

  const submit = async () => {
    if (saving) return;
    if (!selected) return setFormError("Choose a staff member first.");
    setSaving(true);
    setFormError("");
    try {
      await onSubmit(selected);
    } catch (err) {
      setFormError(getErrorMessage(err));
      setSaving(false);
    }
  };

  const problem = formError || (error ? String(error) : "");

  return (
    <Modal
      open
      title={title}
      subtitle={subtitle}
      onClose={saving ? undefined : onClose}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose} disabled={saving}>Cancel</Btn>
          <Btn icon={UserPlus} onClick={submit} loading={saving} disabled={loading || options.length === 0}>Assign</Btn>
        </>
      }
    >
      <FormGrid>
        {problem && <Notice tone="warn">{problem}</Notice>}
        {!loading && !error && options.length === 0 && (
          <Notice tone="info">No active staff members are available for this kind of work.</Notice>
        )}
        <Field label="Staff member" required hint="The number shows how many open jobs the person already has." span="2">
          {(id) => (
            <Select id={id} value={selected} onChange={(e) => { setSelected(e.target.value); setFormError(""); }} disabled={loading}>
              <option value="">{loading ? "Loading staff…" : "Select staff"}</option>
              {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
          )}
        </Field>
      </FormGrid>
    </Modal>
  );
}