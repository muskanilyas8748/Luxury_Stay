import { useState } from "react";
import toast from "react-hot-toast";
import { Ban, Eye, Pencil, ShieldAlert, ShieldCheck, Trash2, UserPlus, Users } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { guestsApi } from "../../api/managerApi";
import Button from "../../components/common/Button/Button";
import Modal from "../../components/common/Modal/Modal";
import ConfirmDialog from "../../components/common/ConfirmDialog/ConfirmDialog";
import { formatDate, idOf, useListQuery, usePermissions } from "./managerHelpers";
import {
  Badge,
  Chips,
  DataTable,
  DetailList,
  Field,
  FormBanner,
  FormGrid,
  IconButton,
  Page,
  PageHeader,
  Panel,
  Person,
  SearchBox,
  StatCard,
  StatGrid,
  Toolbar,
} from "./managerUi";
import styles from "./Guests.module.css";

const LIMIT = 10;
const FILTERS = [
  { value: "all", label: "All guests" },
  { value: "false", label: "Active" },
  { value: "true", label: "Blocked" },
];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const emptyForm = { name: "", phone: "", email: "", nationality: "", address: "", notes: "" };
const toForm = (guest) => ({
  name: guest?.name ?? "",
  phone: guest?.phone ?? "",
  email: guest?.email ?? "",
  nationality: guest?.nationality ?? "",
  address: guest?.address ?? "",
  notes: guest?.notes ?? "",
});

function GuestFormModal({ guest, onClose, onSaved }) {
  const editing = Boolean(guest);
  const [form, setForm] = useState(() => (editing ? toForm(guest) : emptyForm));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const set = (key) => (value) => setForm((previous) => ({ ...previous, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setFormError("");

    if (form.name.trim().length < 2) return setFormError("Guest name must contain at least 2 characters.");
    if (!form.phone.trim()) return setFormError("Phone number is required.");
    if (form.email.trim() && !EMAIL.test(form.email.trim())) return setFormError("Please enter a valid email address.");
    if (form.notes.length > 1000) return setFormError("Notes cannot exceed 1000 characters.");

    const payload = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      nationality: form.nationality.trim(),
      address: form.address.trim(),
      notes: form.notes.trim(),
    };

    setSaving(true);
    try {
      const result = editing ? await guestsApi.update(idOf(guest), payload) : await guestsApi.create(payload);
      toast.success(result.message || (editing ? "Guest updated." : "Guest created."));
      onSaved();
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      size="lg"
      title={editing ? "Edit guest" : "Add guest"}
      subtitle={editing ? guest.name : "Create a profile for a walk-in or phone guest."}
      onClose={() => !saving && onClose()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="guest-form" loading={saving} leftIcon={<UserPlus size={16} />}>
            {editing ? "Save changes" : "Add guest"}
          </Button>
        </>
      }
    >
      <FormGrid id="guest-form" onSubmit={submit}>
        <FormBanner>{formError}</FormBanner>
        <Field label="Full name" required value={form.name} onChange={set("name")} maxLength={100} />
        <Field label="Phone" type="tel" required value={form.phone} onChange={set("phone")} placeholder="+92 300 1234567" />
        <Field label="Email" type="email" value={form.email} onChange={set("email")} placeholder="guest@example.com" />
        <Field label="Nationality" value={form.nationality} onChange={set("nationality")} />
        <Field label="Address" span="full" value={form.address} onChange={set("address")} />
        <Field label="Notes" type="textarea" span="full" rows={3} value={form.notes} onChange={set("notes")} maxLength={1000} hint="Preferences, allergies, VIP remarks (max 1000 characters)." />
      </FormGrid>
    </Modal>
  );
}

function BlockModal({ guest, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    const text = reason.trim();
    if (text.length < 3 || text.length > 300) return setFormError("Please give a reason of 3 to 300 characters.");

    setSaving(true);
    setFormError("");
    try {
      const result = await guestsApi.block(idOf(guest), text);
      toast.success(result.message || "Guest blocked.");
      onDone();
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      size="md"
      title="Block guest"
      subtitle={guest.name}
      onClose={() => !saving && onClose()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="block-form" loading={saving} leftIcon={<Ban size={16} />}>
            Block guest
          </Button>
        </>
      }
    >
      <FormGrid id="block-form" onSubmit={submit}>
        <FormBanner>{formError}</FormBanner>
        <Field
          label="Reason"
          type="textarea"
          span="full"
          rows={4}
          required
          value={reason}
          onChange={(value) => {
            setReason(value);
            setFormError("");
          }}
          maxLength={300}
          hint="Blocked guests cannot make new reservations and their portal account is signed out."
        />
      </FormGrid>
    </Modal>
  );
}

export default function Guests() {
  const { can } = usePermissions();
  const canManage = can("guests.manage");
  const canBlock = can("guests.block");
  const canDelete = can("guests.delete");
  const query = useListQuery({ blocked: "all" });
  const { blocked } = query.filters;

  const { data, loading, error, refetch } = useFetch(
    () => guestsApi.list({ page: query.page, limit: LIMIT, search: query.debouncedSearch, isBlocked: blocked }),
    [query.page, query.debouncedSearch, blocked]
  );

  const [formTarget, setFormTarget] = useState(null);
  const [detail, setDetail] = useState(null);
  const [blockTarget, setBlockTarget] = useState(null);
  const [unblockTarget, setUnblockTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [working, setWorking] = useState(false);

  const runConfirm = async (action, success, close) => {
    setWorking(true);
    try {
      const result = await action();
      toast.success(result?.message || success);
      close(null);
      setDetail(null);
      refetch();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setWorking(false);
    }
  };

  const columns = [
    { key: "guest", label: "Guest", render: (g) => <Person name={g.name} sub={g.email || "No email"} /> },
    { key: "phone", label: "Phone", render: (g) => g.phone },
    { key: "nationality", label: "Nationality", render: (g) => g.nationality || "–" },
    {
      key: "status",
      label: "Status",
      render: (g) => (g.isBlocked ? <Badge tone="bad">Blocked</Badge> : <Badge tone="ok">Active</Badge>),
    },
    { key: "joined", label: "Added", render: (g) => formatDate(g.createdAt) },
  ];

  return (
    <Page>
      <PageHeader
        eyebrow="Guest relations"
        title="Guest"
        accent="profiles"
        subtitle={
          canBlock
            ? "Keep guest details accurate so bookings, invoices and service stay personal. You can block or remove guests from here."
            : "Keep guest details accurate so bookings, invoices and service stay personal. Blocking a guest is done by the administrator."
        }
        actions={
          canManage && (
            <Button leftIcon={<UserPlus size={17} />} onClick={() => setFormTarget("new")}>
              Add guest
            </Button>
          )
        }
      />

      <StatGrid>
        <StatCard index={0} icon={Users} label={blocked === "all" ? "Guests found" : blocked === "true" ? "Blocked guests" : "Active guests"} value={data ? data.totalGuests : "–"} />
      </StatGrid>

      <Panel flush>
        <Toolbar>
          <SearchBox value={query.search} onChange={query.setSearch} placeholder="Search name, phone or email" />
          <Chips label="Status" options={FILTERS} value={blocked} onChange={query.setFilter("blocked")} />
        </Toolbar>

        <DataTable
          columns={columns}
          rows={data?.guests ?? []}
          loading={loading}
          error={error}
          hasData={Boolean(data)}
          onRetry={() => refetch()}
          page={query.page}
          pages={data?.totalPages ?? 1}
          total={data?.totalGuests ?? 0}
          limit={LIMIT}
          onPage={query.setPage}
          emptyTitle="No guests found"
          emptyText="Try a different search, or add a new guest."
          actions={(g) => (
            <>
              <IconButton icon={Eye} label="View profile" onClick={() => setDetail(g)} />
              {canManage && <IconButton icon={Pencil} label="Edit guest" onClick={() => setFormTarget(g)} />}
              {canBlock && !g.isBlocked && <IconButton icon={Ban} tone="danger" label="Block guest" onClick={() => setBlockTarget(g)} />}
              {canBlock && g.isBlocked && <IconButton icon={ShieldCheck} tone="ok" label="Unblock guest" onClick={() => setUnblockTarget(g)} />}
              {canDelete && <IconButton icon={Trash2} tone="danger" label="Delete guest" onClick={() => setDeleteTarget(g)} />}
            </>
          )}
        />
      </Panel>

      {blockTarget && (
        <BlockModal
          guest={blockTarget}
          onClose={() => setBlockTarget(null)}
          onDone={() => {
            setBlockTarget(null);
            setDetail(null);
            refetch();
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(unblockTarget)}
        variant="info"
        title="Unblock this guest?"
        message={unblockTarget ? `${unblockTarget.name} will be able to book and sign in again.` : ""}
        confirmText="Unblock guest"
        loading={working}
        onConfirm={() => runConfirm(() => guestsApi.unblock(idOf(unblockTarget)), "Guest unblocked.", setUnblockTarget)}
        onCancel={() => setUnblockTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        variant="danger"
        title="Delete this guest?"
        message={deleteTarget ? `${deleteTarget.name} will be removed permanently. Guests with an active reservation cannot be deleted.` : ""}
        confirmText="Delete guest"
        loading={working}
        onConfirm={() => runConfirm(() => guestsApi.remove(idOf(deleteTarget)), "Guest deleted.", setDeleteTarget)}
        onCancel={() => setDeleteTarget(null)}
      />

      {formTarget && (
        <GuestFormModal
          key={formTarget === "new" ? "new" : idOf(formTarget)}
          guest={formTarget === "new" ? null : formTarget}
          onClose={() => setFormTarget(null)}
          onSaved={() => {
            setFormTarget(null);
            refetch();
          }}
        />
      )}

      {detail && (
        <Modal
          open
          size="md"
          title={detail.name}
          subtitle="Guest profile"
          onClose={() => setDetail(null)}
          footer={
            <>
              {canBlock && (
                <Button
                  variant="secondary"
                  leftIcon={detail.isBlocked ? <ShieldCheck size={16} /> : <Ban size={16} />}
                  onClick={() => {
                    if (detail.isBlocked) setUnblockTarget(detail);
                    else setBlockTarget(detail);
                  }}
                >
                  {detail.isBlocked ? "Unblock" : "Block"}
                </Button>
              )}
              {canManage && (
                <Button
                  variant="secondary"
                  leftIcon={<Pencil size={16} />}
                  onClick={() => {
                    setFormTarget(detail);
                    setDetail(null);
                  }}
                >
                  Edit
                </Button>
              )}
              <Button onClick={() => setDetail(null)}>Close</Button>
            </>
          }
        >
          {detail.isBlocked && (
            <p className={styles.blocked}>
              <ShieldAlert size={17} />
              <span>
                Blocked guest{detail.blockReason ? ` — ${detail.blockReason}` : ""}. New reservations are not allowed.
              </span>
            </p>
          )}
          <DetailList
            rows={[
              ["Phone", detail.phone],
              ["Email", detail.email],
              ["Nationality", detail.nationality],
              ["Address", detail.address],
              ["Notes", detail.notes],
              ["Added by", detail.createdBy?.name],
              ["Added on", formatDate(detail.createdAt, true)],
            ]}
          />
        </Modal>
      )}
    </Page>
  );
}
