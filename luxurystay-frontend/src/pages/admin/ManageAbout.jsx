import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Crown,
  Hotel,
  ImagePlus,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Star,
  Trash2,
  Wand2,
} from "lucide-react";

import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { aboutApi, buildAboutForm, parseList } from "../../api/adminPanelApi";
import { fileUrl } from "../../utils/fileUrl";
import { errorText } from "./adminHelpers";
import css from "./ManageAbout.module.css";

const STAT_FIELDS = [
  { name: "rooms", label: "Rooms", icon: Hotel },
  { name: "suites", label: "Suites", icon: Crown },
  { name: "yearsOfExperience", label: "Years of experience", icon: Star },
  { name: "happyGuests", label: "Happy guests", icon: Sparkles },
];

const toForm = (about) => ({
  hotelName: about?.hotelName ?? "",
  tagline: about?.tagline ?? "",
  description: about?.description ?? "",
  ourStory: about?.ourStory ?? "",
  mission: about?.mission ?? "",
  vision: about?.vision ?? "",
  isActive: about ? about.isActive !== false : true,
  coreValues: (about?.coreValues ?? []).map((item) => ({
    title: item.title ?? "",
    description: item.description ?? "",
  })),
  achievements: (about?.achievements ?? []).map((item) => ({
    title: item.title ?? "",
    description: item.description ?? "",
    year: item.year ?? "",
  })),
  gallery: (about?.gallery ?? []).join("\n"),
  statistics: Object.fromEntries(
    STAT_FIELDS.map(({ name }) => [name, about?.statistics?.[name] ?? 0])
  ),
  contact: {
    email: about?.contact?.email ?? "",
    phone: about?.contact?.phone ?? "",
    address: about?.contact?.address ?? "",
  },
});

const buildValues = (form) => {
  const errors = {};
  const hotelName = form.hotelName.trim();

  if (!hotelName) errors.hotelName = "Hotel name is required.";
  else if (hotelName.length > 100) {
    errors.hotelName = "Hotel name cannot exceed 100 characters.";
  }

  if (form.tagline.trim().length > 200) {
    errors.tagline = "Tagline cannot exceed 200 characters.";
  }

  if (!form.description.trim()) {
    errors.description = "A short description is required.";
  }

  if (
    form.contact.email.trim() &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contact.email.trim())
  ) {
    errors.contactEmail = "Enter a valid email address.";
  }

  const coreValues = [];

  for (const item of form.coreValues) {
    const title = item.title.trim();
    const description = item.description.trim();

    if (!title && !description) continue;

    if (!title || !description) {
      errors.coreValues =
        "Every core value needs both a title and a description.";
      break;
    }

    coreValues.push({ title, description });
  }

  const achievements = [];

  for (const item of form.achievements) {
    const title = item.title.trim();
    const description = item.description.trim();
    const yearText = String(item.year ?? "").trim();

    if (!title && !description && !yearText) continue;

    if (!title) {
      errors.achievements = "Every achievement needs a title.";
      break;
    }

    const entry = { title, description };

    if (yearText) {
      const year = Number(yearText);

      if (!Number.isInteger(year) || year < 1900 || year > 2100) {
        errors.achievements =
          "Achievement year must be between 1900 and 2100.";
        break;
      }

      entry.year = year;
    }

    achievements.push(entry);
  }

  const statistics = {};

  for (const { name, label } of STAT_FIELDS) {
    const value = Number(form.statistics[name]);

    if (!Number.isInteger(value) || value < 0) {
      errors.statistics = `${label} must be a whole number, 0 or more.`;
      break;
    }

    statistics[name] = value;
  }

  if (Object.keys(errors).length) return { errors };

  return {
    values: {
      hotelName,
      tagline: form.tagline,
      description: form.description,
      ourStory: form.ourStory,
      mission: form.mission,
      vision: form.vision,
      isActive: form.isActive,
      coreValues,
      achievements,
      gallery: parseList(form.gallery.replace(/,/g, "\n")),
      statistics,
      contact: {
        email: form.contact.email.trim(),
        phone: form.contact.phone.trim(),
        address: form.contact.address.trim(),
      },
    },
  };
};


function Spinner() {
  return <span className={css.spinner} aria-hidden="true" />;
}

function Notice({ children }) {
  if (!children) return null;

  return (
    <p className={css.notice} role="alert">
      <AlertCircle size={16} />
      <span>{children}</span>
    </p>
  );
}

function Panel({ title, number, description, action, children, className = "" }) {
  return (
    <section className={`${css.panel} ${className}`}>
      {(title || action) && (
        <header className={css.panelHead}>
          <div className={css.panelHeading}>
            {number && <span className={css.panelNumber}>{number}</span>}
            <div>
              {title && <h2>{title}</h2>}
              {description && <p>{description}</p>}
            </div>
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

function Field({
  id,
  label,
  type = "text",
  value,
  onChange,
  error,
  hint,
  required,
  span,
  rows,
  placeholder,
  min,
  step,
  switchLabel,
}) {
  return (
    <div className={css.field} data-span={span}>
      <label
        className={css.label}
        htmlFor={type === "switch" ? undefined : id}
      >
        {label}
        {required && <span className={css.req}> *</span>}
      </label>

      {type === "textarea" ? (
        <textarea
          id={id}
          className={css.control}
          rows={rows ?? 4}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : type === "switch" ? (
        <button
          type="button"
          id={id}
          className={css.switchRow}
          role="switch"
          aria-checked={Boolean(value)}
          onClick={() => onChange(!value)}
        >
          <span className={css.switchTrack} data-on={Boolean(value)}>
            <span />
          </span>
          <span className={css.switchText}>{switchLabel}</span>
          <span className={css.switchStatus}>
            {value ? "VISIBLE" : "HIDDEN"}
          </span>
        </button>
      ) : (
        <input
          id={id}
          className={css.control}
          type={type}
          value={value}
          placeholder={placeholder}
          min={min}
          step={step}
          onChange={(event) => onChange(event.target.value)}
        />
      )}

      {error ? (
        <p className={css.fieldError}>{error}</p>
      ) : hint ? (
        <p className={css.hint}>{hint}</p>
      ) : null}
    </div>
  );
}

function ImageField({ label, file, onChange, currentUrl, hint }) {
  const [preview, setPreview] = useState("");
  const previewRef = useRef("");
  const inputRef = useRef(null);

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    []
  );

  const pick = (event) => {
    const picked = event.target.files?.[0];
    event.target.value = "";
    if (!picked) return;

    if (previewRef.current) URL.revokeObjectURL(previewRef.current);

    const url = URL.createObjectURL(picked);
    previewRef.current = url;
    setPreview(url);
    onChange(picked);
  };

  const shown = preview || (currentUrl ? fileUrl(currentUrl) : "");

  return (
    <div className={css.field} data-span="full">
      <span className={css.label}>{label}</span>

      <div className={css.upload}>
        <div className={css.uploadPreview}>
          {shown ? (
            <img src={shown} alt="Hotel main preview" />
          ) : (
            <div className={css.uploadPlaceholder}>
              <ImagePlus size={30} />
              <span>NO IMAGE</span>
            </div>
          )}
          <span className={css.uploadGlow} aria-hidden="true" />
        </div>

        <div className={css.uploadInfo}>
          <span className={css.uploadEyebrow}>MAIN VISUAL</span>
          <strong>
            {file ? file.name : shown ? "Current hotel image" : "No image selected"}
          </strong>
          {hint && <span className={css.uploadHint}>{hint}</span>}
        </div>

        <button
          type="button"
          className={`${css.btn} ${css.btnGhost}`}
          onClick={() => inputRef.current?.click()}
        >
          <ImagePlus size={16} />
          {shown ? "Change image" : "Choose image"}
        </button>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={pick}
          hidden
        />
      </div>
    </div>
  );
}

function ConfirmDialog({ open, title, text, busy, onConfirm, onCancel }) {
  const cancelRef = useRef(onCancel);
  const busyRef = useRef(busy);

  useEffect(() => {
    cancelRef.current = onCancel;
    busyRef.current = busy;
  });

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape" && !busyRef.current) cancelRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className={css.overlay}
      onMouseDown={(event) =>
        event.target === event.currentTarget &&
        !busyRef.current &&
        cancelRef.current()
      }
    >
      <div
        className={css.dialog}
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
      >
        <span className={css.dialogIcon}>
          <Trash2 size={23} />
        </span>

        <span className={css.dialogEyebrow}>CONFIRM ACTION</span>
        <h2 className={css.dialogTitle}>{title}</h2>
        <p className={css.dialogText}>{text}</p>

        <div className={css.dialogActions}>
          <button
            type="button"
            className={`${css.btn} ${css.btnGhost}`}
            onClick={onCancel}
            disabled={busy}
          >
            Cancel
          </button>

          <button
            type="button"
            className={`${css.btn} ${css.btnDanger}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? <Spinner /> : <Trash2 size={16} />}
            Delete
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}


function Repeater({
  title,
  number,
  description,
  kind,
  rows,
  onChange,
  makeRow,
  fields,
  addLabel,
  error,
}) {
  const listRef = useRef(null);
  const [flashIndex, setFlashIndex] = useState(-1);
  const flashTimer = useRef(null);

  useEffect(
    () => () => {
      if (flashTimer.current) clearTimeout(flashTimer.current);
    },
    []
  );

  const update = (index, name, value) =>
    onChange(
      rows.map((row, i) => (i === index ? { ...row, [name]: value } : row))
    );

  const remove = (index) => onChange(rows.filter((_, i) => i !== index));

  const add = () => {
    onChange([makeRow(), ...rows]);
    setFlashIndex(0);
    toast.success(`${kind === "achievement" ? "Achievement" : "Core value"} added`);

    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlashIndex(-1), 1700);

    requestAnimationFrame(() => {
      const first = listRef.current?.querySelector(`.${css.row}`);
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  return (
    <Panel
      title={title}
      number={number}
      description={description}
      action={
        <button
          type="button"
          className={`${css.btn} ${css.btnAdd}`}
          onClick={add}
        >
          <Plus size={16} />
          {addLabel}
        </button>
      }
    >
      <Notice>{error}</Notice>

      {rows.length === 0 ? (
        <div className={css.emptyRows}>
          <span className={css.emptyRowsIcon}>
            <Plus size={20} />
          </span>
          <strong>Nothing added yet</strong>
          <p>Use the button above to add your first entry.</p>
        </div>
      ) : (
        <div className={css.rows} ref={listRef}>
          {rows.map((row, index) => (
            <div
              key={index}
              className={css.row}
              data-kind={kind}
              data-flash={flashIndex === index ? "true" : undefined}
            >
              <div className={css.rowTop}>
                <span className={css.rowIndex}>
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className={css.rowLabel}>
                  {kind === "achievement" ? "ACHIEVEMENT" : "CORE VALUE"}
                </span>

                {flashIndex === index && (
                  <span className={css.newBadge}>
                    <Sparkles size={11} />
                    NEW
                  </span>
                )}

                <button
                  type="button"
                  className={css.removeBtn}
                  onClick={() => remove(index)}
                  aria-label="Remove row"
                >
                  <Trash2 size={16} />
                </button>
              </div>

              <div className={css.rowFields}>
                {fields.map((field) => (
                  <label
                    key={field.name}
                    className={css.rowField}
                    data-name={field.name}
                  >
                    <span>{field.label}</span>

                    {field.multiline ? (
                      <textarea
                        className={css.control}
                        rows={3}
                        value={row[field.name]}
                        onChange={(event) =>
                          update(index, field.name, event.target.value)
                        }
                      />
                    ) : (
                      <input
                        className={css.control}
                        type={field.type ?? "text"}
                        value={row[field.name]}
                        onChange={(event) =>
                          update(index, field.name, event.target.value)
                        }
                      />
                    )}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}


function AboutForm({ about, initial, onSaved }) {
  const [form, setForm] = useState(initial);
  const [image, setImage] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const dirty =
    Boolean(image) || JSON.stringify(form) !== JSON.stringify(initial);

  const set = (name) => (value) => {
    setForm((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) =>
      previous[name] ? { ...previous, [name]: undefined } : previous
    );
  };

  const setNested = (group, name) => (value) =>
    setForm((previous) => ({
      ...previous,
      [group]: { ...previous[group], [name]: value },
    }));

  const save = async (event) => {
    event.preventDefault();
    if (saving) return;

    const result = buildValues(form);
    if (result.errors) {
      setErrors(result.errors);
      toast.error(Object.values(result.errors)[0]);
      return;
    }

    setSaving(true);
    try {
      await aboutApi.save(buildAboutForm(result.values, { image }));
      toast.success("About page saved.");
      onSaved();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    setForm(initial);
    setImage(null);
    setErrors({});
  };

  const removeAbout = async () => {
    if (!about?._id || deleting) return;
    setDeleting(true);
    try {
      await aboutApi.remove(about._id);
      toast.success("About content deleted.");
      setConfirmDelete(false);
      onSaved();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  const paragraphs = form.description.split(/\n+/).filter(Boolean);
  const previewName = form.hotelName.trim() || "Your hotel";
  const previewImage = image
    ? URL.createObjectURL(image)
    : about?.mainImage
      ? fileUrl(about.mainImage)
      : "";

  return (
    <form className={css.workspace} onSubmit={save} noValidate>
      <div className={css.sections}>
        <Panel
          number="01"
          title="Hotel identity"
          description="Set the name and introduction guests will see first."
        >
          <div className={css.formGrid}>
            <Field
              id="hotelName"
              label="Hotel name"
              required
              span="full"
              placeholder="Enter your hotel name"
              value={form.hotelName}
              onChange={set("hotelName")}
              error={errors.hotelName}
            />

            <Field
              id="tagline"
              label="Brand tagline"
              span="full"
              placeholder="A sanctuary of quiet luxury"
              value={form.tagline}
              onChange={set("tagline")}
              error={errors.tagline}
              hint="A short line that captures your hotel's personality."
            />

            <Field
              id="description"
              label="Short description"
              type="textarea"
              rows={5}
              required
              span="full"
              hint="Separate paragraphs with a blank line."
              placeholder="Introduce your hotel and the experience you offer..."
              value={form.description}
              onChange={set("description")}
              error={errors.description}
            />

            <Field
              id="ourStory"
              label="Our story"
              type="textarea"
              rows={5}
              span="full"
              placeholder="Tell guests how your journey began..."
              value={form.ourStory}
              onChange={set("ourStory")}
            />
          </div>
        </Panel>

        <Panel
          number="02"
          title="Mission & vision"
          description="Share the purpose behind your hospitality."
        >
          <div className={css.formGrid}>
            <Field
              id="mission"
              label="Our mission"
              type="textarea"
              rows={4}
              placeholder="What do you aim to deliver?"
              value={form.mission}
              onChange={set("mission")}
            />
            <Field
              id="vision"
              label="Our vision"
              type="textarea"
              rows={4}
              placeholder="What future are you working towards?"
              value={form.vision}
              onChange={set("vision")}
            />
          </div>
        </Panel>

        <Panel
          number="03"
          title="Hotel imagery"
          description="Choose the main visual and manage your gallery."
        >
          <div className={css.formGrid}>
            <ImageField
              label="Main hotel image"
              file={image}
              onChange={setImage}
              currentUrl={about?.mainImage}
              hint="JPG, PNG or WEBP. Maximum file size 5 MB."
            />

            <Field
              id="gallery"
              label="Gallery image paths or URLs"
              type="textarea"
              rows={4}
              span="full"
              hint="Add one image path or URL per line."
              placeholder={"/uploads/about/photo-1.jpg\n/uploads/about/photo-2.jpg"}
              value={form.gallery}
              onChange={set("gallery")}
            />
          </div>
        </Panel>

        <Repeater
          number="04"
          title="Our core values"
          description="The principles that define your guest experience."
          kind="value"
          rows={form.coreValues}
          onChange={(rows) => set("coreValues")(rows)}
          makeRow={() => ({ title: "", description: "" })}
          fields={[
            { name: "title", label: "Value title" },
            { name: "description", label: "Description", multiline: true },
          ]}
          addLabel="Add value"
          error={errors.coreValues}
        />

        <Repeater
          number="05"
          title="Achievements"
          description="Highlight important milestones and recognitions."
          kind="achievement"
          rows={form.achievements}
          onChange={(rows) => set("achievements")(rows)}
          makeRow={() => ({ title: "", description: "", year: "" })}
          fields={[
            { name: "title", label: "Achievement title" },
            { name: "year", label: "Year", type: "number" },
            { name: "description", label: "Description", multiline: true },
          ]}
          addLabel="Add achievement"
          error={errors.achievements}
        />

        <Panel
          number="06"
          title="At a glance"
          description="The numbers that tell your hotel's story."
        >
          <Notice>{errors.statistics}</Notice>

          <div className={css.statsGrid}>
            {STAT_FIELDS.map((field, index) => {
              const Icon = field.icon;
              return (
                <div className={css.statField} key={field.name}>
                  <span className={css.statIcon}>
                    <Icon size={16} />
                  </span>
                  <span className={css.statIndex}>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <Field
                    id={`stat-${field.name}`}
                    label={field.label}
                    type="number"
                    min={0}
                    step={1}
                    value={form.statistics[field.name]}
                    onChange={setNested("statistics", field.name)}
                  />
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel
          number="07"
          title="Contact information"
          description="Details displayed in your public About section."
        >
          <div className={css.formGrid}>
            <Field
              id="contact-email"
              label="Email address"
              type="email"
              placeholder="hello@yourhotel.com"
              value={form.contact.email}
              onChange={setNested("contact", "email")}
              error={errors.contactEmail}
            />
            <Field
              id="contact-phone"
              label="Phone number"
              placeholder="+92 300 0000000"
              value={form.contact.phone}
              onChange={setNested("contact", "phone")}
            />
            <Field
              id="contact-address"
              label="Hotel address"
              span="full"
              placeholder="Enter your complete address"
              value={form.contact.address}
              onChange={setNested("contact", "address")}
            />
          </div>
        </Panel>

        <Panel
          number="08"
          title="Publishing"
          description="Control whether this About content is visible publicly."
        >
          <div className={css.publishBox}>
            <div className={css.publishIcon}>
              <CheckCircle2 size={22} />
            </div>
            <div className={css.publishCopy}>
              <strong>About page visibility</strong>
              <p>Choose whether visitors can see this About content.</p>
            </div>
            <Field
              id="isActive"
              label="Visibility"
              type="switch"
              switchLabel="About content is active"
              value={form.isActive}
              onChange={set("isActive")}
            />
          </div>
        </Panel>

        <div className={css.saveBar}>
          <p className={css.saveState} data-dirty={dirty}>
            <i />
            {dirty ? "You have unsaved changes." : "All changes saved."}
          </p>

          <div className={css.saveActions}>
            {about?._id && (
              <button
                type="button"
                className={`${css.btn} ${css.btnDeleteOutline}`}
                onClick={() => setConfirmDelete(true)}
                disabled={saving}
              >
                <Trash2 size={16} />
                Delete content
              </button>
            )}
            <button
              type="button"
              className={`${css.btn} ${css.btnGhost}`}
              onClick={discard}
              disabled={!dirty || saving}
            >
              <RotateCcw size={16} />
              Discard
            </button>
            <button
              type="submit"
              className={`${css.btn} ${css.btnPrimary}`}
              disabled={!dirty || saving}
            >
              {saving ? <Spinner /> : <Save size={16} />}
              Save changes
            </button>
          </div>
        </div>
      </div>

      <aside className={css.preview} aria-label="Live preview">
        <div className={css.previewHeader}>
          <div>
            <span className={css.previewEyebrow}>WEBSITE PREVIEW</span>
            <h2>
              About <em>your hotel</em>
            </h2>
          </div>
          <span className={css.previewLive}>
            <i />
            LIVE
          </span>
        </div>

        <div className={css.previewVisual}>
          {previewImage ? (
            <img src={previewImage} alt="Hotel preview" />
          ) : (
            <div className={css.previewImageEmpty}>
              <Hotel size={42} />
              <span>YOUR HOTEL IMAGE</span>
            </div>
          )}
        </div>

        <div className={css.previewContent}>
          <span className={css.previewSectionLabel}>OUR INTRODUCTION</span>
          <h3>
            {previewName}
            <span>.</span>
          </h3>

          {form.tagline.trim() && (
            <p className={css.previewTagline}>{form.tagline}</p>
          )}

          <div className={css.previewRule} />

          {(paragraphs.length
            ? paragraphs
            : ["Your hotel description will appear here as you type."]
          ).map((paragraph, index) => (
            <p className={css.previewText} key={index}>
              {paragraph}
            </p>
          ))}

          {form.mission.trim() && (
            <blockquote className={css.previewQuote}>
              <span>“</span>
              {form.mission}
            </blockquote>
          )}

          <div className={css.previewStats}>
            {STAT_FIELDS.map((field) => (
              <div className={css.previewStat} key={field.name}>
                <strong>{form.statistics[field.name] || 0}</strong>
                <span>{field.label}</span>
              </div>
            ))}
          </div>

          <div className={css.previewFooter}>
            <Wand2 size={15} />
            <span>CRAFTING MEMORABLE STAYS</span>
          </div>
        </div>
      </aside>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete the About content?"
        text="The About section on the landing page will fall back to its default text and the main image will be removed."
        busy={deleting}
        onConfirm={removeAbout}
        onCancel={() => setConfirmDelete(false)}
      />
    </form>
  );
}


function PageShell({ children }) {
  return (
    <div className={css.page}>
      <header className={css.masthead}>
        <div className={css.mastCopy}>
          <div className={css.eyebrow}>
            <span className={css.eyebrowIcon}>
              <Hotel size={16} />
            </span>
            <span>HOTEL ADMINISTRATION</span>
            <i />
            <span>06 / WEBSITE CONTENT</span>
          </div>

          <h1>
            Manage <span>About</span>
          </h1>

          <p>
            Shape your hotel's story, showcase its values and share the details
            that make every guest experience memorable.
          </p>

          <div className={css.mastFoot}>
            <span>
              <CheckCircle2 size={15} />
              CONTENT MANAGEMENT
            </span>
            <i className={css.mastDivider} />
            <span>YOUR HOTEL · YOUR STORY</span>
          </div>
        </div>

        <div className={css.mastAside}>
          <div className={css.asideDecoration}>
            <div className={css.asideOrbit} />
            <div className={css.asideInner}>
              <BookOpen size={34} />
            </div>
            <Sparkles className={css.asideSparkle} size={17} />
          </div>

          <div className={css.asideCopy}>
            <span>YOUR BRAND STORY</span>
            <strong>Beyond the stay.</strong>
            <small>MAKE IT MEMORABLE</small>
          </div>

          <span className={css.asideNumber}>06</span>
        </div>
      </header>

      {children}
    </div>
  );
}


export default function ManageAbout() {
  const { data, loading, error, refetch } = useFetch(() => aboutApi.get(), []);

  const about = data ?? null;
  const initial = useMemo(() => toForm(about), [about]);

  if (error && !data) {
    return (
      <PageShell>
        <div className={css.state}>
          <span className={css.stateIcon}>
            <AlertCircle size={26} />
          </span>
          <span className={css.stateEyebrow}>CONTENT UNAVAILABLE</span>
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
      </PageShell>
    );
  }

  return (
    <PageShell>
      {loading && !data && !about ? (
        <div className={css.loadingState}>
          <Spinner />
          <span>Preparing your About page...</span>
        </div>
      ) : (
        <AboutForm
          key={`${about?._id ?? "new"}-${about?.updatedAt ?? ""}`}
          about={about}
          initial={initial}
          onSaved={() => refetch()}
        />
      )}
    </PageShell>
  );
}