/** Turns raw sign-in errors into plain messages people can act on. */
export function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Wrong email or password. Try again or reset your password.";
  if (m.includes("email not confirmed")) return "Please confirm your email first — check your inbox (and spam) for our link.";
  if (m.includes("already registered") || m.includes("already been registered")) return "This email already has an account. Sign in instead.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many tries. Please wait a minute and try again.";
  if (m.includes("password") && (m.includes("weak") || m.includes("pwned") || m.includes("known"))) return "That password is too easy to guess. Pick a stronger one.";
  if (m.includes("password should be at least")) return "Password must be at least 8 characters.";
  if (m.includes("failed to fetch") || m.includes("network")) return "No internet connection. Check your network and try again.";
  return message;
}

export const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/;
