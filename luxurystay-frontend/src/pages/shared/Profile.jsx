import { useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  AlertCircle,
  Camera,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Phone,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";

import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import {
  changeMyAccountPassword,
  getMyAccount,
  removeMyImage,
  updateMyAccount,
  uploadMyImage,
} from "../../api/userApi";
import { mediaUrl } from "../../api/guestApi";
import { formatDate } from "../../utils/formatters";
import { titleCase } from "../../components/admin/adminUtils";

import Button from "../../components/common/Button/Button";
import ConfirmDialog from "../../components/common/ConfirmDialog/ConfirmDialog";

import styles from "./Profile.module.css";

const MAX_IMAGE = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const initialsOf = (name) =>
  String(name ?? "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "U";

const strengthOf = (password) => {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return Math.min(4, score);
};

const STRENGTH_LABEL = ["Too short", "Weak", "Fair", "Good", "Strong"];

export default function Profile() {
  const { user, updateUser } = useAuth() ?? {};
  const fileRef = useRef(null);

  const { data, loading, error, refetch } = useFetch(getMyAccount, []);
  const account = data?.user ?? user ?? {};
  const roleLabel = titleCase(account.role ?? user?.role ?? "staff");

  const saved = useMemo(() => ({ name: account.name ?? "", phone: account.phone ?? "" }), [account.name, account.phone]);
  const [edits, setEdits] = useState({});
  const form = useMemo(() => ({ ...saved, ...edits }), [saved, edits]);

  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const dirty = useMemo(() => Object.keys(form).some((key) => form[key] !== saved[key]), [form, saved]);

  const setField = (key) => (event) => {
    const { value } = event.target;
    setEdits((prev) => ({ ...prev, [key]: value }));
    setFormError("");
  };

  const saveDetails = async (event) => {
    event.preventDefault();
    if (saving) return;

    const name = form.name.trim();
    const phone = form.phone.trim();
    if (name.length < 2 || name.length > 100) return setFormError("Your name must contain 2 to 100 characters.");
    if (phone.length > 30) return setFormError("The phone number is too long.");

    setSaving(true);
    setFormError("");
    try {
      const result = await updateMyAccount({ name, phone });
      updateUser?.({ name: result.user?.name ?? name, phone: result.user?.phone ?? phone });
      toast.success(result.message || "Profile updated.");
      await refetch?.();
      setEdits({});
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const [photoBusy, setPhotoBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const pickPhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!IMAGE_TYPES.includes(file.type)) return toast.error("Only JPG, PNG and WEBP images are allowed.");
    if (file.size > MAX_IMAGE) return toast.error("The image must be 5 MB or smaller.");

    setPhotoBusy(true);
    try {
      const result = await uploadMyImage(file);
      updateUser?.({ profileImage: result.user?.profileImage });
      toast.success(result.message || "Photo updated.");
      await refetch?.();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setPhotoBusy(false);
    }
  };

  const dropPhoto = async () => {
    setPhotoBusy(true);
    try {
      const result = await removeMyImage();
      updateUser?.({ profileImage: "" });
      toast.success(result?.message || "Photo removed.");
      setConfirmRemove(false);
      await refetch?.();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setPhotoBusy(false);
    }
  };

  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [showPw, setShowPw] = useState(false);
  const [pwError, setPwError] = useState("");
  const [pwBusy, setPwBusy] = useState(false);

  const strength = strengthOf(pw.next);

  const savePassword = async (event) => {
    event.preventDefault();
    if (pwBusy) return;

    if (!pw.current) return setPwError("Please enter your current password.");
    if (pw.next.length < 8) return setPwError("The new password must contain at least 8 characters.");
    if (pw.next === pw.current) return setPwError("The new password must be different from the current one.");
    if (pw.next !== pw.confirm) return setPwError("The new passwords do not match.");

    setPwBusy(true);
    setPwError("");
    try {
      const result = await changeMyAccountPassword({ currentPassword: pw.current, newPassword: pw.next });
      toast.success(result?.message || "Password changed.");
      setPw({ current: "", next: "", confirm: "" });
    } catch (err) {
      setPwError(getErrorMessage(err));
    } finally {
      setPwBusy(false);
    }
  };

  if (loading && !data && !user) {
    return (
      <div className={styles.page} aria-busy="true" aria-label="Loading your profile">
        <div className={`${styles.skel} ${styles.skelHead}`} />
        <div className={`${styles.skel} ${styles.skelForm}`} />
      </div>
    );
  }

  if (error && !data && !user) {
    return (
      <div className={styles.page}>
        <div className={styles.empty} role="alert">
          <AlertCircle size={32} strokeWidth={1.2} />
          <h2>We could not load your profile</h2>
          <p>{error}</p>
          <Button leftIcon={<RefreshCw size={15} />} onClick={() => refetch?.()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const photo = account.profileImage ? mediaUrl(account.profileImage) : "";

  return (
    <div className={styles.page}>
      <header className={styles.identity}>
        <span className={styles.headGlow} aria-hidden="true" />
        <span className={styles.headGrid} aria-hidden="true" />
        <span className={styles.headDust} aria-hidden="true" />
        <span className={styles.headSq1} aria-hidden="true" />
        <span className={styles.headSq2} aria-hidden="true" />
        <span className={styles.headSq3} aria-hidden="true" />
        <span className={styles.headRailTop} aria-hidden="true" />
        <span className={styles.headRailBottom} aria-hidden="true" />
        <span className={styles.headCornerTL} aria-hidden="true" />
        <span className={styles.headCornerBR} aria-hidden="true" />

        <div className={styles.avatarWrap}>
          <div className={styles.avatar} data-busy={photoBusy}>
            {photo ? <img src={photo} alt={`${account.name}'s profile`} /> : <span>{initialsOf(account.name)}</span>}
          </div>

          <button
            type="button"
            className={styles.camera}
            onClick={() => fileRef.current?.click()}
            disabled={photoBusy}
            aria-label="Change profile photo"
          >
            <Camera size={16} />
          </button>
          <input ref={fileRef} type="file" accept={IMAGE_TYPES.join(",")} hidden onChange={pickPhoto} />
        </div>

        <div className={styles.identityText}>
          <p className={styles.eyebrow}>
            <span className={styles.eyebrowMark} aria-hidden="true" />
            <Sparkles size={13} /> {roleLabel} profile
          </p>
          <h1>{account.name}</h1>
          <ul>
            <li>
              <Mail size={14} /> {account.email}
            </li>
            {account.createdAt && (
              <li>
                <ShieldCheck size={14} /> Member since {formatDate(account.createdAt)}
              </li>
            )}
          </ul>

          <div className={styles.photoActions}>
            <Button size="sm" variant="secondary" leftIcon={<Camera size={14} />} loading={photoBusy} onClick={() => fileRef.current?.click()}>
              {photo ? "Change photo" : "Upload photo"}
            </Button>
            {photo && (
              <Button size="sm" variant="ghost" leftIcon={<Trash2 size={14} />} disabled={photoBusy} onClick={() => setConfirmRemove(true)}>
                Remove
              </Button>
            )}
            <small>JPG, PNG or WEBP, up to 5 MB</small>
          </div>
        </div>
      </header>

      <div className={styles.columns}>
        <form className={styles.card} onSubmit={saveDetails} noValidate>
          <h2 className={styles.cardTitle}>
            <span>
              <User size={16} />
            </span>
            Personal details
          </h2>

          <div className={styles.fields}>
            <label className={`${styles.field} ${styles.wide}`}>
              <span>Full name</span>
              <input value={form.name} maxLength={100} onChange={setField("name")} autoComplete="name" />
            </label>

            <label className={`${styles.field} ${styles.wide}`}>
              <span>
                <Mail size={12} /> Email
              </span>
              <input value={account.email ?? ""} disabled readOnly />
              <small>Your email is your sign-in and cannot be changed here.</small>
            </label>

            <label className={`${styles.field} ${styles.wide}`}>
              <span>
                <Phone size={12} /> Phone
              </span>
              <input value={form.phone} maxLength={30} onChange={setField("phone")} autoComplete="tel" placeholder="+92 300 1234567" />
            </label>
          </div>

          {formError && (
            <p className={styles.formError} role="alert">
              <AlertCircle size={15} /> {formError}
            </p>
          )}

          <div className={styles.formFoot}>
            {dirty && <span className={styles.unsaved}>You have unsaved changes</span>}
            <Button type="submit" leftIcon={<Save size={15} />} loading={saving} disabled={!dirty}>
              Save changes
            </Button>
          </div>
        </form>

        <form className={`${styles.card} ${styles.sticky}`} onSubmit={savePassword} noValidate>
          <h2 className={styles.cardTitle}>
            <span>
              <KeyRound size={16} />
            </span>
            Password &amp; security
          </h2>

          <div className={styles.fields} data-single="true">
            {[
              ["current", "Current password", "current-password"],
              ["next", "New password", "new-password"],
              ["confirm", "Confirm new password", "new-password"],
            ].map(([key, label, auto]) => (
              <label key={key} className={styles.field}>
                <span>{label}</span>
                <div className={styles.pwBox}>
                  <input
                    type={showPw ? "text" : "password"}
                    value={pw[key]}
                    autoComplete={auto}
                    onChange={(e) => {
                      setPw((prev) => ({ ...prev, [key]: e.target.value }));
                      setPwError("");
                    }}
                  />
                </div>
              </label>
            ))}
          </div>

          <button type="button" className={styles.showPw} onClick={() => setShowPw((v) => !v)}>
            {showPw ? <EyeOff size={14} /> : <Eye size={14} />} {showPw ? "Hide" : "Show"} passwords
          </button>

          {pw.next && (
            <div className={styles.meter} data-level={strength} aria-live="polite">
              <div>
                {[0, 1, 2, 3].map((n) => (
                  <span key={n} data-on={n < strength} />
                ))}
              </div>
              <small>{STRENGTH_LABEL[strength]}</small>
            </div>
          )}

          <ul className={styles.rules}>
            <li data-ok={pw.next.length >= 8}>
              <Check size={12} /> At least 8 characters
            </li>
            <li data-ok={Boolean(pw.next) && pw.next !== pw.current}>
              <Check size={12} /> Different from the current one
            </li>
            <li data-ok={Boolean(pw.confirm) && pw.next === pw.confirm}>
              <Check size={12} /> Both entries match
            </li>
          </ul>

          {pwError && (
            <p className={styles.formError} role="alert">
              <AlertCircle size={15} /> {pwError}
            </p>
          )}

          <Button type="submit" leftIcon={<ShieldCheck size={15} />} loading={pwBusy}>
            Update password
          </Button>
        </form>
      </div>

      <ConfirmDialog
        open={confirmRemove}
        variant="danger"
        title="Remove profile photo?"
        message="Your initials will be shown instead."
        confirmText="Remove"
        loading={photoBusy}
        onConfirm={dropPhoto}
        onCancel={() => setConfirmRemove(false)}
      />
    </div>
  );
}
