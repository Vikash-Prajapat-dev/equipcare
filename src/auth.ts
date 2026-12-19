import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { checkLogin } from "@/lib/login";
import { clientIp } from "@/lib/request";

export class RateLimited extends CredentialsSignin {
  code = "rate_limited";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  // The server is reached by its LAN address, which is not known in advance.
  trustHost: true,
  session: { strategy: "jwt", maxAge: 12 * 60 * 60 },
  pages: { signIn: "/login" },
  logger: {
    // A mistyped password is not a server error; it is already in the audit log.
    error(error) {
      if (!(error instanceof CredentialsSignin)) console.error(error);
    },
  },
  providers: [
    Credentials({
      credentials: { phone: {}, password: {} },
      // The limit lives here so it also covers direct calls to the auth API.
      async authorize(credentials, request) {
        const result = await checkLogin(
          String(credentials.phone ?? ""),
          String(credentials.password ?? ""),
          clientIp(request.headers),
        );
        if (result.ok) return result.user;
        if (result.reason === "rate_limited") throw new RateLimited();
        return null;
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.sv = (user as { sessionVersion: number }).sessionVersion;
      }
      return token;
    },
    // Only ids go in the session; role and status are read fresh from the database.
    session({ session, token }) {
      return { expires: session.expires, user: { id: token.sub }, sv: token.sv as number };
    },
  },
});
