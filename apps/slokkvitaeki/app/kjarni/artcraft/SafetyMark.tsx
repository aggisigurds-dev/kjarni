import { SAFETY_HINT, SAFETY_LABEL, type SafetyKind } from "./safety";

export default function SafetyMark({
  kind,
  className = "",
}: {
  kind: SafetyKind;
  className?: string;
}) {
  return (
    <span
      className={`ac-safety ac-safety-${kind}${className ? ` ${className}` : ""}`}
      title={SAFETY_HINT[kind]}
    >
      {SAFETY_LABEL[kind]}
    </span>
  );
}
