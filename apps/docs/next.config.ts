import type { NextConfig } from "next";

const config: NextConfig = {
  // The page of example films is gone; its links are still around.
  redirects: () =>
    Promise.resolve([{ source: "/examples", destination: "/#pieces", permanent: false }]),
};

export default config;
