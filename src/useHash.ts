import { useEffect, useState } from "react";

// The part of the address after the path, such as "#how-to-play". Links to it
// change the page, so the browser's Back button works.
export default function useHash(): [string, (hash: string) => void] {
  const [hash, setHash] = useState(window.location.hash);

  useEffect(() => {
    const listener = () => {
      setHash(window.location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", listener);
    // Going back to another clue's address doesn't count as a hash change.
    const onPopState = () => setHash(window.location.hash);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("hashchange", listener);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  return [hash, setHash];
}
