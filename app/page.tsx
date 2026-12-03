import Hero from "./src/components/hero/Hero";
// Hidden while trying the list below; restore both lines to bring the showcase back.
// import ProjectShowcase from "./src/components/projects/ProjectShowcase";
import ProjectHoverList from "./src/components/projects/ProjectHoverList";
import { getFeaturedProjects } from "./src/lib/projects";
import data from "@/app/data/projects.json";
import AwardList from "./src/components/awards/AwardList";
import PageFade from "./src/components/projects/transition/PageFade";

import { homeMetadata } from "@/app/src/lib/seo/metadata/homepageMetadata";
import { homepageLd } from "@/app/src/lib/seo/ldjson/homepageLd";
import JsonLd from "@/app/src/lib/seo/ldjson/JsonLd";

export const metadata = homeMetadata;

export default function Home() {
  return (
    <>
      <PageFade>
        <main className="relative">
          <Hero />
          {/* <ProjectShowcase projects={getFeaturedProjects()} title={data.title} seeAll /> */}
          <ProjectHoverList projects={getFeaturedProjects()} title={data.title} seeAll />
          <AwardList />
        </main>
      </PageFade>
      <JsonLd data={homepageLd} />
    </>
  );
}
