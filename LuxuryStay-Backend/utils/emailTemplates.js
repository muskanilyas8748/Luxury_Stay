const escapeHtml = (value = "") =>
  String(value).replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[char];
  });

const emailLayout = (content) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>LuxuryStay Hospitality</title>
</head>
<body style="margin:0;padding:0;background:#ffffff;font-family:Arial,sans-serif;color:#e3d0c4;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
    style="background:#ffffff;padding:40px 15px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
          style="max-width:600px;background:#2c2226;border:1px solid #5b4a45;border-radius:16px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,0.5);">
          <tr>
            <td style="background:#1D121F;padding:34px 30px;text-align:center;border-bottom:3px solid #8e6440;">
              <h1 style="margin:0;color:#bea595;font-size:25px;letter-spacing:6px;font-family:Georgia,serif;font-weight:normal;">
                LUXURYSTAY
              </h1>
              <p style="margin:8px 0 0;color:#e3d0c4;font-size:11px;letter-spacing:3px;">
                HOSPITALITY
              </p>
            </td>
          </tr>

          <tr>
            <td style="padding:40px 35px;background-color:rgba(29,18,31,0.20);">
              ${content}
            </td>
          </tr>

          <tr>
            <td style="background:#171116;padding:22px;text-align:center;">
              <p style="margin:0;color:#9c8578;font-size:12px;">
                LuxuryStay Hospitality · Karachi, Pakistan
              </p>
              <p style="margin:8px 0 0;color:#9c8578;font-size:11px;">
                This is an automated email. Please do not reply.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

const verificationEmail = ({ name, verificationUrl }) => {
  const safeName = escapeHtml(name);

  return {
    subject: "Verify Your Email | LuxuryStay Hospitality",
    html: emailLayout(`
      <h2 style="margin:0 0 18px;color:#f4e8de;font-size:26px;font-family:Georgia,serif;font-weight:normal;">
        Welcome to LuxuryStay!
      </h2>

      <p style="font-size:15px;line-height:1.7;color:#e3d0c4;">
        Dear ${safeName},
      </p>

      <p style="font-size:15px;line-height:1.7;color:#e3d0c4;">
        Thank you for creating your LuxuryStay account.
        Please verify your email address to activate your account.
      </p>

      <div style="text-align:center;margin:30px 0;">
        <a href="${escapeHtml(verificationUrl)}"
          style="display:inline-block;background:#bea595;background-image:linear-gradient(120deg,#8e6440,#bea595,#8e6440);color:#0f0b10;
          text-decoration:none;padding:16px 36px;border-radius:999px;letter-spacing:2px;border:1px solid #8e6440;
          font-size:14px;font-weight:bold;">
          VERIFY EMAIL ADDRESS
        </a>
      </div>

      <p style="font-size:13px;line-height:1.7;color:#bea595;">
        This verification link expires in 30 minutes.
        If you did not create this account, you can ignore this email.
      </p>
    `),
  };
};

const passwordResetEmail = ({ name, resetUrl }) => {
  const safeName = escapeHtml(name);

  return {
    subject: "Reset Your Password | LuxuryStay Hospitality",
    html: emailLayout(`
      <h2 style="margin:0 0 18px;color:#f4e8de;font-size:26px;font-family:Georgia,serif;font-weight:normal;">
        Password Reset Request
      </h2>

      <p style="font-size:15px;line-height:1.7;color:#e3d0c4;">
        Dear ${safeName},
      </p>

      <p style="font-size:15px;line-height:1.7;color:#e3d0c4;">
        We received a request to reset your LuxuryStay account password.
        Click the button below to create a new password.
      </p>

      <div style="text-align:center;margin:30px 0;">
        <a href="${escapeHtml(resetUrl)}"
          style="display:inline-block;background:#bea595;background-image:linear-gradient(120deg,#8e6440,#bea595,#8e6440);color:#0f0b10;
          text-decoration:none;padding:16px 36px;border-radius:999px;letter-spacing:2px;border:1px solid #8e6440;
          font-size:14px;font-weight:bold;">
          RESET PASSWORD
        </a>
      </div>

      <p style="font-size:13px;line-height:1.7;color:#bea595;">
        This link expires in 15 minutes. If you did not request
        a password reset, please ignore this email.
      </p>
    `),
  };
};

const formatEmailDate = (value) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

const reservationConfirmationEmail = ({
  name,
  reservationNumber,
  roomNumber,
  checkInDate,
  checkOutDate,
  numberOfNights,
  numberOfGuests,
  totalAmount,
  currency = "PKR",
  checkInTime = "14:00",
  checkOutTime = "12:00",
  cancellationPolicy = "",
}) => {
  const rows = [
    ["Reservation No.", reservationNumber],
    ["Room", roomNumber],
    [
      "Check-in",
      `${formatEmailDate(checkInDate)} (from ${checkInTime})`,
    ],
    [
      "Check-out",
      `${formatEmailDate(checkOutDate)} (until ${checkOutTime})`,
    ],
    ["Nights", numberOfNights],
    ["Guests", numberOfGuests],
    ["Total Amount", `${currency} ${Number(totalAmount || 0).toLocaleString("en-US")}`],
  ];

  const rowsHtml = rows
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #43363b;color:#bea595;font-size:13px;">
            ${escapeHtml(label)}
          </td>
          <td style="padding:10px 12px;border-bottom:1px solid #43363b;color:#e3d0c4;font-size:14px;font-weight:bold;text-align:right;">
            ${escapeHtml(value ?? "-")}
          </td>
        </tr>`
    )
    .join("");

  const policyHtml = cancellationPolicy
    ? `
      <p style="font-size:13px;line-height:1.7;color:#bea595;">
        <strong>Cancellation policy:</strong> ${escapeHtml(cancellationPolicy)}
      </p>`
    : "";

  return {
    subject: `Reservation Confirmed ${reservationNumber} | LuxuryStay Hospitality`,
    html: emailLayout(`
      <h2 style="margin:0 0 18px;color:#f4e8de;font-size:26px;font-family:Georgia,serif;font-weight:normal;">
        Your reservation is confirmed
      </h2>

      <p style="font-size:15px;line-height:1.7;color:#e3d0c4;">
        Dear ${escapeHtml(name)},
      </p>

      <p style="font-size:15px;line-height:1.7;color:#e3d0c4;">
        We are pleased to confirm your reservation. Your booking details are below.
      </p>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
        style="margin:24px 0;background:#171116;border:1px solid #43363b;border-radius:12px;">
        ${rowsHtml}
      </table>

      ${policyHtml}

      <p style="font-size:13px;line-height:1.7;color:#bea595;">
        Please keep your reservation number handy at check-in. We look forward to welcoming you.
      </p>
    `),
  };
};

module.exports = {
  verificationEmail,
  passwordResetEmail,
  reservationConfirmationEmail,
};