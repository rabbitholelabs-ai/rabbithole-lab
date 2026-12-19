// The wordmark: the word "Rabbithole" in Lora 400, as on the film's end card. `bar` sits in the top bar,
// `card` is the end card's size.
import "./ui.css";

export function Wordmark({ size = "bar" }: { size?: "bar" | "card" }) {
  return <span className={`wordmark wordmark-${size}`}>Rabbithole</span>;
}
