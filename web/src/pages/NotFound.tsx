import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import { useSeo } from "@/lib/seo";

const NotFound = () => {
  const location = useLocation();

  // Harper serves index.html with a 200 for unknown paths (the SPA fallback in
  // config.yaml), so search engines would otherwise index every typo'd URL as a
  // real page. noindex is what actually keeps them out.
  useSeo({
    title: "Page not found",
    description: "That page doesn't exist.",
    path: location.pathname,
    noindex: true,
  });

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted">
      <div className="text-center">
        <h1 className="mb-4 text-4xl font-bold">404</h1>
        <p className="mb-4 text-xl text-muted-foreground">Oops! Page not found</p>
        <a href="/" className="text-primary underline hover:text-primary/90">
          Return to Home
        </a>
      </div>
    </div>
  );
};

export default NotFound;
