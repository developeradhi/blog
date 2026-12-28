"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const GOOGLE_SHEETS_WEBHOOK =
  "https://script.google.com/macros/s/AKfycbzOtR67lJquBLOUxDrZ164tfUPb-Ly-TSRvjwApVKmDbgeY5fnh5VLSGYNJH94Ag-3D5Q/exec";

function detectBrowserName(ua: string): string {
  if (/Edg\//i.test(ua)) return "Edge";
  if (/OPR\//i.test(ua) || /Opera/i.test(ua)) return "Opera";
  if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) return "Chrome";
  if (/Firefox\//i.test(ua)) return "Firefox";
  if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) return "Safari";
  return "Other";
}

function detectDeviceType(ua: string, width: number): string {
  if (/Tablet|iPad/i.test(ua) || (width >= 768 && width <= 1024 && /Android/i.test(ua))) {
    return "Tablet";
  }
  if (/Mobi|Android|iPhone|iPod/i.test(ua) || width < 768) return "Mobile";
  return "Desktop";
}

export default function BlogVisitorTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (pathname === "/nexus" || pathname?.startsWith("/nexus/")) return;

    const sessionKey = `_blog_v_log_${pathname || "/"}`;
    try {
      if (sessionStorage.getItem(sessionKey)) return;
      sessionStorage.setItem(sessionKey, "1");
    } catch {
      // Ignore storage errors in restricted privacy modes
    }

    const logVisit = async () => {
      let ip = "Unknown";
      let city = "Unknown";
      let region = "Unknown";
      let country = "Unknown";
      let org = "Unknown";
      let apiTimezone = "Unknown";

      try {
        const res = await fetch("https://ipapi.co/json/");
        if (res.ok) {
          const data = await res.json();
          if (!data.error) {
            ip = data.ip || "Unknown";
            city = data.city || "Unknown";
            region = data.region || "Unknown";
            country = data.country_name || "Unknown";
            org = data.org || "Unknown";
            apiTimezone = data.timezone || "Unknown";
          }
        }
      } catch {
        // Fallback to GeoJS below
      }

      if (ip === "Unknown") {
        try {
          const res = await fetch("https://get.geojs.io/v1/ip/geo.json");
          if (res.ok) {
            const data = await res.json();
            ip = data.ip || "Unknown";
            city = data.city || "Unknown";
            region = data.region || "Unknown";
            country = data.country || "Unknown";
            org = data.organization_name || data.organization || "Unknown";
            apiTimezone = data.timezone || "Unknown";
          }
        } catch {
          // Ignore if blocked by ad-blocker
        }
      }

      const nav = navigator as any;
      const ua = navigator.userAgent || "Unknown";
      const params = new URLSearchParams(window.location.search);
      const rawReferrer = document.referrer || "";
      let referrerHost = "direct";
      if (rawReferrer) {
        try {
          referrerHost = new URL(rawReferrer).hostname || "unknown";
        } catch {
          referrerHost = "unknown";
        }
      }
      const refParam = params.get("ref") || "";
      const utmSource = params.get("utm_source") || "";
      const utmMedium = params.get("utm_medium") || "";
      const utmCampaign = params.get("utm_campaign") || "";
      const detectedSource = utmSource || refParam || referrerHost || "direct";

      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Unknown";
      const vpnStatus =
        apiTimezone !== "Unknown" && apiTimezone !== timezone
          ? `VPN/Proxy Detected (IP: ${apiTimezone} vs Browser: ${timezone})`
          : "Clean";

      let battery = "Unknown";
      try {
        if (nav.getBattery) {
          const batt = await nav.getBattery();
          battery = `${Math.round(batt.level * 100)}% (${batt.charging ? "Charging" : "Unplugged"})`;
        }
      } catch {
        // Ignore
      }

      let isReturning = "New";
      let visitCount = 1;
      try {
        const stored = parseInt(localStorage.getItem("_blog_visit_count") || "0", 10);
        if (stored > 0) {
          isReturning = "Returning";
          visitCount = stored + 1;
        }
        localStorage.setItem("_blog_visit_count", String(visitCount));
      } catch {
        // Ignore
      }

      const payload = new FormData();
      payload.append("form_type", "blog_analytics");
      payload.append("sheet_name", "Blog Analytics");
      payload.append("source_site", "blog.adhi.is-a.dev");
      payload.append("local_time", new Date().toLocaleString());
      payload.append("page_title", document.title || "Unknown");
      payload.append("current_page", window.location.href);
      payload.append("referrer", rawReferrer || "Direct");
      payload.append("detected_source", detectedSource);
      payload.append("ref_param", refParam || "(none)");
      payload.append("utm_source", utmSource || "(none)");
      payload.append("utm_medium", utmMedium || "(none)");
      payload.append("utm_campaign", utmCampaign || "(none)");
      payload.append("is_returning", isReturning);
      payload.append("visit_count", String(visitCount));
      payload.append("ip", ip);
      payload.append("city", city);
      payload.append("region", region);
      payload.append("country", country);
      payload.append("org", org);
      payload.append("vpn_status", vpnStatus);
      payload.append("device_type", detectDeviceType(ua, window.innerWidth));
      payload.append("browser_name", detectBrowserName(ua));
      payload.append("browser_info", ua);
      payload.append("os", navigator.platform || "Unknown");
      payload.append(
        "screen_res",
        window.screen.width && window.screen.height
          ? `${window.screen.width}x${window.screen.height}`
          : "Unknown"
      );
      payload.append("viewport_size", `${window.innerWidth}x${window.innerHeight}`);
      payload.append("pixel_ratio", String(window.devicePixelRatio || 1));
      payload.append("color_depth", `${window.screen.colorDepth || 24}-bit`);
      payload.append(
        "cpu_cores",
        navigator.hardwareConcurrency ? `${navigator.hardwareConcurrency} Cores` : "Unknown"
      );
      payload.append("ram", nav.deviceMemory ? `${nav.deviceMemory} GB` : "Unknown");
      payload.append("touch", navigator.maxTouchPoints > 0 ? "Touch Device" : "Mouse Only");
      payload.append(
        "theme",
        window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "Dark Mode" : "Light Mode"
      );
      payload.append(
        "prefers_reduced_motion",
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "Yes" : "No"
      );
      payload.append("timezone", timezone);
      payload.append("language", navigator.language || "Unknown");
      payload.append("connection", nav.connection?.effectiveType || "Unknown");
      payload.append("speed", nav.connection?.downlink ? `${nav.connection.downlink} Mbps` : "Unknown");
      payload.append("rtt_ms", nav.connection?.rtt ? `${nav.connection.rtt} ms` : "Unknown");
      payload.append("save_data", nav.connection?.saveData ? "Yes" : "No");
      payload.append("battery", battery);
      payload.append("cookies_enabled", navigator.cookieEnabled ? "Yes" : "No");
      payload.append("do_not_track", navigator.doNotTrack === "1" ? "Enabled" : "Off");
      payload.append("visibility", document.hidden ? "Background Tab" : "Active on Screen");

      let gpuRenderer = "Unknown";
      try {
        const canvas = document.createElement("canvas");
        const gl = canvas.getContext("webgl") || (canvas.getContext("experimental-webgl") as WebGLRenderingContext | null);
        if (gl) {
          const dbg = gl.getExtension("WEBGL_debug_renderer_info");
          if (dbg) {
            gpuRenderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "Unknown");
          }
        }
      } catch {}

      let pageLoadMs = "Unknown";
      try {
        const navEntry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
        if (navEntry && navEntry.loadEventEnd > 0) {
          pageLoadMs = `${Math.round(navEntry.loadEventEnd)} ms`;
        }
      } catch {}

      payload.append("gpu_renderer", gpuRenderer);
      payload.append("is_bot_hint", navigator.webdriver ? "Yes (WebDriver)" : "No");
      payload.append("page_load_ms", pageLoadMs);
      payload.append("online_status", navigator.onLine ? "Online" : "Offline");

      fetch(GOOGLE_SHEETS_WEBHOOK, {
        method: "POST",
        body: payload,
        mode: "no-cors",
        keepalive: true,
      }).catch(() => {});
    };

    // Engagement beacon -> "Blog Stealth" tab (scroll depth + time on page)
    const startTs = Date.now();
    let maxScrollPct = 0;
    let engagementSent = false;
    const onScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        maxScrollPct = 100;
        return;
      }
      const pct = Math.min(100, Math.round((window.scrollY / docHeight) * 100));
      if (pct > maxScrollPct) maxScrollPct = pct;
    };
    const sendEngagement = () => {
      if (engagementSent) return;
      engagementSent = true;
      const secs = Math.max(1, Math.round((Date.now() - startTs) / 1000));
      try {
        const p = new FormData();
        p.append("form_type", "blog_stealth");
        p.append("sheet_name", "Blog Stealth");
        p.append("source_site", "blog.adhi.is-a.dev");
        p.append("current_page", window.location.href);
        p.append("page_title", document.title || "Unknown");
        p.append("time_on_page_sec", `${secs}s`);
        p.append("max_scroll_pct", `${maxScrollPct}%`);
        p.append("is_bot_hint", navigator.webdriver ? "Yes (WebDriver)" : "No");
        navigator.sendBeacon(GOOGLE_SHEETS_WEBHOOK, p);
      } catch {}
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", sendEngagement);

    const timer = setTimeout(logVisit, 500);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", sendEngagement);
    };
  }, [pathname]);

  return null;
}
