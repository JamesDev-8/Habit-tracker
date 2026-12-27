// Supabase browser client singleton (uses public project URL + publishable key)

const SUPABASE_URL = "https://pyszdnmhsditkhldfkak.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_tR3SAi0kJPjAcyoZc8-wCg_D9I7CCaW";

let supabaseClientInstance = null;

function getSupabaseClient() {
  if (supabaseClientInstance) {
    return supabaseClientInstance;
  }

  if (
    typeof window !== "undefined" &&
    window.supabase &&
    typeof window.supabase.createClient === "function"
  ) {
    supabaseClientInstance = window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_PUBLISHABLE_KEY
    );
  }

  return supabaseClientInstance;
}

// Removes the local session immediately without hanging on slow/offline logout requests
async function signOutImmediately(client) {
  if (!client || !client.auth) return;

  try {
    await Promise.race([
      client.auth.signOut({ scope: "local" }),
      new Promise((resolve) => setTimeout(resolve, 300))
    ]);
  } catch (error) {
    console.error("Sign out error:", error);
  }

  try {
    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith("sb-") && key.includes("-auth-token")) {
        localStorage.removeItem(key);
      }
    });
  } catch (error) {
    console.error("Could not clear auth storage:", error);
  }
}
