import type { Metadata } from "next";
import Link from "next/link";
import { ViewTransition } from "react";

export const metadata: Metadata = {
  title: "Terms of Service — Hoho.xo",
  description:
    "Hoho.xo terms of use, acceptable anonymous messaging rules, owner passwords, optional Google recovery, and deletion controls.",
  alternates: { canonical: "/terms" },
  robots: { index: true, follow: true },
};

export default function TermsPage() {
  return (
    <ViewTransition enter="route-fade" exit="route-fade" default="none">
      <main className="mx-auto max-w-2xl px-6 py-12 font-sans text-sm leading-relaxed text-[#F6F2E9]">
        <p className="mb-3 inline-block rounded border border-amber-400/40 bg-amber-400/10 px-2.5 py-1 font-mono text-xs tracking-wide text-amber-200 uppercase">
          DRAFT, pending legal review
        </p>
        <h1 className="font-display mb-6 text-3xl tracking-tight">
          Hoho.xo Terms of Service
        </h1>

        <section className="space-y-4 text-[#F6F2E9]/85">
          <div>
            <h2 className="mb-1 text-base font-semibold text-[#F6F2E9]">
              Eligibility
            </h2>
            <p>
              This service is intended for users aged 13 and older (pending
              final legal review).
            </p>
          </div>

          <div>
            <h2 className="mb-1 text-base font-semibold text-[#F6F2E9]">
              Acceptable use
            </h2>
            <p>
              Do not send threats, harassment, doxxing, phone numbers, email
              addresses, malicious links, or sexually explicit content. Notes
              must only represent real human submissions; automated spamming or
              flooding is prohibited.
            </p>
          </div>

          <div>
            <h2 className="mb-1 text-base font-semibold text-[#F6F2E9]">
              Owner accounts, optional Google recovery, and deletion
            </h2>
            <p>
              Tree ownership is controlled by an HttpOnly session cookie, your
              chosen scrypt-hashed password (or legacy access key), and optional
              Google Sign-In recovery. Linking Google to an existing tree
              requires proving ownership of that tree first. You may disconnect
              Google or permanently delete your tree and all stored letters at
              any time from Settings.
            </p>
          </div>

          <div>
            <h2 className="mb-1 text-base font-semibold text-[#F6F2E9]">
              Optional cosmetic support
            </h2>
            <p>
              Reading, receiving, and exporting letters on Hoho.xo is free. Any
              voluntary tips via Owner Studio unlock only optional cosmetic
              flairs (such as a golden topper halo) and never gate messages or
              reveal sender identities.
            </p>
          </div>
        </section>

        <div className="mt-8 border-t border-white/10 pt-4 font-mono text-xs text-[#F6F2E9]/70">
          <Link href="/" className="underline hover:text-[#F6F2E9]">
            Back to Hoho.xo
          </Link>
          {" · "}
          <Link href="/privacy" className="underline hover:text-[#F6F2E9]">
            Privacy
          </Link>
        </div>
      </main>
    </ViewTransition>
  );
}
