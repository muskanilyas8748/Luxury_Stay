import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import {
  AlertCircle,
  ConciergeBell,
  Eye,
  EyeOff,
  ImagePlus,
  Inbox,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
  Layers,
  Sparkles,
  CircleDot,
} from "lucide-react";

import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import {
  SERVICE_TYPES,
  buildServiceForm,
  servicesApi,
} from "../../api/adminPanelApi";
import { idOf, titleCase, money } from "../../components/admin/adminUtils";
import { errorText } from "./adminHelpers";
import { fileUrl } from "../../utils/fileUrl";
import css from "./ManageServices.module.css";

const TYPE_LABELS = {
  room_service: "Room service",
  food_order: "Food order",
  laundry: "Laundry",
  airport_pickup: "Airport pickup",
  spa: "Spa",
  extra_bed: "Extra bed",
  other: "Other",
};

const typeLabel = (value) =>
  TYPE_LABELS[value] ?? titleCase(value);

const slugify = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 50);

const CUSTOM = "__custom__";


function Spinner() {
  return <span className={css.spinner} aria-hidden="true" />;
}

function Modal({ title, subtitle, onClose, footer, children }) {
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") closeRef.current();
    };

    const previousOverflow = document.body.style.overflow;

    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return createPortal(
    <div
      className={css.overlay}
      onMouseDown={(event) =>
        event.target === event.currentTarget && closeRef.current()
      }
    >
      <div
        className={css.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className={css.dialogHead}>
          <div>
            <h2 className={css.dialogTitle}>{title}</h2>
            {subtitle && <p className={css.dialogSub}>{subtitle}</p>}
          </div>

          <button
            type="button"
            className={css.closeBtn}
            onClick={() => closeRef.current()}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </header>

        <div className={css.dialogBody}>{children}</div>
        <footer className={css.dialogFoot}>{footer}</footer>
      </div>
    </div>,
    document.body
  );
}

function Field({
  label,
  required,
  hint,
  error,
  span,
  htmlFor,
  children,
}) {
  return (
    <div className={css.field} data-span={span}>
      <label className={css.label} htmlFor={htmlFor}>
        {label}
        {required && <span className={css.req}> *</span>}
      </label>

      {children}

      {error ? (
        <p className={css.fieldError}>{error}</p>
      ) : hint ? (
        <p className={css.hint}>{hint}</p>
      ) : null}
    </div>
  );
}

function Banner({ children }) {
  if (!children) return null;

  return (
    <div className={css.banner} role="alert">
      <AlertCircle size={16} />
      <span>{children}</span>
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
  const [preview, setPreview] = useState("");
  const previewRef = useRef("");
  const inputRef = useRef(null);

  useEffect(
    () => () => {
      if (previewRef.current) {
        URL.revokeObjectURL(previewRef.current);
      }
    },
    []
  );

  const pick = (event) => {
    const picked = event.target.files?.[0];
    event.target.value = "";

    if (!picked) return;

    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
    }

    const url = URL.createObjectURL(picked);
    previewRef.current = url;

    setPreview(url);
    onChange(picked);
  };

  const shown = preview || (currentUrl ? fileUrl(currentUrl) : "");

  return (
    <div className={css.field} data-span="full">
      <span className={css.label}>
        {label}
        {required && <span className={css.req}> *</span>}
      </span>

      <div className={css.upload} data-invalid={Boolean(error)}>
        <div className={css.uploadPreview}>
          {shown ? (
            <img src={shown} alt="" />
          ) : (
            <ImagePlus size={26} />
          )}
        </div>

        <div className={css.uploadInfo}>
          <strong>
            {file
              ? file.name
              : shown
                ? "Current photo"
                : "No photo chosen"}
          </strong>
          <span>JPG, PNG or WebP</span>
        </div>

        <button
          type="button"
          className={`${css.btn} ${css.btnGhost}`}
          onClick={() => inputRef.current?.click()}
        >
          {shown ? "Change photo" : "Choose photo"}
        </button>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={pick}
          hidden
        />
      </div>

      {error && <p className={css.fieldError}>{error}</p>}
    </div>
  );
}


function ServiceModal({ target, usedTypes, onClose, onSaved }) {
  const isEdit = Boolean(target);

  const freeTypes = SERVICE_TYPES.filter(
    (type) => !usedTypes.includes(type)
  );

  const [form, setForm] = useState(() => ({
    serviceType: target?.serviceType ?? freeTypes[0] ?? CUSTOM,
    customType: "",
    name: target?.name ?? "",
    description: target?.description ?? "",
    price: target?.price != null ? String(target.price) : "0",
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
        : previous
    );

    setFormError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;

    const found = {};

    const isCustom = !isEdit && form.serviceType === CUSTOM;

    const finalType = isEdit
      ? target.serviceType
      : isCustom
        ? slugify(form.customType || form.name)
        : form.serviceType;

    if (!isEdit && !finalType) {
      found.serviceType = "Select a service type or enter a service key.";
    } else if (!isEdit && finalType.length < 2) {
      found.serviceType = "Service key must be at least 2 characters.";
    } else if (!isEdit && usedTypes.includes(finalType)) {
      found.serviceType = "This service type already exists.";
    }

    if (!form.name.trim()) {
      found.name = "Service name is required.";
    }

    if (form.name.trim().length > 100) {
      found.name = "Service name cannot exceed 100 characters.";
    }

    if (
      form.price === "" ||
      !Number.isFinite(Number(form.price)) ||
      Number(form.price) < 0
    ) {
      found.price = "Enter a valid price (0 or more).";
    }

    if (form.description.trim().length > 1000) {
      found.description = "Description cannot exceed 1000 characters.";
    }

    if (!isEdit && !image) {
      found.image = "Please choose an image for this service.";
    }

    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    setFormError("");

    try {
      const body = buildServiceForm(
        { ...form, serviceType: finalType },
        { isEdit, image }
      );

      if (isEdit) {
        await servicesApi.update(idOf(target), body);
      } else {
        await servicesApi.create(body);
      }

      toast.success(isEdit ? "Service updated." : "Service created.");
      onSaved();
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const typeOptions = isEdit
    ? [{
        value: target.serviceType,
        label: typeLabel(target.serviceType),
      }]
    : [
        ...freeTypes.map((value) => ({
          value,
          label: typeLabel(value),
        })),
        { value: CUSTOM, label: "Custom service (new)" },
      ];

  return (
    <Modal
      title={isEdit ? "Edit service" : "New service"}
      subtitle="Services guests can request during their stay."
      onClose={() => !saving && onClose()}
      footer={
        <>
          <button
            type="button"
            className={`${css.btn} ${css.btnGhost}`}
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>

          <button
            type="submit"
            form="service-form"
            className={`${css.btn} ${css.btnPrimary}`}
            disabled={saving}
          >
            {saving && <Spinner />}
            {isEdit ? "Save changes" : "Create service"}
          </button>
        </>
      }
    >
      <form
        id="service-form"
        className={css.form}
        onSubmit={submit}
        noValidate
      >
        <Banner>{formError}</Banner>

        <Field
          label="Service type"
          required
          htmlFor="svc-type"
          error={errors.serviceType}
          hint={
            isEdit
              ? "The service type cannot be changed."
              : "Pick a preset or choose Custom service to add any new service."
          }
        >
          <select
            id="svc-type"
            className={css.control}
            value={form.serviceType}
            onChange={(event) => set("serviceType")(event.target.value)}
            disabled={isEdit}
          >
            {typeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>

        {!isEdit && form.serviceType === CUSTOM && (
          <Field
            label="Service key"
            htmlFor="svc-key"
            hint={`Saved as: ${
              slugify(form.customType || form.name) || "—"
            } (leave empty to create it from the display name)`}
          >
            <input
              id="svc-key"
              className={css.control}
              value={form.customType}
              placeholder="gym_access"
              maxLength={50}
              onChange={(event) => set("customType")(event.target.value)}
            />
          </Field>
        )}

        <Field
          label="Display name"
          required
          htmlFor="svc-name"
          error={errors.name}
        >
          <input
            id="svc-name"
            className={css.control}
            value={form.name}
            placeholder="Airport transfer"
            onChange={(event) => set("name")(event.target.value)}
          />
        </Field>

        <Field
          label="Price per unit (PKR)"
          required
          htmlFor="svc-price"
          error={errors.price}
          hint="Charged for each unit the guest requests. Use 0 for a free service."
        >
          <input
            id="svc-price"
            className={css.control}
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={form.price}
            placeholder="1500"
            onChange={(event) => set("price")(event.target.value)}
          />
        </Field>

        <Field
          label="Description"
          htmlFor="svc-desc"
          span="full"
          error={errors.description}
        >
          <textarea
            id="svc-desc"
            className={css.control}
            rows={4}
            value={form.description}
            onChange={(event) => set("description")(event.target.value)}
          />
        </Field>

        <ImageField
          label="Service image"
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
          <Field label="Visibility" span="full">
            <button
              type="button"
              className={css.switchRow}
              role="switch"
              aria-checked={form.isActive}
              onClick={() => set("isActive")(!form.isActive)}
            >
              <span
                className={css.switchTrack}
                data-on={form.isActive}
              >
                <span />
              </span>
              <span>Offered to guests</span>
            </button>
          </Field>
        )}
      </form>
    </Modal>
  );
}


function DeleteModal({ service, onClose, onDeleted }) {
  const [deleting, setDeleting] = useState(false);
  const [formError, setFormError] = useState("");

  const confirm = async () => {
    if (deleting) return;

    setDeleting(true);
    setFormError("");

    try {
      await servicesApi.remove(idOf(service));
      toast.success("Service deleted.");
      onDeleted();
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal
      title="Delete service"
      subtitle="This cannot be undone."
      onClose={() => !deleting && onClose()}
      footer={
        <>
          <button
            type="button"
            className={`${css.btn} ${css.btnGhost}`}
            onClick={onClose}
            disabled={deleting}
          >
            Cancel
          </button>

          <button
            type="button"
            className={`${css.btn} ${css.btnDanger}`}
            onClick={confirm}
            disabled={deleting}
          >
            {deleting ? <Spinner /> : <Trash2 size={16} />}
            Delete service
          </button>
        </>
      }
    >
      <Banner>{formError}</Banner>

      <p className={css.deleteText}>
        Are you sure you want to delete{" "}
        <strong>{service.name}</strong>? It will be removed from the
        catalogue for good. If you only want to stop offering it, use Hide
        instead.
      </p>
    </Modal>
  );
}


export default function ManageServices() {
  const { data, loading, error, refetch } = useFetch(
    () => servicesApi.list(),
    []
  );

  const services = useMemo(() => data?.services ?? [], [data]);

  const [filter, setFilter] = useState("all");
  const [editor, setEditor] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [togglingId, setTogglingId] = useState("");

  const usedTypes = useMemo(
    () => services.map((service) => service.serviceType),
    [services]
  );

  const shown = services.filter(
    (service) =>
      filter === "all" ||
      (filter === "active"
        ? service.isActive !== false
        : service.isActive === false)
  );

  const counts = {
    all: services.length,
    active: services.filter((service) => service.isActive !== false).length,
    hidden: services.filter((service) => service.isActive === false).length,
  };

  const toggle = async (service) => {
    if (togglingId) return;

    const next = service.isActive === false;
    setTogglingId(idOf(service));

    try {
      await servicesApi.setActive(idOf(service), next);

      toast.success(
        next
          ? "Service is now offered to guests."
          : "Service hidden from guests."
      );

      await refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setTogglingId("");
    }
  };

  const newButton = (
    <button
      type="button"
      className={`${css.btn} ${css.btnPrimary}`}
      onClick={() => setEditor({ service: null })}
    >
      <Plus size={16} />
      Add service
    </button>
  );

  const filters = [
    { value: "all", label: "All services", count: counts.all },
    { value: "active", label: "Offered", count: counts.active },
    { value: "hidden", label: "Hidden", count: counts.hidden },
  ];

  const initialLoading = loading && !data;
  const initialError = !loading && error && !data;

  return (
    <div className={css.page}>


      <header className={css.masthead}>
        <div className={css.mastCopy}>
          <div className={css.eyebrow}>
            <span className={css.eyebrowIcon}>
              <Layers size={15} />
            </span>

            <span>HOTEL ADMINISTRATION</span>

            <i />

            <span>05 / GUEST SERVICES</span>
          </div>

          <h1>
            Manage <span>Services.</span>
          </h1>

          <p>
            Elevate every guest experience. Manage hotel
            services, organize service categories, update
            descriptions and images, and maintain a refined
            collection of guest amenities across LuxuryStay.
          </p>

          <div className={css.mastFoot}>
            <span>
              <CircleDot size={12} />
              GUEST SERVICES & AMENITIES
            </span>

            <span className={css.mastDivider} />

            <span>MANAGEMENT CONSOLE</span>
          </div>
        </div>

        <div className={css.mastAside}>
          <div className={css.asideDecoration}>
            <span className={css.asideOrbit} />

            <span className={css.asideInner}>
              <ConciergeBell size={37} strokeWidth={1} />
            </span>

            <Sparkles
              className={css.asideSparkle}
              size={17}
            />
          </div>

          <div className={css.asideCopy}>
            <span>CRAFTED FOR GUESTS</span>
            <strong>Exceptional service.</strong>
            <small>GUEST AMENITIES · PREMIUM CARE</small>
          </div>

          <div className={css.asideNumber}>05</div>
        </div>
      </header>


      <div className={css.toolbar}>
        <div className={css.toolbarInfo}>
          <span className={css.toolbarIcon}>
            <ConciergeBell size={18} />
          </span>

          <div>
            <strong>Service catalogue</strong>
            <span>Manage your guest offerings</span>
          </div>
        </div>

        <div className={css.actions}>
          <button
            type="button"
            className={`${css.btn} ${css.btnGhost}`}
            onClick={() => refetch()}
            disabled={loading}
          >
            {loading ? <Spinner /> : <RefreshCw size={16} />}
            Refresh
          </button>

          {newButton}
        </div>
      </div>


      <div
        className={css.chips}
        role="group"
        aria-label="Filter services"
      >
        {filters.map((option) => (
          <button
            key={option.value}
            type="button"
            className={css.chip}
            data-active={filter === option.value}
            aria-pressed={filter === option.value}
            onClick={() => setFilter(option.value)}
          >
            {option.label}
            <span className={css.chipCount}>{option.count}</span>
          </button>
        ))}
      </div>


      {initialLoading && (
        <div className={css.skeletons} aria-busy="true">
          {[0, 1, 2].map((n) => (
            <div className={css.skeleton} key={n}>
              <span className={css.skeletonImage} />
              <div className={css.skeletonContent}>
                <span className={css.skeletonLine} />
                <span className={css.skeletonLine} />
                <span className={css.skeletonLine} />
              </div>
            </div>
          ))}
        </div>
      )}


      {initialError && (
        <div className={css.state}>
          <span className={css.stateIcon} data-tone="bad">
            <AlertCircle size={26} />
          </span>

          <h3 className={css.stateTitle}>Something went wrong</h3>
          <p className={css.stateText}>{errorText(error)}</p>

          <button
            type="button"
            className={`${css.btn} ${css.btnGhost}`}
            onClick={() => refetch()}
          >
            <RefreshCw size={16} />
            Try again
          </button>
        </div>
      )}


      {!initialLoading && !initialError && shown.length === 0 && (
        <div className={css.state}>
          <span className={css.stateIcon}>
            <Inbox size={26} />
          </span>

          <h3 className={css.stateTitle}>
            {services.length ? "No matches found" : "No services yet"}
          </h3>

          <p className={css.stateText}>
            {services.length
              ? "There are no services in this filter. Try another category."
              : "Start building your guest service catalogue with Spa, Laundry or Airport pickup."}
          </p>

          {services.length ? null : newButton}
        </div>
      )}


      {shown.length > 0 && (
        <div className={css.grid}>
          {shown.map((service, index) => {
            const off = service.isActive === false;
            const busy = togglingId === idOf(service);

            return (
              <article
                key={idOf(service)}
                className={css.card}
                data-off={off}
                style={{ "--i": index }}
              >
                <div className={css.cardImage}>
                  {service.imageUrl ? (
                    <img
                      src={fileUrl(service.imageUrl)}
                      alt={service.name}
                      loading="lazy"
                    />
                  ) : (
                    <span className={css.placeholder}>
                      <ConciergeBell size={44} />
                    </span>
                  )}

                  <span className={css.status} data-off={off}>
                    <i />
                    {off ? "Hidden" : "Offered"}
                  </span>

                  <span className={css.imageOverlay}>
                    <Sparkles size={17} />
                    LUXURYSTAY SERVICES
                  </span>
                </div>

                <div className={css.cardBody}>
                  <span className={css.typeBadge}>
                    <CircleDot size={10} />
                    {typeLabel(service.serviceType)}
                  </span>

                  <h3 className={css.cardName}>{service.name}</h3>

                  <span className={css.cardPrice}>
                    {Number(service.price) > 0
                      ? `${money(service.price)} / unit`
                      : "Free / not priced"}
                  </span>

                  <p className={css.cardDesc}>
                    {service.description ||
                      "No description available for this service."}
                  </p>
                </div>

                <div className={css.cardFoot}>
                  <button
                    type="button"
                    className={`${css.btn} ${css.btnGhost}`}
                    onClick={() => setEditor({ service })}
                  >
                    <Pencil size={15} />
                    Edit
                  </button>

                  <button
                    type="button"
                    className={`${css.btn} ${css.btnGhost}`}
                    onClick={() => toggle(service)}
                    disabled={busy || Boolean(togglingId)}
                  >
                    {busy ? (
                      <Spinner />
                    ) : off ? (
                      <Eye size={15} />
                    ) : (
                      <EyeOff size={15} />
                    )}
                    {off ? "Show" : "Hide"}
                  </button>

                  <button
                    type="button"
                    className={`${css.btn} ${css.btnGhost} ${css.deleteAction}`}
                    onClick={() => setDeleting(service)}
                    disabled={busy}
                  >
                    <Trash2 size={15} />
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}


      {deleting && (
        <DeleteModal
          service={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setDeleting(null);
            refetch();
          }}
        />
      )}


      {editor && (
        <ServiceModal
          target={editor.service}
          usedTypes={usedTypes}
          onClose={() => setEditor(null)}
          onSaved={() => {
            setEditor(null);
            refetch();
          }}
        />
      )}
    </div>
  );
}