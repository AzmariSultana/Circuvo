import { Button } from "@/components/Button";
import { getGoogleOAuthUrl } from "@/lib/api/auth";

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20.4H24v7.2h11.3c-1.6 4.6-6 7.9-11.3 7.9-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.1-5.1C33.6 6 29 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="m6.3 14.7 5.9 4.3C13.8 15.5 18.5 12 24 12c3.1 0 5.9 1.2 8 3.1l5.1-5.1C33.6 6 29 4 24 4c-7.3 0-13.6 4.1-16.7 10.1z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c4.9 0 9.4-1.9 12.8-4.9l-5.9-5c-2 1.5-4.6 2.4-7.4 2.4-5.3 0-9.7-3.4-11.3-8l-5.9 4.6C9.5 39.9 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20.4H24v7.2h11.3c-.8 2.2-2.2 4.1-4 5.5l5.9 5C40.7 34.9 44 30 44 24c0-1.3-.1-2.7-.4-3.5z"
      />
    </svg>
  );
}

export function OAuthButtons({ roleChoice, locale }: { roleChoice?: string; locale?: string }) {
  return (
    <div className="grid grid-cols-1 gap-3">
      <Button
        href={getGoogleOAuthUrl(roleChoice, locale)}
        variant="secondary"
        fullWidth
        translate="no"
        className="notranslate gap-2"
      >
        <GoogleIcon />
        <span translate="no" className="notranslate">
          Google
        </span>
      </Button>
    </div>
  );
}
