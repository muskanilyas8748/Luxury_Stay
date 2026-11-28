# LuxuryStay Hospitality – Backend

A Hotel Management System Backend developed using **Node.js, Express.js and MongoDB**.

## 1. Project Overview

LuxuryStay Hospitality is a Hotel Management System designed to manage hotel operations through a centralized backend application.

The system helps hotel administrators and staff manage guests, rooms, reservations, check-in/check-out, payments, housekeeping, maintenance and other hotel services.

## 2. Technologies Used

| Technology | Purpose |
|---|---|
| Node.js | Backend runtime environment |
| Express.js | REST API development |
| MongoDB | Database |
| Mongoose | Database modeling |
| JavaScript | Programming language |
| JWT | User authentication |
| bcryptjs | Password encryption |
| Helmet | API security |
| CORS | Cross-origin access |
| Nodemon | Development server |
| Jest & Supertest | API testing |

## 3. Main Features

- User authentication and authorization
- Staff account management
- Guest profile management
- Room and room type management
- Room availability management
- Reservation management
- Guest check-in and check-out
- Invoice generation and payment records
- Housekeeping task management
- Maintenance request management
- Room service and other service requests
- Guest feedback and ratings
- Hotel reports and revenue information
- Hotel settings and policies

## 4. Project Structure

```text
LuxuryStay-Backend/
│
├── config/
├── controllers/
├── models/
├── routes/
├── middleware/
├── utils/
├── seed/
├── tests/
│
├── app.js
├── server.js
├── package.json
├── .env
├── .env.example
├── .gitignore
└── README.md
```

## 5. System Requirements

- Windows 10 or later
- Node.js (LTS version)
- MongoDB Community Server
- MongoDB Compass (optional)
- Visual Studio Code
- Postman (for API testing)

## 6. Installation

### Step 1: Clone or Download the Project

Open the project folder in Visual Studio Code.

### Step 2: Install Dependencies

Open the terminal and run:

```bash
npm install
```

### Step 3: Configure Environment Variables

Create a `.env` file in the root directory.

Add the following configuration:

```env
PORT=5000
NODE_ENV=development

MONGO_URI=mongodb://127.0.0.1:27017/luxurystay_hms

JWT_SECRET=your_long_random_secret_key
JWT_EXPIRES_IN=1d

HOTEL_NAME=LuxuryStay Hospitality
HOTEL_CURRENCY=PKR
HOTEL_TIMEZONE=Asia/Karachi

CLIENT_URL=http://localhost:3000
```

### Step 4: Start MongoDB

Make sure the MongoDB service is running on your computer.

### Step 5: Start the Backend

For development:

```bash
npm run dev
```

For normal execution:

```bash
npm start
```

## 7. Server Information

Default backend address:

```text
http://localhost:5000
```

API base URL:

```text
http://localhost:5000/api/v1
```

Health check:

```text
http://localhost:5000/api/v1/health
```

## 8. API Modules

The backend APIs are organized into the following modules:

| Module | Description |
|---|---|
| Authentication | Login, registration and logout |
| Users | Staff and role management |
| Guests | Guest information |
| Rooms | Room inventory and status |
| Room Types | Room categories and pricing |
| Reservations | Booking management |
| Stays | Check-in and check-out |
| Invoices | Guest billing |
| Payments | Payment records |
| Housekeeping | Cleaning tasks |
| Maintenance | Maintenance requests |
| Services | Guest service requests |
| Feedback | Reviews and ratings |
| Reports | Hotel performance reports |
| Settings | Hotel configuration |

## 9. Testing

Run automated tests using:

```bash
npm test
```

API endpoints can also be tested using Postman.

## 10. Database

The project uses a local MongoDB database.

Database name:

```text
luxurystay_hms
```

MongoDB connection:

```text
mongodb://127.0.0.1:27017/luxurystay_hms
```

## 11. Security

The backend uses:

- JWT-based authentication
- Password hashing with bcryptjs
- Role-based access control
- Helmet security headers
- CORS configuration
- Request rate limiting
- Environment variables for sensitive configuration

## 12. Project Purpose

The purpose of LuxuryStay Hospitality is to simplify hotel management operations, improve service efficiency and provide a centralized system for managing hotel resources and guest services.

---

**Project Name:** LuxuryStay Hospitality  
**Project Type:** Hotel Management System  
**Backend:** Node.js and Express.js  
**Database:** MongoDB  
**Programming Language:** JavaScript

## Documentation

Full API list, role permission matrix, booking flow and security notes: [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md)
## 12. AI Features (Groq)

Three AI features run on the free [Groq](https://console.groq.com/keys) API. No extra npm package is needed (Node 18+ `fetch`).

### Setup
1. Create a free API key at https://console.groq.com/keys
2. Add it to `.env`:
   ```env
   GROQ_API_KEY=your-groq-api-key
   GROQ_MODEL=llama-3.3-70b-versatile
   GROQ_FALLBACK_MODEL=llama-3.1-8b-instant
   ```
3. Restart the backend. `GET /api/v1/ai/status` shows `configured: true`.

### Features
| Feature | Where | Endpoint |
|---|---|---|
| **Lumi AI Concierge** (animated robot chatbot, checks live room availability, answers from your real rooms, services and policies) | Floating button on every page | `POST /api/v1/ai/chat` (public, rate limited) |
| **Feedback Sentiment Analysis** (sentiment, topics, urgent flag, AI reply draft, executive summary) | Admin/Manager → **AI Insights**, feedback cards | `GET /ai/feedback/insights`, `GET /ai/feedback/summary`, `POST /ai/feedback/analyze-pending`, `POST /ai/feedback/:id/analyze`, `POST /ai/feedback/:id/suggest-reply` |
| **Maintenance Smart Triage** (category, priority, safety check, repair time, auto-assign to the least busy technician) | "Report an issue" forms | `POST /ai/maintenance/triage`, `POST /ai/maintenance/:id/auto-assign` |

New reviews are analysed automatically in the background. Safety words (fire, smoke, gas leak, flooding, sparks...) always force **urgent** priority, even if the AI is offline. If the Groq key is missing or the API is down, the app keeps working (rule-based triage, no AI badges).

The AI prompts treat guest text as untrusted data, validate every answer against fixed lists, and never expose other guests' information.
