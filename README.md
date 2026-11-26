# St. Mary's Cake Fest – Complete Ordering and Management System

**Organization:** St. Mary's Orthodox Syrian Youth Association, Kundara  
**Event:** St. Mary's Cake Fest  
**Platform:** Real-time Cake Ordering, Consecutive Token Generation, and Complete Administration Suite

---

## 1. Overview

St. Mary's Cake Fest is a production-quality, full-stack event ordering and management system engineered specifically for the annual Christmas & New Year cake festival hosted by the St. Mary's Youth Association in Kundara, Kerala.

The platform provides a modern food delivery shopping experience for parish members and the public (inspired by Swiggy's intuitive quantity selector and floating cart bar) while providing church administrators with real-time order tracking, consecutive atomic token allocation, catalogue pricing control, and secured event lifecycle management.

---

## 2. Key Features

### Customer Ordering Interface
- **Hero & Event Branding:** Authentic Syrian Christian parish festival branding, event dates, and festival pickup venue info.
- **Swiggy-Inspired Quantity Selector:**
  - Initial state: `[ + ADD ]` button.
  - When selected: transforms instantly into `[ - ] 1 [ + ]`.
  - Increments and decrements with non-negative constraints.
  - Reverts back to `[ + ADD ]` when quantity reaches 0.
- **Real-Time Floating Bottom Cart Bar:**
  - Appears automatically once $\ge 1$ item is chosen (e.g. `2 ITEMS | ₹450.00   VIEW CART →`).
  - Stays fixed at the bottom with safety padding preventing overlap of catalogue items.
  - `localStorage` temporary persistence protects customer selections against accidental page refreshes.
- **Live Search & Filter:** Instant search by cake name, category, or description, with one-click category filtering pills.

### Order Confirmation & Checkout
- **Itemized Bill Breakdown:** Cake names, weights (g/kg), prices, quantities, subtotals, and grand total.
- **Inline Cart Editing:** Adjust quantities or delete line items directly on the confirmation screen.
- **Customer Form:** Validates full name and 10-digit Indian mobile number (`^[6-9]\d{9}$`).
- **No Customer Registration Required:** Frictionless guest checkout for maximum customer conversion.

### Consecutive Order Token Generation (Critical)
- **Zero-Indexed Consecutive Tokens:** Token numbers start strictly at **`0, 1, 2, 3, 4, 5...`** (first order receives `#000`, second receives `#001`, etc.).
- **Atomic Concurrency Guarantee:** Implemented via Firestore's `runTransaction()` on an isolated `settings/tokenCounter` document. Multiple customers ordering simultaneously will **never** receive duplicate or skipped tokens.
- **Order Success Screen:**
  - Displays token prominently in high-contrast festive gold (`#000`).
  - Confetti celebration animation (`canvas-confetti`).
  - Full item summary, order date/time from `serverTimestamp()`, and pickup instructions at St. Mary's Hall, Kundara.
  - One-click print / receipt generation.

### Administrator Suite
- **Secure Authentication:**
  - Email & password authentication via Firebase Authentication.
  - Designated Administrator Email: `stmarysyouthassociationkundara@gmail.com`.
  - Client-side route guarding + server-side Firestore security rules.
- **Real-Time Dashboard (`/admin`):**
  - KPI Stat Cards: Total Revenue (₹), Total Orders Placed, Cakes Ordered (units), Active Varieties in Stock.
  - Status Breakdown: Active (Pending Pickup), Completed (Picked Up), and Cancelled.
  - Live Firestore Recent Orders table with real-time updates without polling.
- **Cake Management (`/admin/cakes`):**
  - Add cake form with name, weight, unit (g/kg), price (₹), festival category, status, and description.
  - Direct image upload to Firebase Storage with progress states and image URL fallback.
  - Edit modal prefilled with existing information.
  - Activate/Deactivate toggle: immediately hides deactivated cakes from the customer store while strictly preserving historical order records.
  - Delete cake with confirmation dialog (historical order items remain intact through data snapshotting).
  - One-click **"Load Sample Festive Cakes"** seeder to immediately populate the store with authentic Kerala plum and festive cakes.
- **Order Management (`/admin/orders`):**
  - Comprehensive orders table with Token #, Customer Name, Mobile, Cake Summary, Quantity, Amount, Timestamp, and Status.
  - Full-text search by token number, customer name, and mobile number.
  - Filter by order status (`active`, `completed`, `cancelled`) and date (`today`, `all`).
  - Sort by latest token or oldest (Token 0 first).
  - **Edit Order Modal:** Adjust customer name, phone number, line item quantities, add new cakes from the catalogue, or delete items with real-time subtotal and total recalculations.
  - Printable order receipt modal.
  - Soft-deletion / cancel order functionality that preserves token auditability.
- **Danger Zone (`/admin/danger-zone`):**
  - Distinct high-caution visual design with safety interlocks.
  - **A. Revoke / Reset Token Counter:** Protected modal with risk acknowledgement and administrator re-authentication. Allows specifying a new integer start point.
  - **B. Delete All Orders:** Requires typing exact confirmation phrase (`DELETE ALL ST MARYS ORDERS`) + admin password re-verification. Automatically triggers an offline JSON backup before deletion.
  - **C. Data Exports:** One-click CSV and JSON exports of all orders.
  - **D. Clear Archived Orders:** Safely purges only cancelled/archived orders.
  - **E. Administrative Audit Trail:** Real-time log of administrative activities recorded in `adminLogs/`.

---

## 3. Technology Stack

- **Frontend:** React 19, Vite, React Router DOM v6
- **Icons:** Lucide React
- **Celebration Effects:** Canvas-Confetti
- **Styling:** CSS Modules with Design System Tokens (`variables.css`)
- **Backend & Database:** Firebase Authentication, Cloud Firestore (with Offline Cache), Firebase Storage
- **Serverless Backend:** Firebase Cloud Functions (Node.js runtime)

---

## 4. Firestore Database Structure

```
cakes/
  └── {cakeId}
        ├── name: string
        ├── weight: number
        ├── weightUnit: 'g' | 'kg'
        ├── price: number
        ├── imageUrl: string
        ├── category: string
        ├── description: string
        ├── isActive: boolean
        ├── createdAt: timestamp
        └── updatedAt: timestamp

orders/
  └── {orderId}
        ├── tokenNumber: number (0, 1, 2...)
        ├── customerName: string
        ├── mobileNumber: string
        ├── items: Array<{
        │     cakeId: string,
        │     cakeNameSnapshot: string,
        │     weightSnapshot: number,
        │     weightUnitSnapshot: string,
        │     priceSnapshot: number,
        │     quantity: number,
        │     subtotal: number,
        │     imageUrlSnapshot: string
        │   }>
        ├── totalItems: number
        ├── totalAmount: number
        ├── notes: string
        ├── status: 'active' | 'completed' | 'cancelled'
        ├── createdAt: timestamp
        └── updatedAt: timestamp

settings/
  └── tokenCounter
        ├── currentCount: number
        ├── lastAssignedToken: number
        ├── lastOrderId: string
        └── updatedAt: timestamp

adminLogs/
  └── {logId}
        ├── adminId: string
        ├── action: string
        ├── targetId: string
        ├── description: string
        └── timestamp: timestamp
```

---

## 5. Setup and Installation

### Prerequisites
- Node.js (v18 or v20+)
- npm (v9+)
- A Firebase project (free Spark plan or Blaze plan)

### 1. Clone & Install Dependencies
```bash
cd cakefest
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Open `.env` and fill in your Firebase configuration from the Firebase Console (Project Settings > General > Your Apps > Web App):
```env
VITE_FIREBASE_API_KEY=AIzaSy...
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789012
VITE_FIREBASE_APP_ID=1:123456789012:web:abcdef123456
VITE_FIREBASE_MEASUREMENT_ID=G-XXXXXXXXXX

# Authorized Admin Email
VITE_ADMIN_EMAIL=stmarysyouthassociationkundara@gmail.com
```

### 3. Firebase Console Configuration
1. **Authentication:**
   - Go to **Firebase Console > Authentication > Sign-in method**.
   - Enable **Email/Password**.
2. **Cloud Firestore:**
   - Go to **Firestore Database > Create database**.
   - Select your preferred regional location (e.g. `asia-south1` for Mumbai).
   - Start in **Production mode**.
3. **Firebase Storage:**
   - Go to **Storage > Get started**.
   - Start in Production mode.
4. **Deploy Security Rules:**
   - Paste the contents of `firestore.rules` into **Firestore Database > Rules > Publish**.
   - Paste the contents of `storage.rules` into **Storage > Rules > Publish**.
   - Deploy composite indexes using Firebase CLI: `firebase deploy --only firestore:indexes`.

### 4. Admin Account Initialization
- Open the application at `http://localhost:5173/admin/login`.
- If this is a fresh Firebase setup where the admin user has not yet been registered:
  - Click the **"⚡ First-time deployment? Initialize your admin account here"** toggle at the bottom of the login card.
  - Enter your chosen secure administrator password for `stmarysyouthassociationkundara@gmail.com`.
  - Click **Create Admin Account & Log In**.

### 5. Run Development Server
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 6. Building for Production

To create an optimized production build:
```bash
npm run build
```
The output will be placed in the `dist/` directory, ready to deploy to Firebase Hosting, Vercel, or Netlify.

### Deploying to Firebase Hosting
```bash
npm install -g firebase-tools
firebase login
firebase init hosting
firebase deploy --only hosting
```

---

## 7. Security Design Notes

1. **Privileged Operations Protection:** The admin email is enforced at three levels:
   - Client routing (`ProtectedRoute.jsx`).
   - Authentication service (`authService.js`).
   - Firestore security rules (`firestore.rules`).
2. **Snapshot Auditing:** Orders never store pointers that can be mutated retroactively. Each order contains snapshot copies of cake names, weights, and prices at the moment of checkout.
3. **Consecutive Tokens:** Token generation uses Firestore atomic transactions (`runTransaction`), preventing race conditions, duplicates, or gaps.
4. **Secret Protection:** No Firebase Admin SDK private keys are exposed in the client code. Environment variables only contain public web client identifiers.

---

**St. Mary's Orthodox Syrian Youth Association, Kundara**  
*Festive Greetings & Happy Cake Fest!*
