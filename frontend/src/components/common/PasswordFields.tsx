import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MIN_PASSWORD_SCORE, passwordStrength } from "@/lib/password";

function hint(pw: string): string | null {
  if (pw.length < 8) return "Use at least 8 characters";
  const missing: string[] = [];
  if (!/[A-Z]/.test(pw)) missing.push("uppercase letter");
  if (!/[0-9]/.test(pw)) missing.push("number");
  if (!/[^A-Za-z0-9]/.test(pw)) missing.push("symbol");
  if (missing.length >= 2) return `Add a ${missing[0]} or ${missing[1]}`;
  if (missing.length === 1) return `Add a ${missing[0]} to make it stronger`;
  return null;
}

interface Props {
  password: string;
  confirm: string;
  onPasswordChange: (v: string) => void;
  onConfirmChange: (v: string) => void;
  disabled?: boolean;
  /** Label for the first field — defaults to "Password" */
  passwordLabel?: string;
}

export function PasswordFields({
  password, confirm,
  onPasswordChange, onConfirmChange,
  disabled, passwordLabel = "Password",
}: Props) {
  const id = useId();
  const strength = passwordStrength(password);
  const mismatch = confirm.length > 0 && confirm !== password;

  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-password`}>{passwordLabel}</Label>
        <Input
          id={`${id}-password`}
          type="password"
          value={password}
          onChange={(e) => onPasswordChange(e.target.value)}
          required
          minLength={8}
          disabled={disabled}
        />
        {password.length > 0 && (
          <div className="space-y-1">
            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div className={`h-full rounded-full transition-all duration-300 ${strength.color} ${strength.width}`} />
            </div>
            <p className="text-xs text-muted-foreground">
              <span className={strength.score >= MIN_PASSWORD_SCORE ? "text-foreground font-medium" : ""}>
                {strength.label}
              </span>
              {hint(password) && <span> · {hint(password)}</span>}
            </p>
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${id}-confirm`}>Confirm password</Label>
        <Input
          id={`${id}-confirm`}
          type="password"
          value={confirm}
          onChange={(e) => onConfirmChange(e.target.value)}
          required
          disabled={disabled}
        />
        {mismatch && (
          <p className="text-xs text-destructive">Passwords don't match.</p>
        )}
      </div>
    </>
  );
}
