import { loadCanvasFont } from "@/lib/canvas-font";
import type { TreeMessage } from "@/lib/messages";
import { drawOrnamentSilhouette } from "@/lib/ornament-sprites";
import type { TreeConfig } from "@/lib/tree-config";
import {
  ORNAMENT_COLORS,
  ORNAMENT_TYPES,
  type TreeTheme,
} from "@/lib/tree-themes";
import {
  clampStoryReply,
  drawAirmailStripeBar,
  drawHighContrastQrBadge,
  drawRoundedRect,
  STORY_ASPECT_FORMATS,
  STORY_VIBE_PALETTES,
  wrapParagraphs,
  type InviteTemplateId,
  type StoryAspectId,
  type StoryVibe,
} from "./share-primitives";

export interface StoryCardOptions {
  displayName?: string;
  prompt?: string;
  reply?: string;
  vibe?: StoryVibe;
  supersample?: 1 | 2;
}

const ASCII_MOTIF = [
  "          *          ",
  "         /+\\         ",
  "        * . +        ",
  "       /+ x .\\       ",
  "      . + * x +      ",
  "         |||         ",
];

/**
 * Renders a 4K Ultra-HD (2160×3840) Holiday Stationery Letter & Opened Envelope Story Card.
 * Keeps the lower-middle Instagram Link Sticker band (y = 1320..1500) quiet and never
 * renders timestamps, IP addresses, or sender metadata.
 */
export async function renderStoryCardDataUrl(
  message: TreeMessage,
  treeUrl: string,
  options: StoryCardOptions = {},
): Promise<string> {
  const [sansFont, monoFont, displayFont, handFont] = await Promise.all([
    loadCanvasFont(700, 36, "--font-sans", "system-ui, sans-serif"),
    loadCanvasFont(600, 28, "--font-mono", "monospace"),
    loadCanvasFont(400, 56, "--font-display", "Georgia, serif"),
    loadCanvasFont(600, 48, "--font-handwriting", "Georgia, cursive"),
  ]);

  const scale = options.supersample ?? 2;
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");
  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const vibe = STORY_VIBE_PALETTES[options.vibe ?? "night"];
  const ornament = ORNAMENT_TYPES[message.ornamentType] ?? ORNAMENT_TYPES[0];
  const ornamentColor =
    ORNAMENT_COLORS[message.colorIdx % ORNAMENT_COLORS.length] ?? vibe.accent;
  const recipientName = options.displayName?.trim() || "My Holiday Tree";
  const clampedReply = clampStoryReply(options.reply);
  const hasReply = Boolean(clampedReply);

  ctx.fillStyle = vibe.bg;
  ctx.fillRect(0, 0, width, height);

  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.32,
    40,
    width * 0.5,
    height * 0.32,
    860,
  );
  grad.addColorStop(0, vibe.glow);
  grad.addColorStop(1, "rgba(11, 13, 18, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, 44, 44, width - 88, height - 88, 44);
  ctx.stroke();

  // Top Header (clear of top 12% IG Story chrome)
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = vibe.accent;
  ctx.font = `700 24px ${monoFont}`;
  ctx.fillText("HOHO.XO · SECRET HOLIDAY MAIL", width / 2, 162);

  if (options.prompt?.trim()) {
    ctx.fillStyle = "#E4DFD5";
    ctx.font = `400 34px ${displayFont}`;
    const promptLines = wrapParagraphs(
      ctx,
      `“${options.prompt.trim()}”`,
      width - 220,
    ).slice(0, 2);
    promptLines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, 212 + idx * 40);
    });
  }

  // Opened Envelope + Letter Sheet (ends above y=1290 so Link Sticker zone y=1320..1500 stays clean)
  const paperX = 96;
  const paperY = 286;
  const paperW = width - 192;
  const paperH = hasReply ? 740 : 940;

  ctx.save();
  ctx.fillStyle = "#202737";
  drawRoundedRect(ctx, paperX - 18, paperY + 80, paperW + 36, paperH - 36, 30);
  ctx.fill();
  ctx.strokeStyle = "rgba(245, 196, 81, 0.32)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.48)";
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = "#FAF5EB";
  drawRoundedRect(ctx, paperX, paperY, paperW, paperH, 28);
  ctx.fill();
  ctx.restore();

  drawAirmailStripeBar(ctx, paperX + 28, paperY + 22, paperW - 56, 10);
  drawAirmailStripeBar(ctx, paperX + 28, paperY + paperH - 32, paperW - 56, 10);

  const stampSize = 92;
  const stampX = paperX + paperW - stampSize - 42;
  const stampY = paperY + 52;
  ctx.save();
  ctx.fillStyle = "#141925";
  drawRoundedRect(ctx, stampX, stampY, stampSize, stampSize, 16);
  ctx.fill();
  ctx.strokeStyle = ornamentColor;
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.translate(stampX + stampSize / 2, stampY + stampSize / 2 - 8);
  drawOrnamentSilhouette(ctx, message.ornamentType, 22, ornamentColor);
  ctx.restore();

  ctx.fillStyle = "#FAF5EB";
  ctx.font = `700 16px ${monoFont}`;
  ctx.textAlign = "center";
  ctx.fillText(
    `#${message.seq}`,
    stampX + stampSize / 2,
    stampY + stampSize - 16,
  );

  ctx.textAlign = "left";
  ctx.fillStyle = "#6E6559";
  ctx.font = `700 20px ${monoFont}`;
  ctx.fillText(
    `${ornament.name.toUpperCase()} ORNAMENT LETTER`,
    paperX + 52,
    paperY + 76,
  );

  ctx.fillStyle = "#1C202B";
  ctx.font = `600 42px ${handFont}`;
  ctx.fillText(`Dear ${recipientName},`, paperX + 52, paperY + 128);

  ctx.strokeStyle = "rgba(28, 32, 43, 0.07)";
  ctx.lineWidth = 1.5;
  for (let ry = paperY + 196; ry < paperY + paperH - 110; ry += 60) {
    ctx.beginPath();
    ctx.moveTo(paperX + 52, ry);
    ctx.lineTo(paperX + paperW - 52, ry);
    ctx.stroke();
  }

  const textLen = message.body.length;
  const fontSize = hasReply
    ? textLen > 300
      ? 32
      : textLen > 160
        ? 40
        : 48
    : textLen > 320
      ? 36
      : textLen > 170
        ? 44
        : 54;
  const lineHeight = Math.round(fontSize * 1.34);

  ctx.fillStyle = "#181B24";
  ctx.font = `400 ${fontSize}px ${displayFont}`;
  ctx.textBaseline = "top";
  const bodyLines = wrapParagraphs(ctx, message.body, paperW - 108);
  const bodyAreaTop = paperY + 178;
  const bodyAreaBottom = paperY + paperH - 120;
  let cursorY = bodyAreaTop;
  for (const line of bodyLines) {
    if (cursorY + lineHeight > bodyAreaBottom) break;
    ctx.fillText(line, paperX + 54, cursorY);
    cursorY += lineHeight;
  }

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillStyle = "#5B5347";
  ctx.font = `600 34px ${handFont}`;
  ctx.fillText(
    "Warmly, A Secret Holiday Friend",
    paperX + 54,
    paperY + paperH - 70,
  );

  const sealX = paperX + paperW - 86;
  const sealY = paperY + paperH - 72;
  ctx.save();
  ctx.fillStyle = vibe.seal;
  ctx.beginPath();
  ctx.arc(sealX, sealY, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#F5C451";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.translate(sealX, sealY);
  drawOrnamentSilhouette(ctx, message.ornamentType, 14, "#FAF5EB");
  ctx.restore();

  if (hasReply) {
    const replyY = paperY + paperH + 24;
    const replyH = 200;
    ctx.fillStyle = "rgba(18, 23, 34, 0.95)";
    drawRoundedRect(ctx, paperX, replyY, paperW, replyH, 26);
    ctx.fill();
    ctx.strokeStyle = vibe.accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = vibe.accent;
    ctx.font = `700 20px ${sansFont}`;
    ctx.fillText(
      `${recipientName.toUpperCase()}'S REPLY`,
      width / 2,
      replyY + 38,
    );

    ctx.fillStyle = "#F6F2E9";
    ctx.font = `400 36px ${displayFont}`;
    const replyLines = wrapParagraphs(ctx, clampedReply, paperW - 96).slice(
      0,
      3,
    );
    replyLines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, replyY + 88 + idx * 42);
    });
  }

  // Scannable QR footer tucked above bottom IG reply bar while keeping y=1260..1510 open for Link Sticker
  const footerTopY = 1545;
  const qrSize = 192;
  drawHighContrastQrBadge(ctx, treeUrl, 220, footerTopY, qrSize, vibe.accent);

  ctx.textAlign = "left";
  ctx.fillStyle = vibe.accent;
  ctx.font = `700 28px ${sansFont}`;
  ctx.fillText("Send me an anonymous letter", 350, footerTopY + 54);

  const shortLink = treeUrl.replace(/^https?:\/\//i, "").slice(0, 42);
  ctx.fillStyle = "#F5F1E8";
  ctx.font = `600 26px ${monoFont}`;
  ctx.fillText(shortLink, 350, footerTopY + 102);

  ctx.fillStyle = "#B2B7C4";
  ctx.font = `500 22px ${sansFont}`;
  ctx.fillText(
    "Scan the QR or tap my link sticker · hoho.xo",
    350,
    footerTopY + 146,
  );

  return canvas.toDataURL("image/png");
}

export async function downloadStoryCardPng(
  message: TreeMessage,
  treeUrl: string,
  options: StoryCardOptions = {},
): Promise<boolean> {
  try {
    const dataUrl = await renderStoryCardDataUrl(message, treeUrl, options);
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `hoho-xo-letter-${message.seq}-4k.png`;
    link.click();
    return true;
  } catch {
    return false;
  }
}

export async function renderInviteStoryCardDataUrl(
  treeUrl: string,
  theme: TreeTheme,
  config: Pick<TreeConfig, "handle" | "displayName" | "prompt">,
  template: InviteTemplateId = "qr-forward",
  aspect: StoryAspectId = "story",
  supersample: 1 | 2 = 2,
): Promise<string> {
  const [sansFont, monoFont, displayFont, handFont] = await Promise.all([
    loadCanvasFont(700, 36, "--font-sans", "system-ui, sans-serif"),
    loadCanvasFont(600, 32, "--font-mono", "monospace"),
    loadCanvasFont(400, 68, "--font-display", "Georgia, serif"),
    loadCanvasFont(600, 52, "--font-handwriting", "Georgia, cursive"),
  ]);

  const format =
    STORY_ASPECT_FORMATS.find((f) => f.id === aspect) ??
    STORY_ASPECT_FORMATS[0];
  const width = format.width;
  const height = format.height;
  const isStory = aspect === "story";
  const isSquare = aspect === "square";
  const canvas = document.createElement("canvas");
  canvas.width = width * supersample;
  canvas.height = height * supersample;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");
  ctx.scale(supersample, supersample);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  ctx.fillStyle = "#06080D";
  ctx.fillRect(0, 0, width, height);

  const skyGlow = ctx.createRadialGradient(
    width * 0.5,
    height * 0.28,
    30,
    width * 0.5,
    height * 0.28,
    Math.round(height * 0.45),
  );
  skyGlow.addColorStop(0, `${theme.swatch}30`);
  skyGlow.addColorStop(1, "rgba(6, 8, 13, 0)");
  ctx.fillStyle = skyGlow;
  ctx.fillRect(0, 0, width, height);

  const framePad = isSquare ? 40 : 52;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = 3;
  drawRoundedRect(
    ctx,
    framePad,
    framePad,
    width - framePad * 2,
    height - framePad * 2,
    40,
  );
  ctx.stroke();

  // Keep Story content clear of top 14% IG header AND leave lower-middle Link Sticker zone quiet
  const headerTopY = isStory ? 210 : isSquare ? 94 : 110;
  const contentTopY = headerTopY + (isStory ? 112 : 92);
  const footerStartY = height - (isStory ? 280 : isSquare ? 118 : 138);

  if (
    template === "qr-forward" ||
    template === "big-prompt" ||
    template === "minimal"
  ) {
    ctx.save();
    ctx.globalAlpha = template === "minimal" ? 0.08 : 0.12;
    ctx.fillStyle = theme.foliage[3];
    ctx.font = `600 28px ${monoFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const motifY = footerStartY - (isStory ? 185 : 195);
    ASCII_MOTIF.slice(0, isSquare ? 4 : 5).forEach((row, index) => {
      ctx.fillText(row, width / 2, motifY + index * 30);
    });
    ctx.restore();
  }

  const cleanHandle = config.handle || "your_tree";

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = theme.swatch;
  ctx.font = `700 ${isSquare ? 22 : 25}px ${monoFont}`;
  ctx.fillText(
    `@${cleanHandle.toUpperCase()} · ${theme.label.toUpperCase()} TREE`,
    width / 2,
    headerTopY,
  );

  ctx.fillStyle = "#F5F1E8";
  ctx.font = `700 ${isSquare ? 36 : 44}px ${sansFont}`;
  ctx.fillText(
    (config.displayName || `@${cleanHandle}`).slice(0, 32),
    width / 2,
    headerTopY + (isSquare ? 46 : 58),
  );

  // On 9:16 Story, cap main card height above y=1260 so y=1270..1500 stays open for Instagram Link Sticker!
  const maxMainBottomY = isStory ? 1255 : footerStartY - 24;
  const availH = Math.max(400, maxMainBottomY - contentTopY);

  if (template === "polaroid") {
    const cardW = isSquare ? 720 : 760;
    const cardH = Math.min(availH - 16, isStory ? 890 : 760);
    const cardX = -cardW / 2;
    const cardY = -cardH / 2;
    const centerY = contentTopY + cardH / 2 + 8;

    ctx.save();
    ctx.translate(width / 2, centerY);
    ctx.rotate(-0.022);

    ctx.fillStyle = "rgba(0, 0, 0, 0.44)";
    drawRoundedRect(ctx, cardX + 14, cardY + 22, cardW, cardH, 24);
    ctx.fill();

    ctx.fillStyle = "#F6F1E7";
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 22);
    ctx.fill();

    const insetPad = 36;
    const photoH = Math.round(cardH * 0.72);
    const photoW = cardW - insetPad * 2;
    ctx.fillStyle = "#0E131D";
    drawRoundedRect(
      ctx,
      cardX + insetPad,
      cardY + insetPad,
      photoW,
      photoH,
      14,
    );
    ctx.fill();

    const qrSize = Math.min(isSquare ? 320 : 390, Math.round(photoH * 0.78));
    drawHighContrastQrBadge(
      ctx,
      treeUrl,
      0,
      cardY + insetPad + (photoH - qrSize) / 2,
      qrSize,
      theme.swatch,
    );

    ctx.fillStyle = "#181A20";
    ctx.font = `600 ${isSquare ? 38 : 44}px ${handFont}`;
    const captionLines = wrapParagraphs(ctx, config.prompt, cardW - 96).slice(
      0,
      2,
    );
    const captionBaseY =
      cardY + insetPad + photoH + (cardH - insetPad - photoH) / 2;
    const startCapY = captionBaseY - ((captionLines.length - 1) * 42) / 2;
    captionLines.forEach((line, idx) => {
      ctx.fillText(line, 0, startCapY + idx * 42);
    });
    ctx.restore();
  } else if (template === "receipt") {
    const paperW = 700;
    const paperH = Math.min(availH - 12, isStory ? 900 : 840);
    const paperX = (width - paperW) / 2;
    const paperY = contentTopY + 8;

    ctx.save();
    ctx.fillStyle = "#FAF7F0";
    ctx.beginPath();
    const teeth = 28;
    const toothW = paperW / teeth;
    ctx.moveTo(paperX, paperY);
    for (let i = 0; i < teeth; i += 1) {
      ctx.lineTo(paperX + (i + 0.5) * toothW, paperY - 10);
      ctx.lineTo(paperX + (i + 1) * toothW, paperY);
    }
    ctx.lineTo(paperX + paperW, paperY + paperH);
    for (let i = teeth; i > 0; i -= 1) {
      ctx.lineTo(paperX + (i - 0.5) * toothW, paperY + paperH + 10);
      ctx.lineTo(paperX + (i - 1) * toothW, paperY + paperH);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#171A21";
    ctx.font = `700 24px ${monoFont}`;
    ctx.fillText("HOHO.XO · NORTH POLE POST", width / 2, paperY + 46);
    ctx.font = `500 20px ${monoFont}`;
    ctx.fillText(
      "----------------------------------------",
      width / 2,
      paperY + 80,
    );
    ctx.fillText("01 HOLIDAY LETTER ........... FREE", width / 2, paperY + 114);
    ctx.fillText("02 SEALED ANONYMOUSLY ....... FREE", width / 2, paperY + 148);
    ctx.fillText(
      "----------------------------------------",
      width / 2,
      paperY + 182,
    );

    ctx.font = `400 ${isSquare ? 36 : 42}px ${displayFont}`;
    const promptLines = wrapParagraphs(ctx, config.prompt, paperW - 96).slice(
      0,
      3,
    );
    const pStartY = paperY + 240;
    promptLines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, pStartY + idx * (isSquare ? 42 : 48));
    });

    const qrTop = pStartY + promptLines.length * (isSquare ? 42 : 48) + 24;
    const qrSize = Math.min(
      isSquare ? 260 : 350,
      Math.max(200, paperY + paperH - qrTop - 64),
    );
    drawHighContrastQrBadge(ctx, treeUrl, width / 2, qrTop, qrSize, "#171A21");

    ctx.fillStyle = "#4B505E";
    ctx.font = `600 18px ${monoFont}`;
    ctx.fillText(
      `DIRECT TO · @${cleanHandle.toUpperCase()}`,
      width / 2,
      paperY + paperH - 28,
    );
    ctx.restore();
  } else if (template === "sticker-note") {
    const cardW = isSquare ? 720 : 750;
    const cardH = Math.min(availH - 20, isStory ? 890 : 740);
    const centerY = contentTopY + cardH / 2 + 12;

    ctx.save();
    ctx.translate(width / 2, centerY);
    ctx.rotate(0.02);

    ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
    drawRoundedRect(ctx, -cardW / 2 + 12, -cardH / 2 + 18, cardW, cardH, 28);
    ctx.fill();

    ctx.fillStyle = "#FFF4CC";
    drawRoundedRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 28);
    ctx.fill();

    ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
    ctx.fillRect(-110, -cardH / 2 - 18, 220, 44);

    ctx.fillStyle = "#241E14";
    ctx.font = `600 ${isSquare ? 44 : 52}px ${handFont}`;
    const promptLines = wrapParagraphs(ctx, config.prompt, cardW - 110).slice(
      0,
      3,
    );
    const pTop = -cardH / 2 + 100;
    promptLines.forEach((line, idx) => {
      ctx.fillText(line, 0, pTop + idx * (isSquare ? 50 : 60));
    });

    const qrTop = pTop + promptLines.length * (isSquare ? 50 : 60) + 22;
    const qrSize = Math.min(
      isSquare ? 280 : 360,
      Math.max(220, cardH / 2 - qrTop - 34),
    );
    drawHighContrastQrBadge(ctx, treeUrl, 0, qrTop, qrSize, "#241E14");
    ctx.restore();
  } else if (template === "big-prompt") {
    const boxH = isSquare ? 230 : 320;
    ctx.fillStyle = "rgba(18, 22, 32, 0.92)";
    drawRoundedRect(ctx, 100, contentTopY, width - 200, boxH, 36);
    ctx.fill();
    ctx.strokeStyle = `${theme.swatch}99`;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = "#F5F1E8";
    ctx.font = `400 ${isSquare ? 50 : 62}px ${displayFont}`;
    const promptLines = wrapParagraphs(ctx, config.prompt, width - 290).slice(
      0,
      isSquare ? 3 : 4,
    );
    const lineStep = isSquare ? 58 : 70;
    const pStartY =
      contentTopY + boxH / 2 - ((promptLines.length - 1) * lineStep) / 2;
    promptLines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, pStartY + idx * lineStep);
    });

    const qrSize = isStory ? 340 : isSquare ? 280 : 320;
    drawHighContrastQrBadge(
      ctx,
      treeUrl,
      width / 2,
      contentTopY + boxH + 34,
      qrSize,
      theme.swatch,
    );
  } else if (template === "minimal") {
    const boxH = isSquare ? 185 : 220;
    ctx.fillStyle = "rgba(18, 22, 32, 0.78)";
    drawRoundedRect(ctx, 128, contentTopY, width - 256, boxH, 30);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#F5F1E8";
    ctx.font = `400 ${isSquare ? 42 : 50}px ${displayFont}`;
    const promptLines = wrapParagraphs(ctx, config.prompt, width - 340).slice(
      0,
      3,
    );
    const lineStep = isSquare ? 48 : 58;
    const pStartY =
      contentTopY + boxH / 2 - ((promptLines.length - 1) * lineStep) / 2;
    promptLines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, pStartY + idx * lineStep);
    });

    const qrSize = isStory ? 390 : isSquare ? 310 : 360;
    drawHighContrastQrBadge(
      ctx,
      treeUrl,
      width / 2,
      contentTopY + boxH + 34,
      qrSize,
      theme.swatch,
    );
  } else {
    const boxH = isSquare ? 180 : 210;
    ctx.fillStyle = "#121621";
    drawRoundedRect(ctx, 112, contentTopY, width - 224, boxH, 28);
    ctx.fill();
    ctx.strokeStyle = "#32394A";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#F5F1E8";
    ctx.font = `400 ${isSquare ? 42 : 50}px ${displayFont}`;
    const promptLines = wrapParagraphs(ctx, config.prompt, width - 300).slice(
      0,
      3,
    );
    const lineStep = isSquare ? 48 : 58;
    const pStartY =
      contentTopY + boxH / 2 - ((promptLines.length - 1) * lineStep) / 2;
    promptLines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, pStartY + idx * lineStep);
    });

    const qrSize = isStory ? 460 : isSquare ? 320 : 410;
    drawHighContrastQrBadge(
      ctx,
      treeUrl,
      width / 2,
      contentTopY + boxH + 34,
      qrSize,
      theme.swatch,
    );
  }

  ctx.fillStyle = theme.swatch;
  ctx.font = `700 ${isSquare ? 24 : 26}px ${sansFont}`;
  ctx.fillText(
    `SCAN QR OR TAP LINK STICKER · @${cleanHandle.toUpperCase()}`,
    width / 2,
    footerStartY + 18,
  );

  ctx.fillStyle = "#F5F1E8";
  ctx.font = `600 ${isSquare ? 22 : 25}px ${monoFont}`;
  const shortLink = treeUrl.replace(/^https?:\/\//, "").slice(0, 48);
  ctx.fillText(shortLink, width / 2, footerStartY + (isSquare ? 52 : 62));

  ctx.fillStyle = "#B2B7C4";
  ctx.font = `500 ${isSquare ? 18 : 21}px ${sansFont}`;
  ctx.fillText(
    "hoho.xo · 3D ASCII Holiday Tree & Secret Letters",
    width / 2,
    footerStartY + (isSquare ? 82 : 108),
  );

  return canvas.toDataURL("image/png");
}

export async function downloadInviteStoryCardPng(
  treeUrl: string,
  theme: TreeTheme,
  config: Pick<TreeConfig, "handle" | "displayName" | "prompt">,
  template: InviteTemplateId = "qr-forward",
  aspect: StoryAspectId = "story",
): Promise<boolean> {
  try {
    const dataUrl = await renderInviteStoryCardDataUrl(
      treeUrl,
      theme,
      config,
      template,
      aspect,
      2,
    );
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `hoho-xo-${config.handle}-${aspect}-${template}-uhd.png`;
    link.click();
    return true;
  } catch {
    return false;
  }
}
