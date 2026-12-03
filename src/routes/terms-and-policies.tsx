import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, ScrollText, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/terms-and-policies")({
  head: () => ({
    meta: [
      { title: "Terms & Policies · tribeX" },
      {
        name: "description",
        content:
          "tribeX community guidelines, plan hosting rules, expense splitting terms, privacy policy, and disclaimer.",
      },
    ],
  }),
  component: TermsPage,
});

const QUICK_SECTIONS = [
  {
    id: "community-safety",
    chip: "Community Safety",
    title: "1. Community Safety & Code of Conduct",
    content:
      "tribeX is a platform to discover local leisure and sports activities with real people. Treat everyone with respect, punctuality, and sportsmanship. Harassment, discrimination, fraud, or unsafe behavior will lead to permanent account suspension.",
  },
  {
    id: "plan-hosting",
    chip: "Plan Hosting",
    title: "2. Plan Hosting & Attendance",
    content:
      "Hosts are responsible for coordinating venue arrangements, setting realistic participant limits, and reviewing join requests. Attendees must check in upon arrival. Unnotified no-shows degrade your public reliability score.",
  },
  {
    id: "expense-splitting",
    chip: "Expense Splitting",
    title: "3. Expense Splitting & Direct UPI Payments",
    content:
      "tribeX does not process or hold payments. Expense splitting cards calculate per-head costs and provide direct UPI links for peer-to-peer settlement. tribeX is not responsible for disputes arising from offline financial settlements.",
  },
  {
    id: "privacy-location",
    chip: "Privacy & Location",
    title: "4. Privacy & Location Data",
    content:
      "Your precise GPS location is only used to compute approximate proximity and verify venue check-ins. Exact venue locations for restricted plans remain shielded from unauthorized users until approved by the host.",
  },
  {
    id: "disclaimer",
    chip: "Disclaimer",
    title: "5. Personal Responsibility & Disclaimer",
    content:
      "All activities are undertaken at your own risk. tribeX does not provide insurance or physical safety guarantees for in-person sports, events, or gatherings.",
  },
];

function TermsPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"overview" | "privacy">("overview");

  function handleBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      window.history.back();
    } else {
      navigate({ to: "/profile" });
    }
  }

  function jumpToSection(id: string) {
    setTab("overview");
    setTimeout(() => {
      const el = document.getElementById(id);
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 30);
  }

  return (
    <div className="page-in mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 pb-12 pt-6">
      <header className="flex items-center gap-3">
        <button
          onClick={handleBack}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border/60 bg-card transition hover:border-primary/60 active:scale-95"
          aria-label="Back"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Legal
          </p>
          <h1 className="mt-0.5 text-xl font-bold tracking-tight sm:text-2xl">
            Terms &amp; Policies
          </h1>
        </div>
      </header>

      <div>
        <h2 className="text-xl font-extrabold tracking-tight">
          tribeX Community Guidelines &amp; Legal Terms
        </h2>
        <p className="mt-1 text-xs font-medium text-muted-foreground">
          Version 1.0 · Effective: October 2026
        </p>
      </div>

      {/* Quick Jump Table of Contents Chips matching Flutter */}
      <div className="flex flex-wrap gap-2">
        {QUICK_SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => jumpToSection(s.id)}
            className="rounded-xl border border-border bg-muted px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary/50"
          >
            {s.chip}
          </button>
        ))}
      </div>

      <div className="flex rounded-full border border-border/60 bg-card p-1 text-xs">
        <button
          onClick={() => setTab("overview")}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 font-semibold transition ${
            tab === "overview" ? "bg-foreground text-background" : "text-muted-foreground"
          }`}
        >
          <ScrollText className="h-3.5 w-3.5" /> Guidelines &amp; Terms
        </button>
        <button
          onClick={() => setTab("privacy")}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 font-semibold transition ${
            tab === "privacy" ? "bg-foreground text-background" : "text-muted-foreground"
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" /> Detailed Privacy Policy
        </button>
      </div>

      {tab === "overview" ? (
        <div className="flex flex-col gap-3">
          {QUICK_SECTIONS.map((s) => (
            <section
              key={s.id}
              id={s.id}
              className="scroll-mt-6 rounded-2xl border border-border bg-card p-4 shadow-xs"
            >
              <h3 className="text-sm font-bold text-foreground">{s.title}</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{s.content}</p>
            </section>
          ))}
          <section className="rounded-2xl border border-border bg-card p-4">
            <h3 className="text-sm font-bold text-foreground">6. Contact &amp; Safety Support</h3>
            <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
              You must be 18+ to use tribeX. Questions or data deletion requests? Reach us at{" "}
              <a
                href="mailto:tribex.apk@gmail.com"
                className="font-semibold text-primary hover:underline"
              >
                tribex.apk@gmail.com
              </a>
              .
            </p>
          </section>
        </div>
      ) : (
        <article className="prose prose-sm max-w-none rounded-2xl border border-border bg-card p-5 text-sm leading-relaxed text-foreground">
          <PrivacyContent />
        </article>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-5 last:mb-0">
      <h2 className="mb-1.5 text-sm font-bold uppercase tracking-wider text-primary">{title}</h2>
      <div className="space-y-2 text-muted-foreground">{children}</div>
    </section>
  );
}

function PrivacyContent() {
  return (
    <>
      <Section title="1. Data We Collect">
        <p>
          Account details you provide (name, email, phone, gender, city, bio, avatar), plans you
          host or join, chat messages, and your chosen or GPS-derived location. We collect only what
          the product needs to work.
        </p>
      </Section>
      <Section title="2. How We Use Your Data">
        <p>
          To show you nearby plans, connect you with hosts and squads, secure your account, and
          improve tribeX. We do not sell your personal data to advertisers.
        </p>
      </Section>
      <Section title="3. Location Data">
        <p>
          Location is used only to surface nearby activities. GPS is requested with your explicit
          permission and can be revoked from your device settings at any time. You can clear the
          stored location from your profile.
        </p>
      </Section>
      <Section title="4. Sharing With Others">
        <p>
          Your public profile (name, avatar, bio, city, rating) is visible to hosts and members of
          plans you interact with. Chat messages are visible to members of that plan&apos;s chat.
        </p>
      </Section>
      <Section title="5. Service Providers">
        <p>
          We use trusted providers to run the app (authentication, database, storage, geocoding).
          They process data only to deliver these services.
        </p>
      </Section>
      <Section title="6. Data Retention &amp; Deletion">
        <p>
          Your data is retained while your account is active, or delete your account anytime in
          Settings. Email{" "}
          <a href="mailto:tribex.apk@gmail.com" className="font-semibold text-primary">
            tribex.apk@gmail.com
          </a>{" "}
          with any privacy inquiry.
        </p>
      </Section>
      <Section title="7. Security &amp; Age Policy">
        <p>
          We use industry-standard encryption in transit and at rest, row-level access rules, and
          least-privilege server access. tribeX is intended strictly for users 18+.
        </p>
      </Section>
    </>
  );
}
