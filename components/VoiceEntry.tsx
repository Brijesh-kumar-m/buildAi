"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
type Engine = {
  lang: string;
  start: () => void;
  abort: () => void;
  stop: () => void;
  continuous: boolean;
  onend: () => void;
  onerror: () => void;
  onresult: (e: {
    results: ({ transcript: string }[] & { isFinal?: boolean })[];
  }) => void;
};
export function VoiceEntry({
  hi,
  example,
  apply,
  batch,
  disabled,
}: {
  hi: boolean;
  example: string;
  apply: (text: string) => boolean;
  batch?: { active: (value: boolean) => void; more: boolean };
  disabled?: boolean;
}) {
  const l = (en: string, h: string) => (hi ? h : en);
  const [listening, listen] = useState(false),
    [message, say] = useState(""),
    [heard, show] = useState("");
  const current = useRef<Engine | null>(null);
  function stop() {
    const r = current.current;
    current.current = null;
    r?.abort();
  }
  useEffect(() => () => stop(), []);
  function recording(active: boolean) {
    listen(active);
    batch?.active(active);
  }
  function start() {
    if (listening) {
      if (batch && current.current?.stop) {
        current.current.stop();
        return;
      }
      stop();
      recording(false);
      return;
    }
    show("");
    say("");
    const win = window as unknown as {
      SpeechRecognition?: new () => Engine;
      webkitSpeechRecognition?: new () => Engine;
    };
    const API = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    const failed = () => {
      current.current = null;
      recording(false);
      say(
        l(
          "Can't hear you here. Type or use your keyboard mic.",
          "आवाज़ नहीं मिली। लिखें या कीबोर्ड का माइक दबाएँ।",
        ),
      );
    };
    if (!API) return failed();
    if (
      !confirm(
        l(
          "Allow dictation? Your browser may send audio to its voice service. Check the result before saving.",
          "माइक चालू करें? फ़ोन आपकी आवाज़ पहचानने के लिए उसे अपनी सेवा को भेज सकता है। सेव करने से पहले जानकारी जाँच लें।",
        ),
      )
    )
      return;
    try {
      const r = (current.current = new API());
      r.lang = hi ? "hi-IN" : "en-IN";
      let processed = 0;
      if (batch) r.continuous = true;
      r.onresult = (e) => {
        if (current.current !== r) return;
        if (batch) {
          while (
            processed < e.results.length &&
            e.results[processed].isFinal !== false
          ) {
            const part = e.results[processed++][0]?.transcript.trim();
            if (part) apply(part);
          }
          return;
        }
        const text = e.results[0][0].transcript.trim().slice(0, 180);
        show(text);
        say(
          text && apply(text)
            ? l("Check the details, then save.", "जानकारी जाँचें, फिर सेव करें।")
            : l(
                "Check the name and numbers. Type or try again.",
                "नाम या संख्या साफ़ नहीं मिली। ख़ुद भरें या फिर बोलें।",
              ),
        );
      };
      r.onend = () => {
        if (current.current === r) {
          current.current = null;
          recording(false);
        }
      };
      r.onerror = () => {
        if (current.current === r) failed();
      };
      recording(true);
      r.start();
    } catch {
      failed();
    }
  }
  return (
    <div className="voiceEntry full">
      <div>
        <button
          type="button"
          disabled={disabled}
          aria-pressed={listening}
          onClick={start}
        >
          {listening ? <Square size={15} /> : <Mic size={17} />}
          {listening
            ? l("Stop", "रोकें")
            : batch
              ? batch.more
                ? l("Add by voice", "और बोलें")
                : l("Start speaking", "बोलना शुरू करें")
              : l("Speak", "बोलकर भरें")}
        </button>
        <small>
          {listening
            ? batch
              ? l("Listening… Stop when done.", "सुन रहे हैं… पूरा होने पर रोकें दबाएँ।")
              : l("Listening…", "सुन रहे हैं…")
            : batch
              ? l("Say “and” between entries.", "हर एंट्री के बीच “और” बोलें।")
              : l("Try “", "जैसे “") + example + "”"}
        </small>
      </div>
      {message && (
        <p role="status">
          {heard && "“" + heard + "” · "}
          {message}
        </p>
      )}
    </div>
  );
}
