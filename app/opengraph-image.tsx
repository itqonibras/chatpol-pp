import { ImageResponse } from "next/og";
import { loadOgFonts } from "@/lib/og-fonts";

export const alt = "Chatpol PP";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const fonts = await loadOgFonts();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 84px 0 84px",
          backgroundColor: "#0c0406",
          backgroundImage:
            "linear-gradient(180deg, #2b0a13 0%, #16060b 52%, #0c0406 100%)",
          color: "#faf3ea",
          fontFamily: "Fraunces, Georgia, serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              fontSize: 24,
              fontFamily: "Plus Jakarta Sans, sans-serif",
              color: "#e0b45a",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            <span>Chatpol PP</span>
          </div>
          <div
            style={{
              fontSize: 66,
              fontWeight: 700,
              lineHeight: 1.1,
              color: "#faf3ea",
              maxWidth: "820px",
            }}
          >
            Rekap Mingguan Grup LINE
          </div>
          <div
            style={{
              fontSize: 28,
              fontFamily: "Plus Jakarta Sans, sans-serif",
              color: "#cbb4b9",
              lineHeight: 1.4,
            }}
          >
            Peringkat aktivitas dan pantauan target mingguan.
          </div>
        </div>

        {/* Minimal 3-step podium silhouette anchored to bottom */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "flex-end",
            gap: "20px",
            width: "100%",
          }}
        >
          <div
            style={{
              width: "160px",
              height: "150px",
              backgroundColor: "#26141b",
              borderTopLeftRadius: "18px",
              borderTopRightRadius: "18px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 34,
              fontWeight: 700,
              color: "#c8cdd3",
            }}
          >
            #2
          </div>
          <div
            style={{
              width: "180px",
              height: "215px",
              backgroundColor: "#4a3414",
              borderTopLeftRadius: "18px",
              borderTopRightRadius: "18px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 42,
              fontWeight: 700,
              color: "#e0b45a",
            }}
          >
            #1
          </div>
          <div
            style={{
              width: "160px",
              height: "115px",
              backgroundColor: "#241214",
              borderTopLeftRadius: "18px",
              borderTopRightRadius: "18px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 32,
              fontWeight: 700,
              color: "#cd8b5a",
            }}
          >
            #3
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts,
    },
  );
}
