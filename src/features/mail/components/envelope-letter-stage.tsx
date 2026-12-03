"use client";

import { Gift, MailOpen, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { OrnamentSpriteIcon } from "@/components/ornament-sprite-icon";
import type { TreeMessage } from "@/lib/messages";
import type { OrnamentStyle } from "@/lib/tree-themes";

export type RevealStage = "ornament" | "envelope" | "opening" | "letter";

interface EnvelopeLetterStageProps {
  message: TreeMessage;
  ornament: OrnamentStyle;
  ornamentColor: string;
  recipientLabel: string;
  revealStage: RevealStage;
  setRevealStage: (stage: RevealStage) => void;
  isWrapped: boolean;
  handwritingMode: boolean;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onUnwrapNote: () => void;
}

export function EnvelopeLetterStage({
  message,
  ornament,
  ornamentColor,
  recipientLabel,
  revealStage,
  setRevealStage,
  isWrapped,
  handwritingMode,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onUnwrapNote,
}: EnvelopeLetterStageProps) {
  const [swipeOffset, setSwipeOffset] = useState(0);
  const swipeStartRef = useRef<{
    pointerId: number;
    x: number;
    y: number;
  } | null>(null);

  if (revealStage !== "letter") {
    return (
      <div
        className={["mail-morph-stage", `is-stage-${revealStage}`].join(" ")}
        onClick={() => {
          if (!isWrapped) setRevealStage("letter");
        }}
        role={isWrapped ? "region" : "button"}
        tabIndex={isWrapped ? -1 : 0}
        aria-label={
          isWrapped
            ? "Wrapped holiday envelope"
            : "Opening holiday mail — tap to read immediately"
        }
        onKeyDown={(e) => {
          if (!isWrapped && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            setRevealStage("letter");
          }
        }}
      >
        {revealStage === "ornament" ? (
          <div className="morph-ornament-pod">
            <div
              className="morph-ornament-halo"
              style={{
                borderColor: ornamentColor,
                boxShadow: `0 0 42px ${ornamentColor}55`,
              }}
            >
              <OrnamentSpriteIcon
                typeId={message.ornamentType}
                color={ornamentColor}
                size={54}
                unread
              />
            </div>
            <p className="morph-caption">
              <Sparkles size={14} aria-hidden="true" />
              <span>
                Forming your {ornament.name.toLowerCase()} into mail...
              </span>
            </p>
          </div>
        ) : (
          <div className="holiday-envelope-wrap">
            <div
              className={[
                "holiday-envelope",
                revealStage === "opening" ? "is-opening" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <div className="envelope-airmail-trim" aria-hidden="true" />
              <div className="envelope-rising-sheet" aria-hidden="true">
                <span>Dear {recipientLabel},</span>
              </div>
              <div className="envelope-pocket" aria-hidden="true" />
              <div className="envelope-flap" aria-hidden="true" />
              <div className="envelope-address">
                <span className="envelope-postmark">
                  NORTH POLE POST · #{message.seq}
                </span>
                <span className="envelope-to">For {recipientLabel}</span>
              </div>
              <div
                className="envelope-wax-seal"
                style={{ borderColor: ornamentColor }}
                aria-hidden="true"
              >
                <OrnamentSpriteIcon
                  typeId={message.ornamentType}
                  color="#FAF5EB"
                  size={22}
                />
              </div>
            </div>

            {isWrapped ? (
              <div className="wrapped-envelope-actions">
                <p className="tree-meta-line text-center">
                  Sealed under your <strong>Wrap until Dec 25</strong> setting.
                </p>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUnwrapNote();
                  }}
                >
                  <Gift size={15} strokeWidth={2} aria-hidden="true" />
                  <span>Break Wax Seal &amp; Unfold Early</span>
                </button>
              </div>
            ) : (
              <p className="morph-caption">
                <MailOpen size={14} aria-hidden="true" />
                <span>Unfolding your holiday letter... (tap to skip)</span>
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <article
      className="stationery-letter-card message-reading-box"
      style={
        swipeOffset !== 0
          ? { transform: `translateX(${swipeOffset}px)` }
          : undefined
      }
      onPointerDown={(event) => {
        if (!hasPrev && !hasNext) return;
        const target = event.target as HTMLElement | null;
        if (target?.closest("button, input, textarea, select, a")) {
          return;
        }
        swipeStartRef.current = {
          pointerId: event.pointerId,
          x: event.clientX,
          y: event.clientY,
        };
      }}
      onPointerMove={(event) => {
        const start = swipeStartRef.current;
        if (!start || start.pointerId !== event.pointerId) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
          setSwipeOffset(Math.max(-44, Math.min(44, dx * 0.45)));
        }
      }}
      onPointerUp={(event) => {
        const start = swipeStartRef.current;
        swipeStartRef.current = null;
        setSwipeOffset(0);
        if (!start || start.pointerId !== event.pointerId) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (Math.abs(dx) >= 56 && Math.abs(dx) > Math.abs(dy) * 1.25) {
          if (dx < 0 && hasNext) onNext();
          else if (dx > 0 && hasPrev) onPrev();
        }
      }}
      onPointerCancel={() => {
        swipeStartRef.current = null;
        setSwipeOffset(0);
      }}
    >
      <div className="stationery-airmail-bar" aria-hidden="true" />
      <div className="stationery-top-row">
        <div>
          <span className="stationery-postmark">
            NORTH POLE POST · LETTER #{message.seq}
          </span>
          <p className="stationery-salutation">Dear {recipientLabel},</p>
        </div>
        <div
          className="stationery-stamp"
          style={{ borderColor: ornamentColor }}
          aria-hidden="true"
        >
          <OrnamentSpriteIcon
            typeId={message.ornamentType}
            color={ornamentColor}
            size={22}
          />
        </div>
      </div>

      <p
        className={[
          "message-reading-body stationery-body",
          handwritingMode ? "is-handwriting" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {message.body}
      </p>

      <div className="stationery-signoff-row">
        <span className="stationery-signoff">
          Warmly, A Secret Holiday Friend
        </span>
        <span className="stationery-seal-mini" aria-hidden="true">
          ✦
        </span>
      </div>
      <div className="stationery-airmail-bar" aria-hidden="true" />
    </article>
  );
}
