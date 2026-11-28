
import { useState } from "react";
import toast from "react-hot-toast";
import { CalendarClock, Info, KeyRound, LogIn, LogOut, Undo2 } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { reservationsApi, staysApi } from "../../api/managerApi";
import Button from "../../components/common/Button/Button";
import Modal from "../../components/common/Modal/Modal";
import { formatDate, idOf, statusTone, titleCase, useListQuery, usePermissions } from "./managerHelpers";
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
import styles from "./CheckInOut.module.css";

const LIMIT = 10;

const PAGE_RENDER_TIME = Date.now();

const loadCounts = async () => {
  const [arrivals, inHouse] = await Promise.all([
    reservationsApi.list({ status: "confirmed", limit: 1 }),
    staysApi.list({ status: "checked_in", limit: 1 }),
  ]);
  return { arrivals: arrivals.totalReservations ?? 0, inHouse: inHouse.totalStays ?? 0 };
};

const timeOf = (value) =>
  value ? new Date(value).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "";

function CheckInModal({ reservation, onClose, onDone }) {
  const [guests, setGuests] = useState(String(reservation.numberOfGuests ?? 1));
  const [keyNumber, setKeyNumber] = useState("");
  const [keys, setKeys] = useState("1");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setFormError("");

    const count = Number(guests);
    if (!Number.isInteger(count) || count < 1 || count > reservation.numberOfGuests) {
      return setFormError(`Guests must be a whole number from 1 to ${reservation.numberOfGuests}.`);
    }
    if (keyNumber.trim()) {
      const keyCount = Number(keys);
      if (!Number.isInteger(keyCount) || keyCount < 1 || keyCount > 10) {
        return setFormError("Keys issued must be a whole number from 1 to 10.");
      }
    }

    setSaving(true);
    try {
      const result = await staysApi.checkIn({
        reservation: idOf(reservation),
        numberOfGuests: count,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        ...(keyNumber.trim() ? { keyNumber: keyNumber.trim(), keysIssued: Number(keys) } : {}),
      });
      toast.success(result.message || "Guest checked in.");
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
      title={`Check in ${reservation.guest?.name ?? "guest"}`}
      subtitle={`${reservation.reservationNumber} · Room ${reservation.room?.roomNumber ?? "–"}`}
      onClose={() => !saving && onClose()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="checkin-form" loading={saving} leftIcon={<LogIn size={16} />}>
            Check in
          </Button>
        </>
      }
    >
      <FormGrid id="checkin-form" onSubmit={submit}>
        <FormBanner>{formError}</FormBanner>
        <p className={styles.note}>
          <Info size={16} />
          <span>
            {formatDate(reservation.checkInDate)} → {formatDate(reservation.checkOutDate)} · {reservation.numberOfNights} night(s). Check-in opens at the
            hotel&apos;s check-in time; the system tells you if it is too early.
          </span>
        </p>
        <Field
          label="Guests arriving"
          type="number"
          required
          min={1}
          max={reservation.numberOfGuests}
          value={guests}
          onChange={setGuests}
          hint={`Booked for ${reservation.numberOfGuests}`}
        />
        <Field
          label="Room key number (optional)"
          value={keyNumber}
          onChange={setKeyNumber}
          placeholder="e.g. K-204"
          maxLength={50}
        />
        <Field
          label="Keys issued"
          type="number"
          min={1}
          max={10}
          value={keys}
          onChange={setKeys}
          disabled={!keyNumber.trim()}
        />
        <Field
          label="Notes (optional)"
          type="textarea"
          span="full"
          rows={2}
          value={notes}
          onChange={setNotes}
          placeholder="ID checked, luggage, preferences…"
        />
      </FormGrid>
    </Modal>
  );
}

function CheckOutModal({ stay, onClose, onDone }) {
  const [notes, setNotes] = useState(stay.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setFormError("");

    try {
      const result = await staysApi.checkOut(idOf(stay), { notes: notes.trim() });
      toast.success(result.message || "Guest checked out.");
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
      title={`Check out ${stay.guest?.name ?? "guest"}`}
      subtitle={`Room ${stay.room?.roomNumber ?? "–"} · ${stay.reservation?.reservationNumber ?? ""}`}
      onClose={() => !saving && onClose()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="checkout-form" loading={saving} leftIcon={<LogOut size={16} />}>
            Check out
          </Button>
        </>
      }
    >
      <FormGrid id="checkout-form" onSubmit={submit}>
        <FormBanner>{formError}</FormBanner>
        <p className={styles.note}>
          <Info size={16} />
          <span>
            The invoice must be fully paid before check-out (the receptionist records payments). After check-out the room is marked for cleaning and a cleaning
            task is created automatically.
          </span>
        </p>
        <Field
          label="Check-out notes (optional)"
          type="textarea"
          span="full"
          rows={3}
          value={notes}
          onChange={setNotes}
          placeholder="Damages, lost items, feedback…"
        />
      </FormGrid>
    </Modal>
  );
}

function KeyModal({ stay, onClose, onDone }) {
  const [keyNumber, setKeyNumber] = useState(stay.keyNumber ?? "");
  const [keys, setKeys] = useState(String(stay.keysIssued || 1));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const hasKey = Boolean(stay.keysIssued) && !stay.keyReturnedAt;

  const issue = async (event) => {
    event.preventDefault();
    if (saving) return;

    const count = Number(keys);
    if (!keyNumber.trim()) return setFormError("Enter the key number.");
    if (!Number.isInteger(count) || count < 1 || count > 10) {
      return setFormError("Keys issued must be a whole number from 1 to 10.");
    }

    setSaving(true);
    setFormError("");

    try {
      const result = await staysApi.issueKey(idOf(stay), {
        keyNumber: keyNumber.trim(),
        keysIssued: count,
      });
      toast.success(result.message || "Key issued.");
      onDone();
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const giveBack = async () => {
    setSaving(true);
    setFormError("");

    try {
      const result = await staysApi.returnKey(idOf(stay));
      toast.success(result.message || "Key returned.");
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
      title="Room key"
      subtitle={`${stay.guest?.name ?? "Guest"} · Room ${stay.room?.roomNumber ?? "–"}`}
      onClose={() => !saving && onClose()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Close
          </Button>
          {hasKey && (
            <Button variant="secondary" loading={saving} leftIcon={<Undo2 size={16} />} onClick={giveBack}>
              Mark returned
            </Button>
          )}
          <Button type="submit" form="key-form" loading={saving} leftIcon={<KeyRound size={16} />}>
            {hasKey ? "Update key" : "Issue key"}
          </Button>
        </>
      }
    >
      <FormGrid id="key-form" onSubmit={issue}>
        <FormBanner>{formError}</FormBanner>
        {stay.keysIssued ? (
          <p className={styles.note} data-tone={stay.keyReturnedAt ? "ok" : "warn"}>
            <KeyRound size={16} />
            <span>
              Key {stay.keyNumber} · {stay.keysIssued} issued
              {stay.keyReturnedAt ? ` · returned ${formatDate(stay.keyReturnedAt, true)}` : " · still with the guest"}
            </span>
          </p>
        ) : null}
        <Field
          label="Key number"
          required
          value={keyNumber}
          onChange={setKeyNumber}
          placeholder="e.g. K-204"
          maxLength={50}
        />
        <Field
          label="Keys issued"
          type="number"
          required
          min={1}
          max={10}
          value={keys}
          onChange={setKeys}
        />
      </FormGrid>
    </Modal>
  );
}

export default function CheckInOut() {
  const { can } = usePermissions();
  const canStay = can("stays.manage");
  const query = useListQuery({ tab: "arrivals" });
  const tab = query.filters.tab;

  const counts = useFetch(loadCounts, []);
  const { data, loading, error, refetch } = useFetch(
    () =>
      tab === "arrivals"
        ? reservationsApi.list({
            status: "confirmed",
            page: query.page,
            limit: LIMIT,
            search: query.debouncedSearch,
          })
        : staysApi.list({
            status: tab === "inhouse" ? "checked_in" : "checked_out",
            page: query.page,
            limit: LIMIT,
          }),
    [tab, query.page, query.debouncedSearch]
  );

  const [checkIn, setCheckIn] = useState(null);
  const [checkOut, setCheckOut] = useState(null);
  const [keyTarget, setKeyTarget] = useState(null);
  const [detail, setDetail] = useState(null);

  const done = () => {
    setCheckIn(null);
    setCheckOut(null);
    setKeyTarget(null);
    refetch();
    counts.refetch();
  };

  const tabs = [
    { value: "arrivals", label: "Arrivals", count: counts.data?.arrivals },
    { value: "inhouse", label: "In house", count: counts.data?.inHouse },
    { value: "history", label: "Checked out" },
  ];

  const arrivalColumns = [
    {
      key: "res",
      label: "Reservation",
      render: (r) => (
        <div className={styles.stack}>
          <strong>{r.reservationNumber}</strong>
          <small>{titleCase(r.bookingSource)}</small>
        </div>
      ),
    },
    {
      key: "guest",
      label: "Guest",
      render: (r) => <Person name={r.guest?.name ?? "Guest"} sub={r.guest?.phone} />,
    },
    {
      key: "room",
      label: "Room",
      render: (r) => (r.room?.roomNumber ? `Room ${r.room.roomNumber}` : "–"),
    },
    {
      key: "stay",
      label: "Stay",
      render: (r) => (
        <div className={styles.stack}>
          <span>
            {formatDate(r.checkInDate)} → {formatDate(r.checkOutDate)}
          </span>
          <small>
            {r.numberOfNights} night(s) · {r.numberOfGuests} guest(s)
          </small>
        </div>
      ),
    },
    {
      key: "when",
      label: "Arrival",
      render: (r) => {
        const future = new Date(r.checkInDate).getTime() > PAGE_RENDER_TIME;
        return future ? <Badge tone="info">Upcoming</Badge> : <Badge tone="warn">Due now</Badge>;
      },
    },
    {
      key: "payment",
      label: "Payment",
      render: (r) => <Badge tone={statusTone(r.paymentStatus)}>{titleCase(r.paymentStatus)}</Badge>,
    },
  ];

  const stayColumns = [
    {
      key: "guest",
      label: "Guest",
      render: (s) => <Person name={s.guest?.name ?? "Guest"} sub={s.reservation?.reservationNumber} />,
    },
    {
      key: "room",
      label: "Room",
      render: (s) => (s.room?.roomNumber ? `Room ${s.room.roomNumber} · F${s.room.floor ?? "–"}` : "–"),
    },
    {
      key: "in",
      label: "Checked in",
      render: (s) => (
        <div className={styles.stack}>
          <span>{formatDate(s.actualCheckIn)}</span>
          <small>
            {timeOf(s.actualCheckIn)}
            {s.earlyCheckIn ? " · early" : ""}
          </small>
        </div>
      ),
    },
    tab === "inhouse"
      ? {
          key: "due",
          label: "Due out",
          render: (s) => formatDate(s.reservation?.checkOutDate),
        }
      : {
          key: "out",
          label: "Checked out",
          render: (s) => (
            <div className={styles.stack}>
              <span>{formatDate(s.actualCheckOut)}</span>
              <small>
                {timeOf(s.actualCheckOut)}
                {s.lateCheckOut ? " · late" : ""}
              </small>
            </div>
          ),
        },
    {
      key: "key",
      label: "Key",
      render: (s) =>
        s.keysIssued ? (
          <Badge tone={s.keyReturnedAt ? "ok" : "warn"}>
            {s.keyNumber} · {s.keyReturnedAt ? "returned" : "with guest"}
          </Badge>
        ) : (
          <span className={styles.dim}>No key issued</span>
        ),
    },
    {
      key: "status",
      label: "Status",
      render: (s) => <Badge tone={statusTone(s.status)}>{titleCase(s.status)}</Badge>,
    },
  ];

  return (
    <Page>
      <PageHeader
        eyebrow="Front office"
        title="Check-in"
        accent="& check-out"
        subtitle="Welcome arriving guests, hand over room keys and close stays when guests leave."
      />

      <StatGrid>
        <StatCard
          index={0}
          icon={CalendarClock}
          label="Confirmed arrivals"
          value={counts.data?.arrivals ?? "–"}
          hint="Waiting to be checked in"
        />
        <StatCard
          index={1}
          icon={KeyRound}
          label="Guests in house"
          value={counts.data?.inHouse ?? "–"}
          tone="info"
          hint="Currently staying"
        />
      </StatGrid>

      <Panel flush>
        <Toolbar>
          <Chips label="View" options={tabs} value={tab} onChange={query.setFilter("tab")} />
          {tab === "arrivals" && (
            <SearchBox
              value={query.search}
              onChange={query.setSearch}
              placeholder="Search reservation number"
            />
          )}
        </Toolbar>

        <DataTable
          key={tab}
          columns={tab === "arrivals" ? arrivalColumns : stayColumns}
          rows={(tab === "arrivals" ? data?.reservations : data?.stays) ?? []}
          loading={loading}
          error={error}
          hasData={Boolean(tab === "arrivals" ? data?.reservations : data?.stays)}
          onRetry={() => refetch()}
          page={query.page}
          pages={data?.totalPages ?? 1}
          total={tab === "arrivals" ? (data?.totalReservations ?? 0) : (data?.totalStays ?? 0)}
          limit={LIMIT}
          onPage={query.setPage}
          emptyTitle={
            tab === "arrivals"
              ? "No arrivals waiting"
              : tab === "inhouse"
                ? "No guests in house"
                : "No completed stays yet"
          }
          emptyText={
            tab === "arrivals"
              ? "Reservations must be confirmed before the guest can be checked in."
              : "Stays will appear here as soon as guests are checked in."
          }
          actions={(row) =>
            tab === "arrivals" ? (
              canStay && (
                <Button
                  size="sm"
                  leftIcon={<LogIn size={15} />}
                  disabled={new Date(row.checkInDate).getTime() > PAGE_RENDER_TIME}
                  title={
                    new Date(row.checkInDate).getTime() > PAGE_RENDER_TIME
                      ? `Arrives on ${formatDate(row.checkInDate)}`
                      : "Check in"
                  }
                  onClick={() => setCheckIn(row)}
                >
                  Check in
                </Button>
              )
            ) : (
              <>
                <IconButton icon={Info} label="Stay details" onClick={() => setDetail(row)} />
                {tab === "inhouse" && canStay && (
                  <>
                    <IconButton icon={KeyRound} label="Room key" onClick={() => setKeyTarget(row)} />
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={<LogOut size={15} />}
                      onClick={() => setCheckOut(row)}
                    >
                      Check out
                    </Button>
                  </>
                )}
              </>
            )
          }
        />
      </Panel>

      {checkIn && (
        <CheckInModal
          reservation={checkIn}
          onClose={() => setCheckIn(null)}
          onDone={done}
        />
      )}

      {checkOut && (
        <CheckOutModal
          stay={checkOut}
          onClose={() => setCheckOut(null)}
          onDone={done}
        />
      )}

      {keyTarget && (
        <KeyModal
          stay={keyTarget}
          onClose={() => setKeyTarget(null)}
          onDone={done}
        />
      )}

      {detail && (
        <Modal
          open
          size="md"
          title="Stay details"
          subtitle={detail.reservation?.reservationNumber}
          onClose={() => setDetail(null)}
          footer={<Button onClick={() => setDetail(null)}>Close</Button>}
        >
          <DetailList
            rows={[
              ["Guest", detail.guest?.name],
              ["Phone", detail.guest?.phone],
              ["Room", detail.room ? `Room ${detail.room.roomNumber} · Floor ${detail.room.floor ?? "–"}` : "–"],
              ["Guests", detail.numberOfGuests],
              ["Checked in", formatDate(detail.actualCheckIn, true)],
              ["Checked in by", detail.checkedInBy?.name],
              ["Checked out", detail.actualCheckOut ? formatDate(detail.actualCheckOut, true) : "Still staying"],
              ["Checked out by", detail.checkedOutBy?.name],
              ["Early check-in", detail.earlyCheckIn ? "Yes" : "No"],
              ["Late check-out", detail.lateCheckOut ? "Yes" : "No"],
              [
                "Key",
                detail.keysIssued
                  ? `${detail.keyNumber} · ${detail.keysIssued} issued${detail.keyReturnedAt ? " · returned" : ""}`
                  : "None",
              ],
              ["Notes", detail.notes],
            ]}
          />
        </Modal>
      )}
    </Page>
  );
}
