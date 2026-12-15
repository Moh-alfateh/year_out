import type { WeekStatus } from "@/domain/rules";

const LABEL: Record<WeekStatus, string> = {
  submitted: "Waiting for review",
  confirmed: "Confirmed",
  returned: "Returned",
};

const CLASS: Record<WeekStatus, string> = {
  submitted: "badge badge--wait",
  confirmed: "badge badge--ok",
  returned: "badge badge--warn",
};

export function StatusBadge({ status }: { status: WeekStatus }) {
  return <span className={CLASS[status]}>{LABEL[status]}</span>;
}