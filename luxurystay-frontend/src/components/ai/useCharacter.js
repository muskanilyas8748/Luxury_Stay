import { useCallback, useEffect, useState } from "react";

export const CHARACTERS = [
  { id: "robot", name: "Lumi", label: "Robot" },
  { id: "girl", name: "Aria", label: "Concierge" },
  { id: "boy", name: "Zayn", label: "Concierge" },
];

const KEY = "luxurystay_assistant_character";
const EVENT = "luxurystay:character";

const read = () => {
  try {
    const value = localStorage.getItem(KEY);
    return CHARACTERS.some((c) => c.id === value) ? value : "robot";
  } catch {
    return "robot";
  }
};

/* The chosen assistant character, remembered in the browser and synced across components. */
export function useCharacter() {
  const [character, setCharacterState] = useState(read);

  useEffect(() => {
    const sync = () => setCharacterState(read());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const setCharacter = useCallback((id) => {
    if (!CHARACTERS.some((c) => c.id === id)) return;
    try {
      localStorage.setItem(KEY, id);
    } catch {
      // Storage can be blocked; the choice then only lasts for this page.
    }
    setCharacterState(id);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  const meta = CHARACTERS.find((c) => c.id === character) || CHARACTERS[0];

  return { character, meta, setCharacter };
}

export default useCharacter;
