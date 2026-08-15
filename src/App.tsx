import { useAppStore } from "./state/store";
import { Landing } from "./ui/screens/Landing";
import { Lab } from "./ui/screens/Lab";

export default function App() {
  const screen = useAppStore((s) => s.screen);
  return screen === "landing" ? <Landing /> : <Lab />;
}
