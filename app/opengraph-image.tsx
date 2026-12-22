import { ImageResponse } from "next/og";

export const alt = "Võ Trung Thành — Golang Backend Engineer";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const waveRows = [
  { baseY: 165, baseR: 4.5, opacities: [0.22, 0.36, 0.48, 0.54, 0.42, 0.3, 0.22] },
  { baseY: 225, baseR: 5.5, opacities: [0.35, 0.56, 0.76, 0.84, 0.72, 0.52, 0.34] },
  { baseY: 285, baseR: 6.5, opacities: [0.5, 0.78, 0.96, 1.0, 0.9, 0.7, 0.48], accentIdx: 3 },
  { baseY: 345, baseR: 5.5, opacities: [0.38, 0.62, 0.8, 0.86, 0.74, 0.55, 0.36] },
  { baseY: 405, baseR: 4.5, opacities: [0.22, 0.38, 0.5, 0.54, 0.44, 0.32, 0.22] },
];

const waveOffsets = [22, -6, -24, -18, 4, 20, 12];

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#111216",
          color: "#fafafa",
          padding: "46px 56px",
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
        }}
      >
        {/* Top Engineering Spec Bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingBottom: "20px",
            borderBottom: "1px solid rgba(255, 255, 255, 0.12)",
            fontSize: "16px",
            letterSpacing: "0.1em",
            color: "#8f909b",
          }}
        >
          <span>PORTFOLIO · BACKEND ENGINEER</span>
          <span>thanhvotrung.vercel.app</span>
        </div>

        {/* Center 2-Column Blueprint Split */}
        <div
          style={{
            display: "flex",
            flex: 1,
            alignItems: "center",
            justifyContent: "space-between",
            gap: "40px",
          }}
        >
          {/* Left Typography Zone */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: "56%",
              paddingRight: "32px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                marginBottom: "18px",
                fontSize: "20px",
                color: "#a1a1aa",
              }}
            >
              <span
                style={{
                  width: "9px",
                  height: "9px",
                  borderRadius: "999px",
                  backgroundColor: "#e8b684",
                }}
              />
              <span>thành.</span>
            </div>

            <div
              style={{
                fontSize: "68px",
                fontWeight: 700,
                letterSpacing: "-0.035em",
                lineHeight: 1.08,
                color: "#fafafa",
              }}
            >
              Võ Trung Thành
            </div>

            <div
              style={{
                marginTop: "20px",
                fontSize: "26px",
                lineHeight: 1.45,
                color: "#c4c4ce",
              }}
            >
              Golang Backend Engineer
            </div>

            <div
              style={{
                marginTop: "14px",
                fontSize: "19px",
                lineHeight: 1.55,
                color: "#8a8b96",
              }}
            >
              Go · Microservices · Distributed Systems · PostgreSQL · Redis
            </div>
          </div>

          {/* Right Dot-Wave Architectural Visual */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "44%",
              height: "100%",
              borderLeft: "1px solid rgba(255, 255, 255, 0.1)",
              paddingLeft: "24px",
            }}
          >
            <svg width="420" height="440" viewBox="0 0 420 440">
              <circle
                cx="210"
                cy="280"
                r="148"
                fill="none"
                stroke="#ffffff"
                strokeOpacity="0.08"
                strokeWidth="1.2"
              />
              <circle
                cx="210"
                cy="280"
                r="96"
                fill="none"
                stroke="#ffffff"
                strokeOpacity="0.06"
                strokeDasharray="4 6"
                strokeWidth="1.2"
              />
              <line
                x1="36"
                y1="280"
                x2="384"
                y2="280"
                stroke="#ffffff"
                strokeOpacity="0.06"
                strokeWidth="1"
              />
              <line
                x1="210"
                y1="100"
                x2="210"
                y2="430"
                stroke="#ffffff"
                strokeOpacity="0.06"
                strokeWidth="1"
              />
              {waveRows.map((row, ri) =>
                row.opacities.map((op, ci) => {
                  const cx = 60 + ci * 50;
                  const cy = row.baseY + waveOffsets[ci];
                  const isAccent = row.accentIdx === ci;
                  return (
                    <circle
                      key={`${ri}-${ci}`}
                      cx={cx}
                      cy={cy}
                      r={isAccent ? row.baseR + 2 : row.baseR}
                      fill={isAccent ? "#e8b684" : "#fafafa"}
                      fillOpacity={op}
                    />
                  );
                })
              )}
            </svg>
          </div>
        </div>

        {/* Clean Bottom Hairline */}
        <div
          style={{
            display: "flex",
            borderTop: "1px solid rgba(255, 255, 255, 0.12)",
            paddingTop: "12px",
          }}
        />
      </div>
    ),
    { ...size }
  );
}
