import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { AlertTriangle, BedDouble, CalendarPlus, Check, CheckCircle2, ImageOff, UserPlus, Users, X } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { useDebounce } from "../../hooks/useDebounce";
import { getErrorMessage } from "../../api/axiosInstance";
import { fileUrl } from "../../utils/fileUrl";
import PromoField, { activePromo } from "../../components/offers/PromoField";
import { Avatar, Badge, Btn, Chips, ErrorState, Field, FormGrid, Input, Notice, Page, PageHeader, Select, Skeleton, Textarea } from "./DeskKit";
import {
  BOOKING_SOURCES,
  addDays,
  compact,
  deskApi,
  idOf,
  money,
  nightsBetween,
  roomCapacity,
  roomPrice,
  roomTypeName,
  showDay,
  titleCase,
  todayYmd,
} from "./receptionUtils";
import styles from "./NewReservation.module.css";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMPTY_GUEST = { name: "", phone: "", email: "", nationality: "" };

export default function NewReservation() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const today = todayYmd();

  const [guest, setGuest] = useState(null);
  const [promo, setPromo] = useState(null);
  const [mode, setMode] = useState("find");
  const [query, setQuery] = useState("");
  const [fresh, setFresh] = useState(EMPTY_GUEST);

  const term = useDebounce(query.trim(), 350);
  const found = useFetch(
    () => (term.length >= 2 ? deskApi.guestsPage({ search: term, limit: 6 }) : Promise.resolve({ guests: [] })),
    [term]
  );

  const presetId = params.get("guest");
  useFetch(
    async () => {
      if (!presetId) return null;
      const result = await deskApi.guestById(presetId);
      if (result?.guest) setGuest(result.guest);
      return result;
    },
    [presetId]
  );

  const [checkIn, setCheckIn] = useState(today);
  const [checkOut, setCheckOut] = useState(addDays(today, 1));
  const [headcount, setHeadcount] = useState("1");
  const [source, setSource] = useState("walk_in");
  const [requests, setRequests] = useState("");
  const [confirmNow, setConfirmNow] = useState(true);
  const [roomId, setRoomId] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");

  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(null);

  const nights = nightsBetween(checkIn, checkOut);
  const guestCount = Math.max(1, Number(headcount) || 1);
  const datesOk = Boolean(checkIn) && Boolean(checkOut) && checkIn >= today && nights > 0;

  const availability = useFetch(
    () => deskApi.availability({ checkInDate: checkIn, checkOutDate: checkOut, guests: guestCount }),
    [checkIn, checkOut, guestCount],
    { immediate: datesOk }
  );

  const available = useMemo(() => (datesOk ? (availability.data?.availableRooms ?? []) : []), [datesOk, availability.data]);
  const unavailable = datesOk ? (availability.data?.unavailableRooms ?? []) : [];

  const types = useMemo(() => {
    const names = [...new Set(available.map(roomTypeName))].sort();
    return [{ value: "all", label: "All rooms", count: available.length }, ...names.map((name) => ({ value: name, label: name, count: available.filter((r) => roomTypeName(r) === name).length }))];
  }, [available]);

  const shown = available.filter((room) => typeFilter === "all" || roomTypeName(room) === typeFilter);
  const room = available.find((r) => idOf(r) === roomId) ?? null;
  const roomTotal = room ? roomPrice(room) * nights : 0;
  const promoGuestId = idOf(guest) || "";
  const livePromo = activePromo(promo, roomTotal, nights, promoGuestId);
  const discount = livePromo ? livePromo.discount : 0;
  const total = Math.max(0, roomTotal - discount);

  const changeCheckIn = (value) => {
    setCheckIn(value);
    if (value && (!checkOut || checkOut <= value)) setCheckOut(addDays(value, 1));
    setRoomId("");
  };

  const validate = () => {
    const next = {};
    if (!guest) {
      if (mode !== "new") next.guest = "Choose a guest or add a new one.";
      else {
        if (fresh.name.trim().length < 2) next.name = "Enter the guest's full name.";
        if (!fresh.phone.trim()) next.phone = "A phone number is required.";
        if (fresh.email.trim() && !EMAIL.test(fresh.email.trim())) next.email = "Enter a valid email address.";
      }
    } else if (guest.isBlocked) next.guest = "This guest is blocked and cannot make reservations.";
    if (!datesOk) next.dates = checkIn < today ? "Check-in cannot be in the past." : "Check-out must be after check-in.";
    if (!room) next.room = "Select an available room.";
    else if (guestCount > roomCapacity(room)) next.headcount = `This room sleeps up to ${roomCapacity(room)}.`;
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (!validate()) {
      toast.error("Please complete the highlighted details.");
      return;
    }
    setSaving(true);
    try {
      let guestId = idOf(guest);
      let savedGuest = guest;
      if (!guestId) {
        const created = await deskApi.createGuest(
          compact({ name: fresh.name.trim(), phone: fresh.phone.trim(), email: fresh.email.trim(), nationality: fresh.nationality.trim() })
        );
        savedGuest = created?.guest;
        guestId = idOf(savedGuest);
        if (!guestId) throw new Error("The guest could not be created.");
        setGuest(savedGuest);
      }

      const made = await deskApi.createReservation(
        compact({
          guest: guestId,
          room: idOf(room),
          checkInDate: checkIn,
          checkOutDate: checkOut,
          numberOfGuests: guestCount,
          bookingSource: source,
          specialRequests: requests.trim(),
          couponCode: livePromo ? livePromo.code : undefined,
        })
      );
      const reservation = made?.reservation;
      let confirmed = false;

      if (confirmNow && idOf(reservation)) {
        try {
          await deskApi.confirmReservation(idOf(reservation));
          confirmed = true;
        } catch (err) {
          toast.error(`Booked, but it could not be confirmed: ${getErrorMessage(err)}`);
        }
      }
      toast.success(confirmed ? "Reservation booked and confirmed." : "Reservation booked.");
      setDone({ reservation, guest: savedGuest, room, confirmed, nights, total });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setDone(null);
    setGuest(null);
    setMode("find");
    setQuery("");
    setFresh(EMPTY_GUEST);
    setCheckIn(today);
    setCheckOut(addDays(today, 1));
    setHeadcount("1");
    setRequests("");
    setRoomId("");
    setErrors({});
    navigate("/reception/new-reservation", { replace: true });
  };

  if (done) {
    const r = done.reservation;
    const arrivesToday = r && String(r.checkInDate ?? "").slice(0, 10) <= today;
    return (
      <Page>
        <section className={styles.success}>
          <span className={styles.successIcon}>
            <CheckCircle2 size={34} strokeWidth={1.4} />
          </span>
          <h1>Reservation booked</h1>
          <p className={styles.number}>{r?.reservationNumber}</p>
          <dl>
            <div><dt>Guest</dt><dd>{done.guest?.name ?? r?.guest?.name}</dd></div>
            <div><dt>Room</dt><dd>Room {done.room?.roomNumber}</dd></div>
            <div><dt>Stay</dt><dd>{showDay(r?.checkInDate)} → {showDay(r?.checkOutDate)}</dd></div>
            <div><dt>Nights</dt><dd>{done.nights}</dd></div>
            <div><dt>Total</dt><dd>{money(done.total)}</dd></div>
            <div><dt>Status</dt><dd>{done.confirmed ? "Confirmed" : "Pending confirmation"}</dd></div>
          </dl>
          <div className={styles.successActions}>
            {done.confirmed && arrivesToday && (
              <Link className={styles.goldLink} to={`/reception/check-in-out?reservation=${idOf(r)}`}>
                Check in now
              </Link>
            )}
            <Link className={styles.ghostLink} to={`/reception/reservations?q=${encodeURIComponent(r?.reservationNumber ?? "")}`}>
              View reservation
            </Link>
            <Btn variant="soft" onClick={reset}>
              New reservation
            </Btn>
          </div>
        </section>
      </Page>
    );
  }

  const results = found.data?.guests ?? [];

  return (
    <Page>
      <PageHeader
        eyebrow="Front desk"
        title="New"
        accent="reservation"
        subtitle="Book a walk-in or phone guest: pick the guest, the dates, and an available room."
      />

      <div className={styles.layout}>
        <div className={styles.main}>
          <section className={styles.card}>
            <header>
              <span className={styles.step}>1</span>
              <div>
                <h2>Guest</h2>
                <p>Find an existing guest or register a new one.</p>
              </div>
            </header>

            {guest ? (
              <div className={styles.picked} data-blocked={guest.isBlocked ? "true" : undefined}>
                <Avatar name={guest.name} size={46} />
                <div>
                  <strong>{guest.name}</strong>
                  <small>{[guest.phone, guest.email].filter(Boolean).join(" · ")}</small>
                </div>
                {guest.isBlocked && <Badge tone="bad">Blocked</Badge>}
                <button type="button" className={styles.clear} onClick={() => setGuest(null)} aria-label="Change guest">
                  <X size={16} />
                </button>
              </div>
            ) : (
              <>
                <div className={styles.toggle} role="tablist">
                  <button type="button" data-active={mode === "find"} onClick={() => setMode("find")}>
                    <Users size={15} /> Existing guest
                  </button>
                  <button type="button" data-active={mode === "new"} onClick={() => setMode("new")}>
                    <UserPlus size={15} /> New guest
                  </button>
                </div>

                {mode === "find" ? (
                  <div className={styles.find}>
                    <Field label="Search by name, phone or email" error={errors.guest}>
                      {(id) => (
                        <Input id={id} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. Ayesha, 0300…, name@mail.com" autoComplete="off" />
                      )}
                    </Field>
                    {term.length >= 2 && (
                      <ul className={styles.results}>
                        {found.loading ? (
                          <li className={styles.hintRow}>Searching…</li>
                        ) : results.length === 0 ? (
                          <li className={styles.hintRow}>
                            No guest found.{" "}
                            <button type="button" onClick={() => { setMode("new"); setFresh((f) => ({ ...f, name: query.trim() })); }}>
                              Add as a new guest
                            </button>
                          </li>
                        ) : (
                          results.map((g) => (
                            <li key={idOf(g)}>
                              <button type="button" onClick={() => { setGuest(g); setErrors((e) => ({ ...e, guest: undefined })); }}>
                                <Avatar name={g.name} size={34} />
                                <span>
                                  <strong>{g.name}</strong>
                                  <small>{[g.phone, g.email].filter(Boolean).join(" · ")}</small>
                                </span>
                                {g.isBlocked && <Badge tone="bad">Blocked</Badge>}
                              </button>
                            </li>
                          ))
                        )}
                      </ul>
                    )}
                  </div>
                ) : (
                  <FormGrid>
                    <Field label="Full name" required error={errors.name}>
                      {(id) => <Input id={id} value={fresh.name} onChange={(e) => setFresh({ ...fresh, name: e.target.value })} placeholder="Guest full name" />}
                    </Field>
                    <Field label="Phone" required error={errors.phone}>
                      {(id) => <Input id={id} type="tel" value={fresh.phone} onChange={(e) => setFresh({ ...fresh, phone: e.target.value })} placeholder="+92 300 1234567" />}
                    </Field>
                    <Field label="Email" hint="Optional. Needed to email the invoice." error={errors.email}>
                      {(id) => <Input id={id} type="email" value={fresh.email} onChange={(e) => setFresh({ ...fresh, email: e.target.value })} placeholder="guest@example.com" />}
                    </Field>
                    <Field label="Nationality">
                      {(id) => <Input id={id} value={fresh.nationality} onChange={(e) => setFresh({ ...fresh, nationality: e.target.value })} placeholder="Pakistani" />}
                    </Field>
                  </FormGrid>
                )}
              </>
            )}
            {guest?.isBlocked && (
              <Notice tone="bad" icon={AlertTriangle}>
                This guest is blocked{guest.blockReason ? `: ${guest.blockReason}` : ""}. Reservations cannot be created for blocked guests.
              </Notice>
            )}
          </section>

          <section className={styles.card}>
            <header>
              <span className={styles.step}>2</span>
              <div>
                <h2>Dates and guests</h2>
                <p>Rooms below update as soon as you change these.</p>
              </div>
            </header>
            <FormGrid>
              <Field label="Check-in" required>
                {(id) => <Input id={id} type="date" min={today} value={checkIn} onChange={(e) => changeCheckIn(e.target.value)} />}
              </Field>
              <Field label="Check-out" required>
                {(id) => <Input id={id} type="date" min={addDays(checkIn || today, 1)} value={checkOut} onChange={(e) => { setCheckOut(e.target.value); setRoomId(""); }} />}
              </Field>
              <Field label="Number of guests" required error={errors.headcount}>
                {(id) => <Input id={id} type="number" min="1" max="20" value={headcount} onChange={(e) => { setHeadcount(e.target.value); setRoomId(""); }} />}
              </Field>
              <Field label="Booking source">
                {(id) => (
                  <Select id={id} value={source} onChange={(e) => setSource(e.target.value)}>
                    {BOOKING_SOURCES.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </Select>
                )}
              </Field>
            </FormGrid>
            {errors.dates && <p className={styles.err}>{errors.dates}</p>}
            {datesOk && <p className={styles.nights}><strong>{nights}</strong> night{nights === 1 ? "" : "s"} · {showDay(checkIn)} → {showDay(checkOut)}</p>}
          </section>

          <section className={styles.card}>
            <header>
              <span className={styles.step}>3</span>
              <div>
                <h2>Choose a room</h2>
                <p>{datesOk ? `${available.length} room(s) free for these dates.` : "Pick valid dates to see free rooms."}</p>
              </div>
            </header>

            {!datesOk ? (
              <Notice tone="warn">Choose a check-in date from today onwards and a later check-out date.</Notice>
            ) : availability.loading ? (
              <Skeleton rows={3} />
            ) : availability.error ? (
              <ErrorState message={availability.error} onRetry={() => availability.refetch()} />
            ) : (
              <>
                {available.length > 0 && <Chips options={types} value={typeFilter} onChange={setTypeFilter} label="Room type" />}
                {available.length === 0 ? (
                  <Notice tone="warn" icon={BedDouble}>
                    No room is free for {guestCount} guest(s) on these dates. Try other dates or a smaller group.
                  </Notice>
                ) : (
                  <div className={styles.rooms}>
                    {shown.map((r) => {
                      const selected = idOf(r) === roomId;
                      const image = fileUrl(r.imageUrl);
                      return (
                        <button key={idOf(r)} type="button" className={styles.room} data-selected={selected} onClick={() => { setRoomId(idOf(r)); setErrors((e) => ({ ...e, room: undefined })); }}>
                          <span className={styles.photo}>
                            {image ? <img src={image} alt="" loading="lazy" /> : <ImageOff size={22} />}
                            {selected && <i><Check size={14} /></i>}
                          </span>
                          <span className={styles.roomBody}>
                            <strong>Room {r.roomNumber}</strong>
                            <small>{roomTypeName(r)} · Floor {r.floor}</small>
                            <span className={styles.meta}>
                              <em><Users size={12} /> {roomCapacity(r)}</em>
                              <b>{money(roomPrice(r))}<small>/night</small></b>
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {errors.room && <p className={styles.err}>{errors.room}</p>}

                {unavailable.length > 0 && (
                  <details className={styles.unavailable}>
                    <summary>{unavailable.length} room(s) not available</summary>
                    <ul>
                      {unavailable.map(({ room: r, reason }) => (
                        <li key={idOf(r)}>
                          <span>Room {r.roomNumber}</span>
                          <Badge tone={reason === "booked" ? "warn" : "bad"}>{reason === "booked" ? "Booked" : titleCase(reason)}</Badge>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </>
            )}
          </section>

          <section className={styles.card}>
            <header>
              <span className={styles.step}>4</span>
              <div>
                <h2>Special requests</h2>
                <p>Anything the team should prepare before arrival.</p>
              </div>
            </header>
            <Field>
              {(id) => <Textarea id={id} value={requests} onChange={(e) => setRequests(e.target.value)} placeholder="Late arrival, extra pillows, quiet floor…" maxLength={500} />}
            </Field>
          </section>
        </div>

        <aside className={styles.summary}>
          <h2>Booking summary</h2>
          <dl>
            <div><dt>Guest</dt><dd>{guest?.name || (mode === "new" && fresh.name.trim()) || "–"}</dd></div>
            <div><dt>Room</dt><dd>{room ? `Room ${room.roomNumber} · ${roomTypeName(room)}` : "–"}</dd></div>
            <div><dt>Dates</dt><dd>{datesOk ? `${showDay(checkIn)} → ${showDay(checkOut)}` : "–"}</dd></div>
            <div><dt>Guests</dt><dd>{guestCount}</dd></div>
            <div><dt>Rate</dt><dd>{room ? `${money(roomPrice(room))} × ${nights} night${nights === 1 ? "" : "s"}` : "–"}</dd></div>
          </dl>
          <PromoField
            subtotal={roomTotal}
            nights={nights}
            guestId={promoGuestId}
            applied={promo}
            onApply={setPromo}
            disabled={!room}
          />
          {discount > 0 && (
            <dl>
              <div><dt>Promo {livePromo.code}</dt><dd>−{money(discount)}</dd></div>
            </dl>
          )}
          <div className={styles.total}>
            <span>{discount > 0 ? "Total after promo" : "Room total"}</span>
            <strong>{room ? money(total) : "–"}</strong>
          </div>
          <small className={styles.taxNote}>Tax and service charges are added when the bill is generated.</small>

          <label className={styles.check}>
            <input type="checkbox" checked={confirmNow} onChange={(e) => setConfirmNow(e.target.checked)} />
            <span>
              Confirm immediately
              <small>Sends the guest a confirmation email and notification.</small>
            </span>
          </label>

          <Btn size="lg" onClick={submit} loading={saving} disabled={Boolean(guest?.isBlocked)} icon={CalendarPlus}>
            {confirmNow ? "Book and confirm" : "Create reservation"}
          </Btn>
        </aside>
      </div>
    </Page>
  );
}
