function requireSecret(name: string): string {
  const secret = process.env[name];
  if (!secret || secret.length < 32) {
    throw new Error(`${name} must be configured with at least 32 characters.`);
  }
  return secret;
}

export const jwtSecret = requireSecret("JWT_SECRET");
export const passwordResetSecret = requireSecret("PASSWORD_RESET_SECRET");
