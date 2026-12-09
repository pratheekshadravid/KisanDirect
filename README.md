# KisanDirect

KisanDirect is a React marketplace with an Express/Mongoose API. Run the Vite client and API in separate terminal windows.

## Requirements

- Node.js 18 or newer
- MongoDB running locally, or a MongoDB connection string
- A Google Gemini API key to use the AI assistant (optional)

## Local setup

1. Install dependencies:

   ```sh
   npm install
   ```

2. Create the server environment file and set `MONGO_URI` and a private `JWT_SECRET` of at least 24 characters. Add `GEMINI_API_KEY` to enable Gemini:

   ```sh
   cp server/.env.example server/.env
   ```

3. Start the API:

   For local MongoDB, run the API with a local database URI (this overrides `MONGO_URI` only for this process; the remaining settings load from `server/.env`):

   ```sh
   MONGO_URI=mongodb://127.0.0.1:27017/kisandirect npm run server
   ```

   If you use another MongoDB connection, set `MONGO_URI` in `server/.env` and run `npm run server`.

   The API listens at `http://localhost:5000`. It does not create demo accounts or listings automatically. Customers and farmers can create their own accounts through Sign Up.

   To delete all customer/farmer accounts and related listings, orders, product reviews, messages, bookings, and notifications in the configured database, back it up and run:

   ```sh
   npm run clear-accounts -- --confirm-reset
   ```

   For a production database, also pass `--confirm-production-reset`. Verify `MONGO_URI` points to the intended database before running; this operation is destructive.

   Configure real outbound messaging in `server/.env` before using email OTP or password reset:

   - Email: set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM`. `SMTP_SECURE` is optional (defaults to secure for port 465). For Gmail, use an app password. Signup and email-based login use email OTPs; password reset also uses SMTP.
   - SMS: set `SMS_PROVIDER=twilio` with `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_PHONE_NUMBER`, or set `SMS_PROVIDER=fast2sms` with `FAST2SMS_API_KEY`. The app's phone login uses a password; SMS delivery remains available through the phone OTP API.
   - Optional test-recipient restriction: set `RESTRICT_TO_ALLOWED_RECIPIENTS=true` and configure both `ALLOWED_EMAIL_1/2` and `ALLOWED_PHONE_1/2`. When enabled, only those configured addresses and numbers can receive resets or OTPs.

   OTPs expire after five minutes, are stored as keyed hashes in MongoDB, and can be verified only a limited number of times. Indian mobile numbers may be entered with or without the `+91` country code. If a provider is missing or rejects a send, the API responds with a JSON error instead of logging OTPs to the terminal. Password-reset links expire after 30 minutes and can be used once.

4. In a second terminal, start the client:

   ```sh
   npm run dev
   ```

5. Open the Vite URL (normally `http://localhost:5173`). Vite proxies `/api` requests to the local Express server.

## API notes

- `GET /api/health` reports API process health.
- Authentication uses a JWT stored in browser local storage.
- Crop images and payment QR images are held as base64 data URLs in MongoDB. Uploads are limited to JPEG, PNG, or WebP up to 5 MB.
- The AI assistant uses `gemini-2.5-flash`; without `GEMINI_API_KEY`, its endpoint responds with a configuration error.
- Sellers configure UPI and/or cash on delivery. UPI links can hand off to a compatible payment app, but this project does not verify or process payment; orders are recorded as pending and must not be treated as proof of payment.
- The displayed remaining stock includes the current customer's basket and returns to the full available amount when items are removed. Stock is reserved server-side only when an order is submitted, so another customer's unsubmitted basket does not reserve inventory.
- Checkout confirms the no-return/no-refund and damaged-item video policy and lets customers use their saved delivery address or enter a different address for the order. Orders are created one farmer at a time; farmers can move orders from Pending through Confirmed, Packed, On the way, and Delivered, or reject pending/confirmed orders with a reason (inventory is returned and the customer is notified). Customers can track status and cancel eligible orders (within 3 hours for standard orders, or at least 3 days before scheduled delivery for bulk orders).
- Bulk orders are identified when an item's quantity reaches the farmer's configured bulk-discount threshold. Bulk checkout requires a scheduled date at least 3 days ahead. Advance-booking dates must be at least 14 days ahead.
- Farmer stock cards flag low stock in red and bold when available quantity is at or below the higher of 10% of the listing's original quantity or twice its minimum order quantity. Existing listings receive a baseline from their available quantity the first time the product API is read after this update.
- Customers may rate products in delivered orders. Ratings are purchase-verified and shown as a product-level average; they do not change the separate farmer profile rating.
- Signup verifies email ownership through SMTP OTP, validates Indian mobile numbering ranges, rejects name/password keyboard patterns, and suggests secure passwords. Login supports email plus OTP or phone plus password.
- Support email/phone shown in the contact section are read from `SUPPORT_EMAIL` and `SUPPORT_PHONE`; they are not hardcoded in the client.

Run the order-policy checks with `npm test` and build the client with `npm run build`.

## Deploying on Vercel

Deploy the repository root as a Vite project (`npm run build`, output directory `dist`). Vercel discovers the API function in `api/[...path].js`; the Express API and MongoDB connection are shared with local development. Use a reachable MongoDB deployment and allow Vercel's network access.

Add these values in Vercel's **Project Settings → Environment Variables**; never put provider credentials in client-side `VITE_*` variables or source control:

- Required: `MONGO_URI`, `JWT_SECRET` (at least 24 characters), and `CLIENT_ORIGIN` (the deployed site origin).
- Email: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`; optionally `SMTP_SECURE`.
- Select one SMS provider: `SMS_PROVIDER=twilio` and its three `TWILIO_*` values, or `SMS_PROVIDER=fast2sms` and `FAST2SMS_API_KEY`.
- Optional: `GEMINI_API_KEY`, `SUPPORT_EMAIL`, `SUPPORT_PHONE`, `RESTRICT_TO_ALLOWED_RECIPIENTS`, and the four `ALLOWED_*` recipient values.

The allowlist variables and provider credentials remain server-only. Configure Vercel's Production, Preview, and Development environments as needed, then redeploy after changing variables. Real message delivery cannot work until valid SMTP/SMS provider credentials and any required provider-side sender approvals are configured.
