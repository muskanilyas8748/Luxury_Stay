import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  BedDouble,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
  CircleDot,
} from "lucide-react";

import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { BED_TYPES, buildRoomTypeForm, roomTypesApi } from "../../api/adminPanelApi";
import { idOf, money, titleCase, toNames } from "../../components/admin/adminUtils";
import { fileUrl } from "../../utils/fileUrl";
import { errorText, useListQuery } from "./adminHelpers";

import styles from "./ManageRoomTypes.module.css";

const PAGE_SIZE = 10;
const MAX_AMENITY_TAGS = 3;

const BED_OPTIONS = BED_TYPES.map((value) => ({
  value,
  label: titleCase(value),
}));

const STATE_OPTIONS = [
  { value: "all", label: "All" },
  { value: "true", label: "Active" },
  { value: "false", label: "Inactive" },
];

function Spinner() {
  return <span className={styles.spinner} aria-hidden="true" />;
}

function Badge({ tone = "muted", children }) {
  return (
    <span className={styles.badge} data-tone={tone}>
      <span className={styles.badgeDot} />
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
        <AlertTriangle size={22} strokeWidth={1.5} />
      </span>
      <h3>Something went wrong</h3>
      <p>{message}</p>
      {onRetry ? (
        <button type="button" className={styles.btnGhost} onClick={onRetry}>
          <RefreshCw size={15} />
          Try again
        </button>
      ) : null}
    </div>
  );
}

function EmptyState({ title, text, action }) {
  return (
    <div className={styles.state}>
      <span className={styles.stateIcon}>
        <Layers size={22} strokeWidth={1.5} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}

function TableSkeleton({ rows = 4 }) {
  return (
    <div className={styles.list} aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={styles.skeleton} style={{ "--i": i }}>
          <span />
          <div className={styles.skeletonContent}>
            <i />
            <i />
            <i />
            <i />
          </div>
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
        <small>Image unavailable</small>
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
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
        >
          <X size={14} />
        </button>
      ) : null}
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
      <span>
        Showing <b>{from}–{to}</b> of <b>{total}</b>
      </span>

      {pages > 1 ? (
        <div className={styles.pagerControls}>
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
      ) : null}
    </nav>
  );
}

function Field({ field, value, onChange, error }) {
  const {
    name,
    label,
    type = "text",
    required,
    hint,
    options = [],
    disabled,
    placeholder,
    span,
    min,
    step,
    rows,
    switchLabel,
  } = field;

  const id = `room-type-field-${name}`;

  return (
    <div
      className={styles.field}
      data-span={span}
      data-invalid={Boolean(error)}
    >
      {type === "switch" ? (
        <>
          <span className={styles.fieldLabel}>{label}</span>
          <label
            className={styles.switch}
            data-disabled={Boolean(disabled)}
          >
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
            {required ? <b aria-hidden="true"> *</b> : null}
          </label>

          {type === "select" ? (
            <select
              id={id}
              value={value}
              disabled={disabled}
              onChange={(event) => onChange(event.target.value)}
            >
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
        {required ? <b aria-hidden="true"> *</b> : null}
      </span>

      <button
        type="button"
        className={styles.drop}
        onClick={() => inputRef.current?.click()}
      >
        {shown ? (
          <img src={shown} alt="Room type preview" />
        ) : (
          <span className={styles.dropEmpty}>
            <ImagePlus size={28} strokeWidth={1.3} />
            <strong>Choose an image</strong>
            <small>Upload a clear room photograph</small>
          </span>
        )}

        {shown ? <em>Change image</em> : null}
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
            <h2>{title}</h2>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>

          <button
            type="button"
            onClick={() => closeRef.current?.()}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </header>

        <div className={styles.dialogBody}>{children}</div>

        {footer ? (
          <footer className={styles.dialogFoot}>{footer}</footer>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

function ConfirmDialog({
  open,
  title,
  text,
  confirmLabel = "Delete room type",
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
      <p className={styles.confirmText}>{text}</p>
    </Modal>
  );
}

function RoomTypeModal({ target, onClose, onSaved }) {
  const isEdit = Boolean(target);

  const [form, setForm] = useState(() => ({
    name: target?.name ?? "",
    basePrice: target?.basePrice ?? "",
    capacity: target?.capacity ?? "",
    bedType: target?.bedType ?? "double",
    amenities: toNames(target?.amenities).join(", "),
    description: target?.description ?? "",
    isActive: target ? target.isActive !== false : true,
  }));

  const [image, setImage] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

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

  const submit = async (event) => {
    event.preventDefault();

    if (saving) return;

    const found = {};
    const name = form.name.trim();

    if (name.length < 2 || name.length > 50) {
      found.name = "Name must contain 2 to 50 characters.";
    }

    if (
      String(form.basePrice).trim() === "" ||
      !Number.isFinite(Number(form.basePrice)) ||
      Number(form.basePrice) < 0
    ) {
      found.basePrice = "Enter a valid price (0 or more).";
    }

    if (
      !Number.isInteger(Number(form.capacity)) ||
      Number(form.capacity) < 1
    ) {
      found.capacity = "Capacity must be a whole number, at least 1.";
    }

    if (!isEdit && !image) {
      found.image = "Please choose an image for this room type.";
    }

    setErrors(found);

    if (Object.keys(found).length) return;

    setSaving(true);
    setFormError("");

    try {
      const body = buildRoomTypeForm(form, { image });

      if (isEdit) {
        await roomTypesApi.update(idOf(target), body);
      } else {
        await roomTypesApi.create(body);
      }

      toast.success(
        isEdit ? "Room type updated." : "Room type created.",
      );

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
      title={isEdit ? "Edit room type" : "New room type"}
      subtitle="Categories such as Deluxe or Suite. Rooms of this type use its base price and amenities."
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
            form="room-type-form"
            className={styles.btnGold}
            disabled={saving}
          >
            {saving ? <Spinner /> : null}
            {isEdit ? "Save changes" : "Create room type"}
          </button>
        </>
      }
    >
      <form
        id="room-type-form"
        className={styles.formGrid}
        onSubmit={submit}
        noValidate
      >
        <FormBanner>{formError}</FormBanner>

        <Field
          field={{
            name: "name",
            label: "Name",
            required: true,
            placeholder: "Deluxe Room",
          }}
          value={form.name}
          onChange={set("name")}
          error={errors.name}
        />

        <Field
          field={{
            name: "basePrice",
            label: "Base price per night",
            type: "number",
            min: 0,
            step: "any",
            required: true,
          }}
          value={form.basePrice}
          onChange={set("basePrice")}
          error={errors.basePrice}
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
            name: "bedType",
            label: "Bed type",
            type: "select",
            options: BED_OPTIONS,
          }}
          value={form.bedType}
          onChange={set("bedType")}
        />

        <Field
          field={{
            name: "amenities",
            label: "Amenities",
            span: "full",
            hint: "Separate with commas: Wi-Fi, Mini bar, Balcony",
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
          label="Room type image"
          required={!isEdit}
          file={image}
          onChange={(file) => {
            setImage(file);
            setErrors((previous) => ({
              ...previous,
              image: undefined,
            }));
          }}
          currentUrl={target?.image}
          error={errors.image}
        />

        <Field
          field={{
            name: "isActive",
            label: "Visibility",
            type: "switch",
            switchLabel: "Active — guests can see and book this type",
            span: "full",
          }}
          value={form.isActive}
          onChange={set("isActive")}
        />
      </form>
    </Modal>
  );
}

export default function ManageRoomTypes() {
  const query = useListQuery({ active: "all" });

  const { data, loading, error, refetch } = useFetch(
    () =>
      roomTypesApi.list({
        page: query.page,
        limit: PAGE_SIZE,
        search: query.debouncedSearch,
        isActive: query.filters.active,
      }),
    [
      query.page,
      query.debouncedSearch,
      query.filters.active,
    ],
  );

  const rows = data?.roomTypes ?? [];
  const total = data?.totalRoomTypes ?? 0;
  const pages = data?.totalPages ?? 1;
  const firstLoad = loading && !data;

  const [editor, setEditor] = useState(null);
  const [target, setTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  const remove = async () => {
    if (!target || removing) return;

    setRemoving(true);

    try {
      await roomTypesApi.remove(idOf(target));

      toast.success("Room type deleted.");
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
      onClick={() => setEditor({ roomType: null })}
    >
      <Plus size={16} />
      Add room type
    </button>
  );

  return (
    <div className={styles.page}>
      <header className={styles.masthead}>
        <div className={styles.mastCopy}>
          <div className={styles.eyebrow}>
            <span className={styles.eyebrowIcon}>
              <Layers size={15} />
            </span>

            <span>HOTEL ADMINISTRATION</span>

            <i />

            <span>04 / ACCOMMODATION</span>
          </div>

          <h1>
            Manage <span>Room Types.</span>
          </h1>

          <p>
            Define your accommodation standards. Manage room
            categories, set nightly prices, configure amenities
            and maintain a refined collection across LuxuryStay.
          </p>

          <div className={styles.mastFoot}>
            <span>
              <CircleDot size={12} />
              ROOM CATEGORIES & CONFIGURATION
            </span>

            <span className={styles.mastDivider} />

            <span>MANAGEMENT CONSOLE</span>
          </div>
        </div>

        <div className={styles.mastAside}>
          <div className={styles.asideDecoration}>
            <span className={styles.asideOrbit} />

            <span className={styles.asideInner}>
              <BedDouble size={37} strokeWidth={1} />
            </span>

            <Sparkles
              className={styles.asideSparkle}
              size={17}
            />
          </div>

          <div className={styles.asideCopy}>
            <span>CRAFTED FOR COMFORT</span>

            <strong>Exceptional stays.</strong>

            <small>
              ROOM CATEGORIES · PREMIUM COMFORT
            </small>
          </div>

          <div className={styles.asideNumber}>04</div>
        </div>
      </header>

      <section className={styles.card}>
        <div className={styles.sectionHeading}>
          <div>
            <span className={styles.sectionEyebrow}>
              ACCOMMODATION COLLECTION
            </span>
            <h2>Room type directory</h2>
            <p>Manage your room categories, rates and guest capacity.</p>
          </div>

          {newButton}
        </div>

        <div className={styles.toolbar}>
          <SearchBox
            value={query.search}
            onChange={query.setSearch}
            placeholder="Search room types"
          />

          <Chips
            label="Filter by visibility"
            value={query.filters.active}
            onChange={query.setFilter("active")}
            options={STATE_OPTIONS}
          />
        </div>

        {firstLoad && <TableSkeleton />}

        {!firstLoad && error && !data && (
          <ErrorState
            message={errorText(error)}
            onRetry={() => refetch()}
          />
        )}

        {!firstLoad && !(error && !data) && rows.length === 0 && (
          <EmptyState
            title={
              query.debouncedSearch || query.filters.active !== "all"
                ? "No matches"
                : "No room types yet"
            }
            text="Add your first room type, then create rooms under it."
            action={newButton}
          />
        )}

        {!firstLoad && rows.length > 0 && (
          <>
            <div
              className={`${styles.list} ${loading ? styles.dim : ""}`}
            >
              {rows.map((type, index) => {
                const inactive = type.isActive === false;
                const amenities = toNames(type.amenities);
                const extra = amenities.length - MAX_AMENITY_TAGS;

                return (
                  <article
                    key={idOf(type)}
                    className={styles.type}
                    data-inactive={inactive}
                    style={{ "--i": index }}
                  >
                    <div className={styles.pic}>
                      <Thumb
                        src={type.image}
                        alt={type.name}
                      />

                      <span className={styles.imageLabel}>
                        <BedDouble size={13} />
                        ROOM CATEGORY
                      </span>

                      <div className={styles.imageStatus}>
                        <Badge tone={inactive ? "bad" : "ok"}>
                          {inactive ? "Inactive" : "Active"}
                        </Badge>
                      </div>
                    </div>

                    <div className={styles.info}>
                      <div className={styles.cardTopline}>
                        <span>ACCOMMODATION</span>
                        <span className={styles.cardIndex}>
                          {(index + 1).toString().padStart(2, "0")}
                        </span>
                      </div>

                      <header className={styles.infoHead}>
                        <h3>{type.name}</h3>
                      </header>

                      <p className={styles.desc}>
                        {(type.description ?? "").trim() ||
                          "A comfortable accommodation option designed for a relaxing stay."}
                      </p>

                      <ul className={styles.specs}>
                        <li>
                          <BedDouble size={15} />
                          <span>{titleCase(type.bedType)}</span>
                        </li>

                        <li>
                          <Users size={15} />
                          <span>{type.capacity ?? "–"} guests</span>
                        </li>

                        <li>
                          <Sparkles size={15} />
                          <span>{amenities.length} amenities</span>
                        </li>
                      </ul>

                      {amenities.length > 0 && (
                        <ul className={styles.amen}>
                          {amenities
                            .slice(0, MAX_AMENITY_TAGS)
                            .map((name) => (
                              <li key={name}>{name}</li>
                            ))}

                          {extra > 0 && <li>+{extra} more</li>}
                        </ul>
                      )}

                      <footer className={styles.foot}>
                        <div className={styles.priceBlock}>
                          <small>STARTING FROM</small>
                          <span className={styles.price}>
                            {money(type.basePrice)}
                          </span>
                          <span className={styles.pricePeriod}>
                            PER NIGHT
                          </span>
                        </div>

                        <div className={styles.rowActions}>
                          <button
                            type="button"
                            className={styles.iconBtn}
                            onClick={() =>
                              setEditor({ roomType: type })
                            }
                            aria-label="Edit room type"
                            title="Edit room type"
                          >
                            <Pencil size={16} />
                          </button>

                          <button
                            type="button"
                            className={`${styles.iconBtn} ${styles.iconDanger}`}
                            onClick={() => setTarget(type)}
                            aria-label="Delete room type"
                            title="Delete room type"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </footer>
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
        <RoomTypeModal
          target={editor.roomType}
          onClose={() => setEditor(null)}
          onSaved={() => {
            setEditor(null);
            refetch();
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(target)}
        title="Delete this room type?"
        text={`“${target?.name ?? "This room type"}” and its image will be removed. This cannot be undone.`}
        busy={removing}
        onConfirm={remove}
        onCancel={() => setTarget(null)}
      />
    </div>
  );
}