import { useState } from "react";
import toast from "react-hot-toast";
import {
  Archive, BadgeCheck, Gem, KeyRound, Laptop, MapPin, Package, Pencil, Plus, RotateCcw,
  Shirt, ShoppingBag, Trash2, UserCheck, FileText, CreditCard, Clock, Undo2,
} from "lucide-react";

import Masthead from "../../components/common/Masthead/Masthead";
import Button from "../../components/common/Button/Button";
import Modal from "../../components/common/Modal/Modal";
import ConfirmDialog from "../../components/common/ConfirmDialog/ConfirmDialog";
import Pagination from "../../components/common/Pagination/Pagination";
import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { useDebounce } from "../../hooks/useDebounce";
import { getErrorMessage } from "../../api/axiosInstance";
import { lostFoundApi } from "../../api/extrasApi";
import { formatDateTime } from "../../utils/formatters";
import {
  Chips, EmptyState, ErrorState, Field, FormBanner, FormGrid, Page, Pill, SearchBox,
  SelectBox, SkeletonRows, Stat, StatGrid, Toolbar, titleCase,
} from "./ExtrasKit";
import kit from "./Extras.module.css";
import styles from "./LostFound.module.css";

const LIMIT = 9;

const CATEGORIES = ["electronics", "documents", "jewelry", "clothing", "bags", "keys", "cards", "other"];

const CATEGORY_ICONS = {
  electronics: Laptop, documents: FileText, jewelry: Gem, clothing: Shirt,
  bags: ShoppingBag, keys: KeyRound, cards: CreditCard, other: Package,
};

const STATUS_TONE = { stored: "warn", claimed: "ok", returned: "info", disposed: "muted" };

const nowLocalInput = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const toLocalInput = (value) => {
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const EMPTY = {
  itemName: "", category: "other", description: "", foundLocation: "",
  storageLocation: "", foundAt: nowLocalInput(), notes: "",
};

function ItemForm({ item, onClose, onSaved }) {
  const [form, setForm] = useState(
    item
      ? {
          itemName: item.itemName, category: item.category, description: item.description || "",
          foundLocation: item.foundLocation || "", storageLocation: item.storageLocation || "",
          foundAt: toLocalInput(item.foundAt), notes: item.notes || "",
        }
      : { ...EMPTY, foundAt: nowLocalInput() }
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (form.itemName.trim().length < 2) return setError("Please enter what was found (at least 2 characters).");
    setSaving(true);
    setError("");
    try {
      const payload = { ...form, foundAt: new Date(form.foundAt).toISOString() };
      if (item) await lostFoundApi.update(item._id, payload);
      else await lostFoundApi.create(payload);
      toast.success(item ? "Item updated." : "Item logged.");
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      size="lg"
      title={item ? "Edit item" : "Log a found item"}
      subtitle={item ? item.referenceCode : "Record the item so it can be matched with its owner."}
      onClose={() => !saving && onClose()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form="lf-form" loading={saving}>{item ? "Save changes" : "Log item"}</Button>
        </>
      }
    >
      <FormGrid id="lf-form" onSubmit={submit}>
        <FormBanner>{error}</FormBanner>
        <Field label="Item" required span="full">
          <input className={kit.input} value={form.itemName} onChange={set("itemName")} maxLength={100} placeholder="e.g. Black leather wallet" autoFocus />
        </Field>
        <Field label="Category">
          <select className={kit.input} value={form.category} onChange={set("category")}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}
          </select>
        </Field>
        <Field label="Found on">
          <input className={kit.input} type="datetime-local" value={form.foundAt} max={nowLocalInput()} onChange={set("foundAt")} />
        </Field>
        <Field label="Found where" hint="Room number, lobby, pool…">
          <input className={kit.input} value={form.foundLocation} onChange={set("foundLocation")} maxLength={120} />
        </Field>
        <Field label="Stored at" hint="Shelf or locker for safe keeping">
          <input className={kit.input} value={form.storageLocation} onChange={set("storageLocation")} maxLength={80} />
        </Field>
        <Field label="Description" span="full">
          <textarea className={kit.textarea} rows={3} value={form.description} onChange={set("description")} maxLength={500} placeholder="Colour, brand, marks that help identify the owner" />
        </Field>
        <Field label="Internal notes" span="full">
          <textarea className={kit.textarea} rows={2} value={form.notes} onChange={set("notes")} maxLength={500} />
        </Field>
      </FormGrid>
    </Modal>
  );
}

function ResolveForm({ item, status, onClose, onSaved }) {
  const [name, setName] = useState(item.guest?.name || "");
  const [contact, setContact] = useState(item.guest?.phone || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const needsPerson = status === "claimed" || status === "returned";

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await lostFoundApi.setStatus(item._id, { status, claimantName: name, claimantContact: contact });
      toast.success(`Marked as ${status}.`);
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      size="md"
      title={`Mark as ${status}`}
      subtitle={`${item.itemName} · ${item.referenceCode}`}
      onClose={() => !saving && onClose()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form="lf-resolve" loading={saving}>Confirm</Button>
        </>
      }
    >
      <FormGrid id="lf-resolve" onSubmit={submit}>
        <FormBanner>{error}</FormBanner>
        {needsPerson ? (
          <>
            <Field label={status === "returned" ? "Returned to" : "Collected by"} required span="full">
              <input className={kit.input} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoFocus />
            </Field>
            <Field label="Phone / ID shown" span="full">
              <input className={kit.input} value={contact} onChange={(e) => setContact(e.target.value)} maxLength={80} />
            </Field>
          </>
        ) : (
          <p className={kit.muted} style={{ gridColumn: "1 / -1" }}>
            This will close the record. Use it for items that are donated or discarded after the holding period.
          </p>
        )}
      </FormGrid>
    </Modal>
  );
}

export default function LostFound() {
  const { user } = useAuth();
  const role = user?.role;
  const canResolve = ["admin", "manager", "receptionist"].includes(role);
  const canDelete = ["admin", "manager"].includes(role);

  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [resolving, setResolving] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const debounced = useDebounce(search.trim(), 400);
  const stats = useFetch(() => lostFoundApi.stats(), []);
  const list = useFetch(
    () => lostFoundApi.list({ page, limit: LIMIT, status, category, search: debounced }),
    [page, status, category, debounced]
  );

  const s = stats.data?.stats;
  const items = list.data?.items ?? [];
  const pagination = list.data?.pagination;

  const refresh = () => {
    list.refetch();
    stats.refetch();
  };

  const reopen = async (item) => {
    try {
      await lostFoundApi.setStatus(item._id, { status: "stored" });
      toast.success("Item moved back to storage.");
      refresh();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await lostFoundApi.remove(deleting._id);
      toast.success("Item deleted.");
      setDeleting(null);
      refresh();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const pick = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  return (
    <Page>
      <Masthead
        title="Lost &"
        accent="found"
        icon={Archive}
        subtitle="Log items found around the hotel, keep track of where they are stored and hand them back to their owners."
        actions={<Button leftIcon={<Plus size={16} />} onClick={() => setEditing({})}>Log found item</Button>}
      />

      <StatGrid>
        <Stat icon={Archive} label="In storage" value={s?.stored ?? 0} tone="warn" index={0} />
        <Stat icon={BadgeCheck} label="Claimed" value={s?.claimed ?? 0} tone="ok" index={1} />
        <Stat icon={Undo2} label="Returned" value={s?.returned ?? 0} tone="info" index={2} />
        <Stat icon={Clock} label="Stored over 30 days" value={s?.oldStored ?? 0} tone={s?.oldStored ? "bad" : "ok"} index={3} hint={s?.oldStored ? "Follow up with owners" : "Nothing overdue"} />
      </StatGrid>

      <Toolbar>
        <SearchBox value={search} onChange={pick(setSearch)} placeholder="Search item, code, place or claimant…" />
        <SelectBox
          label="Category"
          value={category}
          onChange={pick(setCategory)}
          options={[{ value: "all", label: "All categories" }, ...CATEGORIES.map((c) => ({ value: c, label: titleCase(c) }))]}
        />
      </Toolbar>
      <Chips
        label="Status"
        value={status}
        onChange={pick(setStatus)}
        options={[
          { value: "all", label: "All", count: s?.total },
          { value: "stored", label: "In storage", count: s?.stored },
          { value: "claimed", label: "Claimed", count: s?.claimed },
          { value: "returned", label: "Returned", count: s?.returned },
          { value: "disposed", label: "Disposed", count: s?.disposed },
        ]}
      />

      {list.loading && !list.data ? (
        <SkeletonRows rows={4} />
      ) : list.error && !list.data ? (
        <ErrorState message={list.error} onRetry={list.refetch} />
      ) : items.length === 0 ? (
        <EmptyState icon={Archive} title="No items here" text="When a team member finds something, log it so the front desk can help the owner." action={<Button size="sm" leftIcon={<Plus size={15} />} onClick={() => setEditing({})}>Log found item</Button>} />
      ) : (
        <>
          <div className={styles.grid}>
            {items.map((item, index) => {
              const Icon = CATEGORY_ICONS[item.category] || Package;
              return (
                <article key={item._id} className={styles.card} data-status={item.status} style={{ "--i": index }}>
                  <header>
                    <span className={styles.icon}><Icon size={22} strokeWidth={1.4} /></span>
                    <div>
                      <h3>{item.itemName}</h3>
                      <span className={kit.muted}>{item.referenceCode}</span>
                    </div>
                    <Pill tone={STATUS_TONE[item.status]}>{item.status}</Pill>
                  </header>

                  {item.description && <p className={styles.desc}>{item.description}</p>}

                  <ul className={styles.meta}>
                    <li><Clock size={14} /> Found {formatDateTime(item.foundAt)}</li>
                    {item.foundLocation && <li><MapPin size={14} /> {item.foundLocation}{item.room ? ` (Room ${item.room.roomNumber})` : ""}</li>}
                    {item.storageLocation && <li><Archive size={14} /> Stored at {item.storageLocation}</li>}
                    {item.foundBy && <li><UserCheck size={14} /> By {item.foundBy.name}</li>}
                    {item.claimantName && <li><BadgeCheck size={14} /> {titleCase(item.status)} to {item.claimantName}</li>}
                  </ul>

                  <footer>
                    {item.status === "stored" ? (
                      <>
                        {canResolve && <Button size="sm" leftIcon={<BadgeCheck size={14} />} onClick={() => setResolving({ item, status: "claimed" })}>Hand over</Button>}
                        {canResolve && <Button size="sm" variant="secondary" onClick={() => setResolving({ item, status: "disposed" })}>Dispose</Button>}
                        <span className={styles.spacer} />
                        <button type="button" className={kit.iconBtn} aria-label="Edit item" onClick={() => setEditing(item)}><Pencil size={15} /></button>
                      </>
                    ) : (
                      canResolve && <Button size="sm" variant="secondary" leftIcon={<RotateCcw size={14} />} onClick={() => reopen(item)}>Move back to storage</Button>
                    )}
                    {canDelete && (
                      <button type="button" className={kit.iconBtn} data-tone="bad" aria-label="Delete item" onClick={() => setDeleting(item)}><Trash2 size={15} /></button>
                    )}
                  </footer>
                </article>
              );
            })}
          </div>
          {pagination && pagination.pages > 1 && (
            <Pagination page={page} totalPages={pagination.pages} totalItems={pagination.total} limit={LIMIT} limits={[LIMIT]} onPageChange={setPage} />
          )}
        </>
      )}

      {editing && (
        <ItemForm
          item={editing._id ? editing : null}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); refresh(); }}
        />
      )}
      {resolving && (
        <ResolveForm
          item={resolving.item}
          status={resolving.status}
          onClose={() => setResolving(null)}
          onSaved={() => { setResolving(null); refresh(); }}
        />
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this record?"
        message={deleting ? `${deleting.itemName} (${deleting.referenceCode}) will be removed permanently.` : ""}
        confirmText="Delete"
        loading={busy}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </Page>
  );
}
