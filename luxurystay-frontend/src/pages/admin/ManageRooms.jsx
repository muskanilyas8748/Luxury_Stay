import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  BedDouble,
  CircleDot,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";

import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import {
  ROOM_STATUSES,
  buildRoomForm,
  roomTypesApi,
  roomsApi,
} from "../../api/adminPanelApi";
import { idOf, money, titleCase, toNames } from "../../components/admin/adminUtils";
import { fileUrl } from "../../utils/fileUrl";
import { errorText, useListQuery } from "./adminHelpers";
import styles from "./ManageRooms.module.css";

const PAGE_SIZE = 10;

const STATUS_OPTIONS = ROOM_STATUSES.map((value) => ({
  value,
  label: titleCase(value),
}));

const STATUS_TONE = {
  available: "ok",
  occupied: "gold",
  reserved: "info",
  cleaning: "warn",
  maintenance: "bad",
  inactive: "muted",
};

const DELETE_BLOCKED = ["reserved", "occupied"];

const typeIdOf = (room) => {
  const raw = room?.roomType;
  return raw && typeof raw === "object" ? idOf(raw) : (raw ?? "");
};

/* =========================================================
   SMALL UI COMPONENTS
========================================================= */

function Spinner() {
  return <span className={styles.spinner} aria-hidden="true" />;
}

function Badge({ tone = "muted", children }) {
  return (
    <span className={styles.badge} data-tone={tone}>
      {children}
    </span>
  );
}

function FormBanner({ children }) {
  if (!children) return null;

  return (
    <div className={styles.banner} role="alert">
      <AlertTriangle size={16} />
      <span>{children}</span>
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div className={styles.state} data-kind="error" role="alert">
      <span className={styles.stateIcon}>
        <AlertTriangle size={23} strokeWidth={1.5} />
      </span>

      <h3>Something went wrong</h3>
      <p>{message}</p>

      {onRetry && (
        <button
          type="button"
          className={styles.btnGhost}
          onClick={onRetry}
        >
          <RefreshCw size={15} />
          Try again
        </button>
      )}
    </div>
  );
}

function EmptyState({ title, text, action }) {
  return (
    <div className={styles.state}>
      <span className={styles.stateIcon}>
        <BedDouble size={25} strokeWidth={1.4} />
      </span>

      <span className={styles.stateEyebrow}>ROOM INVENTORY</span>

      <h3>{title}</h3>
      <p>{text}</p>

      {action}
    </div>
  );
}

function TableSkeleton({ rows = 6 }) {
  return (
    <div className={styles.grid} aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className={styles.skeleton}
          style={{ "--i": i }}
        >
          <span />
          <i />
          <i />
        </div>
      ))}
    </div>
  );
}

function Thumb({ src, alt }) {
  const url = fileUrl(src);
  const [failedUrl, setFailedUrl] = useState("");

  if (!url || failedUrl === url) {
    return (
      <span className={styles.noPhoto} role="img" aria-label={alt}>
        <BedDouble size={38} strokeWidth={1.2} />
        <small>PHOTO UNAVAILABLE</small>
      </span>
    );
  }

  return (
    <img
      src={url}
      alt={alt}
      loading="lazy"
      onError={() => setFailedUrl(url)}
    />
  );
}

function SearchBox({ value, onChange, placeholder }) {
  return (
    <label className={styles.search}>
      <Search size={17} />

      <input
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        aria-label={placeholder}
      />

      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
        >
          <X size={15} />
        </button>
      )}
    </label>
  );
}

function FilterSelect({ label, value, onChange, options }) {
  return (
    <label className={styles.filterSelect}>
      <span>{label}</span>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Chips({ label, value, onChange, options }) {
  return (
    <div className={styles.chips} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          data-on={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function PagerBar({ page, pages, total, limit, onPage }) {
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  const end = Math.min(pages, start + 4);
  const numbers = [];

  for (let n = start; n <= end; n += 1) {
    numbers.push(n);
  }

  return (
    <nav className={styles.pager} aria-label="Pagination">
      <span className={styles.pagerInfo}>
        Showing <b>{from}–{to}</b> of <b>{total}</b> rooms
      </span>

      {pages > 1 && (
        <div className={styles.pagerButtons}>
          <button
            type="button"
            onClick={() => onPage(page - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft size={16} />
          </button>

          {numbers.map((n) => (
            <button
              key={n}
              type="button"
              data-on={n === page}
              aria-current={n === page ? "page" : undefined}
              onClick={() => onPage(n)}
            >
              {n}
            </button>
          ))}

          <button
            type="button"
            onClick={() => onPage(page + 1)}
            disabled={page >= pages}
            aria-label="Next page"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </nav>
  );
}

/* =========================================================
   FORM FIELD
========================================================= */

function Field({ field, value, onChange, error }) {
  const {
    name,
    label,
    type = "text",
    required,
    hint,
    options = [],
    emptyLabel,
    disabled,
    placeholder,
    span,
    min,
    step,
    rows,
    switchLabel,
  } = field;

  const id = `room-field-${name}`;

  return (
    <div
      className={styles.field}
      data-span={span}
      data-invalid={Boolean(error)}
    >
      {type === "switch" ? (
        <>
          <span className={styles.fieldLabel}>{label}</span>

          <label className={styles.switch} data-disabled={Boolean(disabled)}>
            <input
              type="checkbox"
              role="switch"
              checked={Boolean(value)}
              disabled={disabled}
              onChange={(event) => onChange(event.target.checked)}
            />

            <i aria-hidden="true" />
            <span>{switchLabel}</span>
          </label>
        </>
      ) : (
        <>
          <label className={styles.fieldLabel} htmlFor={id}>
            {label}
            {required && <b aria-hidden="true"> *</b>}
          </label>

          {type === "select" ? (
            <select
              id={id}
              value={value}
              disabled={disabled}
              aria-invalid={Boolean(error)}
              onChange={(event) => onChange(event.target.value)}
            >
              {emptyLabel && (
                <option value="">{emptyLabel}</option>
              )}

              {options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : type === "textarea" ? (
            <textarea
              id={id}
              name={name}
              rows={rows ?? 3}
              value={value}
              disabled={disabled}
              placeholder={placeholder}
              onChange={(event) => onChange(event.target.value)}
            />
          ) : (
            <input
              id={id}
              name={name}
              type={type}
              value={value}
              min={min}
              step={step}
              disabled={disabled}
              placeholder={placeholder}
              aria-invalid={Boolean(error)}
              onChange={(event) => onChange(event.target.value)}
            />
          )}
        </>
      )}

      {error ? (
        <small className={styles.fieldError} role="alert">
          {error}
        </small>
      ) : hint ? (
        <small className={styles.fieldHint}>{hint}</small>
      ) : null}
    </div>
  );
}

/* =========================================================
   IMAGE PICKER
========================================================= */

function ImageField({
  label,
  required,
  file,
  onChange,
  currentUrl,
  error,
}) {
  const inputRef = useRef(null);
  const previewRef = useRef("");
  const [preview, setPreview] = useState("");

  useEffect(
    () => () => {
      if (previewRef.current) {
        URL.revokeObjectURL(previewRef.current);
      }
    },
    [],
  );

  const shown = (file && preview) || fileUrl(currentUrl) || "";

  const pick = (event) => {
    const chosen = event.target.files?.[0];

    if (chosen && chosen.type.startsWith("image/")) {
      const url = URL.createObjectURL(chosen);

      if (previewRef.current) {
        URL.revokeObjectURL(previewRef.current);
      }

      previewRef.current = url;
      setPreview(url);
      onChange(chosen);
    }

    event.target.value = "";
  };

  return (
    <div
      className={styles.field}
      data-span="full"
      data-invalid={Boolean(error)}
    >
      <span className={styles.fieldLabel}>
        {label}
        {required && <b aria-hidden="true"> *</b>}
      </span>

      <button
        type="button"
        className={styles.drop}
        onClick={() => inputRef.current?.click()}
      >
        {shown ? (
          <img src={shown} alt="Room preview" />
        ) : (
          <span className={styles.dropEmpty}>
            <ImagePlus size={27} strokeWidth={1.3} />
            <strong>Choose a room photo</strong>
            <small>Click to browse your images</small>
          </span>
        )}

        {shown && <em>Change photo</em>}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={pick}
      />

      {error ? (
        <small className={styles.fieldError} role="alert">
          {error}
        </small>
      ) : file ? (
        <small className={styles.fieldHint}>{file.name}</small>
      ) : null}
    </div>
  );
}

/* =========================================================
   MODAL
========================================================= */

function Modal({
  open,
  size = "md",
  title,
  subtitle,
  onClose,
  footer,
  children,
}) {
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return undefined;

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (event) => {
      if (event.key === "Escape") {
        closeRef.current?.();
      }
    };

    document.addEventListener("keydown", onKey);
    dialogRef.current?.focus();

    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          closeRef.current?.();
        }
      }}
    >
      <div
        ref={dialogRef}
        className={styles.dialog}
        data-size={size}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <header className={styles.dialogHead}>
          <div>
            <span className={styles.dialogEyebrow}>
              LUXURYSTAY · ROOM MANAGEMENT
            </span>

            <h2>{title}</h2>

            {subtitle && <p>{subtitle}</p>}
          </div>

          <button
            type="button"
            onClick={() => closeRef.current?.()}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </header>

        <div className={styles.dialogBody}>
          {children}
        </div>

        {footer && (
          <footer className={styles.dialogFoot}>
            {footer}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  );
}

function ConfirmDialog({
  open,
  title,
  text,
  confirmLabel = "Delete room",
  busy,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal
      open={open}
      size="sm"
      title={title}
      onClose={() => !busy && onCancel()}
      footer={
        <>
          <button
            type="button"
            className={styles.btnGhost}
            onClick={onCancel}
            disabled={busy}
          >
            Cancel
          </button>

          <button
            type="button"
            className={styles.btnDanger}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? <Spinner /> : <Trash2 size={15} />}
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className={styles.confirmIcon}>
        <Trash2 size={25} />
      </div>

      <p className={styles.confirmText}>{text}</p>
    </Modal>
  );
}

/* =========================================================
   CREATE / EDIT ROOM
========================================================= */

function RoomModal({ target, roomTypes, onClose, onSaved }) {
  const isEdit = Boolean(target);

  const [form, setForm] = useState(() => ({
    roomNumber: target?.roomNumber ?? "",
    roomType: target ? typeIdOf(target) : "",
    floor: target?.floor ?? "",
    capacity: target?.capacity ?? "",
    pricePerNight: target?.pricePerNight ?? "",
    status: target?.status ?? "available",
    amenities: toNames(target?.amenities).join(", "),
    description: target?.description ?? "",
    isActive: target ? target.isActive !== false : true,
  }));

  const [image, setImage] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const typeOptions = useMemo(
    () =>
      roomTypes
        .filter(
          (type) =>
            type.isActive !== false || idOf(type) === form.roomType,
        )
        .map((type) => ({
          value: idOf(type),
          label: `${type.name}${type.isActive === false ? " (inactive)" : ""}`,
        })),
    [roomTypes, form.roomType],
  );

  const set = (name) => (value) => {
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrors((previous) =>
      previous[name]
        ? { ...previous, [name]: undefined }
        : previous,
    );

    setFormError("");
  };

  const chooseType = (value) => {
    const type = roomTypes.find((item) => idOf(item) === value);

    setForm((previous) => ({
      ...previous,
      roomType: value,
      ...(!isEdit && type
        ? {
            pricePerNight:
              previous.pricePerNight === ""
                ? (type.basePrice ?? "")
                : previous.pricePerNight,
            capacity:
              previous.capacity === ""
                ? (type.capacity ?? "")
                : previous.capacity,
          }
        : {}),
    }));

    setErrors((previous) => ({
      ...previous,
      roomType: undefined,
    }));

    setFormError("");
  };

  const submit = async (event) => {
    event.preventDefault();

    if (saving) return;

    const found = {};

    if (!form.roomNumber.trim()) {
      found.roomNumber = "Room number is required.";
    }

    if (!form.roomType) {
      found.roomType = "Select a room type.";
    }

    if (
      String(form.floor).trim() === "" ||
      !Number.isInteger(Number(form.floor)) ||
      Number(form.floor) < 0
    ) {
      found.floor = "Floor must be a whole number, 0 or more.";
    }

    if (
      !Number.isInteger(Number(form.capacity)) ||
      Number(form.capacity) < 1
    ) {
      found.capacity = "Capacity must be a whole number, at least 1.";
    }

    if (
      String(form.pricePerNight).trim() === "" ||
      !Number.isFinite(Number(form.pricePerNight)) ||
      Number(form.pricePerNight) < 0
    ) {
      found.pricePerNight = "Enter a valid price (0 or more).";
    }

    if (!isEdit && !image) {
      found.image = "Please choose a photo of the room.";
    }

    setErrors(found);

    if (Object.keys(found).length) return;

    setSaving(true);
    setFormError("");

    try {
      const body = buildRoomForm(form, { isEdit, image });

      if (isEdit) {
        await roomsApi.update(idOf(target), body);
      } else {
        await roomsApi.create(body);
      }

      toast.success(isEdit ? "Room updated." : "Room created.");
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
      title={isEdit ? `Edit room ${target.roomNumber}` : "Create a new room"}
      subtitle="Add room details, pricing, amenities and a beautiful room photograph."
      onClose={() => !saving && onClose()}
      footer={
        <>
          <button
            type="button"
            className={styles.btnGhost}
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>

          <button
            type="submit"
            form="room-form"
            className={styles.btnGold}
            disabled={saving}
          >
            {saving && <Spinner />}
            {isEdit ? "Save changes" : "Create room"}
          </button>
        </>
      }
    >
      <form
        id="room-form"
        className={styles.formGrid}
        onSubmit={submit}
        noValidate
      >
        <FormBanner>{formError}</FormBanner>

        <Field
          field={{
            name: "roomNumber",
            label: "Room number",
            required: true,
            placeholder: "101",
          }}
          value={form.roomNumber}
          onChange={set("roomNumber")}
          error={errors.roomNumber}
        />

        <Field
          field={{
            name: "roomType",
            label: "Room type",
            type: "select",
            required: true,
            emptyLabel: roomTypes.length
              ? "Select a type"
              : "Add a room type first",
            options: typeOptions,
          }}
          value={form.roomType}
          onChange={chooseType}
          error={errors.roomType}
        />

        <Field
          field={{
            name: "floor",
            label: "Floor",
            type: "number",
            min: 0,
            step: 1,
            required: true,
          }}
          value={form.floor}
          onChange={set("floor")}
          error={errors.floor}
        />

        <Field
          field={{
            name: "capacity",
            label: "Capacity (guests)",
            type: "number",
            min: 1,
            step: 1,
            required: true,
          }}
          value={form.capacity}
          onChange={set("capacity")}
          error={errors.capacity}
        />

        <Field
          field={{
            name: "pricePerNight",
            label: "Price per night",
            type: "number",
            min: 0,
            step: "any",
            required: true,
          }}
          value={form.pricePerNight}
          onChange={set("pricePerNight")}
          error={errors.pricePerNight}
        />

        {isEdit ? (
          <Field
            field={{
              name: "status",
              label: "Status",
              type: "select",
              options: STATUS_OPTIONS,
            }}
            value={form.status}
            onChange={set("status")}
          />
        ) : (
          <Field
            field={{
              name: "status",
              label: "Status",
              type: "select",
              options: STATUS_OPTIONS,
              disabled: true,
              hint: "New rooms start as Available.",
            }}
            value="available"
            onChange={() => {}}
          />
        )}

        <Field
          field={{
            name: "amenities",
            label: "Amenities",
            span: "full",
            hint: "Separate with commas: Wi-Fi, Sea view, Balcony",
          }}
          value={form.amenities}
          onChange={set("amenities")}
        />

        <Field
          field={{
            name: "description",
            label: "Description",
            type: "textarea",
            rows: 4,
            span: "full",
          }}
          value={form.description}
          onChange={set("description")}
        />

        <ImageField
          label="Room photo"
          required={!isEdit}
          file={image}
          onChange={(file) => {
            setImage(file);
            setErrors((previous) => ({
              ...previous,
              image: undefined,
            }));
          }}
          currentUrl={target?.imageUrl}
          error={errors.image}
        />

        {isEdit && (
          <Field
            field={{
              name: "isActive",
              label: "Visibility",
              type: "switch",
              switchLabel: "Active — shown to guests on the website",
              span: "full",
            }}
            value={form.isActive}
            onChange={set("isActive")}
          />
        )}
      </form>
    </Modal>
  );
}

/* =========================================================
   MANAGE ROOMS PAGE
========================================================= */

export default function ManageRooms() {
  const query = useListQuery({
    status: "all",
    roomType: "all",
  });

  const typesState = useFetch(
    () => roomTypesApi.list({ limit: 100 }),
    [],
  );

  const roomTypes = useMemo(
    () => typesState.data?.roomTypes ?? [],
    [typesState.data],
  );

  const { data, loading, error, refetch } = useFetch(
    () =>
      roomsApi.list({
        page: query.page,
        limit: PAGE_SIZE,
        search: query.debouncedSearch,
        status: query.filters.status,
        roomType: query.filters.roomType,
      }),
    [
      query.page,
      query.debouncedSearch,
      query.filters.status,
      query.filters.roomType,
    ],
  );

  const rows = data?.rooms ?? [];
  const total = data?.pagination?.totalRooms ?? 0;
  const pages = data?.pagination?.totalPages ?? 1;
  const firstLoad = loading && !data;

  const [editor, setEditor] = useState(null);
  const [target, setTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  const typeName = (room) => {
    const embedded = room.roomType;

    if (
      embedded &&
      typeof embedded === "object" &&
      embedded.name
    ) {
      return embedded.name;
    }

    return (
      roomTypes.find((type) => idOf(type) === typeIdOf(room))?.name ??
      "No type"
    );
  };

  const remove = async () => {
    if (!target || removing) return;

    if (DELETE_BLOCKED.includes(target.status)) {
      toast.error(
        `Room ${target.roomNumber} is ${target.status}. Change its status first.`,
      );
      setTarget(null);
      return;
    }

    setRemoving(true);

    try {
      await roomsApi.remove(idOf(target));

      toast.success("Room deleted.");
      setTarget(null);

      if (rows.length === 1 && query.page > 1) {
        query.setPage(query.page - 1);
      } else {
        refetch();
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
      setTarget(null);
    } finally {
      setRemoving(false);
    }
  };

  const newButton = (
    <button
      type="button"
      className={styles.btnGold}
      onClick={() => setEditor({ room: null })}
      disabled={roomTypes.length === 0 && !typesState.loading}
    >
      <Plus size={16} />
      Add room
    </button>
  );

  const typeFilterOptions = [
    { value: "all", label: "All types" },
    ...roomTypes.map((type) => ({
      value: idOf(type),
      label: type.name,
    })),
  ];

  const activeFilters =
    query.filters.status !== "all" ||
    query.filters.roomType !== "all" ||
    Boolean(query.debouncedSearch);

  return (
    <div className={styles.page}>
      {/* MASTHEAD — UNCHANGED */}

      <header className={styles.masthead}>
        <div className={styles.mastCopy}>
          <div className={styles.eyebrow}>
            <span className={styles.eyebrowIcon}>
              <BedDouble size={15} />
            </span>
            <span>HOTEL ADMINISTRATION</span>
            <i />
            <span>03 / ROOMS</span>
          </div>

          <h1>
            Manage <span>Rooms.</span>
          </h1>

          <p>
            Every room, your standards. Manage room types,
            update availability, maintain room details
            and create exceptional stays across LuxuryStay.
          </p>

          <div className={styles.mastFoot}>
            <span>
              <CircleDot size={12} />
              ROOM INVENTORY &amp; OPERATIONS
            </span>

            <span className={styles.mastDivider} />

            <span>PROPERTY MANAGEMENT CONSOLE</span>
          </div>
        </div>

        <div className={styles.mastAside}>
          <div className={styles.asideDecoration}>
            <span className={styles.asideOrbit} />

            <span className={styles.asideInner}>
              <BedDouble size={37} strokeWidth={1} />
            </span>

            <Sparkles className={styles.asideSparkle} size={17} />
          </div>

          <div className={styles.asideCopy}>
            <span>THE HEART OF</span>
            <strong>Exceptional stays.</strong>
            <small>ROOMS · COMFORT · CARE</small>
          </div>

          <div className={styles.asideNumber}>03</div>
        </div>
      </header>

      {!typesState.loading && roomTypes.length === 0 && (
        <div className={styles.notice} role="status">
          <AlertTriangle size={19} />
          <div>
            <strong>Room types required</strong>
            <p>
              You need at least one room type before adding rooms.
              Create one under Room Types first.
            </p>
          </div>
        </div>
      )}

      {/* ROOM INVENTORY SECTION */}

      <section className={styles.card}>
        <div className={styles.sectionHeading}>
          <div>
            <span className={styles.sectionEyebrow}>
              <span />
              PROPERTY INVENTORY
            </span>

            <h2>Room collection</h2>

            <p>
              Explore, organize and maintain your property's rooms.
            </p>
          </div>

          <div className={styles.headingRight}>
            <div className={styles.totalRooms}>
              <span>TOTAL ROOMS</span>
              <strong>{total}</strong>
            </div>

            {newButton}
          </div>
        </div>

        <div className={styles.toolbar}>
          <div className={styles.toolbarTop}>
            <SearchBox
              value={query.search}
              onChange={query.setSearch}
              placeholder="Search room number..."
            />

            <FilterSelect
              label="Room category"
              value={query.filters.roomType}
              onChange={query.setFilter("roomType")}
              options={typeFilterOptions}
            />
          </div>

          <div className={styles.filterBottom}>
            <div className={styles.filterLabel}>
              <span>ROOM STATUS</span>
              <small>Choose a status to filter rooms</small>
            </div>

            <Chips
              label="Filter by status"
              value={query.filters.status}
              onChange={query.setFilter("status")}
              options={[
                { value: "all", label: "All rooms" },
                ...STATUS_OPTIONS,
              ]}
            />
          </div>
        </div>

        {activeFilters && (
          <div className={styles.resultLine}>
            <span>
              <Search size={14} />
              Filtered room results
            </span>
            <small>
              {loading ? "Updating results..." : `${total} results found`}
            </small>
          </div>
        )}

        {firstLoad && <TableSkeleton />}

        {!firstLoad && error && !data && (
          <ErrorState
            message={errorText(error)}
            onRetry={() => refetch()}
          />
        )}

        {!firstLoad && !(error && !data) && rows.length === 0 && (
          <EmptyState
            title={activeFilters ? "No matching rooms" : "No rooms yet"}
            text={
              activeFilters
                ? "Try changing your search or filters to find rooms."
                : "Your room collection is waiting. Add your first room to get started."
            }
            action={newButton}
          />
        )}

        {!firstLoad && rows.length > 0 && (
          <>
            <div className={styles.resultsHeading}>
              <div>
                <span className={styles.resultsDot} />
                <strong>AVAILABLE INVENTORY VIEW</strong>
              </div>

              <span>
                {loading ? "Refreshing..." : `${rows.length} rooms displayed`}
              </span>
            </div>

            <div className={`${styles.grid} ${loading ? styles.dim : ""}`}>
              {rows.map((room, index) => {
                // liveStatus = what the room is doing today (a booking for today shows as reserved)
                const shownStatus = room.liveStatus ?? room.status;
                const tone = STATUS_TONE[shownStatus] ?? "muted";
                const deleteBlocked = DELETE_BLOCKED.includes(shownStatus) || DELETE_BLOCKED.includes(room.status);

                return (
                  <article
                    key={idOf(room)}
                    className={styles.room}
                    data-tone={tone}
                    style={{ "--i": index }}
                  >
                    <div className={styles.photo}>
                      <Thumb
                        src={room.imageUrl}
                        alt={`Room ${room.roomNumber}`}
                      />

                      <div className={styles.photoShade} />

                      <div className={styles.photoTop}>
                        <Badge tone={tone}>
                          {titleCase(shownStatus)}
                        </Badge>

                        {room.isActive === false && (
                          <Badge tone="bad">Hidden</Badge>
                        )}
                      </div>

                      <div className={styles.photoCaption}>
                        <span>ROOM IDENTIFICATION</span>
                        <strong>#{room.roomNumber}</strong>
                      </div>

                      <div className={styles.price}>
                        <span>{money(room.pricePerNight)}</span>
                        <small>/ NIGHT</small>
                      </div>
                    </div>

                    <div className={styles.roomBody}>
                      <div className={styles.roomTitle}>
                        <div>
                          <span className={styles.roomCategory}>
                            ROOM CATEGORY
                          </span>
                          <h3>{typeName(room)}</h3>
                        </div>

                        <span className={styles.roomNumber}>
                          {room.roomNumber}
                        </span>
                      </div>

                      <div className={styles.facts}>
                        <div>
                          <Layers size={16} />
                          <span>
                            <small>FLOOR</small>
                            <strong>{room.floor ?? "–"}</strong>
                          </span>
                        </div>

                        <div>
                          <Users size={16} />
                          <span>
                            <small>GUEST CAPACITY</small>
                            <strong>{room.capacity ?? "–"} Guests</strong>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className={styles.roomActions}>
                      <span className={styles.actionCaption}>
                        ROOM MANAGEMENT
                      </span>

                      <div>
                        <button
                          type="button"
                          className={styles.editBtn}
                          onClick={() => setEditor({ room })}
                          aria-label="Edit room"
                          title="Edit room"
                        >
                          <Pencil size={15} />
                          Edit details
                        </button>

                        <button
                          type="button"
                          className={`${styles.iconBtn} ${styles.iconDanger}`}
                          onClick={() => setTarget(room)}
                          disabled={deleteBlocked}
                          aria-label="Delete room"
                          title={
                            deleteBlocked
                              ? `A ${shownStatus} room cannot be deleted`
                              : "Delete room"
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <PagerBar
              page={query.page}
              pages={pages}
              total={total}
              limit={PAGE_SIZE}
              onPage={query.setPage}
            />
          </>
        )}
      </section>

      {editor && (
        <RoomModal
          target={editor.room}
          roomTypes={roomTypes}
          onClose={() => setEditor(null)}
          onSaved={() => {
            setEditor(null);
            refetch();
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(target)}
        title="Delete this room?"
        text={`Room ${target?.roomNumber ?? ""} and its photo will be removed. Reserved or occupied rooms, and rooms with reservation or stay records, cannot be deleted.`}
        busy={removing}
        onConfirm={remove}
        onCancel={() => setTarget(null)}
      />
    </div>
  );
}