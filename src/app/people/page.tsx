import type { Metadata } from "next";
import { AppHeader } from "@/app/components/app-header";
import { ROLE_LABEL } from "@/domain/roles";
import { requireAnyRole } from "@/server/current-user";
import { getDirectoryService } from "@/server/runtime";
import { CreatePersonForm } from "./create-person-form";
import { CreatePlacementForm } from "./create-placement-form";

export const metadata: Metadata = { title: "People" };

export default async function PeoplePage() {
  const actor = await requireAnyRole(["coordinator", "admin"]);
  const directory = getDirectoryService();
  const [overview, options] = await Promise.all([
    directory.overview(actor),
    directory.placementOptions(actor),
  ]);

  if (!overview.ok || !options.ok) {
    return (
      <>
        <AppHeader user={actor} />
        <main id="main" className="container">
          <h1 className="page-title">People and placements</h1>
          <p className="card muted">This page is not available right now.</p>
        </main>
      </>
    );
  }

  const roles = overview.value.allowedRoles.map((role) => ({
    value: role,
    label: ROLE_LABEL[role],
  }));

  return (
    <>
      <AppHeader user={actor} />
      <main id="main" className="container">
        <h1 className="page-title">People and placements</h1>

        <section className="card stack" aria-labelledby="person-title">
          <h2 id="person-title" className="section-title">
            Create a person
          </h2>
          <p className="muted">
            New people sign in with the shared demo password until the real login is built.
          </p>
          <CreatePersonForm roles={roles} />
        </section>

        <section className="card stack" aria-labelledby="placement-title">
          <h2 id="placement-title" className="section-title">
            Create a placement
          </h2>
          {options.value.students.length === 0 ? (
            <p className="muted">
              Every student already has an active placement. Create a student first.
            </p>
          ) : (
            <CreatePlacementForm
              students={options.value.students}
              supervisors={options.value.supervisors}
              employers={options.value.employers}
            />
          )}
        </section>

        <section className="card stack" aria-labelledby="list-title">
          <h2 id="list-title" className="section-title">
            Students and supervisors
          </h2>
          <div className="table-wrap">
            <table className="data-table">
              <caption className="visually-hidden">People you manage</caption>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Email</th>
                  <th scope="col">Role</th>
                  <th scope="col">Placement</th>
                </tr>
              </thead>
              <tbody>
                {overview.value.people.map((person) => (
                  <tr key={person.id}>
                    <td>
                      <bdi>{person.name}</bdi>
                    </td>
                    <td>{person.email}</td>
                    <td>{ROLE_LABEL[person.role]}</td>
                    <td>
                      {person.role === "student" ? (
                        person.hasActivePlacement ? (
                          <span className="badge badge--ok">Active</span>
                        ) : (
                          <span className="badge badge--wait">None yet</span>
                        )
                      ) : (
                        <span className="muted">Not applicable</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  );
}