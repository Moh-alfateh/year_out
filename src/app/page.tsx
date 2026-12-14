import { redirect } from "next/navigation";
import { ROLE_HOME } from "@/domain/roles";
import { getCurrentUser } from "@/server/current-user";

export default async function HomePage() {
  const user = await getCurrentUser();
  redirect(user ? ROLE_HOME[user.role] : "/login");
}