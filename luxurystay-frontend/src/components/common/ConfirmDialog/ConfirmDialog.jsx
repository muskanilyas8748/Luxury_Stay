import { AlertTriangle, HelpCircle, Trash2 } from "lucide-react";
import Modal from "../Modal/Modal";
import Button from "../Button/Button";
import styles from "./ConfirmDialog.module.css";

const ICONS = {
  danger: <Trash2 size={30} />,
  warning: <AlertTriangle size={30} />,
  info: <HelpCircle size={30} />,
};

export default function ConfirmDialog({
  open,
  title = "Are you sure?",
  message,
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "danger",
  loading = false,
  onConfirm,
  onCancel,
}) {
  const handleClose = () => {
    if (!loading) onCancel?.();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="sm"
      hideHeader
      closeOnOverlay={!loading}
      ariaLabel={title}
    >
      <div className={`${styles.wrap} ${styles[variant]}`}>
        <div className={styles.orb} aria-hidden="true">
          <span className={styles.ring} />
          <span className={`${styles.ring} ${styles.ring2}`} />
          <span className={styles.icon}>{ICONS[variant] || ICONS.info}</span>
        </div>

        <h3 className={styles.title}>{title}</h3>
        {message && <p className={styles.message}>{message}</p>}

        <div className={styles.actions}>
          <Button variant="secondary" onClick={handleClose} disabled={loading} fullWidth>
            {cancelText}
          </Button>
          <Button
            variant={variant === "danger" ? "danger" : "primary"}
            onClick={onConfirm}
            loading={loading}
            fullWidth
          >
            {confirmText}
          </Button>
        </div>
      </div>
    </Modal>
  );
}