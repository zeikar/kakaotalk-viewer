import { PlusCircleIcon } from "@heroicons/react/24/outline";
import { useRef } from "preact/hooks";

interface Props {
  fileName: string | null;
  onFile: (file: File) => void;
}

export function Reply({ fileName, onFile }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div class="bg-white border-t flex items-center px-4 py-2 h-[70px] flex-shrink-0">
      {/* The native control's text follows the browser's language, not the page's. */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.csv,text/plain,text/csv"
        class="hidden"
        onChange={(e) => {
          const input = e.target as HTMLInputElement;
          const file = input.files?.[0];
          // Clear so the same file can be picked again — browsers skip the
          // change event if the selected path is identical to the previous.
          input.value = "";
          if (file) onFile(file);
        }}
      />
      <button
        type="button"
        class="flex w-full min-w-0 items-center gap-3 text-left text-sm cursor-pointer"
        onClick={() => fileInputRef.current?.click()}
      >
        <PlusCircleIcon
          className="h-7 w-7 flex-shrink-0 opacity-60"
          aria-hidden="true"
        />
        <span class="flex flex-1 min-w-0 items-center gap-3 rounded-full border px-4 py-2.5">
          <span class="flex-shrink-0 rounded-full bg-kakao-bg px-3 py-1">
            {fileName ? "다른 파일 열기" : "파일 선택"}
          </span>
          <span class="truncate">{fileName ?? "대화 파일 (.txt, .csv)"}</span>
        </span>
      </button>
    </div>
  );
}
