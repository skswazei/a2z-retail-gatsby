import React from "react";
import Layout from "./src/components/Layout";

// Site-wide analytics tags injected into <head> on every page.
// Kept here rather than in `Seo.tsx` so they also land on pages that render no
// <Seo /> (e.g. the SSR=true blog shells), and appear exactly once per page.
// Skipped in `gatsby develop` so localhost traffic isn't counted.
const headScripts = () =>
  process.env.NODE_ENV === "production"
    ? [
        <script
          key="ahrefs-analytics"
          src="https://analytics.ahrefs.com/analytics.js"
          data-key="o2qne060B1/SDzOle60/Ig"
          async
        />,
      ]
    : [];

export const onRenderBody = ({ setHtmlAttributes, setHeadComponents }) => {
  setHtmlAttributes({ lang: "en" });
  setHeadComponents(headScripts());
};

export const wrapPageElement = ({ element, props }) => {
  return <Layout {...props}>{element}</Layout>;
};
