"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
type Engine = {
  lang: string;
  start: () => void;
  abort: () => void;
  onend: () => void;
  onerror: () => void;
  onresult: (e: { results: { transcript: string }[][] }) => void;
};
export function VoiceEntry({
  hi,
  example,
  apply,
}: {
  hi: boolean;
  example: string;
  apply: (text: string) => boolean;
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
  function start() {
    if (listening) {
      stop();
      listen(false);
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
      listen(false);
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
      r.onresult = (e) => {
        if (current.current !== r) return;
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
          listen(false);
        }
      };
      r.onerror = () => {
        if (current.current === r) failed();
      };
      listen(true);
      r.start();
    } catch {
      failed();
    }
  }
  return (
    <div className="voiceEntry full">
      <div>
        <button type="button" aria-pressed={listening} onClick={start}>
          {listening ? <Square size={15} /> : <Mic size={17} />}
          {listening ? l("Stop", "रोकें") : l("Speak", "बोलकर भरें")}
        </button>
        <small>
          {listening
            ? l("Listening…", "सुन रहे हैं…")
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
