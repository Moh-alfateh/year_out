"use client";

import { useActionState } from "react";
import { FieldError } from "@/app/student/field-error";
import { changePasswordAction } from "./actions";
import { emptyPasswordState, type PasswordFormState } from "./state";

export function PasswordForm({ minLength }: { minLength: number }) {
  const [state, formAction, pending] = useActionState<PasswordFormState, FormData>(
    changePasswordAction,
    emptyPasswordState
  );
  const errors = state.fieldErrors;

  return (
    <form action={formAction} className="stack" noValidate>
      <div className="field">
        <label htmlFor="currentPassword">Current password</label>
        <input
          id="currentPassword"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          maxLength={200}
          required
          aria-invalid={errors.currentPassword ? true : undefined}
          aria-describedby={errors.currentPassword ? "currentPassword-error" : undefined}
        />
        <FieldError id="currentPassword-error" messages={errors.currentPassword} />
      </div>

      <div className="field">
        <label htmlFor="newPassword">New password</label>
        <input
          id="newPassword"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          maxLength={200}
          required
          aria-invalid={errors.newPassword ? true : undefined}
          aria-describedby={
            errors.newPassword ? "newPassword-hint newPassword-error" : "newPassword-hint"
          }
        />
        <p id="newPassword-hint" className="field-hint">
          At least {minLength} characters. Not a common password, and not part of your name or
          email. Three or four random words work well.
        </p>
        <FieldError id="newPassword-error" messages={errors.newPassword} />
      </div>

      <div className="field">
        <label htmlFor="confirmPassword">Repeat the new password</label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          maxLength={200}
          required
          aria-invalid={errors.confirmPassword ? true : undefined}
          aria-describedby={errors.confirmPassword ? "confirmPassword-error" : undefined}
        />
        <FieldError id="confirmPassword-error" messages={errors.confirmPassword} />
      </div>

      {state.status === "error" && state.message ? (
        <p role="alert" className="form-error">
          {state.message}
        </p>
      ) : null}

      <div>
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Saving..." : "Save the new password"}
        </button>
      </div>
    </form>
  );
}