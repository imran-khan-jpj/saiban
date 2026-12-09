/**
 * Logout function that clears the auth cookie (server-side, HttpOnly),
 * removes cached client profile state, and redirects to the login page.
 */
export const logout = async () => {
  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      cache: "no-store",
    });
  } catch (error) {
    console.error("Logout request failed:", error);
  } finally {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem("user");
      } catch {
        // Ignore storage access errors in private mode.
      }
      window.location.href = "/login";
    }
  }
};
