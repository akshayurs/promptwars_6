import type { ReactElement, ReactNode } from "react";

type IconProps = { className?: string | undefined };

const STROKE_WIDTH = 1.75;

const Svg = ({
  className = "size-4",
  children,
}: IconProps & { children: ReactNode }): ReactElement => (
  <svg
    aria-hidden="true"
    focusable="false"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={STROKE_WIDTH}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`shrink-0 ${className}`}
  >
    {children}
  </svg>
);

export const LogoMark = ({ className = "size-7" }: IconProps): ReactElement => (
  <svg aria-hidden="true" focusable="false" viewBox="0 0 32 32" className={`shrink-0 ${className}`}>
    <rect width="32" height="32" rx="9" className="fill-brand" />
    <path
      d="M7 12.5h12.5a3 3 0 1 0-3-3M7 17h17a3 3 0 1 1-3 3M7 21.5h8"
      fill="none"
      strokeWidth="2.2"
      strokeLinecap="round"
      className="stroke-on-brand"
    />
  </svg>
);

const icon = (paths: readonly string[]): ((props: IconProps) => ReactElement) => {
  const Icon = ({ className }: IconProps): ReactElement => (
    <Svg className={className}>
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </Svg>
  );
  return Icon;
};

export const SparklesIcon = icon([
  "M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z",
  "M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z",
]);
export const WindIcon = icon([
  "M3 8h10a2.5 2.5 0 1 0-2.5-2.5",
  "M3 12h15a2.5 2.5 0 1 1-2.5 2.5",
  "M3 16h7",
]);
export const HomeIcon = icon(["M3 10.5L12 3l9 7.5", "M5 9v11h14V9", "M10 20v-6h4v6"]);
export const LeafIcon = icon(["M5 19c0-8 5-14 15-14 0 10-6 15-14 15", "M5 19c3-4 6-6.5 10-8.5"]);
export const UsersIcon = icon([
  "M16 20v-1.5A3.5 3.5 0 0 0 12.5 15h-5A3.5 3.5 0 0 0 4 18.5V20",
  "M10 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
  "M20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35",
  "M15.5 4.65a3.5 3.5 0 0 1 0 6.7",
]);
export const HeartIcon = icon([
  "M12 20s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 10c0 5.65-7 10-7 10z",
]);
export const ClockIcon = icon(["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 7v5l3 2"]);
export const MapPinIcon = icon([
  "M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11z",
  "M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
]);
export const CheckIcon = icon(["M5 12.5l4.5 4.5L19 7.5"]);
export const ChevronDownIcon = icon(["M6 9l6 6 6-6"]);
export const PrinterIcon = icon([
  "M7 8V3h10v5",
  "M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2",
  "M7 14h10v7H7z",
]);
export const DownloadIcon = icon(["M12 4v11", "M7.5 10.5L12 15l4.5-4.5", "M5 20h14"]);
export const ArrowRightIcon = icon(["M5 12h14", "M13 6l6 6-6 6"]);
export const RefreshIcon = icon([
  "M20 11a8 8 0 0 0-14.3-4.9L4 8",
  "M4 4v4h4",
  "M4 13a8 8 0 0 0 14.3 4.9L20 16",
  "M20 20v-4h-4",
]);
export const UndoIcon = icon(["M9 14L4 9l5-5", "M4 9h10.5a5.5 5.5 0 0 1 0 11H11"]);
export const TrashIcon = icon(["M4 7h16", "M9 7V4h6v3", "M6 7l1 13h10l1-13"]);
