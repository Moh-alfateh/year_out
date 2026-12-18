"use client";

import { useActionState } from "react";
import { FieldError } from "@/app/student/field-error";
import { createPlacementAction } from "./actions";
import { emptyPeopleState, type PeopleFormState } from "./state";

type Option = { id: string; name: string };

export function CreatePlacementForm({
  students,
  supervisors,
  employers,
}: {
  students: Option[];
  supervisors: Option[];
  employers: Option[];
}) {
  const [state, formAction, pending] = useActionState<PeopleFormState, FormData>(
    createPlacementAction,
    emptyPeopleState
  );
  const errors = state.fieldErrors;

  return (
    <form action={formAction} className="stack" noValidate>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="placement-student">Student</label>
          <select
            id="placement-student"
            name="studentId"
            defaultValue={state.values.studentId ?? ""}
            aria-invalid={errors.studentId ? true : undefined}
            aria-describedby={errors.studentId ? "placement-student-error" : undefined}
          >
            <option value="" disabled>
              Choose a student
            </option>
            {students.map((student) => (
              <option key={student.id} value={student.id}>
                {student.name}
              </option>
            ))}
          </select>
          <FieldError id="placement-student-error" messages={errors.studentId} />
        </div>

        <div className="field">
          <label htmlFor="placement-supervisor">Company supervisor</label>
          <select
            id="placement-supervisor"
            name="supervisorId"
            defaultValue={state.values.supervisorId ?? ""}
            aria-invalid={errors.supervisorId ? true : undefined}
            aria-describedby={errors.supervisorId ? "placement-supervisor-error" : undefined}
          >
            <option value="" disabled>
              Choose a supervisor
            </option>
            {supervisors.map((supervisor) => (
              <option key={supervisor.id} value={supervisor.id}>
                {supervisor.name}
              </option>
            ))}
          </select>
          <FieldError id="placement-supervisor-error" messages={errors.supervisorId} />
        </div>

        <div className="field">
          <label htmlFor="placement-employer">Employer</label>
          <select
            id="placement-employer"
            name="employerId"
            defaultValue={state.values.employerId ?? ""}
            aria-invalid={errors.employerId ? true : undefined}
            aria-describedby={errors.employerId ? "placement-employer-error" : undefined}
          >
            <option value="">New employer (type the name below)</option>
            {employers.map((employer) => (
              <option key={employer.id} value={employer.id}>
                {employer.name}
              </option>
            ))}
          </select>
          <FieldError id="placement-employer-error" messages={errors.employerId} />
        </div>

        <div className="field">
          <label htmlFor="placement-new-employer">New employer name</label>
          <input
            id="placement-new-employer"
            name="newEmployerName"
            type="text"
            autoComplete="off"
            maxLength={160}
            defaultValue={state.values.newEmployerName ?? ""}
            aria-invalid={errors.newEmployerName ? true : undefined}
            aria-describedby={errors.newEmployerName ? "placement-new-employer-error" : undefined}
          />
          <FieldError id="placement-new-employer-error" messages={errors.newEmployerName} />
        </div>

        <div className="field">
          <label htmlFor="placement-hours">Required hours</label>
          <input
            id="placement-hours"
            name="requiredHours"
            type="number"
            inputMode="decimal"
            step="0.5"
            min="0.5"
            max="2000"
            defaultValue={state.values.requiredHours ?? "240"}
            aria-invalid={errors.requiredHours ? true : undefined}
            aria-describedby={
              errors.requiredHours ? "placement-hours-hint placement-hours-error" : "placement-hours-hint"
            }
          />
          <p id="placement-hours-hint" className="field-hint">
            The hours written in the agreement.
          </p>
          <FieldError id="placement-hours-error" messages={errors.requiredHours} />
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
          {pending ? "Creating..." : "Create placement"}
        </button>
      </div>
    </form>
  );
}