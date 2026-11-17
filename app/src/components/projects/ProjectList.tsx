import data from "@/app/data/projects.json";
import { getProjects, Project, PROJECTS_PATH } from "../../lib/projects";
import HorizontalScroll from "../misc/horizontalScroll/HorizontalScroll";
import ProjectCard from "./ProjectCard";
import ProjectGrid from "./ProjectGrid";
import PageTransitionLink from "./transition/PageTransitionLink";

type ProjectListProps = {
  /** Defaults to every project. */
  projects?: Project[];
  /** Small uppercase heading; omit when the page already has its own title. */
  title?: string;
  /** Show a link to /projects below the grid. */
  seeAll?: boolean;
  /**
   * Lay the cards out in one row that scrolls sideways as the page scrolls down (from `md` up),
   * pinned with its title while it does.
   */
  horizontal?: boolean;
  className?: string;
};

export default function ProjectList({
  projects = getProjects(),
  title,
  seeAll = false,
  horizontal = false,
  className = "container w-full py-16",
}: ProjectListProps) {
  const heading = title && <h2 className="text-xs font-bold uppercase">{title}</h2>;
  const cards = projects.map((project) => (
    <ProjectCard key={`project-${project.slug}`} project={project} anchor={!horizontal} />
  ));
  const seeAllLink = seeAll && (
    <PageTransitionLink
      href={PROJECTS_PATH}
      className="mt-6 flex items-center justify-between border-t border-text/10 pt-6 text-xs font-bold uppercase"
    >
      <span>{data.seeAllLabel}</span>
      <span>({getProjects().length}) →</span>
    </PageTransitionLink>
  );

  if (horizontal) {
    return (
      <section className="py-16 md:py-0">
        <HorizontalScroll header={heading} anchors={projects.map((project) => project.slug)}>
          <ProjectGrid layout="row">{cards}</ProjectGrid>
        </HorizontalScroll>
        {seeAllLink && <div className="container w-full">{seeAllLink}</div>}
      </section>
    );
  }

  return (
    <section className={`${className} flex flex-col gap-6`}>
      {heading}
      <ProjectGrid>{cards}</ProjectGrid>
      {seeAllLink}
    </section>
  );
}
