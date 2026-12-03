import NextAuth from "next-auth";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import Discord from "next-auth/providers/discord";
import Google from "next-auth/providers/google";
import { getDb } from "@/db";
import { accounts, sessions, users, verificationTokens } from "@/db/schema";

// Providers read AUTH_DISCORD_ID/SECRET and AUTH_GOOGLE_ID/SECRET from env.
// Email magic links (Resend) are added in Phase 7 with accounts + saved builds.
// Lazy config: the adapter (and DB connection) is created per request, not at
// import time, so the app builds without DATABASE_URL.
export const { handlers, auth, signIn, signOut } = NextAuth(() => ({
  adapter: DrizzleAdapter(getDb(), {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  providers: [Discord, Google],
  session: { strategy: "database" },
}));
