import type { Metadata } from "next";
import { ContentPage } from "@/components/storefront/content-page";
import {
  PRIVACY_POLICY_DESCRIPTION,
  PRIVACY_POLICY_INTRO,
  PRIVACY_POLICY_PATH,
  PRIVACY_POLICY_SECTIONS,
  PRIVACY_POLICY_TITLE,
} from "@/modules/storefront/privacy/policy-content";
import { buildPageMetadata } from "@/modules/storefront/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: PRIVACY_POLICY_TITLE,
  description: PRIVACY_POLICY_DESCRIPTION,
  pathname: PRIVACY_POLICY_PATH,
});

export default function PrivacyPolicyPage() {
  return (
    <ContentPage
      eyebrow="Legal"
      title={PRIVACY_POLICY_TITLE}
      description={PRIVACY_POLICY_DESCRIPTION}
    >
      <div className="max-w-3xl space-y-10">
        <p className="text-muted-foreground text-xs tracking-wide">
          Last updated: 7 November 2026
        </p>

        <div className="space-y-4">
          {PRIVACY_POLICY_INTRO.map((paragraph) => (
            <p
              key={paragraph.slice(0, 48)}
              className="text-sm leading-relaxed text-stone-600"
            >
              {paragraph}
            </p>
          ))}
        </div>

        <nav aria-label="Privacy Policy sections" className="space-y-2">
          <p className="text-[0.7rem] tracking-[0.2em] text-stone-500 uppercase">
            On this page
          </p>
          <ul className="space-y-1.5 text-sm text-stone-700">
            {PRIVACY_POLICY_SECTIONS.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="underline-offset-4 hover:underline"
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-12">
          {PRIVACY_POLICY_SECTIONS.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-28 space-y-4"
            >
              <h2 className="font-display text-2xl text-stone-900 md:text-3xl">
                {section.title}
              </h2>
              {section.paragraphs.map((paragraph) => (
                <p
                  key={paragraph.slice(0, 48)}
                  className="text-sm leading-relaxed text-stone-600"
                >
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>
      </div>
    </ContentPage>
  );
}
