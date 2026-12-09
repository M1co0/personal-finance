# Spendwise — Personal Finance Dashboard

Spendwise helps you keep track of expenses, plan monthly budgets, and see where your money goes. It works on desktop and mobile.

**[Open the live app →](https://spendwise-personal-finance-dashboar.vercel.app)**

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

## Developer setup (optional)

To run the project on your computer, install Node.js, open this folder in a terminal, and run:

```powershell
npm install
npm run dev
```

Without a `.env.local` file, the local app opens in demo mode. To connect a different Supabase project, run [`supabase/schema.sql`](./supabase/schema.sql) in its SQL Editor, create `.env.local` from `.env.example` if you do not already have one, and add the project's URL and **publishable/anon key**. Never use a Supabase `secret` or `service_role` key in this frontend app. Keep `.env.local` private and uncommitted.

## Built with

React, TypeScript, Vite, Supabase, Chart.js, and Lucide.
