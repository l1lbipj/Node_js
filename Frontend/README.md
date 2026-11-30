# Frontend

React frontend built with Vite.

## Deploy to Vercel

1. Import the Git repository into Vercel.
2. Set **Root Directory** to `Frontend`.
3. Use the Vite framework preset. The project configuration builds with
   `npm run build` and publishes `dist`.
4. Add this environment variable for the Production environment:

   ```text
   VITE_API_BASE_URL=https://book-review-backend-blct.onrender.com/api
   ```

5. Deploy the project. `vercel.json` rewrites client-side routes to `index.html`,
   so direct visits and refreshes on paths such as `/auth/google/callback` work.

`VITE_API_BASE_URL` is included in the browser bundle and must not contain
credentials or other secrets.

## Google OAuth backend settings

Configure these on the backend hosting service, not in Vercel:

```text
FRONTEND_URL=https://bookreview-pearl.vercel.app
GOOGLE_CALLBACK_URL=https://book-review-backend-blct.onrender.com/api/auth/google/callback
```

Set `FRONTEND_URL` to the deployed frontend origin with no trailing slash. Add
the exact `GOOGLE_CALLBACK_URL` value as an authorized redirect URI in the
Google OAuth client. Redeploy the backend after changing its environment
variables. Update these values if either deployment domain changes.

## Local development

Copy `.env.example` to `.env`, set `VITE_API_BASE_URL` to the local backend API,
then run:

```sh
npm ci
npm run dev
```

Run `npm run build` to verify a production build and `npm run lint` to lint the
frontend source.
