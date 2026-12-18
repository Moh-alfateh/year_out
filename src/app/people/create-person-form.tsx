"use client";

import { useActionState } from "react";
import { FieldError } from "@/app/student/field-error";
import { createPersonAction } from "./actions";
import { emptyPeopleState, type PeopleFormState } from "./state";

export function CreatePersonForm({
  roles,
}: {
  roles: Array<{ value: string; label: string }>;
}) {
  const [state, formAction, pending] = useActionState<PeopleFormState, FormData>(
    createPersonAction,
    emptyPeopleState
  );
  const errors = state.fieldErrors;

  return (
    <form action={formAction} className="stack" noValidate>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="person-name">Full name</label>
          <input
            id="person-name"
            name="name"
            type="text"
            autoComplete="off"
            maxLength={120}
            defaultValue={state.values.name ?? ""}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? "person-name-error" : undefined}
          />
          <FieldError id="person-name-error" messages={errors.name} />
        </div>

        <div className="field">
          <label htmlFor="person-email">Email</label>
          <input
            id="person-email"
            name="email"
            type="email"
            autoComplete="off"
            maxLength={254}
            defaultValue={state.values.email ?? ""}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? "person-email-error" : undefined}
          />
          <FieldError id="person-email-error" messages={errors.email} />
        </div>

        <div className="field">
          <label htmlFor="person-role">Role</label>
          <select
            id="person-role"
            name="role"
            defaultValue={state.values.role ?? ""}
            aria-invalid={errors.role ? true : undefined}
            aria-describedby={errors.role ? "person-role-error" : undefined}
          >
            <option value="" disabled>
              Choose a role
            </option>
            {roles.map((role) => (
              <option key={role.value} value={role.value}>
                {role.label}
              </option>
            ))}
          </select>
          <FieldError id="person-role-error" messages={errors.role} />
        </div>
      </div>

      {state.status === "error" && state.message ? (
        <p role="alert" className="form-error">
          {state.message}
        </p>
      ) : null}
      <div role="status">
        {state.status === "success" && state.message ? (
          <p className="form-success">{state.message}</p>
        ) : null}
      </div>

      <div>
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Creating..." : "Create account"}
        </button>
      </div>
    </form>
  );
}