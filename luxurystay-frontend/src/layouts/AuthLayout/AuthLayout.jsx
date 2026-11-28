import { useEffect, useState } from "react";
import { Link, Outlet } from "react-router-dom";
import {
  ArrowUpRight,
  CalendarCheck,
  CheckCircle2,
  ConciergeBell,
  KeyRound,
  LogOut,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import styles from "./AuthLayout.module.css";
import Logo from "../../components/common/Logo/Logo";
import backgroundImage from "../../assets/images/background.webp";

const STEPS = [
  {
    label: "Reserve",
    icon: CalendarCheck,
    title: "Your stay begins here",
    description:
      "Explore beautiful rooms and reserve with a simple, seamless experience.",
  },
  {
    label: "Arrive",
    icon: KeyRound,
    title: "A welcome worth remembering",
    description:
      "A smooth arrival and comfortable check-in, every detail prepared.",
  },
  {
    label: "Experience",
    icon: Sparkles,
    title: "Comfort in every detail",
    description:
      "Personalized hospitality and room service for a relaxing stay.",
  },
  {
    label: "Depart",
    icon: LogOut,
    title: "Until we meet again",
    description:
      "Check out effortlessly and leave with wonderful memories.",
  },
];

const PERKS = [
  { icon: ConciergeBell, title: "24/7 Concierge", text: "Always at your service" },
  { icon: ShieldCheck, title: "Secure Booking", text: "Details protected" },
  { icon: KeyRound, title: "Easy Check-in", text: "Smooth arrival" },
];

const STEP_DURATION = 5000;

function AuthLayout() {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const reduceMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (reduceMotion) return undefined;

    const timer = window.setInterval(() => {
      setActiveStep((current) => (current + 1) % STEPS.length);
    }, STEP_DURATION);

    return () => window.clearInterval(timer);
  }, [activeStep]);

  return (
    <main className={styles.authLayout}>
      <img
        src={backgroundImage}
        alt=""
        aria-hidden="true"
        className={styles.backgroundImage}
      />
      <div className={styles.backgroundOverlay} />

      <div className={styles.layoutContainer}>
        <section className={styles.journeySection}>
          <div className={styles.journeyContent}>
            <div className={styles.journeyEyebrow}>
              <span className={styles.eyebrowLine} />
              <span>THE GUEST EXPERIENCE</span>
            </div>

            <h1 className={styles.journeyHeading}>
              Your Luxury <span>Journey.</span>
            </h1>

            <p className={styles.journeyIntro}>
              From the moment you reserve to the moment you depart,
              hospitality designed around you.
            </p>

            <div className={styles.steps}>
              {STEPS.map((item, index) => {
                const Icon = item.icon;
                const isActive = index === activeStep;
                const isCompleted = index < activeStep;

                return (
                  <button
                    type="button"
                    key={item.label}
                    className={`${styles.stepItem} ${
                      isActive ? styles.activeStep : ""
                    } ${isCompleted ? styles.completedStep : ""}`}
                    onClick={() => setActiveStep(index)}
                    aria-current={isActive ? "step" : undefined}
                  >
                    <span className={styles.stepIcon}>
                      {isCompleted ? (
                        <CheckCircle2 size={19} />
                      ) : (
                        <Icon size={19} strokeWidth={1.6} />
                      )}
                    </span>

                    <span className={styles.stepLabel}>
                      <span className={styles.stepNumber}>
                        STEP 0{index + 1}
                      </span>
                      <span className={styles.stepName}>{item.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className={styles.stepDetail} key={activeStep}>
              <span className={styles.stepTitle}>{STEPS[activeStep].title}</span>
              <p className={styles.stepText}>{STEPS[activeStep].description}</p>
            </div>

            <div className={styles.perks}>
              {PERKS.map((perk) => {
                const PerkIcon = perk.icon;

                return (
                  <div className={styles.perk} key={perk.title}>
                    <span className={styles.perkIcon}>
                      <PerkIcon size={17} strokeWidth={1.5} />
                    </span>

                    <span className={styles.perkText}>
                      <strong>{perk.title}</strong>
                      <small>{perk.text}</small>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className={styles.journeyFooter}>
            <span>MADE FOR MEMORABLE STAYS</span>
            <span className={styles.footerDivider} />
            <span>KARACHI · PAKISTAN</span>
          </div>
        </section>

        <section className={styles.formSection}>
          <div className={styles.formTop}>
            <Link to="/" className={styles.logoLink}>
              <Logo className={styles.logo} />
            </Link>

            <Link to="/" className={styles.backLink}>
              <span>Back to website</span>
              <ArrowUpRight size={14} />
            </Link>
          </div>

          <div className={styles.formCard}>
            <div className={styles.formCardTop}>
              <span className={styles.formAccent} />
              <span>WELCOME TO LUXURYSTAY</span>
              <Sparkles size={14} />
            </div>

            <div className={styles.formWrapper}>
              <Outlet />
            </div>
          </div>

          <div className={styles.formFooter}>
            <span>© {new Date().getFullYear()} LuxuryStay Hospitality</span>

            <span className={styles.secureText}>
              <ShieldCheck size={14} />
              Secure &amp; Private
            </span>
          </div>
        </section>
      </div>
    </main>
  );
}

export default AuthLayout;