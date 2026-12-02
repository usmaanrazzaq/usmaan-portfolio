import CaseCard from "@/components/CaseCard";
import WorkStack from "@/components/WorkStack";
import { projects } from "@/data/projects";

/**
 * The homepage's work panel: every project as a display and its copy, one
 * after another. Shared by / and /contact/ — the contact route is the same
 * page with the modal opened over it.
 */
export default function HomeContent() {
  return (
    <section className="p-2.5 to-shell:pt-[73px]" id="work" aria-labelledby="home-title">
      <h1 id="home-title" className="sr-only">
        Usmaan Razzaq, Product Designer: selected work
      </h1>
      <WorkStack>
        {projects.map((project) => (
          <CaseCard key={project.slug} project={project} />
        ))}
      </WorkStack>
    </section>
  );
}
