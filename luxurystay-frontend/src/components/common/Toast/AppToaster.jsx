import { Toaster } from "react-hot-toast";

/*
  The ONE toaster of the whole app (glass look).
  It is mounted once in App.jsx, so every page, every layout and the
  sign-in / register screens show their toasts through this same component.
  Colours come only from src/styles/variables.css.
*/

const glass = (accent) => ({
  background: "rgb(var(--purple-rgb) / 0.55)",
  color: "var(--text-strong)",

  border: `1px solid ${accent}`,
  borderRadius: 0,
  padding: "14px 18px",

  fontFamily: "var(--font-body)",
  fontSize: "13px",
  fontWeight: 500,
  letterSpacing: "0.2px",
  lineHeight: 1.6,

  boxShadow: `0 16px 44px rgb(8 3 10 / 0.38), inset 0 1px 0 rgb(var(--ivory-rgb) / 0.1), inset 4px 0 0 ${accent}`,

  backdropFilter: "blur(22px) saturate(150%)",
  WebkitBackdropFilter: "blur(22px) saturate(150%)",

  minWidth: "280px",
  maxWidth: "min(400px, calc(100vw - 32px))",
});

const TOAST_OPTIONS = {
  duration: 4000,
  ariaProps: { role: "status", "aria-live": "polite" },

  style: glass("var(--border-strong)"),

  success: {
    duration: 3500,
    style: glass("var(--success)"),
    iconTheme: { primary: "var(--success)", secondary: "var(--midnight-purple)" },
  },

  error: {
    duration: 5000,
    ariaProps: { role: "alert", "aria-live": "assertive" },
    style: glass("var(--danger)"),
    iconTheme: { primary: "var(--danger)", secondary: "var(--midnight-purple)" },
  },

  loading: {
    style: glass("var(--champagne-gold)"),
    iconTheme: { primary: "var(--champagne-gold)", secondary: "var(--midnight-purple)" },
  },
};

export default function AppToaster() {
  return (
    <Toaster
      position="top-right"
      reverseOrder={false}
      gutter={12}
      containerStyle={{
        top: "calc(var(--topbar-h, var(--navbar-h, 72px)) + 14px)",
        right: "22px",
        zIndex: 99999,
      }}
      toastOptions={TOAST_OPTIONS}
    />
  );
}