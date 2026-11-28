import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import OffersStrip from "../../../../components/offers/OffersStrip";
import { useAuth } from "../../../../hooks/useAuth";

import css from "./OffersSection.module.css";

// Shows public promo codes on the website. Hidden when there are none.
export default function OffersSection() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  return (
    <div className={css.section}>
      <div className={css.inner}>
        <OffersStrip
          id="offers"
          title="Exclusive offers"
          subtitle="Copy a code and apply it when you book your stay."
        />
        <button
          type="button"
          className={css.cta}
          onClick={() => navigate(isAuthenticated ? "/guest/book" : "/login")}
        >
          Book with an offer <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}
