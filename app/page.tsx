import Hero from "./src/components/hero/Hero";
import ProjectShowcase from "./src/components/projects/ProjectShowcase";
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
          <ProjectShowcase projects={getFeaturedProjects()} title={data.title} seeAll />
          <AwardList />
        </main>
      </PageFade>
      <JsonLd data={homepageLd} />
    </>
  );
}
