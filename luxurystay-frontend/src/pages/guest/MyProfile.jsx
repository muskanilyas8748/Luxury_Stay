import { useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  AlertCircle,
  Camera,
  Check,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Globe2,
  KeyRound,
  Mail,
  MapPin,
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
  changeMyPassword,
  exportMyData,
  getMyProfile,
  mediaUrl,
  removeProfileImage,
  updateMyProfile,
  uploadProfileImage,
} from "../../api/guestApi";
import { formatDate } from "../../utils/formatters";
import { downloadMyDataExcel, downloadMyDataPdf } from "../../utils/exportMyData";

import Button from "../../components/common/Button/Button";
import ConfirmDialog from "../../components/common/ConfirmDialog/ConfirmDialog";

import styles from "./MyProfile.module.css";

const MAX_IMAGE = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const BED_OPTIONS = [
  { value: "", label: "No preference" },
  { value: "single", label: "Single" },
  { value: "double", label: "Double" },
  { value: "queen", label: "Queen" },
  { value: "king", label: "King" },
  { value: "twin", label: "Twin" },
];

const FLOOR_OPTIONS = [
  { value: "", label: "No preference" },
  { value: "low", label: "Lower floors" },
  { value: "high", label: "Higher floors" },
  { value: "quiet", label: "Quiet location" },
];

const initialsOf = (name) =>
  String(name ?? "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "G";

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

const buildForm = (data) => {
  const prefs = data?.profile?.preferences ?? {};
  return {
    name: data?.user?.name ?? "",
    phone: data?.user?.phone ?? "",
    address: data?.profile?.address ?? "",
    nationality: data?.profile?.nationality ?? "",
    bedPreference: prefs.bedPreference ?? "",
    floorPreference: prefs.floorPreference ?? "",
    dietary: prefs.dietary ?? "",
    specialNeeds: prefs.specialNeeds ?? "",
  };
};

export default function MyProfile() {
  const { user, updateUser } = useAuth();
  const fileRef = useRef(null);

  const { data, loading, error, refetch } = useFetch(getMyProfile, []);

  const account = data?.user ?? user ?? {};
  const profile = data?.profile;

  const saved = useMemo(() => buildForm(data), [data]);
  const [edits, setEdits] = useState({});
  const form = useMemo(() => ({ ...saved, ...edits }), [saved, edits]);

  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const dirty = useMemo(
    () => Object.keys(form).some((key) => form[key] !== saved[key]),
    [form, saved]
  );

  const setField = (key) => (event) => {
    const { value } = event.target;
    setEdits((prev) => ({ ...prev, [key]: value }));
    setFormError("");
  };

  const saveDetails = async (event) => {
    event.preventDefault();
    if (saving) return;

    const name = form.name.trim();
    if (name.length < 2 || name.length > 100) {
      return setFormError("Your name must contain 2 to 100 characters.");
    }

    setSaving(true);
    setFormError("");

    try {
      const preferences = {
        ...(profile?.preferences ?? {}),
        bedPreference: form.bedPreference,
        floorPreference: form.floorPreference,
        dietary: form.dietary.trim(),
        specialNeeds: form.specialNeeds.trim(),
      };

      const response = await updateMyProfile({
        name,
        phone: form.phone.trim(),
        address: form.address.trim(),
        nationality: form.nationality.trim(),
        preferences,
      });

      updateUser?.({ name: response.user?.name ?? name, phone: response.user?.phone ?? form.phone.trim() });
      toast.success(response.message || "Profile updated.");
      await refetch();
      setEdits({});
    } catch (err) {
      setFormError(getErrorMessage(err));
      toast.error(getErrorMessage(err));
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

    if (!IMAGE_TYPES.includes(file.type)) {
      return toast.error("Only JPG, PNG and WEBP images are allowed.");
    }
    if (file.size > MAX_IMAGE) {
      return toast.error("The image must be 5 MB or smaller.");
    }

    setPhotoBusy(true);
    try {
      const response = await uploadProfileImage(file);
      updateUser?.({ profileImage: response.user?.profileImage });
      toast.success(response.message || "Photo updated.");
      await refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setPhotoBusy(false);
    }
  };

  const dropPhoto = async () => {
    setPhotoBusy(true);
    try {
      const response = await removeProfileImage();
      updateUser?.({ profileImage: response.user?.profileImage ?? "" });
      toast.success(response.message || "Photo removed.");
      setConfirmRemove(false);
      await refetch();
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

  // "" | "excel" | "pdf"  (which file is being prepared right now)
  const [exporting, setExporting] = useState("");

  const downloadMyData = async (kind) => {
    if (exporting) return;
    setExporting(kind);

    try {
      const response = await exportMyData();

      if (kind === "excel") await downloadMyDataExcel(response.data);
      else await downloadMyDataPdf(response.data);

      toast.success(kind === "excel" ? "Your Excel file has been downloaded." : "Your PDF has been downloaded.");
    } catch (err) {
      toast.error(getErrorMessage(err) || "We could not create your file. Please try again.");
    } finally {
      setExporting("");
    }
  };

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
      const response = await changeMyPassword({ currentPassword: pw.current, newPassword: pw.next });
      toast.success(response.message || "Password changed.");
      setPw({ current: "", next: "", confirm: "" });
    } catch (err) {
      setPwError(getErrorMessage(err));
    } finally {
      setPwBusy(false);
    }
  };

  if (loading && !data) {
    return (
      <div className={styles.page} aria-busy="true" aria-label="Loading your profile">
        <div className={`${styles.skel} ${styles.skelHead}`} />
        <div className={`${styles.skel} ${styles.skelForm}`} />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className={styles.page}>
        <div className={styles.empty} role="alert">
          <AlertCircle size={32} strokeWidth={1.2} />
          <h2>We could not load your profile</h2>
          <p>{error}</p>
          <Button leftIcon={<RefreshCw size={15} />} onClick={() => refetch()}>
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
            <Sparkles size={13} /> Guest profile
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
            <label className={styles.field}>
              <span>Full name</span>
              <input value={form.name} maxLength={100} onChange={setField("name")} autoComplete="name" />
            </label>

            <label className={styles.field}>
              <span>
                <Mail size={12} /> Email
              </span>
              <input value={account.email ?? ""} disabled readOnly />
              <small>Your email is your sign-in and cannot be changed here.</small>
            </label>

            <label className={styles.field}>
              <span>
                <Phone size={12} /> Phone
              </span>
              <input value={form.phone} maxLength={30} onChange={setField("phone")} autoComplete="tel" placeholder="+92 300 1234567" />
            </label>

            <label className={styles.field}>
              <span>
                <Globe2 size={12} /> Nationality
              </span>
              <input value={form.nationality} maxLength={100} onChange={setField("nationality")} placeholder="Pakistani" />
            </label>

            <label className={`${styles.field} ${styles.wide}`}>
              <span>
                <MapPin size={12} /> Address
              </span>
              <textarea rows={2} value={form.address} maxLength={300} onChange={setField("address")} autoComplete="street-address" />
              <small>{form.address.length}/300</small>
            </label>
          </div>

          <h3 className={styles.subTitle}>Stay preferences</h3>
          <p className={styles.hint}>We share these with the front desk so your room is ready the way you like it.</p>

          <div className={styles.fields}>
            <label className={styles.field}>
              <span>Bed preference</span>
              <select value={form.bedPreference} onChange={setField("bedPreference")}>
                {BED_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.field}>
              <span>Room location</span>
              <select value={form.floorPreference} onChange={setField("floorPreference")}>
                {FLOOR_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.field}>
              <span>Dietary needs</span>
              <input value={form.dietary} maxLength={200} onChange={setField("dietary")} placeholder="Vegetarian, no nuts…" />
            </label>

            <label className={styles.field}>
              <span>Special needs</span>
              <input value={form.specialNeeds} maxLength={200} onChange={setField("specialNeeds")} placeholder="Accessibility, allergies…" />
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

          <div className={styles.dataBox}>
            <strong>Your data</strong>
            <p>Download a copy of the personal information, bookings, invoices and requests the hotel holds about you, as an Excel sheet or a PDF report.</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <Button
                type="button"
                variant="secondary"
                leftIcon={<FileSpreadsheet size={15} />}
                loading={exporting === "excel"}
                disabled={Boolean(exporting) && exporting !== "excel"}
                onClick={() => downloadMyData("excel")}
              >
                Download Excel
              </Button>
              <Button
                type="button"
                variant="secondary"
                leftIcon={<FileText size={15} />}
                loading={exporting === "pdf"}
                disabled={Boolean(exporting) && exporting !== "pdf"}
                onClick={() => downloadMyData("pdf")}
              >
                Download PDF
              </Button>
            </div>
          </div>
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