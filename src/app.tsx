import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { ListRange, VirtuosoHandle } from "react-virtuoso";
import { DatePicker } from "./components/date-picker";
import { Header } from "./components/header";
import { MessageList } from "./components/message-list";
import { Reply } from "./components/reply";
import { SearchBar } from "./components/search-bar";
import { SideMenu } from "./components/side-menu";
import { useFileDrop } from "./hooks/use-file-drop";
import { useSearchNavigation } from "./hooks/use-search-navigation";
import { buildDateIndex } from "./lib/date-index";
import { pickVisibleDateIndex } from "./lib/visible-date";
import { readFile } from "./lib/read-file";
import { formatDateKorean, getCurrentDate, getCurrentTime } from "./lib/format";
import { parseKakaoTalkText } from "./parser";
import { createTutorialChat } from "./tutorial";
import type { Chat } from "./types";

const SYSTEM_USER = "카카오톡 뷰어";
const DEFAULT_CHAT_WIDTH = 480;
const MIN_CHAT_WIDTH = 400;

export function App() {
  const [chat, setChat] = useState<Chat>(() => createTutorialChat());
  const [owner, setOwner] = useState<string | null>(null);
  const [pendingChat, setPendingChat] = useState<Chat | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const hasUploaded = fileName !== null;
  const [menuOpen, setMenuOpen] = useState(false);
  // Bumped on each chat replacement to remount the Virtuoso list and start
  // scroll position at the latest message.
  const [chatKey, setChatKey] = useState(0);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [datePickerInitialDate, setDatePickerInitialDate] = useState<
    string | null
  >(null);
  const virtuosoRef = useRef<VirtuosoHandle>(null);
  const visibleStartRef = useRef(0);
  const loadIdRef = useRef(0);
  const scrollPillTimerRef = useRef<number | null>(null);
  const [scrollingDate, setScrollingDate] = useState<string | null>(null);
  const [scrollProgress, setScrollProgress] = useState(1);
  const [chatWidth, setChatWidth] = useState(DEFAULT_CHAT_WIDTH);

  const startResize = useCallback(
    (side: "left" | "right") => (e: PointerEvent) => {
      e.preventDefault();
      const startX = e.clientX;
      const startWidth = chatWidth;
      const sign = side === "right" ? 1 : -1;

      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        // Layout is centered, so each edge moves by half the width delta.
        // Doubling keeps the dragged edge under the cursor.
        const next = startWidth + dx * sign * 2;
        const max = window.innerWidth;
        setChatWidth(Math.max(MIN_CHAT_WIDTH, Math.min(max, next)));
      };

      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [chatWidth]
  );

  const scrollToMessage = useCallback((index: number) => {
    virtuosoRef.current?.scrollToIndex({ index, align: "center" });
  }, []);

  const getVisibleIndex = useCallback(() => visibleStartRef.current, []);

  const {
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
  } = useSearchNavigation({
    messages: chat.messages,
    scrollToIndex: scrollToMessage,
    getVisibleIndex,
  });

  const dateIndex = useMemo(
    () => buildDateIndex(chat.messages),
    [chat.messages]
  );

  const oldestIndex = chat.messages.length === 0 ? null : 0;

  const recentIndex = useMemo(() => {
    if (chat.messages.length === 0) return null;
    const lastDate = chat.messages[chat.messages.length - 1].date;
    return dateIndex.get(lastDate) ?? null;
  }, [chat.messages, dateIndex]);

  const closeDatePicker = useCallback(() => {
    setDatePickerOpen(false);
    setDatePickerInitialDate(null);
  }, []);

  const openDatePickerAt = useCallback((date: string | null) => {
    setDatePickerInitialDate(date);
    setDatePickerOpen(true);
  }, []);

  const handleDatePick = useCallback(
    (index: number) => {
      virtuosoRef.current?.scrollToIndex({ index, align: "start" });
      closeDatePicker();
    },
    [closeDatePicker]
  );

  const handleVisibleRangeChange = useCallback(
    (range: ListRange) => {
      const index = pickVisibleDateIndex(chat.messages, range);
      visibleStartRef.current = index;

      const msg = chat.messages[index];
      if (msg) setScrollingDate(msg.date);
    },
    [chat.messages]
  );

  const handleScroll = useCallback((event: Event) => {
    const el = event.target as HTMLElement;
    const max = el.scrollHeight - el.clientHeight;
    setScrollProgress(max > 0 ? el.scrollTop / max : 1);
  }, []);

  const handleScrollingChange = useCallback((scrolling: boolean) => {
    if (scrollPillTimerRef.current !== null) {
      clearTimeout(scrollPillTimerRef.current);
      scrollPillTimerRef.current = null;
    }
    if (!scrolling) {
      scrollPillTimerRef.current = window.setTimeout(() => {
        setScrollingDate(null);
        scrollPillTimerRef.current = null;
      }, 800);
    }
  }, []);

  useEffect(() => {
    const latestIndex = Math.max(0, chat.messages.length - 1);
    visibleStartRef.current = latestIndex;
    setScrollingDate(null);
    if (scrollPillTimerRef.current !== null) {
      clearTimeout(scrollPillTimerRef.current);
      scrollPillTimerRef.current = null;
    }
  }, [chatKey]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Escape here only cancels the Hangul syllable being typed.
      if (e.isComposing) return;
      if ((e.metaKey || e.ctrlKey) && e.key === "f") {
        e.preventDefault();
        setMenuOpen(false);
        openSearch();
      } else if (e.key === "Escape") {
        if (datePickerOpen) {
          e.preventDefault();
          closeDatePicker();
        } else if (menuOpen) {
          e.preventDefault();
          setMenuOpen(false);
        } else if (searchOpen) {
          e.preventDefault();
          closeSearch();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen, datePickerOpen, menuOpen, openSearch, closeSearch, closeDatePicker]);

  const handleSelectUser = useCallback(
    (username: string) => {
      selectUser(username);
      setMenuOpen(false);
    },
    [selectUser]
  );

  const handleSelectUserFromMessage = useCallback(
    (username: string, messageIndex: number) => {
      selectUserFromMessage(username, messageIndex);
      setMenuOpen(false);
    },
    [selectUserFromMessage]
  );

  const appendSystemMessage = useCallback((text: string) => {
    setChat((prev) => ({
      ...prev,
      messages: [
        ...prev.messages,
        {
          kind: "plain",
          username: SYSTEM_USER,
          date: getCurrentDate(),
          time: getCurrentTime(),
          text,
        },
      ],
    }));
  }, []);

  const appendSelectMessage = useCallback((options: string[]) => {
    setChat((prev) => ({
      ...prev,
      messages: [
        ...prev.messages,
        {
          kind: "select",
          username: SYSTEM_USER,
          date: getCurrentDate(),
          time: getCurrentTime(),
          options,
        },
      ],
    }));
  }, []);

  const handleReset = useCallback(() => {
    loadIdRef.current++;
    closeSearch();
    closeDatePicker();
    setMenuOpen(false);
    setChat(createTutorialChat());
    setOwner(null);
    setPendingChat(null);
    setFileName(null);
    setChatKey((k) => k + 1);
  }, [closeSearch, closeDatePicker]);

  const handleFile = useCallback(
    async (file: File) => {
      // GA's automatic outbound-click event would send the links inside a chat,
      // so analytics stays off from here until the page is reloaded.
      window["ga-disable-G-TL9N5ZKRN2"] = true;

      const loadId = ++loadIdRef.current;

      const startOver = () => {
        closeSearch();
        closeDatePicker();
        setMenuOpen(false);
        // On re-upload, reset to tutorial baseline so previous load's messages
        // don't pile up. On the very first upload from pristine tutorial, skip
        // the reset and just append — avoids a Virtuoso remount flicker.
        if (hasUploaded) {
          setChat(createTutorialChat());
          setOwner(null);
          setPendingChat(null);
          setChatKey((k) => k + 1);
        }
        setFileName(file.name);
      };

      // Any kind of file can be dropped, so an open chat stays until the new
      // file turns out to be readable.
      const chatOpen = owner !== null;
      if (!chatOpen) {
        startOver();
        appendSystemMessage(
          `${file.name} 파일을 읽는 중입니다... 잠시만 기다려 주세요`
        );
      }

      let parsed: Chat | null = null;
      try {
        const raw = await readFile(file);
        parsed = parseKakaoTalkText(raw);
      } catch (err) {
        console.error(err);
      }

      // Another file was opened, or this one abandoned, in the meantime.
      if (loadId !== loadIdRef.current) return;

      if (!parsed || parsed.users.length === 0) {
        const error = "파일 읽기 실패: 지원하지 않는 파일 형식입니다.";
        if (chatOpen) window.alert(error);
        else appendSystemMessage(error);
        return;
      }

      if (chatOpen) startOver();
      appendSystemMessage("자신으로 설정할 사용자 이름을 선택해주세요.");
      appendSelectMessage(parsed.users);
      setPendingChat(parsed);
    },
    [
      appendSystemMessage,
      appendSelectMessage,
      closeSearch,
      closeDatePicker,
      hasUploaded,
      owner,
    ]
  );
  const draggingFile = useFileDrop(handleFile);

  const handleSelectOwner = useCallback(
    (username: string) => {
      if (!pendingChat || !username) return;
      setChat(pendingChat);
      setOwner(username);
      setChatKey((k) => k + 1);
    },
    [pendingChat]
  );

  return (
    <div class="h-dvh flex justify-center bg-slate-700">
      <div
        class="relative flex flex-col w-full h-full bg-kakao-bg shadow-xl overflow-hidden"
        style={{ maxWidth: `${chatWidth}px` }}
      >
        <div
          class="absolute top-0 left-0 z-20 h-full w-1.5 cursor-ew-resize bg-transparent hover:bg-white/20 transition-colors"
          onPointerDown={startResize("left")}
          aria-label="채팅창 너비 조절"
          role="separator"
        />
        <div
          class="absolute top-0 right-0 z-20 h-full w-1.5 cursor-ew-resize bg-transparent hover:bg-white/20 transition-colors"
          onPointerDown={startResize("right")}
          aria-label="채팅창 너비 조절"
          role="separator"
        />
        <Header
          title={`${chat.roomName} (${chat.users.length})`}
          onBack={hasUploaded ? handleReset : undefined}
          onOpenMenu={() => setMenuOpen(true)}
          onToggleSearch={toggleSearch}
          onToggleDatePicker={() => {
            if (datePickerOpen) closeDatePicker();
            else {
              const visible = chat.messages[visibleStartRef.current];
              openDatePickerAt(visible?.date ?? null);
            }
          }}
        />
        {searchOpen && (
          <SearchBar
            query={searchQuery}
            onQueryChange={setSearchQuery}
            matchCount={matches.length}
            currentIndex={currentMatchIdx}
            onNext={handleNext}
            onPrev={handlePrev}
            onClose={closeSearch}
            userFilter={userFilter}
            onClearUserFilter={clearUserFilter}
          />
        )}
        <div class="relative flex flex-col flex-1 min-h-0 min-w-0">
          <MessageList
            key={chatKey}
            messages={chat.messages}
            users={chat.users}
            owner={owner}
            onSelectOwner={handleSelectOwner}
            onSelectUser={handleSelectUserFromMessage}
            virtuosoRef={virtuosoRef}
            searchQuery={searchOpen ? searchQuery : ""}
            currentMatchMessageIndex={
              searchOpen && matches.length > 0 ? matches[currentMatchIdx] : null
            }
            onDateHeaderClick={openDatePickerAt}
            onVisibleRangeChange={handleVisibleRangeChange}
            onScrollingChange={handleScrollingChange}
            onScroll={handleScroll}
          />
          {scrollingDate && (
            <div
              class="pointer-events-none absolute right-4 z-10 bg-kakao-timestamp text-white text-xs rounded-full px-2.5 py-1 shadow"
              style={{
                top: `${scrollProgress * 100}%`,
                transform: `translateY(-${scrollProgress * 100}%)`,
              }}
            >
              {formatDateKorean(scrollingDate)}
            </div>
          )}
        </div>
        <Reply fileName={fileName} onFile={handleFile} />
        <SideMenu
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          users={chat.users}
          owner={owner}
          onSelectUser={handleSelectUser}
          onChangeOwner={setOwner}
        />
        {datePickerOpen && (
          <DatePicker
            dateIndex={dateIndex}
            oldestIndex={oldestIndex}
            recentIndex={recentIndex}
            initialDate={datePickerInitialDate}
            onPick={handleDatePick}
            onClose={closeDatePicker}
          />
        )}
        {draggingFile && (
          <div class="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-black/50 p-6">
            <p class="rounded-2xl bg-white px-6 py-4 text-center font-semibold">
              여기에 놓으면 대화 파일을 엽니다
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
