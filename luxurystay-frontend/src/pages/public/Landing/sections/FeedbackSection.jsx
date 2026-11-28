
import { useEffect, useMemo, useState } from "react";
import {
  MessageSquareHeart,
  Quote,
  Star,
  UserRound,
  CalendarDays,
  Sparkles,
} from "lucide-react";

import * as publicApi from "../../../../api/publicApi";
import styles from "./FeedbackSection.module.css";

const PAGE_LIMIT = 100;
const MAX_PAGES = 1000;

const extractFeedbacks = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];

  const keys = ["feedbacks", "feedback", "reviews", "items", "results"];

  for (const key of keys) {
    if (Array.isArray(payload[key])) return payload[key];
  }

  if (payload.data && payload.data !== payload) {
    return extractFeedbacks(payload.data);
  }

  return [];
};

const getTotalCount = (payload) => {
  const values = [
    payload?.totalFeedbacks,
    payload?.totalReviews,
    payload?.total,
    payload?.totalCount,
    payload?.pagination?.total,
    payload?.meta?.total,
    payload?.data?.totalFeedbacks,
    payload?.data?.totalReviews,
    payload?.data?.total,
    payload?.data?.totalCount,
    payload?.data?.pagination?.total,
    payload?.data?.meta?.total,
  ];

  const total = values.find(
    (value) =>
      value !== null &&
      value !== undefined &&
      Number.isFinite(Number(value))
  );

  return total === undefined ? null : Number(total);
};

const getTotalPages = (payload, totalCount) => {
  const values = [
    payload?.totalPages,
    payload?.pages,
    payload?.pagination?.totalPages,
    payload?.pagination?.pages,
    payload?.meta?.totalPages,
    payload?.data?.totalPages,
    payload?.data?.pages,
    payload?.data?.pagination?.totalPages,
    payload?.data?.pagination?.pages,
    payload?.data?.meta?.totalPages,
  ];

  const pages = values.find(
    (value) =>
      value !== null &&
      value !== undefined &&
      Number.isFinite(Number(value)) &&
      Number(value) > 0
  );

  if (pages !== undefined) {
    return Math.ceil(Number(pages));
  }

  if (totalCount !== null) {
    return Math.max(1, Math.ceil(totalCount / PAGE_LIMIT));
  }

  return null;
};

const fetchAllApprovedFeedbacks = async () => {
  const firstResponse = await publicApi.getApprovedFeedback({
    page: 1,
    limit: PAGE_LIMIT,
  });

  const firstBatch = extractFeedbacks(firstResponse);
  const totalCount = getTotalCount(firstResponse);
  const totalPages = getTotalPages(firstResponse, totalCount);

  if (totalPages !== null) {
    const safePages = Math.min(totalPages, MAX_PAGES);

    if (safePages <= 1) return firstBatch;

    const remainingResponses = await Promise.all(
      Array.from({ length: safePages - 1 }, (_, index) =>
        publicApi.getApprovedFeedback({
          page: index + 2,
          limit: PAGE_LIMIT,
        })
      )
    );

    return [
      ...firstBatch,
      ...remainingResponses.flatMap(extractFeedbacks),
    ];
  }

  const allFeedbacks = [...firstBatch];

  if (firstBatch.length < PAGE_LIMIT) {
    return allFeedbacks;
  }

  let currentPage = 2;

  while (currentPage <= MAX_PAGES) {
    const response = await publicApi.getApprovedFeedback({
      page: currentPage,
      limit: PAGE_LIMIT,
    });

    const batch = extractFeedbacks(response);

    if (!batch.length) break;

    allFeedbacks.push(...batch);

    if (batch.length < PAGE_LIMIT) break;

    currentPage += 1;
  }

  return allFeedbacks;
};

const getGuestName = (guest) => {
  if (typeof guest === "string") return "LuxuryStay Guest";

  return guest?.name || guest?.fullName || "LuxuryStay Guest";
};

const getGuestEmail = (guest) => {
  if (!guest || typeof guest === "string") return "";

  return guest.email || "";
};

const formatDate = (date) => {
  if (!date) return "";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "";

  return parsedDate.toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

const formatCategory = (category) => {
  if (!category) return "Guest Experience";

  return category
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const FeedbackCard = ({ feedback, index }) => {
  const guest = feedback.guest;

  const rating = Math.min(
    5,
    Math.max(0, Number(feedback.rating) || 0)
  );

  const response =
    typeof feedback.response === "string"
      ? feedback.response.trim()
      : "";

  const date = formatDate(
    feedback.createdAt || feedback.updatedAt
  );

  return (
    <article className={styles.feedbackCard}>
      <div className={styles.cardTop}>
        <span className={styles.category}>
          <Sparkles size={12} />
          {formatCategory(feedback.category)}
        </span>

        <span className={styles.cardNumber}>
          {String(index + 1).padStart(2, "0")}
        </span>
      </div>

      <div className={styles.ratingRow}>
        <div
          className={styles.stars}
          aria-label={`${rating} out of 5 stars`}
        >
          {Array.from({ length: 5 }, (_, starIndex) => (
            <Star
              key={starIndex}
              size={15}
              className={
                starIndex < rating
                  ? styles.starFilled
                  : styles.starEmpty
              }
            />
          ))}
        </div>

        <span className={styles.ratingText}>
          {rating}.0 / 5
        </span>
      </div>

      <div className={styles.quoteIcon}>
        <Quote size={27} />
      </div>

      <h3 className={styles.reviewTitle}>
        {feedback.title || "A Wonderful LuxuryStay Experience"}
      </h3>

      <p className={styles.reviewComment}>
        {feedback.comment}
      </p>

      {response && (
        <div className={styles.responseBox}>
          <span className={styles.responseLabel}>
            A NOTE FROM OUR TEAM
          </span>

          <p>{response}</p>
        </div>
      )}

      <div className={styles.cardFooter}>
        <div className={styles.guestInfo}>
          <div className={styles.guestAvatar}>
            <UserRound size={17} />
          </div>

          <div className={styles.guestDetails}>
            <span className={styles.guestName}>
              {getGuestName(guest)}
            </span>

            {getGuestEmail(guest) && (
              <span className={styles.guestEmail}>
                {getGuestEmail(guest)}
              </span>
            )}
          </div>
        </div>

        {date && (
          <div className={styles.reviewDate}>
            <CalendarDays size={13} />
            <span>{date}</span>
          </div>
        )}
      </div>
    </article>
  );
};

const FeedbackSection = () => {
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    const loadFeedbacks = async () => {
      try {
        setLoading(true);
        setError("");

        const result = await fetchAllApprovedFeedbacks();

        if (!isMounted) return;

        const uniqueFeedbacks = Array.from(
          new Map(
            result.map((item, index) => [
              item?._id || item?.id || `feedback-${index}`,
              item,
            ])
          ).values()
        );

        setFeedbacks(uniqueFeedbacks);
      } catch (err) {
        console.error("Failed to load approved feedback:", err);

        if (isMounted) {
          setError(
            err?.response?.data?.message ||
              err?.message ||
              "Unable to load guest feedback at the moment."
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadFeedbacks();

    return () => {
      isMounted = false;
    };
  }, []);

  const averageRating = useMemo(() => {
    if (!feedbacks.length) return "0.0";

    const total = feedbacks.reduce(
      (sum, feedback) =>
        sum + (Number(feedback.rating) || 0),
      0
    );

    return (total / feedbacks.length).toFixed(1);
  }, [feedbacks]);

  return (
    <section
      className={styles.feedbackSection}
      id="reviews"
    >
      <div className="container-wide">

        <header className={styles.headingArea}>
          <div className={styles.eyebrow}>
            <span className={styles.eyebrowLine} />
            <span>WORDS FROM OUR GUESTS</span>
            <span className={styles.eyebrowLine} />
          </div>

          <h2 className={styles.sectionTitle}>
            Moments that matter !{" "}
            <span>Guest Stories</span>
          </h2>

          <p className={styles.sectionDescription}>
            Every stay creates a story. Discover genuine
            experiences and heartfelt reviews from our guests
            who have made LuxuryStay a part of their journey.
          </p>
        </header>

        {!loading && !error && feedbacks.length > 0 && (
          <div className={styles.reviewOverview}>
            <div className={styles.overviewIcon}>
              <MessageSquareHeart size={19} />
            </div>

            <div className={styles.overviewText}>
              <strong>{feedbacks.length}</strong>
              <span>Guest Stories</span>
            </div>

            <span className={styles.overviewDivider} />

            <div className={styles.overviewRating}>
              <strong>{averageRating}</strong>

              <div>
                <div className={styles.overviewStars}>
                  {Array.from({ length: 5 }, (_, index) => (
                    <Star key={index} size={12} />
                  ))}
                </div>

                <span>Average Guest Rating</span>
              </div>
            </div>
          </div>
        )}

        {loading && (
          <div className={styles.stateMessage}>
            <div className={styles.loader} />
            <p>Gathering beautiful guest experiences...</p>
          </div>
        )}

        {!loading && error && (
          <div className={styles.stateMessage}>
            <MessageSquareHeart size={30} />
            <h3>Feedback is temporarily unavailable</h3>
            <p>{error}</p>
          </div>
        )}

        {!loading && !error && feedbacks.length === 0 && (
          <div className={styles.stateMessage}>
            <MessageSquareHeart size={30} />
            <h3>Every story begins with a stay</h3>

            <p>
              Our guest experiences will appear here as soon
              as reviews are approved.
            </p>
          </div>
        )}

        {!loading && !error && feedbacks.length > 0 && (
          <div className={styles.feedbackGrid}>
            {feedbacks.map((feedback, index) => (
              <FeedbackCard
                key={feedback._id || feedback.id || index}
                feedback={feedback}
                index={index}
              />
            ))}
          </div>
        )}

      </div>
    </section>
  );
};

export default FeedbackSection;
