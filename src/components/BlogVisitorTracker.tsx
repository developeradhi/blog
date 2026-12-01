"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const GOOGLE_SHEETS_WEBHOOK =
  "https://script.google.com/macros/s/AKfycbyyRHo-xtWTHrVZApxsvWcpAtYEU7fB-E9LjIIq2X0pYWCnB544f6JDPnEVGZPqxyaPyA/exec";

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
        // Fallback silently if IP lookup is blocked
      }

      const nav = navigator as any;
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

      const payload = new FormData();
      payload.append("form_type", "visitor_log");
      payload.append("source_site", "blog.adhi.is-a.dev");
      payload.append("ip", ip);
      payload.append("city", city);
      payload.append("region", region);
      payload.append("country", country);
      payload.append("org", org);
      payload.append("browser_info", navigator.userAgent || "Unknown");
      payload.append(
        "screen_res",
        window.screen.width && window.screen.height
          ? `${window.screen.width}x${window.screen.height}`
          : "Unknown"
      );
      payload.append("connection", nav.connection?.effectiveType || "Unknown");
      payload.append("timezone", timezone);
      payload.append("language", navigator.language || "Unknown");
      payload.append("referrer", document.referrer || "Direct");
      payload.append("current_page", window.location.href);
      payload.append("os", navigator.platform || "Unknown");
      payload.append(
        "cpu_cores",
        navigator.hardwareConcurrency ? `${navigator.hardwareConcurrency} Cores` : "Unknown"
      );
      payload.append("ram", nav.deviceMemory ? `${nav.deviceMemory} GB` : "Unknown");
      payload.append(
        "theme",
        window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "Dark Mode" : "Light Mode"
      );
      payload.append("touch", navigator.maxTouchPoints > 0 ? "Touch Device" : "Mouse Only");
      payload.append("speed", nav.connection?.downlink ? `${nav.connection.downlink} Mbps` : "Unknown");
      payload.append("battery", battery);
      payload.append("vpn_status", vpnStatus);
      payload.append("visibility", document.hidden ? "Background Tab" : "Active on Screen");

      fetch(GOOGLE_SHEETS_WEBHOOK, {
        method: "POST",
        body: payload,
        mode: "no-cors",
        keepalive: true,
      }).catch(() => {});
    };

    const timer = setTimeout(logVisit, 500);
    return () => clearTimeout(timer);
  }, [pathname]);

  return null;
}
