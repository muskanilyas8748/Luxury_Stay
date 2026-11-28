import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { AlertTriangle, ChevronLeft, ChevronRight, ImagePlus, Search, Star, X } from "lucide-react";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "../../api/adminPanelApi";
import { fileUrl } from "../../utils/fileUrl";
import kit from "../../components/admin/AdminKit.module.css";
import ui from "./Admin.module.css";
import panel from "./AdminPanel.module.css";


export function SearchBox({ value, onChange, placeholder = "Search" }) {
  return (
    <label className={kit.search}>
      <Search size={16} aria-hidden="true" />
      <input type="search" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} aria-label={placeholder} />
    </label>
  );
}

export function FilterSelect({ label, value, onChange, options }) {
  return (
    <label className={panel.filterSelect}>
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div className={kit.skeletons} aria-busy="true">
      {Array.from({ length: rows }, (_, n) => (
        <span key={n} />
      ))}
    </div>
  );
}

export function PagerBar({ page, pages, total, limit, onPage }) {
  const safePages = Math.max(1, pages || 1);
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <footer className={kit.pager}>
      <p>
        Showing {from}–{to} of {total}
      </p>
      <div>
        <button type="button" className={kit.iconBtn} onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeft size={18} />
        </button>
        <span>
          {page} / {safePages}
        </span>
        <button type="button" className={kit.iconBtn} onClick={() => onPage(page + 1)} disabled={page >= safePages} aria-label="Next page">
          <ChevronRight size={18} />
        </button>
      </div>
    </footer>
  );
}


export function Thumb({ src, alt = "", size = 46, round = false }) {
  const [failed, setFailed] = useState(false);
  const url = fileUrl(src);

  return (
    <span className={panel.thumb} data-round={round} style={{ "--size": `${size}px` }}>
      {url && !failed ? <img src={url} alt={alt} loading="lazy" onError={() => setFailed(true)} /> : <ImagePlus size={Math.round(size / 2.6)} strokeWidth={1.4} aria-hidden="true" />}
    </span>
  );
}

export function Stars({ value }) {
  const filled = Math.round(Number(value) || 0);
  return (
    <span className={ui.stars} role="img" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={15} data-on={n <= filled} />
      ))}
    </span>
  );
}

export function FormBanner({ children }) {
  if (!children) return null;
  return (
    <p className={kit.banner} role="alert">
      <AlertTriangle size={16} /> {children}
    </p>
  );
}


export function ImageField({ label = "Image", file, onChange, currentUrl = "", required = false, error, hint }) {
  const inputRef = useRef(null);
  const [preview, setPreview] = useState("");

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview]
  );

  const pick = (event) => {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;

    if (!IMAGE_TYPES.includes(chosen.type)) {
      toast.error("Please choose a JPG, PNG or WEBP image.");
      return;
    }
    if (chosen.size > MAX_IMAGE_BYTES) {
      toast.error("The image must be smaller than 5 MB.");
      return;
    }

    setPreview(URL.createObjectURL(chosen));
    onChange(chosen);
  };

  const clear = () => {
    setPreview("");
    onChange(null);
  };

  const shown = preview || fileUrl(currentUrl);

  return (
    <div className={panel.imageField} data-span="full" data-error={Boolean(error)}>
      <span className={kit.fieldLabel}>
        {label}
        {required && <b> *</b>}
      </span>

      <div className={panel.imageRow}>
        <div className={panel.imageBox}>
          {shown ? <img src={shown} alt="" /> : <ImagePlus size={30} strokeWidth={1.3} aria-hidden="true" />}
        </div>

        <div className={panel.imageSide}>
          <input ref={inputRef} type="file" accept={IMAGE_TYPES.join(",")} onChange={pick} hidden />
          <div className={panel.imageButtons}>
            <button type="button" className="btn btn-secondary btn-pill" onClick={() => inputRef.current?.click()}>
              <ImagePlus size={16} /> {shown ? "Replace image" : "Choose image"}
            </button>
            {file && (
              <button type="button" className="btn btn-secondary btn-pill" onClick={clear}>
                <X size={16} /> Remove new image
              </button>
            )}
          </div>
          <small className={kit.fieldHint}>{file ? file.name : hint ?? "JPG, PNG or WEBP, up to 5 MB."}</small>
          {error && (
            <small className={kit.fieldError} role="alert">
              {error}
            </small>
          )}
        </div>
      </div>
    </div>
  );
}