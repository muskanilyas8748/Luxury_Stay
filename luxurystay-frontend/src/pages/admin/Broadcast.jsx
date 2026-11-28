import { useState } from "react";
import toast from "react-hot-toast";
import { AlertCircle, CircleDot, Megaphone, Radio, Send, Sparkles } from "lucide-react";
import { getErrorMessage } from "../../api/axiosInstance";
import { NOTIFICATION_TYPES, USER_ROLES, notificationsApi } from "../../api/adminPanelApi";
import { titleCase } from "../../components/admin/adminUtils";
import css from "./Broadcast.module.css";

const TYPE_OPTIONS = NOTIFICATION_TYPES.map((value) => ({ value, label: titleCase(value) }));

function Spinner() {
  return <span className={css.spinner} aria-hidden="true" />;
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

function Field({ id, label, type = "text", value, onChange, error, hint, required, rows, placeholder, options }) {
  return (
    <div className={css.field}>
      <label className={css.label} htmlFor={id}>
        {label}
        {required && <span className={css.req}> *</span>}
      </label>

      {type === "textarea" ? (
        <textarea id={id} className={css.control} rows={rows ?? 4} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
      ) : type === "select" ? (
        <select id={id} className={css.control} value={value} onChange={(event) => onChange(event.target.value)}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input id={id} className={css.control} type={type} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
      )}

      {error ? <p className={css.fieldError}>{error}</p> : hint ? <p className={css.hint}>{hint}</p> : null}
    </div>
  );
}

export default function Broadcast() {
  const [form, setForm] = useState({ title: "", message: "", type: "system" });
  const [roles, setRoles] = useState([...USER_ROLES]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [sending, setSending] = useState(false);

  const set = (name) => (value) => {
    setForm((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => (previous[name] ? { ...previous, [name]: undefined } : previous));
    setFormError("");
  };

  const toggleRole = (role) => {
    setRoles((previous) => (previous.includes(role) ? previous.filter((r) => r !== role) : [...previous, role]));
    setErrors((previous) => ({ ...previous, roles: undefined }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (sending) return;

    const found = {};
    const title = form.title.trim();
    const message = form.message.trim();
    if (!title) found.title = "A title is required.";
    else if (title.length > 100) found.title = "Title cannot exceed 100 characters.";
    if (!message) found.message = "A message is required.";
    else if (message.length > 500) found.message = "Message cannot exceed 500 characters.";
    if (roles.length === 0) found.roles = "Choose at least one group of people.";
    setErrors(found);
    if (Object.keys(found).length) return;

    setSending(true);
    setFormError("");
    try {
      const result = await notificationsApi.broadcast({ title, message, type: form.type, roles });
      toast.success(`Sent to ${result?.recipients ?? 0} ${result?.recipients === 1 ? "person" : "people"}.`);
      setForm({ title: "", message: "", type: "system" });
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSending(false);
    }
  };

  const allSelected = roles.length === USER_ROLES.length;
  const messageLength = form.message.trim().length;

  return (
    <div className={css.page}>
      <header className={css.masthead}>
        <div className={css.mastCopy}>
          <div className={css.eyebrow}>
            <span className={css.eyebrowIcon}>
              <Radio size={15} />
            </span>

            <span>HOTEL ADMINISTRATION</span>

            <i />

            <span>03 / COMMUNICATION</span>
          </div>

          <h1>
            Send a <span>Broadcast.</span>
          </h1>

          <p>
            Reach every active person in the roles you choose. Compose a notification, pick your audience
            and deliver it straight to their LuxuryStay notification inbox.
          </p>

          <div className={css.mastFoot}>
            <span>
              <CircleDot size={12} />
              NOTIFICATIONS & AUDIENCE TARGETING
            </span>

            <span className={css.mastDivider} />

            <span>MANAGEMENT CONSOLE</span>
          </div>
        </div>

        <div className={css.mastAside}>
          <div className={css.asideDecoration}>
            <span className={css.asideOrbit} />

            <span className={css.asideInner}>
              <Megaphone size={37} strokeWidth={1} />
            </span>

            <Sparkles className={css.asideSparkle} size={17} />
          </div>

          <div className={css.asideCopy}>
            <span>CRAFTED FOR CLARITY</span>

            <strong>Every voice heard.</strong>

            <small>ANNOUNCEMENTS · INSTANT DELIVERY</small>
          </div>

          <div className={css.asideNumber}>03</div>
        </div>
      </header>

      <div className={css.split}>
        <form className={css.panel} onSubmit={submit} noValidate>
          <div className={css.formGrid}>
            <Banner>{formError}</Banner>

            <div className={css.sectionHead}>
              <h2>Compose</h2>
              <span>What should people read?</span>
            </div>

            <Field id="title" label="Title" required placeholder="Scheduled maintenance tonight" value={form.title} onChange={set("title")} error={errors.title} />

            <Field
              id="message"
              label="Message"
              type="textarea"
              rows={5}
              required
              hint={`${messageLength} / 500`}
              value={form.message}
              onChange={set("message")}
              error={errors.message}
            />

            <Field id="type" label="Type" type="select" options={TYPE_OPTIONS} value={form.type} onChange={set("type")} />

            <div className={css.sectionHead}>
              <h2>Audience</h2>
              <span>Who should receive it?</span>
            </div>

            <div className={css.field}>
              <span className={css.label}>
                Send to<span className={css.req}> *</span>
              </span>
              <div className={css.roleGrid}>
                {USER_ROLES.map((role) => (
                  <label key={role} className={css.roleChip} data-on={roles.includes(role)}>
                    <input type="checkbox" checked={roles.includes(role)} onChange={() => toggleRole(role)} />
                    <span className={css.tick} aria-hidden="true" />
                    {titleCase(role)}
                  </label>
                ))}
              </div>
              <div className={css.roleTools}>
                <button type="button" className={`${css.btn} ${css.btnGhost}`} onClick={() => setRoles(allSelected ? [] : [...USER_ROLES])}>
                  {allSelected ? "Clear all" : "Select everyone"}
                </button>
                {errors.roles && (
                  <small role="alert" className={css.fieldError}>
                    {errors.roles}
                  </small>
                )}
              </div>
            </div>

            <div className={css.sendBar}>
              <p>{roles.length === 0 ? "Nobody selected." : `Will be sent to: ${roles.map(titleCase).join(", ")}.`}</p>
              <button type="submit" className={`${css.btn} ${css.btnPrimary}`} disabled={sending}>
                {sending ? <Spinner /> : <Send size={16} />} Send notification
              </button>
            </div>
          </div>
        </form>

        <aside className={css.preview} aria-label="Preview">
          <p className={css.previewTag}>Live preview</p>

          <div className={css.beacon} aria-hidden="true">
            <i />
            <i />
            <i />
            <span>
              <Megaphone size={26} strokeWidth={1.6} />
            </span>
          </div>

          <div className={css.note}>
            <div className={css.noteTop}>
              <span className={css.noteType}>{titleCase(form.type)}</span>
              <small>Just now</small>
            </div>
            <strong>{form.title.trim() || "Notification title"}</strong>
            <p>{form.message.trim() || "Your message will appear here as you type."}</p>
          </div>

          <p className={css.audience}>
            {roles.length === 0 ? "No recipients selected" : allSelected ? "Everyone will receive this" : `${roles.length} of ${USER_ROLES.length} groups selected`}
          </p>
        </aside>
      </div>
    </div>
  );
}