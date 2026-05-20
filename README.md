# ⚡ SplitSnap

> **AI-powered bill splitting for India. Take photo → split bill → get paid. In seconds.**

---

## Architecture Overview

```
splitsnap/
├── backend/                    # Node.js + Express API
│   ├── src/
│   │   ├── index.js            # App entry, Express + Socket.io
│   │   ├── db/
│   │   │   ├── connection.js   # PostgreSQL pool
│   │   │   └── migrate.js      # Schema migrations
│   │   ├── middleware/
│   │   │   └── auth.js         # JWT authentication
│   │   ├── routes/
│   │   │   ├── auth.js         # Firebase OTP + JWT
│   │   │   ├── bills.js        # Bill CRUD
│   │   │   ├── splits.js       # Equal & item-wise splits
│   │   │   ├── payments.js     # UPI link generation + tracking
│   │   │   ├── friends.js      # Friend management
│   │   │   └── groups.js       # Group management
│   │   └── services/
│   │       ├── ocrService.js   # Tesseract OCR + receipt parsing
│   │       ├── paymentService.js # UPI deep links + QR codes
│   │       └── socketService.js  # Realtime payment tracking
│   └── .env.example
│
└── frontend/                   # React Native + Expo
    ├── app/
    │   ├── _layout.tsx         # Root layout + font loading
    │   ├── (auth)/
    │   │   └── login.tsx       # Firebase OTP login
    │   ├── (tabs)/
    │   │   ├── index.tsx       # Home dashboard
    │   │   ├── history.tsx     # Split history
    │   │   ├── friends.tsx     # Friends management
    │   │   └── profile.tsx     # Profile + UPI setup
    │   ├── scan.tsx            # Camera + OCR processing
    │   ├── bill-review.tsx     # Review & edit OCR results
    │   ├── split-type.tsx      # Equal vs item-wise selection
    │   ├── people-select.tsx   # Select split participants
    │   ├── item-assign.tsx     # Assign items to people
    │   ├── split-summary.tsx   # Final summary + payment links
    │   └── pay/[token].tsx     # Guest payment landing page
    └── src/
        ├── constants/theme.ts  # Design tokens (colors, spacing, typography)
        ├── components/ui.tsx   # Button, Card, Avatar, Badge, Skeleton
        ├── store/index.ts      # Zustand global state
        ├── services/api.ts     # Axios API client
        ├── hooks/useSocket.ts  # Socket.io realtime hook
        └── utils/payment.ts   # UPI link builders
```

---

## Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- Expo CLI (`npm install -g expo`)
- Firebase project with Phone Auth enabled

---

### 1. Database Setup

```bash
# Create database
createdb splitsnap

# Set env vars and run migration
cd backend
cp .env.example .env
# Fill in DATABASE_URL and other vars

npm install
node src/db/migrate.js
# → ✅ Schema migrated successfully
```

---

### 2. Backend Setup

```bash
cd backend
cp .env.example .env
```

Fill in `.env`:

```env
DATABASE_URL=postgresql://postgres:password@localhost:5432/splitsnap
JWT_SECRET=your_64_char_minimum_secret_here

FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"

API_BASE_URL=http://localhost:3000
APP_BASE_URL=https://splitsnap.app
```

```bash
npm install
npm run dev
# → SplitSnap API running on :3000
```

---

### 3. Tesseract OCR Setup

**macOS:**
```bash
brew install tesseract
```

**Ubuntu/Debian:**
```bash
sudo apt-get install tesseract-ocr
```

**Windows:**  
Download installer from https://github.com/UB-Mannheim/tesseract/wiki

---

### 4. Frontend Setup

```bash
cd frontend
cp .env.example .env
```

Fill in `.env`:
```env
EXPO_PUBLIC_API_URL=http://localhost:3000/api
EXPO_PUBLIC_FIREBASE_API_KEY=your_firebase_api_key
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
EXPO_PUBLIC_FIREBASE_APP_ID=your-app-id
```

```bash
npm install
npm start
# Scan QR with Expo Go, or run:
npm run android   # Android emulator
npm run ios       # iOS simulator
```

---

### 5. Firebase Setup

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Create project → Enable **Phone Authentication**
3. Add Android/iOS app → Download `google-services.json` / `GoogleService-Info.plist`
4. Generate **Service Account** key for backend
5. Add the key values to `backend/.env`

---

## User Flow

```
1. Open app → HOME SCREEN
      ↓
2. Tap "Scan Bill" → CAMERA
      ↓
3. Take photo → OCR processes bill (Tesseract)
      ↓
4. BILL REVIEW → Edit items, taxes, total
      ↓
5. SPLIT TYPE → Equal / Item-wise
      ↓
6a. [Equal] PEOPLE SELECT → Pick friends/contacts/guests
      ↓
6b. [Item-wise] PEOPLE SELECT → then ITEM ASSIGN
      ↓
7. SPLIT SUMMARY → View per-person amounts
      ↓
8. Tap "Generate Payment Links"
      ↓
9. Per person: GPay / PhonePe / Paytm / BHIM / Share link
      ↓
10. Friend receives link → Opens their UPI app → pays instantly
      ↓
11. Realtime update → "Rahul paid ✓"
```

---

## UPI Payment Flow

SplitSnap generates **standard UPI deep links** that open any installed UPI app with the amount pre-filled:

```
upi://pay?pa=merchant@upi&pn=John&am=384.50&cu=INR&tn=Dinner+split+via+SplitSnap
```

**App-specific intent URIs** are generated for:
- Google Pay (`com.google.android.apps.nbu.paisa.user`)
- PhonePe (`com.phonepe.app`)
- Paytm (`net.one97.paytm`)
- BHIM (`in.org.npci.upiapp`)

**Guest flow** (no app required):
```
https://splitsnap.app/pay/{token}
  → Shows amount, QR code, app buttons
  → One tap to open any installed UPI app
```

---

## Database Schema

| Table | Purpose |
|-------|---------|
| `users` | Registered users with UPI IDs |
| `friends` | Bidirectional friend relationships |
| `groups` | Named split groups |
| `group_members` | Group membership with roles |
| `bills` | Scanned bills with OCR data |
| `bill_items` | Extracted line items |
| `splits` | Split sessions (equal/itemwise) |
| `split_participants` | Per-person split amounts + tokens |
| `item_assignments` | Which person ordered which item |
| `payment_requests` | UPI links + payment status |
| `payment_events` | Audit trail for all payment events |

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/verify-otp` | Firebase OTP → JWT |
| PUT | `/api/auth/profile` | Update name, UPI ID |
| POST | `/api/ocr/process` | Upload image → OCR |
| POST | `/api/bills` | Create bill from OCR |
| PUT | `/api/bills/:id/items` | Edit bill items |
| POST | `/api/splits/equal` | Create equal split |
| POST | `/api/splits/itemwise` | Create item-wise split |
| GET | `/api/splits/:id` | Get split with participants |
| POST | `/api/payments/generate/:splitId` | Generate all UPI links |
| GET | `/api/payments/token/:token` | Guest payment by token |
| POST | `/api/payments/status/:id` | Update payment status |
| GET | `/api/payments/split/:splitId` | Live payment status |
| GET | `/api/friends` | List friends |
| POST | `/api/friends` | Add friend |
| GET | `/api/groups` | List groups |
| POST | `/api/groups` | Create group |

---

## Realtime Events (Socket.io)

```js
// Client joins a split room
socket.emit('join_split', splitId)

// Server emits on payment update
socket.on('payment_update', ({ payment_request_id, status, user_id, timestamp }) => {
  // Update UI in realtime
})

// Server emits on split changes
socket.on('split_update', ({ event, data, timestamp }) => {
  // Handle split modifications
})
```

---

## Production Checklist

- [ ] Replace demo Firebase auth with real OTP flow
- [ ] Set `NODE_ENV=production` + enable SSL
- [ ] Configure PostgreSQL with SSL
- [ ] Set up Redis for Socket.io scaling (multi-instance)
- [ ] Configure file storage (S3/GCS) instead of local `uploads/`
- [ ] Upgrade Tesseract to Google Cloud Vision API for better accuracy
- [ ] Add rate limiting per user on OCR endpoint
- [ ] Set up UPI webhook endpoint for automatic payment confirmation
- [ ] Configure push notifications (FCM) for payment reminders
- [ ] Add Sentry for error tracking

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Mobile | React Native + Expo (SDK 51) |
| Navigation | Expo Router (file-based) |
| State | Zustand |
| Backend | Node.js + Express |
| Database | PostgreSQL |
| Realtime | Socket.io |
| Auth | Firebase Phone Auth + JWT |
| OCR | Tesseract (node-tesseract-ocr) |
| Payments | UPI Deep Links + QR codes |
| Animations | React Native Reanimated 3 |
| Fonts | Space Grotesk + Inter |

---

*Built for India. Fast. Social. Frictionless.* ⚡
