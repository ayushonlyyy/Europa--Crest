// HOW THIS FILE WORKS
// state: "live"      -> shows in the "Live" section (add a `link`)
// state: "upcoming"  -> shows in "Coming soon" (no link needed)
// To move a project from upcoming to live: change state to "live" and add its `link`. That's it.
// If you replace a project's logo file, change the number in "?v=1" at the end of its image so browsers load the new one.
// slug  = URL of the detail page (/projects/<slug>)
// image = file inside public/projects/
export const projects = [
  {
    slug: "europa-ai",
    name: "Europa AI",
    state: "live",
    description: "An AI platform for conversational help, document analysis and automated workflows. Built to be a useful tool, not a distraction.",
    image: "/projects/europa-ai.png?v=1",
    link: "https://ai.europacrest.workers.dev",
  },
  {
    slug: "europa-live",
    name: "Europa Live",
    state: "live",
    description: "A live news and information platform with curated content across technology, science, business, sports and more. Clear summaries, no noise.",
    image: "/projects/europa-live.png?v=1",
    link: "https://live.europacrest.workers.dev",
  },
  {
    slug: "europa-drop",
    name: "Europa Drop",
    state: "upcoming",
    description: "A secure, view-only file sharing service. Files are encrypted in your browser, so the server never sees them.",
    image: "/projects/europa-drop.png?v=1",
    features: [
      ["Encrypted in your browser", "Files are encrypted with AES-GCM before they are uploaded, so the server never sees them."],
      ["Image, PDF or text", "Upload an image, a PDF (under 20 MB) or paste text."],
      ["Expiring links", "Links expire in 15 min, 30 min, 1 hour or up to 24 hours. The key lives inside the link."],
      ["Password and label", "Add an optional password and a label for the recipient."],
      ["Destroy after first view", "A file can delete itself after it has been opened once."],
      ["View-only", "Files are shown on a canvas, with download, print, copy and right-click disabled."],
    ],
  },
];
