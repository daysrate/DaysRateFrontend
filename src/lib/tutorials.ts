export type Tutorial = { id: string; title: string; src: string; description?: string };

// Videos live in /public/videos. Spaces in file names are URL-encoded.
const v = (file: string) => `/videos/${encodeURIComponent(file)}`;

const ALL: Tutorial[] = [
  { id: "overview", title: "Days Rate overview", src: v("Daysrate.mp4") },
  { id: "intro-1", title: "Intro 1", src: v("Intro 1.mp4") },
  { id: "intro-2", title: "Intro 2", src: v("Intro 2.mp4") },
  { id: "intro-3", title: "Intro 3", src: v("Intro 3.mp4") },
];

// Exact pathname -> tutorials for that page. Pages not listed show nothing.
export const PAGE_TUTORIALS: Record<string, Tutorial[]> = {
  "/": ALL,
  "/compare": ALL,
};

export const tutorialsForPath = (pathname: string): Tutorial[] => PAGE_TUTORIALS[pathname] ?? [];
