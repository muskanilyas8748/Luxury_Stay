import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  AlertCircle,
  ArrowRight,
  BedDouble,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Crown,
  ImageOff,
  Layers,
  Minus,
  Moon,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
  X,
} from "lucide-react";

import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import {
  bookRoom,
  getAvailableRooms,
  getBookingPolicy,
  getRoomTypes,
  mediaUrl,
} from "../../api/guestApi";
import { validatePromoCode } from "../../api/couponApi";
import OffersStrip from "../../components/offers/OffersStrip";
import { formatCurrency, formatDate } from "../../utils/formatters";

import styles from "./BookRoom.module.css";

const DAY_MS = 24 * 60 * 60 * 1000;

const DEFAULT_POLICY = {
  minNights: 1,
  maxNights: 60,
  maxAdvanceBookingDays: 365,
  allowSameDayBooking: true,
  freeCancellationHours: 24,
  cancellationFeePercentage: 0,
  allowLateCancellation: true,
  checkInTime: "14:00",
  checkOutTime: "12:00",
  currency: "PKR",
  bookingPolicy: "",
  cancellationPolicy: "",
};

const STEPS = ["Choose dates", "Pick a room", "Confirm booking"];

const idOf = (row) => row?._id ?? row?.id ?? "";

const titleCase = (value) =>
  String(value ?? "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const pad = (number) => String(number).padStart(2, "0");

const toInputDate = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;

const addDays = (inputDate, days) => {
  const [y, m, d] = inputDate.split("-").map(Number);
  return toInputDate(new Date(y, m - 1, d + days));
};

const utcOf = (inputDate) => {
  const [y, m, d] = inputDate.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};

const nightsBetween = (from, to) =>
  from && to ? Math.round((utcOf(to) - utcOf(from)) / DAY_MS) : 0;

const SORTS = {
  price_asc: { label: "Price: low to high", fn: (a, b) => a.pricePerNight - b.pricePerNight },
  price_desc: { label: "Price: high to low", fn: (a, b) => b.pricePerNight - a.pricePerNight },
  capacity: { label: "Largest capacity", fn: (a, b) => b.capacity - a.capacity },
};

const spot = (event) => {
  const el = event.currentTarget;
  const box = el.getBoundingClientRect();
  el.style.setProperty("--mx", `${event.clientX - box.left}px`);
  el.style.setProperty("--my", `${event.clientY - box.top}px`);
};

function Btn({
  variant = "primary",
  loading = false,
  disabled = false,
  leftIcon,
  rightIcon,
  className = "",
  children,
  ...rest
}) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      className={`${styles.btn} ${variant === "secondary" ? styles.btnGhost : styles.btnGold} ${className}`}
    >
      {loading ? <i className={styles.spinner} aria-hidden="true" /> : leftIcon}
      {children}
      {!loading && rightIcon}
    </button>
  );
}

function Flap({ value }) {
  const text = String(value);
  return (
    <span className={styles.flap} aria-label={text}>
      {[...text].map((char, index) => (
        <span key={index} className={styles.flapChar} style={{ "--i": index }} aria-hidden="true">
          {char}
        </span>
      ))}
    </span>
  );
}

function Dialog({ open, onClose, hideHeader, title, subtitle, closeOnOverlay, ariaLabel, footer, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (closeOnOverlay && event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className={styles.dialog} role="dialog" aria-modal="true" aria-label={ariaLabel}>
        {!hideHeader && (
          <header className={styles.dialogHead}>
            <div>
              <h2>{title}</h2>
              {subtitle && <p>{subtitle}</p>}
            </div>
            <button type="button" className={styles.dialogClose} onClick={onClose} aria-label="Close">
              <X size={18} />
            </button>
          </header>
        )}
        <div className={styles.dialogBody}>{children}</div>
        {footer && <footer className={styles.dialogFoot}>{footer}</footer>}
      </div>
    </div>,
    document.body
  );
}

function RoomPhoto({ src, alt }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span className={styles.photoFallback} aria-hidden="true">
        <ImageOff size={26} strokeWidth={1.3} />
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={styles.photoImg}
      onError={() => setFailed(true)}
    />
  );
}

function Stepper({ label, value, min, max, onChange, icon: Icon }) {
  return (
    <div className={styles.stepper} role="group" aria-label={label}>
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label={`Decrease ${label}`}
      >
        <Minus size={15} />
      </button>
      <span>
        {Icon && <Icon size={15} />}
        <strong key={value}>{value}</strong>
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label={`Increase ${label}`}
      >
        <Plus size={15} />
      </button>
    </div>
  );
}

export default function BookRoom() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, updateUser } = useAuth();

  const policyState = useFetch(getBookingPolicy, []);
  const typesState = useFetch(getRoomTypes, []);

  const policy = { ...DEFAULT_POLICY, ...(policyState.data?.policy ?? {}) };
  const currency = policy.currency || "PKR";
  const roomTypes = typesState.data?.roomTypes ?? [];

  const todayInput = toInputDate(new Date());
  const minCheckIn = policy.allowSameDayBooking ? todayInput : addDays(todayInput, 1);
  const maxCheckIn = addDays(todayInput, Number(policy.maxAdvanceBookingDays) || 365);

  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState(2);
  const [formError, setFormError] = useState("");
  const [query, setQuery] = useState(null);

  const [typeFilter, setTypeFilter] = useState("all");
  const [sort, setSort] = useState("price_asc");
  const [policyOpen, setPolicyOpen] = useState(false);

  const [selected, setSelected] = useState(null);
  const [specialRequests, setSpecialRequests] = useState("");
  const [phone, setPhone] = useState("");
  // A code picked on the Offers page arrives through the router state.
  const [promoInput, setPromoInput] = useState(() =>
    String(location.state?.promoCode || "").toUpperCase()
  );
  const [promo, setPromo] = useState(null);
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoMessage, setPromoMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [bookError, setBookError] = useState("");
  const [booked, setBooked] = useState(null);

  const nights = nightsBetween(checkIn, checkOut);

  const results = useFetch(
    () =>
      getAvailableRooms({
        checkInDate: query.checkIn,
        checkOutDate: query.checkOut,
        guests: query.guests,
      }),
    [query],
    { immediate: Boolean(query) }
  );

  const rooms = useMemo(() => results.data?.rooms ?? [], [results.data]);
  const searchedNights = results.data?.nights ?? nightsBetween(query?.checkIn, query?.checkOut);

  const availableTypes = useMemo(() => {
    const map = new Map();
    rooms.forEach((room) => {
      const type = room.roomType;
      if (!type) return;
      const key = idOf(type);
      const entry = map.get(key) ?? { id: key, name: type.name, count: 0 };
      entry.count += 1;
      map.set(key, entry);
    });
    return [...map.values()];
  }, [rooms]);

  const visibleRooms = useMemo(() => {
    const filtered =
      typeFilter === "all"
        ? rooms
        : rooms.filter((room) => idOf(room.roomType) === typeFilter);
    return [...filtered].sort(SORTS[sort].fn);
  }, [rooms, typeFilter, sort]);

  const validate = () => {
    if (!checkIn || !checkOut) return "Please choose your check-in and check-out dates.";
    if (checkIn < minCheckIn)
      return policy.allowSameDayBooking
        ? "Check-in date cannot be in the past."
        : "Same-day bookings are not allowed. Please choose a later check-in date.";
    if (checkIn > maxCheckIn)
      return `Bookings can only be made up to ${policy.maxAdvanceBookingDays} days in advance.`;
    if (nights < 1) return "Check-out date must be after check-in date.";
    if (nights < policy.minNights) return `Minimum stay is ${policy.minNights} night(s).`;
    if (nights > policy.maxNights)
      return `You can book a maximum of ${policy.maxNights} nights at a time.`;
    return "";
  };

  const handleCheckIn = (value) => {
    setCheckIn(value);
    setFormError("");
    if (value && (!checkOut || checkOut <= value)) {
      setCheckOut(addDays(value, Math.max(1, Number(policy.minNights) || 1)));
    }
  };

  const handleSearch = (event) => {
    event.preventDefault();
    const problem = validate();
    setFormError(problem);
    if (problem) return;

    setTypeFilter("all");
    setQuery({ checkIn, checkOut, guests });
    requestAnimationFrame(() =>
      document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" })
    );
  };

  const openBooking = (room) => {
    setSelected(room);
    setSpecialRequests("");
    setPhone("");
    setBookError("");
    setBooked(null);
  };

  const closeBooking = () => {
    if (submitting) return;
    setSelected(null);
    setBooked(null);
    setBookError("");
  };

  const needsPhone = !String(user?.phone ?? "").trim();

  const submitBooking = async () => {
    if (!selected || submitting) return;

    if (needsPhone && phone.trim().length < 6) {
      setBookError("Please add a phone number so the hotel can reach you about your booking.");
      return;
    }

    setSubmitting(true);
    setBookError("");

    try {
      const payload = {
        room: idOf(selected),
        checkInDate: query.checkIn,
        checkOutDate: query.checkOut,
        numberOfGuests: query.guests,
      };
      if (specialRequests.trim()) payload.specialRequests = specialRequests.trim();
      if (needsPhone) payload.phone = phone.trim();
      if (promoActive) payload.couponCode = promo.code;

      const response = await bookRoom(payload);

      if (needsPhone) updateUser?.({ phone: phone.trim() });

      setBooked({
        reservation: response.reservation,
        message: response.message,
        emailSent: Boolean(response.emailSent),
      });
      toast.success(response.message || "Your booking has been placed.");
      results.refetch();
    } catch (err) {
      const message = getErrorMessage(err);
      setBookError(message);
      if (err?.response?.status === 409) results.refetch();
    } finally {
      setSubmitting(false);
    }
  };

  const selectedNights = searchedNights || 1;
  const selectedTotal = selected ? selected.pricePerNight * selectedNights : 0;

  // The promo only counts while the room/dates it was checked for are unchanged.
  const promoActive = Boolean(promo?.valid) && promo.forTotal === selectedTotal;
  const promoDiscount = promoActive ? promo.discount : 0;
  const payableTotal = Math.max(0, selectedTotal - promoDiscount);

  const applyPromo = async () => {
    const code = promoInput.trim();
    if (!code) return;

    setPromoLoading(true);
    setPromoMessage("");

    try {
      const response = await validatePromoCode({
        code,
        subtotal: selectedTotal,
        nights: selectedNights,
      });

      if (response.valid) {
        setPromo({ valid: true, code: response.code, discount: response.discount, forTotal: selectedTotal });
        setPromoMessage(response.message || "Promo code applied.");
      } else {
        setPromo(null);
        setPromoMessage(response.message || "This promo code is not valid.");
      }
    } catch (err) {
      setPromo(null);
      setPromoMessage(getErrorMessage(err));
    } finally {
      setPromoLoading(false);
    }
  };

  const selectOfferCode = (code) => {
    setPromo(null);
    setPromoInput(code);
    setPromoMessage("");
    toast.success(`Code ${code} selected. Pick a room and tap Apply.`);
  };

  const removePromo = () => {
    setPromo(null);
    setPromoInput("");
    setPromoMessage("");
  };
  const hasSearched = Boolean(query);
  const money = (value) => formatCurrency(value, currency);

  const step = booked ? 4 : selected ? 3 : hasSearched ? 2 : 1;

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <span className={styles.heroGrid} aria-hidden="true" />
        <span className={styles.heroGlow} aria-hidden="true" />
        <span className={styles.heroAurora} aria-hidden="true" />
        <span className={styles.heroLine} aria-hidden="true" />
        <span className={styles.heroOrnament} aria-hidden="true" />
        <span className={styles.heroDust} aria-hidden="true" />

        <div className={styles.heroBar}>
          <span>
            <i className={styles.barMark} aria-hidden="true" /> Guest portal
          </span>
          <span>Reservations</span>
        </div>

        <div className={styles.heroInner}>
          <div className={styles.heroHead}>
            <p className={styles.eyebrow}>
              <Sparkles size={15} /> Reserve your stay
            </p>
            <h1>
              Find the <em>perfect suite</em>
            </h1>
            <p className={styles.heroText}>
              Choose your dates and we will show you only the rooms that are genuinely free
              for your entire stay.
            </p>
          </div>

          <ul className={styles.perks}>
            <li>
              <span>
                <ShieldCheck size={18} />
              </span>
              <div>
                <strong>Free cancellation</strong>
                <small>Up to {policy.freeCancellationHours}h before arrival</small>
              </div>
            </li>
            <li>
              <span>
                <Clock3 size={18} />
              </span>
              <div>
                <strong>Easy arrival</strong>
                <small>Check-in from {policy.checkInTime}</small>
              </div>
            </li>
            <li>
              <span>
                <CheckCircle2 size={18} />
              </span>
              <div>
                <strong>Pay at the hotel</strong>
                <small>No payment taken online</small>
              </div>
            </li>
          </ul>
        </div>

        <div className={styles.heroFoot} aria-hidden="true">
          <span />
          <i />
          <span />
        </div>
      </section>

      <div className={styles.offersSlot}>
        <OffersStrip onUse={selectOfferCode} activeCode={promoInput} id="offers" />
      </div>

      <section className={styles.bookingArea} aria-labelledby="booking-title">
        <header className={styles.bookingHead}>
          <div className={styles.bookingTitle}>
            <p className={styles.bookingEyebrow}>
              <CalendarDays size={15} /> Availability
            </p>
            <h2 id="booking-title">Check availability</h2>
            <p>Select your dates and group size to discover which rooms are open for your stay.</p>
          </div>

          <ol className={styles.steps} aria-label="Booking progress">
            {STEPS.map((label, index) => {
              const number = index + 1;
              const state = number < step ? "done" : number === step ? "active" : "todo";
              return (
                <li key={label} data-state={state} style={{ "--i": index }}>
                  <b>{state === "done" ? <Check size={14} /> : number}</b>
                  <span>{label}</span>
                </li>
              );
            })}
          </ol>
        </header>

        <div className={styles.booker}>
          <span className={styles.bookerLine} aria-hidden="true" />

          <form className={styles.form} onSubmit={handleSearch} noValidate>
            <div className={styles.ledger}>
              <label className={styles.cell} onMouseMove={spot} style={{ "--i": 0 }}>
                <span className={styles.fieldLabel}>
                  <CalendarDays size={15} /> Check-in
                </span>
                <input
                  type="date"
                  value={checkIn}
                  min={minCheckIn}
                  max={maxCheckIn}
                  onChange={(e) => handleCheckIn(e.target.value)}
                  required
                />
              </label>

              <label className={styles.cell} onMouseMove={spot} style={{ "--i": 1 }}>
                <span className={styles.fieldLabel}>
                  <CalendarDays size={15} /> Check-out
                </span>
                <input
                  type="date"
                  value={checkOut}
                  min={checkIn ? addDays(checkIn, 1) : minCheckIn}
                  onChange={(e) => {
                    setCheckOut(e.target.value);
                    setFormError("");
                  }}
                  required
                />
              </label>

              <div
                className={`${styles.cell} ${styles.nightsCell}`}
                onMouseMove={spot}
                aria-live="polite"
                style={{ "--i": 2 }}
              >
                <span className={styles.fieldLabel}>
                  <Moon size={15} /> Nights
                </span>
                <Flap key={nights} value={nights > 0 ? pad(nights) : "--"} />
              </div>

              <div className={`${styles.cell} ${styles.guestCell}`} onMouseMove={spot} style={{ "--i": 3 }}>
                <span className={styles.fieldLabel}>
                  <Users size={15} /> Guests
                </span>
                <Stepper label="guests" value={guests} min={1} max={12} onChange={setGuests} />
                <span className={styles.pips} aria-hidden="true">
                  {Array.from({ length: guests }, (_, index) => (
                    <i key={index} style={{ "--i": index }} />
                  ))}
                </span>
              </div>
            </div>

            <div className={styles.bookerBar}>
              <p className={styles.bookerNote}>
                <ShieldCheck size={16} />
                <span>
                  Only rooms that are free for your <strong>whole stay</strong> are shown.
                </span>
              </p>

              <Btn
                type="submit"
                className={styles.searchBtn}
                leftIcon={<Search size={16} />}
                loading={results.loading && hasSearched}
              >
                Check availability
              </Btn>
            </div>
          </form>

          {formError && (
            <p className={styles.formError} role="alert">
              <AlertCircle size={16} /> {formError}
            </p>
          )}
        </div>

        <ul className={styles.facts}>
          <li>
            <Clock3 size={17} />
            <span>
              Check-in from <strong>{policy.checkInTime}</strong>
            </span>
          </li>
          <li>
            <Clock3 size={17} />
            <span>
              Check-out by <strong>{policy.checkOutTime}</strong>
            </span>
          </li>
          <li>
            <Moon size={17} />
            <span>
              <strong>
                {policy.minNights}–{policy.maxNights}
              </strong>{" "}
              nights per booking
            </span>
          </li>
          <li>
            <ShieldCheck size={17} />
            <span>
              Free cancellation up to <strong>{policy.freeCancellationHours}h</strong> before arrival
            </span>
          </li>
        </ul>

        {(policy.bookingPolicy || policy.cancellationPolicy) && (
          <div className={styles.policyWrap}>
            <button
              type="button"
              className={styles.policyToggle}
              aria-expanded={policyOpen}
              onClick={() => setPolicyOpen((open) => !open)}
            >
              Hotel policies
              <ChevronDown size={15} data-open={policyOpen} />
            </button>
            {policyOpen && (
              <div className={styles.policyBody}>
                {policy.bookingPolicy && (
                  <div>
                    <h3>Booking policy</h3>
                    <p>{policy.bookingPolicy}</p>
                  </div>
                )}
                {policy.cancellationPolicy && (
                  <div>
                    <h3>Cancellation policy</h3>
                    <p>{policy.cancellationPolicy}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {!hasSearched && (
        <section className={styles.collections} aria-labelledby="types-title">
          <div className={styles.sectionHead}>
            <h2 id="types-title">Our room collections</h2>
            <p>Pick your dates above to see which of these are open for you.</p>
          </div>

          {typesState.loading && (
            <div className={styles.typeGrid}>
              {[0, 1, 2].map((n) => (
                <div key={n} className={`${styles.skel} ${styles.skelType}`} />
              ))}
            </div>
          )}

          {!typesState.loading && roomTypes.length === 0 && (
            <div className={styles.empty}>
              <Layers size={30} strokeWidth={1.2} />
              <h3>Select your dates to begin</h3>
              <p>Available rooms will appear here as soon as you search.</p>
            </div>
          )}

          <div className={styles.typeGrid}>
            {roomTypes.map((type, index) => (
              <article
                key={idOf(type)}
                className={styles.typeCard}
                style={{ "--delay": `${index * 90}ms` }}
                onMouseMove={spot}
              >
                <RoomPhoto src={mediaUrl(type.image)} alt={type.name} />
                <span className={styles.typeShade} aria-hidden="true" />
                <span className={styles.cardNo} aria-hidden="true">
                  {pad(index + 1)}
                </span>

                <div className={styles.typeBody}>
                  <span className={styles.typePrice}>
                    From <strong>{money(type.basePrice)}</strong>
                    <small>/ night</small>
                  </span>
                  <h3>{type.name}</h3>
                  <div className={styles.typeMore}>
                    <p>{type.description || "A beautifully appointed suite for a restful stay."}</p>
                    <div className={styles.metaRow}>
                      <span>
                        <Users size={14} /> Up to {type.capacity}
                      </span>
                      <span>
                        <BedDouble size={14} /> {titleCase(type.bedType)} bed
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {hasSearched && (
        <section id="results" className={styles.results} aria-live="polite">
          <div className={styles.resultsBar}>
            <div>
              <h2>
                {results.loading
                  ? "Searching rooms…"
                  : `${visibleRooms.length} room${visibleRooms.length === 1 ? "" : "s"} available`}
              </h2>
              <p>
                {formatDate(query.checkIn)} → {formatDate(query.checkOut)} · {searchedNights}{" "}
                night{searchedNights === 1 ? "" : "s"} · {query.guests} guest
                {query.guests === 1 ? "" : "s"}
              </p>
            </div>

            <label className={styles.sort}>
              <span>Sort by</span>
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                {Object.entries(SORTS).map(([key, item]) => (
                  <option key={key} value={key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {availableTypes.length > 1 && (
            <div className={styles.chips} role="tablist" aria-label="Room category">
              <button
                type="button"
                role="tab"
                aria-selected={typeFilter === "all"}
                className={typeFilter === "all" ? styles.chipActive : styles.chip}
                onClick={() => setTypeFilter("all")}
              >
                All <span>{rooms.length}</span>
              </button>
              {availableTypes.map((type) => (
                <button
                  key={type.id}
                  type="button"
                  role="tab"
                  aria-selected={typeFilter === type.id}
                  className={typeFilter === type.id ? styles.chipActive : styles.chip}
                  onClick={() => setTypeFilter(type.id)}
                >
                  {type.name} <span>{type.count}</span>
                </button>
              ))}
            </div>
          )}

          {results.loading && (
            <div className={styles.roomList}>
              {[0, 1, 2].map((n) => (
                <div key={n} className={`${styles.skel} ${styles.skelRoom}`} />
              ))}
            </div>
          )}

          {!results.loading && results.error && (
            <div className={styles.empty} role="alert">
              <AlertCircle size={30} strokeWidth={1.2} />
              <h3>We could not check availability</h3>
              <p>{results.error}</p>
              <Btn variant="secondary" leftIcon={<RefreshCw size={15} />} onClick={() => results.refetch()}>
                Try again
              </Btn>
            </div>
          )}

          {!results.loading && !results.error && visibleRooms.length === 0 && (
            <div className={styles.empty}>
              <BedDouble size={30} strokeWidth={1.2} />
              <h3>No rooms available</h3>
              <p>
                {rooms.length > 0
                  ? "No rooms match this category. Try another one."
                  : "Everything is taken for these dates or this group size. Try different dates or fewer guests."}
              </p>
              {rooms.length > 0 && (
                <Btn variant="secondary" onClick={() => setTypeFilter("all")}>
                  Show all categories
                </Btn>
              )}
            </div>
          )}

          {!results.loading && visibleRooms.length > 0 && (
            <div className={styles.roomList}>
              {visibleRooms.map((room, index) => {
                const amenities = Array.isArray(room.amenities) ? room.amenities : [];
                return (
                  <article
                    key={idOf(room)}
                    className={styles.roomCard}
                    style={{ "--delay": `${Math.min(index, 8) * 70}ms` }}
                    onMouseMove={spot}
                  >
                    <div className={styles.roomMedia}>
                      <RoomPhoto
                        src={mediaUrl(room.imageUrl)}
                        alt={`Room ${room.roomNumber}`}
                      />
                      <span className={styles.roomShade} aria-hidden="true" />
                    </div>

                    <div className={styles.roomBody}>
                      <span className={styles.cardNo} aria-hidden="true">
                        {pad(index + 1)}
                      </span>

                      <span className={styles.roomBadge}>
                        <Crown size={13} /> {room.roomType?.name ?? "Suite"}
                      </span>

                      <h3 className={styles.roomTitle}>
                        <small>Room</small>
                        {room.roomNumber}
                      </h3>

                      <div className={styles.metaRow}>
                        <span>
                          <Users size={14} /> {room.capacity} guest{room.capacity > 1 ? "s" : ""}
                        </span>
                        <span>
                          <BedDouble size={14} /> {titleCase(room.roomType?.bedType)}
                        </span>
                        <span>Floor {room.floor}</span>
                      </div>

                      {room.description && <p className={styles.roomDesc}>{room.description}</p>}

                      {amenities.length > 0 && (
                        <ul className={styles.amenities}>
                          {amenities.slice(0, 4).map((item) => (
                            <li key={item}>
                              <Check size={12} /> {item}
                            </li>
                          ))}
                          {amenities.length > 4 && <li>+{amenities.length - 4} more</li>}
                        </ul>
                      )}
                    </div>

                    <div className={styles.roomSide}>
                      <div className={styles.price}>
                        <small>per night</small>
                        <strong>{money(room.pricePerNight)}</strong>
                        <em>
                          {money(room.pricePerNight * searchedNights)} for {searchedNights} night
                          {searchedNights === 1 ? "" : "s"}
                        </em>
                      </div>
                      <Btn rightIcon={<ArrowRight size={15} />} onClick={() => openBooking(room)}>
                        Reserve
                      </Btn>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      <Dialog
        open={Boolean(selected)}
        onClose={closeBooking}
        hideHeader={Boolean(booked)}
        title="Confirm your reservation"
        subtitle={selected ? `Room ${selected.roomNumber} · ${selected.roomType?.name ?? ""}` : ""}
        closeOnOverlay={!submitting}
        ariaLabel="Reservation"
        footer={
          booked ? (
            <>
              <Btn variant="secondary" onClick={closeBooking}>
                Book another room
              </Btn>
              <Btn rightIcon={<ArrowRight size={15} />} onClick={() => navigate("/guest/bookings")}>
                View my bookings
              </Btn>
            </>
          ) : (
            <>
              <Btn variant="secondary" onClick={closeBooking} disabled={submitting}>
                Cancel
              </Btn>
              <Btn leftIcon={<CheckCircle2 size={16} />} loading={submitting} onClick={submitBooking}>
                Confirm booking
              </Btn>
            </>
          )
        }
      >
        {selected && booked && (
          <div className={styles.done}>
            <span className={styles.confetti} aria-hidden="true">
              {Array.from({ length: 14 }, (_, index) => (
                <i key={index} style={{ "--i": index }} />
              ))}
            </span>
            <span className={styles.doneOrb}>
              <CheckCircle2 size={34} strokeWidth={1.4} />
            </span>
            <h2>
              {booked.reservation?.status === "confirmed" ? "Booking confirmed" : "Request received"}
            </h2>
            <p>{booked.message}</p>

            <dl className={styles.doneGrid}>
              <div>
                <dt>Reservation</dt>
                <dd>{booked.reservation?.reservationNumber}</dd>
              </div>
              <div>
                <dt>Room</dt>
                <dd>{selected.roomNumber}</dd>
              </div>
              <div>
                <dt>Dates</dt>
                <dd>
                  {formatDate(booked.reservation?.checkInDate)} →{" "}
                  {formatDate(booked.reservation?.checkOutDate)}
                </dd>
              </div>
              <div>
                <dt>Total</dt>
                <dd>{money(booked.reservation?.totalAmount)}</dd>
              </div>
            </dl>

            <p className={styles.doneNote}>
              {booked.emailSent
                ? `A confirmation email is on its way to ${user?.email}.`
                : "You can find all the details under My Bookings."}
            </p>
          </div>
        )}

        {selected && !booked && (
          <div className={styles.confirm}>
            <div className={styles.confirmMedia}>
              <RoomPhoto src={mediaUrl(selected.imageUrl)} alt={`Room ${selected.roomNumber}`} />
              <span className={styles.roomShade} aria-hidden="true" />
            </div>

            <div className={styles.confirmBody}>
              <dl className={styles.summary}>
                <div>
                  <dt>Check-in</dt>
                  <dd>
                    {formatDate(query.checkIn)} <small>from {policy.checkInTime}</small>
                  </dd>
                </div>
                <div>
                  <dt>Check-out</dt>
                  <dd>
                    {formatDate(query.checkOut)} <small>by {policy.checkOutTime}</small>
                  </dd>
                </div>
                <div>
                  <dt>Guests</dt>
                  <dd>{query.guests}</dd>
                </div>
                <div>
                  <dt>Nights</dt>
                  <dd>{selectedNights}</dd>
                </div>
              </dl>

              <div className={styles.bill}>
                <div>
                  <span>
                    {money(selected.pricePerNight)} × {selectedNights} night
                    {selectedNights === 1 ? "" : "s"}
                  </span>
                  <span>{money(selectedTotal)}</span>
                </div>
                {promoActive && (
                  <div style={{ color: "var(--success)" }}>
                    <span>Promo {promo.code}</span>
                    <span>- {money(promoDiscount)}</span>
                  </div>
                )}
                <div className={styles.billTotal}>
                  <span>Room total</span>
                  <strong>{money(payableTotal)}</strong>
                </div>
                <small>Taxes and service charges, if any, are added to your invoice.</small>
              </div>

              {needsPhone && (
                <label className={styles.formField}>
                  <span>
                    <Phone size={14} /> Phone number
                  </span>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+92 300 1234567"
                    autoComplete="tel"
                    maxLength={30}
                  />
                  <small>The hotel needs a number to contact you about this booking.</small>
                </label>
              )}

              <div style={{ display: "grid", gap: 6, marginBottom: 14 }}>
                <span
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 12,
                    letterSpacing: "0.1em",
                    textTransform: "uppercase",
                    color: "var(--text-secondary)",
                  }}
                >
                  <Ticket size={14} /> Promo code (optional)
                </span>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    placeholder="ENTER CODE"
                    maxLength={20}
                    disabled={promoActive}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: "10px 12px",
                      background: "var(--bg-sunken)",
                      border: "1px solid var(--border-default)",
                      color: "var(--text-primary)",
                      borderRadius: 0,
                      letterSpacing: "0.14em",
                    }}
                  />
                  <button
                    type="button"
                    onClick={promoActive ? removePromo : applyPromo}
                    disabled={promoLoading || (!promoActive && !promoInput.trim())}
                    style={{
                      padding: "0 16px",
                      background: promoActive ? "transparent" : "var(--gradient-gold)",
                      color: promoActive ? "var(--text-secondary)" : "var(--text-on-gold)",
                      border: "1px solid var(--border-gold)",
                      borderRadius: 0,
                      cursor: "pointer",
                      textTransform: "uppercase",
                      fontSize: 12,
                      letterSpacing: "0.08em",
                    }}
                  >
                    {promoLoading ? "..." : promoActive ? "Remove" : "Apply"}
                  </button>
                </div>
                {promoMessage && (
                  <small style={{ color: promoActive ? "var(--success)" : "var(--danger)" }}>{promoMessage}</small>
                )}
              </div>

              <label className={styles.formField}>
                <span>Special requests (optional)</span>
                <textarea
                  rows={3}
                  value={specialRequests}
                  maxLength={500}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder="Late arrival, extra pillows, quiet floor…"
                />
                <small>{specialRequests.length}/500</small>
              </label>

              <p className={styles.payNote}>
                <ShieldCheck size={16} />
                No payment is taken online. You settle your invoice at the front desk, and can
                cancel free of charge up to {policy.freeCancellationHours} hours before arrival.
              </p>

              {bookError && (
                <p className={styles.formError} role="alert">
                  <AlertCircle size={16} /> {bookError}
                </p>
              )}
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}