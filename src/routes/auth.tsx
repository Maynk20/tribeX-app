import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { GoogleIcon } from "@/components/google-icon";
import { friendlyError } from "@/lib/friendly-error";
import { OtpAuthForm } from "@/components/otp-auth-form";
import { supabase } from "@/integrations/supabase/client";
import { PageLoader } from "@/components/ui/loader";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Sign in · tribeX" }] }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) navigate({ to: "/" });
  }, [user, loading, navigate]);

  if (loading || user) {
    return <PageLoader label="Checking session" />;
  }

  async function onGoogle() {
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}`,
        },
      });

      if (error) {
        toast.error(error.message ?? "Google sign-in failed");
        setBusy(false);
      }
    } catch (err) {
      toast.error(friendlyError(err, "Google sign-in failed"));
      setBusy(false);
    }
  }

  return (
    <div className="page-in mx-auto flex min-h-[85vh] w-full max-w-md flex-col justify-center gap-6 px-5 pb-10 pt-5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            if (typeof window !== "undefined" && window.history.length > 1) {
              window.history.back();
            } else {
              navigate({ to: "/" });
            }
          }}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-border/60 bg-card text-foreground transition hover:border-primary/60 active:scale-95"
          aria-label="Close sign in"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <header>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
          Get started
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
          Join <span className="text-primary">tribe</span>X
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Passwordless — we'll email you a one-time code.
        </p>
      </header>

      <button
        onClick={onGoogle}
        disabled={busy}
        className="flex w-full items-center justify-center gap-3 rounded-2xl border border-border/60 bg-card py-3 text-sm font-semibold transition hover:bg-accent active:scale-[0.98] disabled:opacity-60"
      >
        <GoogleIcon className="h-5 w-5" />
        Continue with Google
      </button>

      <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-muted-foreground">
        <div className="h-px flex-1 bg-border/60" /> or <div className="h-px flex-1 bg-border/60" />
      </div>

      <OtpAuthForm defaultMode="signup" onSuccess={() => navigate({ to: "/" })} />

      <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
        By continuing you agree to our{" "}
        <Link to="/terms-and-policies" className="font-semibold text-primary hover:underline">
          Terms & Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
