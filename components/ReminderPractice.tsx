import { useState } from "react";
import { today, rupees } from "../domain/model";
import {
  paymentPreview,
  paymentTemplate,
  eligibility,
} from "../domain/reminder";
import { useApp } from "./ui";
export function ReminderPractice({
  amount,
  cycle,
  phone,
  held,
}: {
  amount: number;
  cycle: string;
  phone: string;
  held: boolean;
}) {
  const { l } = useApp();
  const sample = !cycle;
  const [bill, setBill] = useState(String(sample ? 5800 : amount)),
    [paid, setPaid] = useState(sample ? "300" : "0");
  const [date, choose] = useState(cycle || today()),
    [permit, allow] = useState(false),
    [record, setRecord] = useState<{ day: string; amount: number } | null>(
      null,
    );
  const left = Math.max(
    0,
    Math.round((Number(bill) - Number(paid)) * 100) / 100,
  );
  const reason = eligibility({
    amount: left,
    consent: permit,
    held,
    cycle: date,
    day: today(),
    duplicate: record?.day === date,
    recent: !!record,
    hour: 11,
  });
  const notes = {
    consent: l(
      "No consent yet. No message.",
      "अनुमति नहीं मिली है। संदेश नहीं जाएगा।",
    ),
    hold: l("Work paused.", "साइट का काम रुका है।"),
    future: l("Bill is not due.", "बिल की तारीख अभी नहीं आई।"),
    paid: l(
      "Nothing due. No reminder.",
      "पूरा भुगतान मिल गया। रिमाइंडर नहीं जाएगा।",
    ),
    duplicate: l(
      "Already checked this due date.",
      "इस तारीख का रिमाइंडर दोबारा नहीं जाएगा।",
    ),
    recent: l(
      "Wait at least 7 days.",
      "दो रिमाइंडर में कम से कम 7 दिन का अंतर चाहिए।",
    ),
    later: l("Outside sending hours.", "अभी भेजने का समय नहीं है।"),
    ready: l("Would send at the next check.", "अगली जाँच में रिमाइंडर जाएगा।"),
  };
  return (
    <section className="waPractice">
      <strong>
        {l("Practice only · 11 am IST", "सिर्फ़ अभ्यास · सुबह 11 बजे")}
      </strong>
      <small>
        {sample
          ? l(
              "Example bill. No site records change.",
              "यह नमूना बिल है। साइट का हिसाब नहीं बदलेगा।",
            )
          : l(
              "Try a payment against the current balance. No records change.",
              "बाकी रकम पर भुगतान आज़माएँ। साइट का हिसाब नहीं बदलेगा।",
            )}
      </small>
      <div className="waAmounts">
        <label>
          {l("Balance ₹", "बकाया ₹")}
          <input
            type="number"
            min="0"
            max="100000000000"
            step=".01"
            value={bill}
            onChange={(e) => setBill(e.target.value)}
          />
        </label>
        <label>
          {l("Payment ₹", "मिले ₹")}
          <input
            type="number"
            min="0"
            max="100000000000"
            step=".01"
            value={paid}
            onChange={(e) => setPaid(e.target.value)}
          />
        </label>
      </div>
      <label>
        {l("Due date", "बिल की आखिरी तारीख")}
        <input
          type="date"
          value={date}
          onChange={(e) => choose(e.target.value)}
        />
      </label>
      <label className="crewCheck">
        <input
          type="checkbox"
          checked={permit}
          onChange={(e) => allow(e.target.checked)}
        />
        {l(
          "Assume consent for this test",
          "टेस्ट के लिए मान लें कि ग्राहक ने अनुमति दी है",
        )}
      </label>
      <div className="waDraft">
        <small>
          {l("Preview", "नमूना")} · {phone ? "+" + phone : " +91 XXXXX XXXXX"}
        </small>
        {left > 0 ? (
          <p>{paymentPreview(left)}</p>
        ) : (
          <p>
            {rupees(0)} {l("due", "बाकी")}
          </p>
        )}
      </div>
      <b role="status">{notes[reason]}</b>
      <button
        type="button"
        className="btn"
        disabled={
          reason !== "ready" ||
          !bill ||
          !paid ||
          Number(paid) < 0 ||
          Number(bill) > 1e11
        }
        onClick={() => setRecord({ day: date, amount: left })}
      >
        {l("Simulate reminder", "रिमाइंडर का टेस्ट करें")}
      </button>
      {record && (
        <div>
          {l(
            "Test completed, no message sent",
            "टेस्ट पूरा हुआ। कोई संदेश नहीं भेजा गया।",
          )}{" "}
          · {rupees(record.amount)}{" "}
          <button
            type="button"
            className="textlink"
            onClick={() => setRecord(null)}
          >
            {l("Reset test", "फिर से करें")}
          </button>
        </div>
      )}
    </section>
  );
}
export function SetupGuide() {
  const [copied, copy] = useState(false);
  return (
    <details className="waHelp">
      <summary>असली WhatsApp कैसे चालू करें?</summary>
      <ol>
        <li>
          <a
            href="https://developers.facebook.com/apps/"
            target="_blank"
            rel="noreferrer"
          >
            Meta for Developers
          </a>{" "}
          में लॉगिन करें। ऐप बनाते समय WhatsApp का विकल्प चुनें और अपना बिज़नेस पोर्टफोलियो
          जोड़ें।
        </li>
        <li>
          WhatsApp की API Setup में पहले टेस्ट नंबर इस्तेमाल करें। अपना मोबाइल जोड़कर OTP से
          जाँचें। असली काम के लिए बिज़नेस नंबर रजिस्टर करें।
        </li>
        <li>
          <a
            href="https://business.facebook.com/wa/manage/message-templates/"
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp Manager
          </a>{" "}
          में Utility श्रेणी, Hindi भाषा और नाम <code>buildai_payment_due</code> चुनें।
          संदेश में सिर्फ़ एक बदलने वाली रकम रखें। उदाहरण में 5500.00 भरें और मंज़ूरी के लिए भेजें।
        </li>
      </ol>
      <p className="waDraft">{paymentTemplate}</p>
      <button
        type="button"
        className="btn"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(paymentTemplate);
            copy(true);
          } catch {
            copy(false);
          }
        }}
      >
        {copied ? "कॉपी हो गया" : "संदेश कॉपी करें"}
      </button>
      <p>
        मंज़ूरी मिलने पर स्थायी सर्वर में सेटिंग करें। टोकन या OTP चैट में न दें। ग्राहक से अनुमति
        लेकर ही रिमाइंडर चालू करें। बंद करने को कहे तो उसी साइट पर तुरंत बंद करें। Meta का
        शुल्क लग सकता है।
      </p>
    </details>
  );
}
