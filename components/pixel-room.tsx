"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowRight, Clock, CloudRain } from "lucide-react";
import { Button } from "@/components/ui/button";
import { roomScenes, roomPreviewOrder } from "@/lib/room-scenes";
import { roomSceneAt, vietnamClock } from "@/lib/room-schedule";

function RoomArtwork({ src, alt }: { src: string; alt: string }) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  return <div className="room-frame" aria-busy={status === "loading"}>
    <Image src={src} width={1672} height={941} alt={alt} sizes="(max-width: 767px) calc(100vw - 40px), (max-width: 1264px) 47vw, 584px" loading="eager" data-ready={status === "ready"} onLoad={() => setStatus("ready")} onError={() => setStatus("error")} />
    {status !== "ready" && <div className="room-loading" role="status">{status === "error" ? "Chưa tải được ảnh. Bạn thử chọn lại cảnh nhé." : "Đang tải cảnh…"}</div>}
  </div>;
}

export function PixelRoom() {
  const [clock, setClock] = useState<ReturnType<typeof vietnamClock> | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const [rainy, setRainy] = useState(false);
  const nextSceneButton = useRef<HTMLButtonElement>(null);
  const sceneKey = preview !== null ? roomPreviewOrder[preview] : clock === null ? null : roomSceneAt(clock.minuteOfDay);
  const scene = sceneKey === null ? null : roomScenes[sceneKey];
  const image = sceneKey === null || scene === null ? null : rainy ? scene.rainImage : scene.image;
  const alt = scene === null ? "" : rainy ? scene.alt.replace("dưới nắng sớm", "trong buổi sáng mưa").replace("ánh trăng ngoài ban công", "trời mưa ngoài ban công") + " Mưa chỉ ở bên ngoài, căn phòng ấm và khô ráo." : scene.alt;

  useEffect(() => {
    const update = () => setClock(vietnamClock(new Date()));
    const first = window.setTimeout(update, 0);
    const interval = window.setInterval(update, 15_000);
    return () => { window.clearTimeout(first); window.clearInterval(interval); };
  }, []);

  return (
    <section id="room" className="pixel-room" aria-labelledby="room-heading">
      <div className="showcase-heading">
        <h2 id="room-heading">Căn phòng của Thành</h2>
        <time className="room-clock" dateTime={clock ? `${clock.text}+07:00` : undefined}>
          {clock?.text ?? "--:--"} <span>UTC+7</span>
        </time>
      </div>
      <figure>
        {image === null ? (
          <div className="room-frame" aria-busy="true">
            <div className="room-loading" role="status">Đang chuẩn bị căn phòng…</div>
          </div>
        ) : <RoomArtwork key={image} src={image} alt={alt} />}
        <figcaption className="room-caption">
          <div aria-live="polite">
            <span className="room-activity">
              {scene ? (rainy ? scene.label.replace("Đón nắng sáng", "Ngắm mưa buổi sáng") : scene.label) : "Đang xác định giờ Việt Nam…"}
            </span>
            <span className="room-simulation">
              {preview !== null ? "Đang xem thử · " : "Lịch mô phỏng · "}
              {rainy ? "trời mưa" : "trời quang"}
            </span>
          </div>
          <div className="room-controls">
            <Button variant="ghost" size="sm" aria-pressed={rainy} onClick={() => setRainy(!rainy)}>
              <CloudRain aria-hidden="true" /> Trời mưa
            </Button>
            <Button ref={nextSceneButton} variant="ghost" size="sm" onClick={() => setPreview(preview === null ? 0 : (preview + 1) % roomPreviewOrder.length)}>
              Cảnh tiếp <ArrowRight aria-hidden="true" />
            </Button>
            {preview !== null && (
              <Button variant="ghost" size="sm" onClick={() => {
                setPreview(null);
                nextSceneButton.current?.focus();
              }}>
                <Clock aria-hidden="true" /> Giờ hiện tại
              </Button>
            )}
          </div>
        </figcaption>
      </figure>
    </section>
  );
}
