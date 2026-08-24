import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Terms of Service — Opinix',
  description: 'The rules for using Opinix.',
}

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 md:px-6">
      <h1 className="font-display text-3xl font-bold">Terms of Service</h1>
      <p className="mt-2 text-sm text-[#8b8577]">Last updated: August 2026</p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#c9c3b8] [&_a]:text-[#d9a441] [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-[#f4f1ea] [&_li]:ml-5 [&_li]:list-disc">
        <section>
          <h2>1. Acceptance</h2>
          <p>
            By creating an Opinix account you agree to these terms. If you do not agree, do not use
            the service.
          </p>
        </section>

        <section>
          <h2>2. Your account</h2>
          <ul>
            <li>You must provide a valid email address and keep your credentials secure.</li>
            <li>You are responsible for all activity that happens under your account.</li>
            <li>One person, one account. Automated mass registration is prohibited.</li>
          </ul>
        </section>

        <section>
          <h2>3. Content rules</h2>
          <p>
            You retain ownership of what you post. You may not post spam, harassment, threats,
            sexual content involving minors, or content that violates applicable law. We may remove
            violating content and suspend accounts that repeatedly break these rules.
          </p>
        </section>

        <section>
          <h2>4. Reporting and moderation</h2>
          <p>
            Every post, comment, and profile can be reported. Reports are reviewed by moderators,
            and actions include content removal and account suspension. Blocking a user severs
            follows between you and prevents further interaction.
          </p>
        </section>

        <section>
          <h2>5. Termination</h2>
          <p>
            You can delete your account at any time from Settings. We may suspend or terminate
            accounts for serious or repeated violations of these terms.
          </p>
        </section>

        <section>
          <h2>6. Disclaimers</h2>
          <p>
            The service is provided as is. Personality traits and compatibility scores are
            entertainment-oriented approximations, not scientific assessments.
          </p>
        </section>
      </div>
    </div>
  )
}
