import { useEffect, useState } from "react";
import Game from "./Game.jsx";
import Organiser from "./Organiser.jsx";

// Two views: the game (default) and the password-protected organiser page at /#organiser.
export default function App() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => { const f = () => setHash(location.hash); window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
  return hash === "#organiser" ? <Organiser /> : <Game />;
}
