"use client";

import { useState } from "react";
import { Check, Copy, Mail, Phone } from "lucide-react";

export function CopyContact({ email, phone }: { email: string; phone: string }) {
  const [copied, setCopied] = useState<"email" | "phone" | null>(null);

  const handleCopy = async (type: "email" | "phone", value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(type);
      setTimeout(() => setCopied((prev) => (prev === type ? null : prev)), 2000);
    } catch {
      // Fallback ignored if clipboard permission unavailable
    }
  };

  return (
    <div className="copy-contact-row">
      <button
        type="button"
        className="spatial-btn-primary"
        onClick={() => handleCopy("email", email)}
      >
        <Mail size={16} aria-hidden="true" />
        <span>{email}</span>
        {copied === "email" ? (
          <Check size={15} aria-hidden="true" />
        ) : (
          <Copy size={14} aria-hidden="true" className="opacity-70" />
        )}
      </button>

      {/*<button*/}
      {/*  type="button"*/}
      {/*  className="spatial-btn-secondary tabular"*/}
      {/*  onClick={() => handleCopy("phone", phone)}*/}
      {/*>*/}
      {/*  <Phone size={15} aria-hidden="true" />*/}
      {/*  <span>{phone}</span>*/}
      {/*  {copied === "phone" ? (*/}
      {/*    <Check size={15} aria-hidden="true" />*/}
      {/*  ) : (*/}
      {/*    <Copy size={14} aria-hidden="true" className="opacity-70" />*/}
      {/*  )}*/}
      {/*</button>*/}
    </div>
  );
}
