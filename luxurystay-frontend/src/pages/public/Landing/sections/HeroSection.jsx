
import { useEffect, useState } from "react";
import styles from "./HeroSection.module.css";

import { useTheme } from "../../../../context/ThemeContext";

import hero1 from "../../../../assets/images/hero1.webp";
import hero2 from "../../../../assets/images/hero2.webp";
import hero3 from "../../../../assets/images/hero3.webp";

const slides = [

{
  image: hero1,
  eyebrow: "WELCOME TO LUXURY",
  title: "A New Standard of Luxury and",
  highlight: "Absolute Elegance",
  description:
    "Discover a world where luxury, comfort, and thoughtful hospitality come together. Enjoy beautifully designed rooms, elegant surroundings, exceptional dining, and personalized services. Every detail is carefully crafted to make your stay relaxing, refreshing, and truly unforgettable.",
  signature: "A STAY BEYOND EXPECTATIONS",
  number: "01",
  label: "THE ART OF LUXURY",
},
{
  image: hero2,
  eyebrow: "COMFORT MEETS ELEGANCE",
  title: "Sophisticated Living Meets",
  highlight: "Serene Luxury and Comfort",
  description:
    "Step into an atmosphere where timeless elegance meets complete relaxation. From thoughtfully designed interiors to warm and welcoming service, every experience is created around your comfort. Discover peaceful spaces, enjoy meaningful moments, and make every stay feel special.",
  signature: "YOUR COMFORT, OUR PRIORITY",
  number: "02",
  label: "TIMELESS COMFORT",
},
{
  image: hero3,
  eyebrow: "A WORLD OF HOSPITALITY",
  title: "Hospitality Designed to Make",
  highlight: "Every Moment Extraordinary",
  description:
    "Whether you are travelling for business or planning a peaceful getaway, discover hospitality that goes beyond expectations. Experience elegant spaces, attentive service, modern facilities, and thoughtful details that make you feel at home. Because every moment of your stay deserves to be exceptional.",
  signature: "MADE FOR MEMORABLE MOMENTS",
  number: "03",
  label: "PERSONALIZED HOSPITALITY",
}

];

const HeroSection = () => {
  const { colors, gradients } = useTheme();

  const [activeIndex, setActiveIndex] = useState(0);

  const activeSlide = slides[activeIndex];

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((current) => (current + 1) % slides.length);
    }, 7000);

    return () => clearInterval(timer);
  }, []);

  const goToPrevious = () => {
    setActiveIndex((current) =>
      current === 0 ? slides.length - 1 : current - 1
    );
  };

  const goToNext = () => {
    setActiveIndex((current) => (current + 1) % slides.length);
  };

  const themeStyles = {
    "--hero-purple": colors.midnightPurple,
    "--hero-black": colors.blackBackground,
    "--hero-brown": colors.darkBrown,
    "--hero-warm-brown": colors.warmBrown,
    "--hero-bronze": colors.bronzeGold,
    "--hero-champagne": colors.champagneGold,
    "--hero-ivory": colors.warmIvory,
    "--hero-gold-gradient": gradients.gold,
    "--hero-midnight-gradient": gradients.midnight,
    "--hero-surface-gradient": gradients.surface,
  };

  return (
    <section className={styles.hero} style={themeStyles}>
      <div className={styles.sceneContainer}>
        {slides.map((slide, index) => (
          <div
            key={slide.number}
            className={`${styles.scene} ${
              activeIndex === index ? styles.activeScene : ""
            }`}
            style={{
              backgroundImage: `url(${slide.image})`,
            }}
            aria-hidden={activeIndex !== index}
          />
        ))}
      </div>

      <div className={styles.darkOverlay} />
      <div className={styles.leftGradient} />
      <div className={styles.bottomGradient} />
      <div className={styles.vignette} />

      <div className={styles.contentWrapper}>
        <div className={styles.content} key={activeSlide.number}>
          <div className={styles.eyebrow}>
            <span className={styles.eyebrowLine} />
            <span>{activeSlide.eyebrow}</span>
          </div>

          <h1
            className={styles.heading}
            aria-label={`${activeSlide.title} ${activeSlide.highlight}`}
          >
            <span className={styles.sharedInitial} aria-hidden="true">
              {activeSlide.title.charAt(0)}
            </span>

            <span className={styles.headingTitle}>
              {activeSlide.title.slice(1)}
            </span>

            <span className={styles.highlight}>
              {activeSlide.highlight.slice(1)}
            </span>
          </h1>

          <p className={styles.description}>
            {activeSlide.description}
          </p>

          <div className={styles.actions}>
            <a href="/#rooms" className={styles.primaryButton}>
              <span>EXPLORE OUR ROOMS</span>

              <span className={styles.buttonIcon} aria-hidden="true">
                →
              </span>
            </a>

            <a href="/#about" className={styles.secondaryButton}>
              <span className={styles.playIcon} aria-hidden="true">
                ▶
              </span>

              <span>DISCOVER OUR STORY</span>
            </a>
          </div>

          <div className={styles.signature}>
            <span className={styles.signatureLine} />
            <span>{activeSlide.signature}</span>
          </div>
        </div>
      </div>

      <div className={styles.floatingInfo}>
        <span className={styles.infoNumber}>EST. IN HOSPITALITY</span>

        <span className={styles.infoDivider} />

        <strong>5-Star</strong>

        <span className={styles.infoText}>
          COMFORT
          <br />
          SERVICE
          <br />
          EXPERIENCE
        </span>
      </div>

      <div className={styles.bottomBar}>
        <div className={styles.slideInfo}>
          <span className={styles.currentNumber}>
            {activeSlide.number}
          </span>

          <span className={styles.totalNumber}>/ 03</span>

          <div className={styles.progressTrack}>
            <span
              key={activeIndex}
              className={styles.progressFill}
            />
          </div>
        </div>

        <div className={styles.bottomLabel}>
          {activeSlide.label}
        </div>

        <div className={styles.sliderControls}>
          <button
            type="button"
            className={styles.controlButton}
            onClick={goToPrevious}
            aria-label="Previous slide"
          >
            ←
          </button>

          <button
            type="button"
            className={styles.controlButton}
            onClick={goToNext}
            aria-label="Next slide"
          >
            →
          </button>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
