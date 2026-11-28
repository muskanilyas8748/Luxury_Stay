import { useEffect } from "react";
import HeroSection from "./sections/HeroSection";
import AboutSection from "./sections/AboutSection";
import RoomTypesSection from "./sections/RoomTypesSection";
import RoomsSection from "./sections/RoomsSection";
import ServicesSection from "./sections/ServicesSection";
import GallerySection from "./sections/GallerySection";
import FeedbackSection from "./sections/FeedbackSection";
import ContactSection from "./sections/ContactSection";
import styles from "./LandingPage.module.css";

export default function LandingPage() {
  useEffect(() => {
    const previous = document.title;
    document.title = "Luxury Stay | Hotel & Suites";
    return () => {
      document.title = previous;
    };
  }, []);

  return (
    <div className={styles.page}>
      <HeroSection />
      <AboutSection />
      <RoomsSection />
      <RoomTypesSection />
      <ServicesSection />
      <GallerySection />
      <FeedbackSection />
      <ContactSection />
    </div>
  );
}