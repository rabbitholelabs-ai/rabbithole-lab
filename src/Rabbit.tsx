export type RabbitPose = "idle" | "digging" | "asleep" | "leaping";

// One rabbit, four poses. What each pose means and where it may appear: docs/brand.md.
// Idle and asleep are the face, 40 × 44. Digging (48 × 44) and leaping (56 × 44) are side views.
// All four are 44 tall, so set the height when poses sit in a row. `asleep` is the older way to ask for the asleep pose.
export function Rabbit({ asleep, pose = asleep ? "asleep" : "idle" }: { asleep?: boolean; pose?: RabbitPose }) {
  if (pose === "digging") return (
    <svg viewBox="0 0 48 44" className="rabbit" data-pose="digging" aria-hidden="true">
      <circle cx="7.2" cy="19.6" r="3.2" /><circle cx="16.1" cy="24.3" r="10.5" />
      <circle cx="13.5" cy="35" r="6" /><ellipse cx="15" cy="40.6" rx="8.5" ry="2.6" />
      <ellipse cx="25.4" cy="28" rx="11" ry="8.5" transform="rotate(34 25.4 28)" />
      <ellipse cx="29.1" cy="16.1" rx="3" ry="9.5" transform="rotate(-40 29.1 16.1)" /><ellipse cx="33.5" cy="12.1" rx="3" ry="9.5" transform="rotate(-14 33.5 12.1)" />
      <circle cx="34.8" cy="33.6" r="9" /><ellipse cx="43.2" cy="41" rx="4.2" ry="2.1" />
      <g className="dirt"><circle cx="3.4" cy="36.3" r="1.9" /><circle cx="1.7" cy="29.6" r="1.3" /><circle cx="5.4" cy="41.4" r="1.1" /></g>
      <circle cx="37.8" cy="33" r="1.6" className="eye" /><ellipse cx="41.4" cy="38" rx="1.6" ry="1.3" className="nose" />
    </svg>
  );
  if (pose === "leaping") return (
    <svg viewBox="0 0 56 44" className="rabbit" data-pose="leaping" aria-hidden="true">
      <ellipse cx="28" cy="41.6" rx="13" ry="1.6" opacity=".22" className="shade" />
      <circle cx="9.5" cy="23.5" r="3" /><ellipse cx="7.5" cy="35" rx="8.5" ry="2.9" transform="rotate(-33 7.5 35)" />
      <circle cx="17" cy="28" r="8.2" /><ellipse cx="27" cy="23.5" rx="16" ry="7.2" transform="rotate(-20 27 23.5)" />
      <ellipse cx="28" cy="11" rx="10" ry="2.7" transform="rotate(2 28 11)" /><ellipse cx="29.6" cy="6.4" rx="10" ry="2.7" transform="rotate(27 29.6 6.4)" />
      <circle cx="42.5" cy="15" r="7.5" /><ellipse cx="47.2" cy="17.2" rx="4.2" ry="3.3" />
      <ellipse cx="48.5" cy="26" rx="6.5" ry="2.4" transform="rotate(24 48.5 26)" /><ellipse cx="43.5" cy="29" rx="5.5" ry="2.2" transform="rotate(38 43.5 29)" />
      <circle cx="44.2" cy="13.4" r="1.5" className="eye" /><ellipse cx="50.4" cy="16.6" rx="1.5" ry="1.2" className="nose" />
    </svg>
  );
  return (
    <svg viewBox="0 0 40 44" className="rabbit" data-pose={pose} aria-hidden="true">
      <ellipse cx="13.500" cy="12" rx="4" ry="11" transform="rotate(-9 13.500 12)" /><ellipse cx="26.500" cy="12" rx="4" ry="11" transform="rotate(9 26.500 12)" />
      <circle cx="20" cy="30" r="12" />
      {pose === "asleep" ? <path d="M13 30q2.500 2 5 0M22 30q2.500 2 5 0" className="lid" /> : <><circle cx="15.500" cy="29" r="1.800" className="eye" /><circle cx="24.500" cy="29" r="1.800" className="eye" /></>}
      <ellipse cx="20" cy="34" rx="2" ry="1.400" className="nose" />
    </svg>
  );
}
