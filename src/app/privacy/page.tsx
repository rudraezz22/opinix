import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Privacy Policy — Opinix',
  description: 'How Opinix collects, uses, and protects your data.',
}

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 md:px-6">
      <h1 className="font-display text-3xl font-bold">Privacy Policy</h1>
      <p className="mt-2 text-sm text-[#8b8577]">Last updated: August 2026</p>

      <div className="prose-invert mt-8 space-y-6 text-sm leading-relaxed text-[#c9c3b8] [&_a]:text-[#d9a441] [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-[#f4f1ea] [&_li]:ml-5 [&_li]:list-disc">
        <section>
          <h2>1. What we collect</h2>
          <p>
            When you create an account we store your email address, username, password hash, and
            the profile information you choose to add (display name, bio, avatar). We also store the
            content you create: posts, images, comments, likes, follows, and dilemma responses.
          </p>
        </section>

        <section>
          <h2>2. How we use it</h2>
          <ul>
            <li>To operate your account and show you relevant content</li>
            <li>To generate personality traits and compatibility scores from your answers</li>
            <li>To notify you about likes, comments, followers, and challenges</li>
            <li>To detect abuse and enforce our community rules</li>
          </ul>
        </section>

        <section>
          <h2>3. What we do not do</h2>
          <p>
            We do not sell your personal data. We do not share your email address with other users,
            and API responses never include it alongside public profiles.
          </p>
        </section>

        <section>
          <h2>4. Your controls</h2>
          <p>
            You can make your profile private in Settings, which restricts who can view it. You can
            block or report any user. You can delete your entire account at any time from Settings;
            deletion permanently removes your profile, posts, comments, likes, and follows from our
            database and storage.
          </p>
        </section>

        <section>
          <h2>5. Data storage</h2>
          <p>
            Opinix runs on Supabase (PostgreSQL) with row level security enabled. Uploaded images
            are stored in Supabase Storage. Passwords are never stored in plain text; authentication
            is handled by Supabase Auth.
          </p>
        </section>

        <section>
          <h2>6. Contact</h2>
          <p>
            Questions about this policy? Reach out through the app&rsquo;s support channels or open
            an issue on our repository.
          </p>
        </section>
      </div>
    </div>
  )
}
