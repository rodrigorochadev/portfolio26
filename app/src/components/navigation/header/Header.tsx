import Link from "next/link";
import data from "@/app/data/header.json";
import PageTransitionLink from "../../projects/transition/PageTransitionLink";
import ThemeToggle from "./ThemeToggle";

export default function Header() {
  return (
    <div className="sticky top-0 left-0 container w-full z-60 pt-3">
      <div className="flex items-start justify-between gap-4 md:items-center w-full">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-2 text-xs">
            <PageTransitionLink href="/" className="font-bold uppercase">
              {data.header?.title}
            </PageTransitionLink>
            <span className="font-light text-text-light lowercase">
              <span>{data.header?.subtitle}</span>
              <span> @ </span>

              <Link
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors duration-200 ease-out hover:text-[#2a4cf9]"
                href={data.header?.workAt?.href}
              >
                {data.header?.workAt?.label}
              </Link>
            </span>
          </p>
        </div>
        {/* <CommingSoon /> */}
        <ThemeToggle className="shrink-0 text-xs font-bold uppercase" />
      </div>
    </div>
  );
}
