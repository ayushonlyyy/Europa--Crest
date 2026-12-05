// Set this ONCE after creating your Cloudflare account (your workers.dev subdomain).
// Live links are built from it: https://<worker-name>.<SUBDOMAIN>.workers.dev
const SUBDOMAIN = "your-subdomain";

const live = (workerName) => `https://${workerName}.${SUBDOMAIN}.workers.dev`;

// To add a project: copy one block, change the text, save, push to GitHub. Cloudflare deploys it.
// slug  = URL of the detail page (/projects/<slug>)
// image = file inside public/projects/
export const projects = [
  {
    slug: "europa-ai",
    name: "Europa AI",
    status: "Active",
    description: "An AI platform for conversational help, document analysis and automated workflows. Built to be a useful tool, not a distraction.",
    image: "/projects/europa-ai.png",
    link: live("https://ai.europacrest.workers.dev/"),
  },
  {
    slug: "europa-live",
    name: "Europa Live",
    status: "Active",
    description: "A live news and information platform with curated content across technology, science, business, sports and more. Clear summaries, no noise.",
    image: "/projects/europa-live.png",
    link: live("europa-live"),
  },
];
