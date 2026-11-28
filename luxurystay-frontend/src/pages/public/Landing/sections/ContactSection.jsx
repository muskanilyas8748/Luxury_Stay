
import { useMemo } from "react";
import {
  MapPin,
  Phone,
  Mail,
  ArrowUpRight,
  Sparkles,
  ShieldCheck,
} from "lucide-react";

import { useFetch } from "../../../../hooks/useFetch";
import * as publicApi from "../../../../api/publicApi";

import styles from "./ContactSection.module.css";

const normalizeAbout = (payload) => {
  let result = payload;

  for (let i = 0; i < 3; i += 1) {
    if (!result || typeof result !== "object") break;

    if (result.about && typeof result.about === "object") {
      result = result.about;
    } else if (result.data && typeof result.data === "object") {
      result = result.data;
    } else {
      break;
    }
  }

  return result && typeof result === "object" ? result : {};
};

const ContactSection = () => {
  const {
    data: aboutData,
    loading,
    error,
    refetch,
  } = useFetch(() => publicApi.getAbout(), []);

  const about = useMemo(
    () => normalizeAbout(aboutData),
    [aboutData]
  );

  const hotelName =
    typeof about.hotelName === "string" ? about.hotelName.trim() : "";

  const description =
    typeof about.description === "string"
      ? about.description.trim()
      : "";

  const contact =
    about.contact && typeof about.contact === "object"
      ? about.contact
      : {};

  const address =
    typeof contact.address === "string" ? contact.address.trim() : "";

  const phone =
    typeof contact.phone === "string" ? contact.phone.trim() : "";

  const email =
    typeof contact.email === "string" ? contact.email.trim() : "";

  const contactItems = [
    {
      id: "location",
      label: "OUR LOCATION",
      title: address,
      description: "Visit us and experience exceptional hospitality.",
      icon: MapPin,
      href: address
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
        : "",
      action: "Explore location",
      external: true,
    },
    {
      id: "phone",
      label: "PHONE NUMBER",
      title: phone,
      description: "Speak directly with our hospitality team.",
      icon: Phone,
      href: phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : "",
      action: "Call us",
    },
    {
      id: "email",
      label: "EMAIL ADDRESS",
      title: email,
      description: "We would love to hear from you.",
      icon: Mail,
      href: email ? `mailto:${email}` : "",
      action: "Send an email",
    },
  ].filter((item) => Boolean(item.title));

  return (
    <section id="contact" className={styles.section}>
      <div className={styles.backgroundGlow} />
      <div className={styles.backgroundPattern} />

      <div className={styles.container}>
        <header className={styles.headingArea}>
          <div className={styles.eyebrow}>
            <span className={styles.eyebrowLine} />
            <span>WE'RE HERE FOR YOU</span>
            <span className={styles.eyebrowLine} />
          </div>

          <h2 className={styles.sectionTitle}>
            Let's connect !{" "}
            <span>Get in Touch</span>
          </h2>

          <p className={styles.sectionDescription}>
            Whether you're planning your next stay or need
            assistance with a special request, our team is
            always here to help. Reach out and let us make
            your LuxuryStay experience exceptional.
          </p>
        </header>

        <div className={styles.mainGrid}>
          <div className={styles.hotelCard}>
            <div className={styles.hotelCardTop}>
              <div className={styles.hotelBadge}>
                <Sparkles size={14} />
                <span>THE LUXURYSTAY EXPERIENCE</span>
              </div>

              <span className={styles.cardNumber}>01</span>
            </div>

            <div className={styles.hotelContent}>
              <div className={styles.hotelAccent}>
                <span />
                <span />
                <span />
              </div>

              {loading ? (
                <div className={styles.loadingState}>
                  <span className={styles.loader} />
                  <p>Loading hotel information...</p>
                </div>
              ) : error ? (
                <div className={styles.errorState}>
                  <p>Unable to load hotel information.</p>
                  <button onClick={refetch} type="button">
                    Try again <ArrowUpRight size={15} />
                  </button>
                </div>
              ) : (
                <>
                  <span className={styles.hotelOverline}>
                    A PLACE BEYOND EXPECTATIONS
                  </span>

                  <h3 className={styles.hotelName}>
                    {hotelName || "Hotel information unavailable"}
                  </h3>

                  <div className={styles.hotelDivider} />

                  <p className={styles.hotelDescription}>
                    {description ||
                      "Our hotel description is currently unavailable."}
                  </p>
                </>
              )}
            </div>

            <div className={styles.hotelCardBottom}>
              <div className={styles.hotelTrust}>
                <ShieldCheck size={17} />
                <span>EXCEPTIONAL HOSPITALITY, ALWAYS.</span>
              </div>

              <div className={styles.hotelDecoration}>
                <span />
                <span />
              </div>
            </div>
          </div>

          <div className={styles.detailsPanel}>
            <div className={styles.detailsHeader}>
              <div>
                <span className={styles.detailsEyebrow}>
                  CONNECT WITH US
                </span>

                <h3 className={styles.detailsTitle}>
                  We're just <span>one step away.</span>
                </h3>
              </div>

              <div className={styles.detailsIcon}>
                <ArrowUpRight size={22} />
              </div>
            </div>

            {loading ? (
              <div className={styles.detailsLoading}>
                <span className={styles.loader} />
                <span>Loading contact information...</span>
              </div>
            ) : error ? (
              <div className={styles.emptyState}>
                Contact information could not be loaded.
                <button type="button" onClick={refetch}>
                  Reload information
                </button>
              </div>
            ) : contactItems.length > 0 ? (
              <div className={styles.contactList}>
                {contactItems.map((item, index) => {
                  const Icon = item.icon;

                  return (
                    <a
                      key={item.id}
                      href={item.href}
                      target={item.external ? "_blank" : undefined}
                      rel={
                        item.external
                          ? "noopener noreferrer"
                          : undefined
                      }
                      className={styles.contactCard}
                      style={{ "--item-index": index }}
                      aria-label={`${item.action}: ${item.title}`}
                    >
                      <div className={styles.contactIcon}>
                        <Icon size={21} strokeWidth={1.5} />
                      </div>

                      <div className={styles.contactInfo}>
                        <span className={styles.contactLabel}>
                          {item.label}
                        </span>

                        <strong className={styles.contactValue}>
                          {item.title}
                        </strong>

                        <span className={styles.contactDescription}>
                          {item.description}
                        </span>
                      </div>

                      <div className={styles.contactArrow}>
                        <ArrowUpRight size={17} />
                      </div>
                    </a>
                  );
                })}
              </div>
            ) : (
              <div className={styles.emptyState}>
                No contact details have been added yet.
              </div>
            )}

            <div className={styles.detailsFooter}>
              <span className={styles.footerDot} />
              <span>WE LOOK FORWARD TO HEARING FROM YOU</span>
            </div>
          </div>
        </div>

        <div className={styles.bottomSignature}>
          <span className={styles.signatureLine} />
          <span>THE ART OF EXCEPTIONAL HOSPITALITY</span>
          <span className={styles.signatureLine} />
        </div>
      </div>
    </section>
  );
};

export default ContactSection;
