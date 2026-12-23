export interface PasswordStrength {
  score: 0 | 1 | 2 | 3;    // 0=too short, 1=weak, 2=fair, 3=strong
  label: string;
  color: string;
  width: string;
}

/** Minimum score required to submit a password form. */
export const MIN_PASSWORD_SCORE = 2; // Fair

export function passwordStrength(pw: string): PasswordStrength {
  if (pw.length < 8) return { score: 0, label: "Too short",  color: "bg-red-400",    width: "w-1/4" };
  const has = (re: RegExp) => re.test(pw);
  const variety = [/[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter(has).length;
  if (variety === 0) return { score: 1, label: "Weak",       color: "bg-orange-400", width: "w-1/4" };
  if (variety === 1) return { score: 2, label: "Fair",       color: "bg-yellow-400", width: "w-2/4" };
  if (variety === 2) return { score: 3, label: "Good",       color: "bg-lime-500",   width: "w-3/4" };
                     return { score: 3, label: "Strong",     color: "bg-green-500",  width: "w-full" };
}
