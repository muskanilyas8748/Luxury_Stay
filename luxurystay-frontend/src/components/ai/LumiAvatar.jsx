import LumiRobot from "./LumiRobot";
import PalCharacter from "./PalCharacter";
import { useCharacter } from "./useCharacter";

/* Shows whichever assistant the user picked: robot Lumi, Aria or Zayn, the chibi concierges. */
export default function LumiAvatar({ character, ...props }) {
  const chosen = useCharacter().character;
  const kind = character || chosen;

  if (kind === "girl" || kind === "boy") {
    return <PalCharacter kind={kind} {...props} />;
  }
  return <LumiRobot {...props} />;
}
