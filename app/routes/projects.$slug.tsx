import type { LoaderFunctionArgs, MetaFunction } from "@remix-run/node";
import { json } from "@remix-run/node";
import { Link, useLoaderData, useParams } from "@remix-run/react";
import { sortProjects } from "~/lib/projectOrder";
import styles from "~/styles/Projects.module.css";

type ProjectModule = {
  default: React.ComponentType;
  frontmatter: {
    title: string;
    description: string;
    order?: number;
    status?: string;
    image?: string;
    imageAlt?: string;
    githubUrl?: string;
    liveUrl?: string;
  };
};

export const loader = async ({ params }: LoaderFunctionArgs) => {
  const { slug } = params;
  const projects = import.meta.glob<ProjectModule>("../../content/projects/*.mdx", { eager: true });
  const projectPath = `../../content/projects/${slug}.mdx`;
  const project = projects[projectPath];

  if (!project) {
    throw new Response("Not Found", { status: 404 });
  }

  const sorted = sortProjects(Object.entries(projects).map(([path, mod]) => ({
    path,
    title: mod.frontmatter.title,
    order: mod.frontmatter.order,
  })));
  const index = sorted.findIndex(({ path }) => path === projectPath);
  const nextSlug = sorted.length > 1
    ? sorted[(index + 1) % sorted.length].path.split("/").pop()?.slice(0, -4)
    : undefined;

  return json({ frontmatter: project.frontmatter, nextSlug });
};

export const meta: MetaFunction<typeof loader> = ({ data, params }) => {
  if (!data) {
    return [{ title: "Project Not Found" }];
  }

  return [
    { title: `${data.frontmatter.title} | Projects` },
    { name: "description", content: data.frontmatter.description },
  ];
};

export default function ProjectDetail() {
  const { slug } = useParams();
  const { frontmatter, nextSlug } = useLoaderData<typeof loader>();
  
  // Use import.meta.glob to get all projects
  const projects = import.meta.glob<ProjectModule>("../../content/projects/*.mdx", { eager: true });
  
  // Find the project that matches the slug
  const projectPath = `../../content/projects/${slug}.mdx`;
  const project = projects[projectPath];
  
  if (!project) {
    return (
      <div className={styles.container}>
        <h1>Project not found</h1>
        <Link to="/" className={styles.backLink}>
          ← Back to Home
        </Link>
      </div>
    );
  }
  
  const Component = project.default;
  
  return (
    <div className={styles.container}>
      <Link to="/" className={styles.backLink}>
        ← Back to Home
      </Link>
      {frontmatter.status && <span className={styles.statusLabel}>{frontmatter.status}</span>}
      <div className={styles.mdxContent}>
        <Component />
      </div>

      {frontmatter.image && (
        <figure className={styles.screenshot}>
          <img
            src={frontmatter.image}
            alt={frontmatter.imageAlt ?? `Screenshot of ${frontmatter.title}`}
            width={1600}
            height={1200}
            loading="eager"
            decoding="async"
          />
        </figure>
      )}
      {(frontmatter.githubUrl || frontmatter.liveUrl) && (
        <div className={styles.linkRow}>
          {frontmatter.githubUrl && (
            <a
              href={frontmatter.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.githubButton}
            >
              [ View Source on GitHub ]
            </a>
          )}
          {frontmatter.liveUrl && (
            <a
              href={frontmatter.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.githubButton}
            >
              Live site ↗
            </a>
          )}
        </div>
      )}

      <footer className={styles.projectFooter}>
        {nextSlug && !frontmatter.githubUrl && !frontmatter.liveUrl && (
          <Link to={`/projects/${nextSlug}`} className={styles.nextLink}>Next project →</Link>
        )}
        <a href="/#contact" className={styles.contactLink}>Contact</a>
      </footer>
    </div>
  );
}
