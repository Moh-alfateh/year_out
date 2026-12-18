import type { User } from "@/domain/entities";
import { ROLE_LABEL, ROLE_NAV } from "@/domain/roles";
import { Brand } from "./brand";
import { NavLinks } from "./nav-links";
import { SignOutButton } from "./sign-out-button";

export function AppHeader({ user }: { user: User }) {
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Brand />
        <NavLinks links={ROLE_NAV[user.role]} />
        <div className="site-header__user">
          <span className="user-name">
            <bdi>{user.name}</bdi>
          </span>
          <span className="badge">{ROLE_LABEL[user.role]}</span>
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}