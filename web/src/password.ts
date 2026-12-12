import { PASSWORD_MIN_LENGTH } from "./types";

export function passwordValidationError(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (!/[A-Z]/.test(password)) return "Include an uppercase letter.";
  if (!/[a-z]/.test(password)) return "Include a lowercase letter.";
  if (!/\d/.test(password)) return "Include a digit.";
  if (!/[^A-Za-z0-9]/.test(password)) return "Include a special character.";
  return null;
}
