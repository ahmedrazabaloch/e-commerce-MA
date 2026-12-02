import type { HomepageContentTone } from "@/generated/prisma/client";
import { cn } from "@/lib/utils";
import type { StorefrontCategory } from "@/modules/storefront/catalog/types";
import type { StorefrontHomepageContentSlot } from "@/modules/storefront/homepage-content/dto";

export type ComingSoonVariant =
  | "atelier-banner"
  | "study-card"
  | "appointments-card"
  | "brand-dark"
  | "category-card";

export function toneFromCategoryPanelTone(
  panelTone: StorefrontCategory["panelTone"],
): HomepageContentTone {
  switch (panelTone) {
    case "ink":
      return "ESPRESSO";
    case "ivory":
    case "rose":
      return "IVORY";
    case "sand":
    case "sage":
    case "blush":
    default:
      return "CHAMPAGNE";
  }
}

type ToneTokens = {
  surface: string;
  outerBorder: string;
  innerBorder: string;
  heading: string;
  muted: string;
  eyebrow: string;
  rule: string;
  accentStroke: string;
};

const TONE_TOKENS: Record<HomepageContentTone, ToneTokens> = {
  IVORY: {
    surface: "bg-[#f7f3ed]",
    outerBorder: "border-[#dfd5c6]",
    innerBorder: "border-[#e7ded0]",
    heading: "text-[#30251f]",
    muted: "text-[#5c4e44]",
    eyebrow: "text-[#6e5d50]",
    rule: "bg-[#b9a17e]/70",
    accentStroke: "text-[#a58a62]",
  },
  CHAMPAGNE: {
    surface: "bg-[#efe7dc]",
    outerBorder: "border-[#d8cbb7]",
    innerBorder: "border-[#dfd4c2]",
    heading: "text-[#30251f]",
    muted: "text-[#5c4e44]",
    eyebrow: "text-[#6e5d50]",
    rule: "bg-[#a58a62]/70",
    accentStroke: "text-[#a58a62]",
  },
  ESPRESSO: {
    surface: "bg-[#30251f]",
    outerBorder: "border-[#3c2f28]",
    innerBorder: "border-[#a58a62]/25",
    heading: "text-[#f7f3ed]",
    muted: "text-[#e8dcc9]/85",
    eyebrow: "text-[#d4c0a3]",
    rule: "bg-[#a58a62]/60",
    accentStroke: "text-[#c8b290]",
  },
};

function BotanicalSprigSvg({
  className,
}: {
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 120"
      fill="none"
      className={cn("pointer-events-none select-none", className)}
    >
      <path
        d="M16 106C30 78 55 52 94 22"
        stroke="currentColor"
        strokeWidth="0.9"
        strokeLinecap="round"
      />
      <path
        d="M35 80C26 68 25 56 34 45C44 55 44 68 35 80Z"
        stroke="currentColor"
        strokeWidth="0.85"
      />
      <path
        d="M52 62C64 68 77 65 86 55C73 48 61 51 52 62Z"
        stroke="currentColor"
        strokeWidth="0.85"
      />
      <path
        d="M62 49C55 37 56 26 65 18C73 27 72 39 62 49Z"
        stroke="currentColor"
        strokeWidth="0.85"
      />
      <path
        d="M78 34C88 37 99 34 107 24C97 19 86 23 78 34Z"
        stroke="currentColor"
        strokeWidth="0.85"
      />
    </svg>
  );
}

function TailorMannequinSvg({
  className,
}: {
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 200"
      fill="none"
      className={cn("select-none", className)}
    >
      {/* Finial neck cap */}
      <ellipse
        cx="60"
        cy="20"
        rx="6"
        ry="3"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M55 21V31C47 35 37 40 35 47C33 56 38 71 42 84C44 92 43 102 36 116C33 122 39 127 60 127C81 127 87 122 84 116C77 102 76 92 78 84C82 71 87 56 85 47C83 40 73 35 65 31V21"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
        fill="currentColor"
        fillOpacity="0.06"
      />
      {/* Couture princess seams & waist tape */}
      <path
        d="M60 32V127"
        stroke="currentColor"
        strokeWidth="0.85"
        strokeOpacity="0.65"
      />
      <path
        d="M44 86C54 89 66 89 76 86"
        stroke="currentColor"
        strokeWidth="0.95"
        strokeOpacity="0.75"
      />
      <path
        d="M47 41C51 58 51 74 47 86M73 41C69 58 69 74 73 86"
        stroke="currentColor"
        strokeWidth="0.75"
        strokeOpacity="0.45"
      />
      {/* Stand pole & tripod base */}
      <line
        x1="60"
        y1="127"
        x2="60"
        y2="177"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <path
        d="M60 165L44 184M60 165L76 184M60 165V187"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MinimalImageIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 34"
      fill="none"
      className={cn("select-none", className)}
    >
      <rect
        x="2"
        y="2"
        width="36"
        height="30"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <circle
        cx="13"
        cy="12"
        r="2.6"
        stroke="currentColor"
        strokeWidth="1.15"
      />
      <path
        d="M4.5 27.5L15 17.5L22.5 24.5L27.5 19.5L35.5 27.5"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MinimalCalendarIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 38"
      fill="none"
      className={cn("select-none", className)}
    >
      <rect
        x="3"
        y="6.5"
        width="34"
        height="28.5"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <line
        x1="3"
        y1="14.5"
        x2="37"
        y2="14.5"
        stroke="currentColor"
        strokeWidth="1.1"
      />
      <line
        x1="12"
        y1="2.5"
        x2="12"
        y2="9"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <line
        x1="28"
        y1="2.5"
        x2="28"
        y2="9"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <circle cx="13" cy="21" r="1.2" fill="currentColor" />
      <circle cx="20" cy="21" r="1.2" fill="currentColor" />
      <circle cx="27" cy="21" r="1.2" fill="currentColor" />
      <circle cx="13" cy="27.5" r="1.2" fill="currentColor" />
      <circle cx="20" cy="27.5" r="1.2" fill="currentColor" />
      <circle cx="27" cy="27.5" r="1.2" fill="currentColor" />
    </svg>
  );
}

function CategoryIllustrationSvg({
  slug,
  className,
}: {
  slug?: string | null;
  className?: string;
}) {
  switch (slug) {
    case "luxury-pret":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 48"
          fill="none"
          className={cn("select-none", className)}
        >
          <path
            d="M32 10C32 6.8 34.4 5 36.8 5C39 5 40.8 6.6 40.8 8.8C40.8 11.2 38.2 12.6 32 15.2L9 29C7.3 30 8 32.5 10 32.5H54C56 32.5 56.7 30 55 29L32 15.2"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1="15"
            y1="32.5"
            x2="49"
            y2="32.5"
            stroke="currentColor"
            strokeWidth="1"
            strokeOpacity="0.55"
          />
        </svg>
      );
    case "formals":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 56 64"
          fill="none"
          className={cn("select-none", className)}
        >
          <path
            d="M22 9L25 18L28 21L31 18L34 9"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M21 15L19 25L12 53C18 55 38 55 44 53L37 25L35 15"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M20 26C25 27.8 31 27.8 36 26"
            stroke="currentColor"
            strokeWidth="1"
            strokeOpacity="0.7"
          />
        </svg>
      );
    case "bridals":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          fill="none"
          className={cn("select-none", className)}
        >
          <ellipse
            cx="32"
            cy="12"
            rx="5.5"
            ry="2.5"
            stroke="currentColor"
            strokeWidth="1.15"
          />
          <path
            d="M26.5 12C20 20 15 35 12 52C22 55 42 55 52 52C49 35 44 20 37.5 12"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M28 14C25 26 23 39 21 53.5M36 14C39 26 41 39 43 53.5"
            stroke="currentColor"
            strokeWidth="0.9"
            strokeOpacity="0.55"
          />
        </svg>
      );
    case "mini-me":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 56 56"
          fill="none"
          className={cn("select-none", className)}
        >
          <path
            d="M22 12C24.5 14.5 31.5 14.5 34 12"
            stroke="currentColor"
            strokeWidth="1.15"
            strokeLinecap="round"
          />
          <path
            d="M22 12L15 19L19 24L21 22L16 43C22 45 34 45 40 43L35 22L37 24L41 19L34 12"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <line
            x1="21"
            y1="25.5"
            x2="35"
            y2="25.5"
            stroke="currentColor"
            strokeWidth="0.95"
            strokeOpacity="0.7"
          />
        </svg>
      );
    case "home":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 56"
          fill="none"
          className={cn("select-none", className)}
        >
          <path
            d="M10 27L32 10L54 27"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M16 23V46H48V23"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M27 46V33H37V46"
            stroke="currentColor"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
        </svg>
      );
    default:
      return <MinimalImageIcon className={className} />;
  }
}

function renderMultiline(text: string) {
  const lines = text.split("\n");
  return lines.map((line, index) => (
    <span key={`${index}-${line}`}>
      {line}
      {index < lines.length - 1 ? <br /> : null}
    </span>
  ));
}

export type ComingSoonPanelProps = {
  variant: ComingSoonVariant;
  tone: HomepageContentTone;
  categorySlug?: string | null;
  eyebrow?: string | null;
  heading?: string | null;
  description?: string | null;
  supportingText?: string | null;
  className?: string;
};

/**
 * Branded Mehmooda Aftab Coming Soon editorial panel.
 * Shared between the public storefront and the Admin CMS live visual preview.
 */
export function ComingSoonPanel({
  variant,
  tone,
  categorySlug,
  eyebrow,
  heading,
  description,
  supportingText,
  className,
}: ComingSoonPanelProps) {
  const palette = TONE_TOKENS[tone];

  if (variant === "atelier-banner") {
    return (
      <div
        className={cn(
          "relative overflow-hidden border p-6 sm:p-10 md:px-14 md:py-12",
          palette.surface,
          palette.outerBorder,
          className,
        )}
      >
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-3 border",
            palette.innerBorder,
          )}
        />
        <BotanicalSprigSvg
          className={cn(
            "absolute -bottom-3 -left-2 h-28 w-28 opacity-35 sm:h-36 sm:w-36",
            palette.accentStroke,
          )}
        />
        <BotanicalSprigSvg
          className={cn(
            "absolute -top-3 -right-2 h-28 w-28 rotate-180 opacity-35 sm:h-36 sm:w-36",
            palette.accentStroke,
          )}
        />

        <div className="relative z-10 grid items-center gap-8 md:grid-cols-[0.82fr_1.18fr]">
          <div className="flex items-center justify-center">
            <div className="relative flex items-center justify-center px-6">
              <BotanicalSprigSvg
                className={cn(
                  "h-24 w-24 -rotate-12 opacity-40",
                  palette.accentStroke,
                )}
              />
              <TailorMannequinSvg
                className={cn(
                  "mx-1 h-44 w-28 sm:h-52 sm:w-32",
                  palette.accentStroke,
                )}
              />
              <BotanicalSprigSvg
                className={cn(
                  "h-20 w-20 scale-x-[-1] opacity-35",
                  palette.accentStroke,
                )}
              />
            </div>
          </div>

          <div className="mx-auto max-w-md space-y-4 text-center">
            {eyebrow ? (
              <p
                className={cn(
                  "text-[0.68rem] tracking-[0.28em] uppercase",
                  palette.eyebrow,
                )}
              >
                {eyebrow}
              </p>
            ) : null}
            <h3
              className={cn(
                "font-display text-3xl leading-tight font-normal tracking-tight sm:text-4xl md:text-[2.75rem]",
                palette.heading,
              )}
            >
              {heading?.trim() || "Coming Soon"}
            </h3>
            <div
              aria-hidden="true"
              className={cn("mx-auto h-px w-10", palette.rule)}
            />
            {description ? (
              <p
                className={cn(
                  "text-sm leading-relaxed",
                  palette.muted,
                )}
              >
                {renderMultiline(description)}
              </p>
            ) : null}
            {supportingText ? (
              <p
                className={cn(
                  "text-xs leading-relaxed opacity-85",
                  palette.muted,
                )}
              >
                {renderMultiline(supportingText)}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  if (variant === "appointments-card") {
    return (
      <div
        className={cn(
          "relative flex min-h-[15.5rem] items-center justify-center overflow-hidden border p-8 sm:p-10",
          palette.surface,
          palette.outerBorder,
          className,
        )}
      >
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-3 border",
            palette.innerBorder,
          )}
        />
        <BotanicalSprigSvg
          className={cn(
            "absolute -bottom-3 -left-2 h-24 w-24 opacity-40",
            palette.accentStroke,
          )}
        />
        <BotanicalSprigSvg
          className={cn(
            "absolute -top-3 -right-2 h-24 w-24 rotate-180 opacity-40",
            palette.accentStroke,
          )}
        />

        <div className="relative z-10 flex flex-col items-center space-y-3 text-center">
          <MinimalCalendarIcon
            className={cn("h-10 w-10 opacity-85", palette.accentStroke)}
          />
          {supportingText ? (
            <p
              className={cn(
                "text-xs tracking-[0.2em] uppercase",
                palette.eyebrow,
              )}
            >
              {supportingText}
            </p>
          ) : null}
          <p
            className={cn(
              "font-display text-2xl leading-tight sm:text-[1.9rem]",
              palette.heading,
            )}
          >
            Coming Soon
          </p>
        </div>
      </div>
    );
  }

  if (variant === "brand-dark") {
    return (
      <div
        className={cn(
          "relative flex min-h-[20rem] flex-col justify-between overflow-hidden border p-8 sm:p-10",
          palette.surface,
          palette.outerBorder,
          className,
        )}
      >
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-4 border",
            palette.innerBorder,
          )}
        />
        <BotanicalSprigSvg
          className={cn(
            "absolute -top-3 -right-3 h-28 w-28 rotate-180 opacity-20",
            palette.accentStroke,
          )}
        />
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center space-y-3 py-4 text-center">
          <MinimalImageIcon
            className={cn("h-11 w-11 opacity-85", palette.accentStroke)}
          />
          <p
            className={cn(
              "font-display text-2xl leading-tight sm:text-3xl",
              palette.heading,
            )}
          >
            Coming Soon
          </p>
        </div>
        {supportingText ? (
          <div className="relative z-10 border-t border-current/15 pt-4 text-center">
            <p
              className={cn(
                "font-display text-lg leading-snug sm:text-xl",
                palette.heading,
              )}
            >
              {renderMultiline(supportingText)}
            </p>
          </div>
        ) : null}
      </div>
    );
  }

  if (variant === "category-card") {
    return (
      <div
        className={cn(
          "relative flex aspect-[3/4] w-full flex-col justify-between overflow-hidden border p-5 md:p-6",
          palette.surface,
          palette.outerBorder,
          className,
        )}
      >
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-3.5 border",
            palette.innerBorder,
          )}
        />
        <BotanicalSprigSvg
          className={cn(
            "absolute -top-3 -right-3 h-20 w-20 rotate-180 opacity-25",
            palette.accentStroke,
          )}
        />

        <div className="relative z-10 flex items-center justify-between pt-1">
          <span
            className={cn(
              "text-[0.6rem] tracking-[0.24em] uppercase",
              palette.eyebrow,
            )}
          >
            {eyebrow?.trim() || "Coming Soon"}
          </span>
        </div>

        <div className="relative z-10 flex flex-1 items-center justify-center py-2">
          <CategoryIllustrationSvg
            slug={categorySlug}
            className={cn("h-16 w-16 opacity-85", palette.accentStroke)}
          />
        </div>

        <div className="relative z-10 space-y-1.5">
          <h3 className={cn("font-display text-2xl", palette.heading)}>
            {heading?.trim() || "Collection"}
          </h3>
          {description ? (
            <p className={cn("text-xs leading-relaxed opacity-85", palette.muted)}>
              {renderMultiline(description)}
            </p>
          ) : null}
        </div>
      </div>
    );
  }

  // variant === "study-card"
  return (
    <div
      className={cn(
        "relative flex aspect-[4/4] w-full items-center justify-center overflow-hidden border p-6",
        palette.surface,
        palette.outerBorder,
        className,
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-3.5 border",
          palette.innerBorder,
        )}
      />
      <div className="relative z-10 flex flex-col items-center space-y-3 text-center">
        <MinimalImageIcon
          className={cn("h-9 w-9 opacity-80", palette.accentStroke)}
        />
        <p className={cn("font-display text-xl sm:text-2xl", palette.heading)}>
          Coming Soon
        </p>
      </div>
    </div>
  );
}

export function HomepageVisualSlot({
  slot,
  variant,
  previewSrcOverride,
  className,
}: {
  slot: StorefrontHomepageContentSlot;
  variant: ComingSoonVariant;
  previewSrcOverride?: string | null;
  className?: string;
}) {
  const imageSrc = previewSrcOverride ?? slot.srcWebp;
  const shouldRenderImage = slot.displayMode === "IMAGE" && Boolean(imageSrc);

  if (shouldRenderImage && imageSrc) {
    const altText =
      slot.imageAlt?.trim() ||
      slot.title?.trim() ||
      slot.eyebrow?.trim() ||
      "Mehmooda Aftab editorial showcase";

    const aspectClass =
      variant === "atelier-banner"
        ? "aspect-[16/9] min-h-[16rem] md:aspect-[21/9]"
        : variant === "study-card"
          ? "aspect-[4/4]"
          : variant === "appointments-card"
            ? "min-h-[15.5rem] aspect-[4/3]"
            : "min-h-[20rem] aspect-[4/3]";

    return (
      <div
        className={cn(
          "relative w-full overflow-hidden border border-[#d8cbb7] bg-[#efe7dc]",
          aspectClass,
          className,
        )}
      >
        <picture>
          {slot.srcAvif && !previewSrcOverride ? (
            <source srcSet={slot.srcAvif} type="image/avif" />
          ) : null}
          <img
            src={imageSrc}
            alt={altText}
            style={{ objectPosition: slot.imageObjectPosition }}
            className="h-full w-full object-cover"
            loading={variant === "atelier-banner" ? "eager" : "lazy"}
          />
        </picture>
        {variant === "brand-dark" && slot.supportingText ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#30251f]/85 via-[#30251f]/45 to-transparent p-6">
            <p className="font-display text-lg leading-snug text-[#f7f3ed] sm:text-xl">
              {renderMultiline(slot.supportingText)}
            </p>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <ComingSoonPanel
      variant={variant}
      tone={slot.tone}
      eyebrow={variant === "atelier-banner" ? slot.eyebrow : undefined}
      heading={variant === "atelier-banner" ? slot.title : "Coming Soon"}
      description={variant === "atelier-banner" ? slot.description : undefined}
      supportingText={
        variant === "atelier-banner" ||
        variant === "appointments-card" ||
        variant === "brand-dark"
          ? slot.supportingText
          : undefined
      }
      className={className}
    />
  );
}
