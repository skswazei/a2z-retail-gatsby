import React, { createContext, useContext, useEffect, useState } from "react";
import { fetchThemeOptions, ThemeOptions } from "@/services/api";
import bundledThemeOptions from "@/data/theme-options.json";

// Normalize any partial API/JSON payload into the full shape, so consumers can
// read `contact.email` etc. without optional chaining.
const normalize = (data: Partial<ThemeOptions> | null | undefined): ThemeOptions => ({
  contact: {
    email: data?.contact?.email ?? "",
    phone: data?.contact?.phone ?? "",
  },
  auth_links: {
    login: data?.auth_links?.login ?? "",
  },
  social: {
    facebook: data?.social?.facebook ?? "",
    twitter: data?.social?.twitter ?? "",
    linkedin: data?.social?.linkedin ?? "",
    instagram: data?.social?.instagram ?? "",
    youtube: data?.social?.youtube ?? "",
  },
});

// Seed from the build-time JSON (written by gatsby-node `onPreBootstrap`) so the
// static HTML already carries the phone, email and social links. Without this
// the header/footer rendered blank and the details only appeared after the
// client-side fetch — a visible flash, and invisible to crawlers that don't run JS.
const initialOptions = normalize(bundledThemeOptions as Partial<ThemeOptions>);

const ThemeOptionsContext = createContext<ThemeOptions>(initialOptions);

export const ThemeOptionsProvider = ({ children }: { children: React.ReactNode }) => {
  const [options, setOptions] = useState<ThemeOptions>(initialOptions);

  useEffect(() => {
    let cancelled = false;
    fetchThemeOptions()
      .then((data) => {
        if (cancelled) return;
        setOptions(normalize(data));
      })
      .catch(() => {
        // Keep the build-time options on failure
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return <ThemeOptionsContext.Provider value={options}>{children}</ThemeOptionsContext.Provider>;
};

export const useThemeOptions = () => useContext(ThemeOptionsContext);

// WordPress stores the number in display form, e.g. "(833) 229-7677". A `tel:`
// href needs full E.164, so the US country code is added when the number comes
// through as 10 digits — without it, "tel:+8332297677" reads as an
// international number with "833" as its country code. Matches the
// CONTACT_TELEPHONE used for schema.org in `Seo.tsx`.
export const telHref = (phone: string) => {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "tel:";
  const e164 = digits.length === 10 ? `1${digits}` : digits;
  return `tel:+${e164}`;
};
export const mailHref = (email: string) => `mailto:${email}`;
