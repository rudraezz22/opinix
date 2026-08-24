# Opinix Setup Guide

## 1. Create a Supabase project

1. Go to https://supabase.com and create a new project.
2. Wait for the database to finish provisioning.

## 2. Run the migrations

Open the Supabase SQL editor and run these files in order:

1. `supabase/migrations/001_create_initial_tables.sql`
   - users, profiles, dilemmas, responses, personality_traits,
     compatibility_scores, mutual_dilemmas, friends, notifications
   - RLS policies and the signup trigger
2. `supabase/migrations/002_social_features.sql`
   - posts, post_likes, post_comments, follows, saved_posts
   - storage buckets (avatars, post-images) with policies
   - updated signup trigger that also creates the public.users row
3. `supabase/migrations/003_moderation_and_admin.sql`
   - blocks, reports tables with RLS
   - is_admin / is_suspended flags on users
   - extra performance indexes

## 3. Environment variables

Create `.env.local` (see `.env.example`):

| Variable | Required | Description |
|---|---|---|
| NEXT_PUBLIC_SUPABASE_URL | Yes | Project URL |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | Yes | Public anon key |
| SUPABASE_SERVICE_ROLE_KEY | Yes | Service role key, server only |
| NEXT_PUBLIC_APP_URL | No | App URL used for links |
| ADMIN_USER_IDS | No | Comma separated user ids allowed to use /admin |

## 4. Email confirmation

Supabase enables email confirmation by default. New users will be asked to
confirm their email; after confirming they can sign in at `/auth/login`. To
disable this for local testing: Authentication > Providers > Email > turn off
"Confirm email".

## 5. Make yourself an admin

Either:
- Add your Supabase user id to `ADMIN_USER_IDS` in `.env.local`, or
- Run `UPDATE users SET is_admin = true WHERE username = 'your_username';`

Then visit `/admin` while signed in.

## 6. Install and run

```bash
npm install
npm run dev
```

## Troubleshooting

- **Profile missing after signup** - Make sure migration 002 ran; its trigger
  creates both `users` and `profiles` rows from the auth metadata.
- **403 on API routes** - Check that your session cookie is present (sign in via
  `/auth/login`) and that your account is not suspended.
- **Uploads fail** - Verify storage buckets `avatars` and `post-images` exist;
  they are created by migration 002.
