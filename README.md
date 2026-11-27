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

   ```sh
   npm run server
   ```

   The API listens at `http://localhost:5000`. It seeds sample produce and demo accounts when the products collection is empty. Demo login:

   - Farmer: `dev.farmer@kisandirect.demo`
   - Customer: `arjun.customer@kisandirect.demo`
   - Password for both: `Demo123!`

   Local OTP codes are printed to the API terminal and expire after five minutes.
   To connect an SMS sender, set `SMS_GATEWAY_URL` to an endpoint accepting a JSON `{ "phone", "message" }` POST; optionally set `SMS_GATEWAY_TOKEN` for a bearer token. No SMS is sent unless configured.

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
- This project does not include an acquiring/payment gateway. UPI links can hand off to a compatible payment app, but net-banking/card processing and payment verification are not implemented. Checkout's ten-minute timer is a client-side demo timer and is not a server-enforced payment reservation. Orders are recorded as pending and must not be treated as proof of payment.
- OTP delivery is console-only for local development. Connect an SMS provider and add production rate limiting, HTTPS, secrets management, and operational monitoring before deployment.
- Demo users use a fixed local-only password. In production, set `SEED_DEMO_DATA=false` (or omit it) and never enable demo seeding.

Build the client with `npm run build`.
