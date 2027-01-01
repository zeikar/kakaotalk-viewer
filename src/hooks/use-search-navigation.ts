import { useCallback, useEffect, useMemo, useState } from "preact/hooks";
import { findMatches } from "../lib/search";
import type { Message } from "../types";

interface Options {
  messages: Message[];
  scrollToIndex: (index: number) => void;
  // Where the reader is, so a new search starts there, not at the oldest match.
  getVisibleIndex: () => number;
}

export function findNearestMatchPosition(
  matches: number[],
  anchorIndex: number
): number {
  if (matches.length === 0) return 0;

  let nearestPosition = 0;
  let nearestDistance = Math.abs(matches[0] - anchorIndex);
  for (let i = 1; i < matches.length; i++) {
    const distance = Math.abs(matches[i] - anchorIndex);
    if (distance < nearestDistance) {
      nearestPosition = i;
      nearestDistance = distance;
    }
  }
  return nearestPosition;
}

export function useSearchNavigation({
  messages,
  scrollToIndex,
  getVisibleIndex,
}: Options) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setQuery] = useState("");
  const [userFilter, setUserFilter] = useState<string | null>(null);
  const [anchorIndex, setAnchorIndex] = useState(0);
  // null until prev/next is used: the match nearest to the anchor.
  const [steppedMatchIdx, setSteppedMatchIdx] = useState<number | null>(null);

  const matches = useMemo(
    () => findMatches(messages, searchQuery, userFilter),
    [messages, searchQuery, userFilter]
  );

  const currentMatchIdx = useMemo(
    () => steppedMatchIdx ?? findNearestMatchPosition(matches, anchorIndex),
    [steppedMatchIdx, matches, anchorIndex]
  );

  const startFrom = useCallback((messageIndex: number) => {
    setAnchorIndex(messageIndex);
    setSteppedMatchIdx(null);
  }, []);

  const setSearchQuery = useCallback(
    (query: string) => {
      // Finishing a Hangul syllable reports the same text once more.
      if (query === searchQuery) return;
      setQuery(query);

      // Each keystroke scrolls to a match, so the rest of the word keeps
      // measuring from where the reader was when typing began.
      const isNewSearch = searchQuery === "" && userFilter === null;
      if (isNewSearch || steppedMatchIdx !== null) startFrom(getVisibleIndex());
    },
    [searchQuery, userFilter, steppedMatchIdx, startFrom, getVisibleIndex]
  );

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setQuery("");
    setUserFilter(null);
    setSteppedMatchIdx(null);
  }, []);

  const openSearch = useCallback(() => {
    setSearchOpen(true);
  }, []);

  const toggleSearch = useCallback(() => {
    setSearchOpen((v) => !v);
  }, []);

  const clearUserFilter = useCallback(() => {
    setUserFilter(null);
    startFrom(getVisibleIndex());
  }, [startFrom, getVisibleIndex]);

  const step = useCallback(
    (delta: 1 | -1) => {
      if (matches.length === 0) return;
      setSteppedMatchIdx(
        (currentMatchIdx + delta + matches.length) % matches.length
      );
    },
    [matches.length, currentMatchIdx]
  );
  const handleNext = useCallback(() => step(1), [step]);
  const handlePrev = useCallback(() => step(-1), [step]);

  const selectUserFromMessage = useCallback(
    (username: string, messageIndex: number) => {
      setUserFilter(username);
      setSearchOpen(true);
      startFrom(messageIndex);
    },
    [startFrom]
  );

  const selectUser = useCallback(
    (username: string) => selectUserFromMessage(username, getVisibleIndex()),
    [selectUserFromMessage, getVisibleIndex]
  );

  useEffect(() => {
    const target = matches[currentMatchIdx];
    if (target === undefined) return;
    scrollToIndex(target);
  }, [matches, currentMatchIdx, scrollToIndex]);

  return {
    searchOpen,
    searchQuery,
    userFilter,
    currentMatchIdx,
    matches,
    setSearchQuery,
    openSearch,
    toggleSearch,
    closeSearch,
    clearUserFilter,
    handleNext,
    handlePrev,
    selectUser,
    selectUserFromMessage,
  };
}
