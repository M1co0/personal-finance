# Spendwise — Personal Finance Dashboard

Spendwise helps you keep track of expenses, plan monthly budgets, and see where your money goes. It works on desktop and mobile.

> This is a portfolio project with fictional sample data, not a bank service or financial advice. Avoid entering sensitive real financial information.

## Open Spendwise

[Launch the live app](https://spendwise-personal-finance-dashboar.vercel.app)

## What you can do

- Record and remove expenses by category.
- Set a monthly spending limit for each category.
- See spending summaries and charts.
- Search transactions and download them as a CSV file.
- Create an account with email and password or Google to keep your expenses and budgets online.

## Start using the live app

1. Open Spendwise using the link above.
2. Select **Create account** and enter your email and a password.
3. If asked, confirm your email using the message Supabase sends you.
4. Sign in, then add an expense or set a monthly budget.

Your expenses and budgets are saved online and private to your account. The live app requires an account; demo mode is available only when running the app locally without Supabase settings.

### Set up Google sign-in

Google sign-in uses Supabase Auth. Configure the provider before deploying the code that adds the Google button:

1. In Google Cloud Console, select or create a project and configure its OAuth consent screen. Use an external audience for a public portfolio app; while the consent screen is in testing, add the Google accounts you will use as test users.
2. Create an OAuth client ID with application type **Web application**. Add these app origins as **Authorized JavaScript origins**:

   ```text
   https://spendwise-personal-finance-dashboar.vercel.app
   http://localhost:5173
   ```

3. In Supabase, open **Authentication → Sign In / Providers → Google** and enable Google. Copy the callback URL shown there, then add that exact value to the Google OAuth client's **Authorized redirect URIs**. It usually looks like `https://<your-project-ref>.supabase.co/auth/v1/callback`; this is the Supabase callback, not the Spendwise website URL.
4. Copy the Google OAuth client ID and client secret into the Supabase Google provider settings and save. Do not put the client secret in this repository, `.env.local`, or Vercel frontend environment variables.
5. In Supabase, open **Authentication → URL Configuration**. Set the Site URL to `https://spendwise-personal-finance-dashboar.vercel.app` and add `https://spendwise-personal-finance-dashboar.vercel.app` and `http://localhost:5173/**` to the allowed redirect URLs. If testing a Vercel preview deployment, add that preview URL there too.
6. After deploying the updated app, select **Sign in with Google** or **Sign up with Google** on the auth screen. Supabase creates a user on their first successful Google sign-in and signs returning users in.

The app returns users to the current site origin after Google authentication. The existing Supabase URL and publishable/anon key are still required; no Google secret belongs in the frontend.

## Developer setup (optional)

To run the project on your computer, install Node.js, open this folder in a terminal, and run:

```powershell
npm install
npm run dev
```

Without a `.env.local` file, the local app opens in demo mode. To connect a different Supabase project, run [`supabase/schema.sql`](./supabase/schema.sql) in its SQL Editor, create `.env.local` from `.env.example` if you do not already have one, and add the project's URL and **publishable/anon key**. Never use a Supabase `secret` or `service_role` key in this frontend app. Keep `.env.local` private and uncommitted.

## Built with

React, TypeScript, Vite, Supabase, Chart.js, and Lucide.
