export interface OAuthProfile {
  providerAccountId: string;
  email: string | null;
  emailVerified: boolean;
  fullName: string;
  avatarUrl?: string;
}
