"use client";

import { useEffect, useMemo, useState } from "react";

import { buildShareUrl, downloadCertificate, makeShareQr } from "@/lib/shareCard";
import type { AuditResponse } from "@/lib/types";

import styles from "./ShareBar.module.css";

type ShareBarProps = {
  audit: AuditResponse;
  target: string;
};

export function ShareBar({ audit, target }: ShareBarProps) {
  const [origin, setOrigin] = useState("");
  const [notice, setNotice] = useState("");
  const [showLink, setShowLink] = useState(false);
  const url = origin ? buildShareUrl(origin, target) : "";
  const qr = useMemo(() => (url ? makeShareQr(url) : null), [url]);
  const qrDisplaySize = qr ? qr.size * Math.max(2, Math.ceil(110 / qr.size)) + 2 : 0;

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setShowLink(false);
      setNotice("Link copied.");
    } catch {
      setShowLink(true);
      setNotice("Select the link to copy it.");
    }
  }

  function downloadPng() {
    if (!qr) return;

    try {
      downloadCertificate(audit, target, qr);
      setNotice("Certificate download started.");
    } catch {
      setNotice("Couldn’t create the certificate. Try again.");
    }
  }

  return (
    <section className={styles.shareBar} aria-label="Share this audit">
      <div className={styles.main}>
        <div className={styles.actions}>
          <button
            className={styles.download}
            disabled={!qr}
            onClick={downloadPng}
            type="button"
          >
            Download Certificate PNG
          </button>
          <button
            className={styles.copy}
            disabled={!url}
            onClick={copyLink}
            type="button"
          >
            Copy Share Link
          </button>
        </div>
        {showLink && (
          <input
            aria-label="Share link"
            className={styles.manualLink}
            onFocus={(event) => event.currentTarget.select()}
            readOnly
            value={url}
          />
        )}
        <p className={styles.notice} role="status">{notice}</p>
      </div>

      {qr && (
        <a className={styles.scan} href={url} aria-label="Open the shareable audit">
          <svg
            aria-hidden="true"
            className={styles.qr}
            height={qrDisplaySize}
            shapeRendering="crispEdges"
            viewBox={`0 0 ${qr.size} ${qr.size}`}
            width={qrDisplaySize}
          >
            <rect width={qr.size} height={qr.size} fill="white" />
            <path d={qr.path} fill="#111111" />
          </svg>
          <span>Scan to open</span>
        </a>
      )}
    </section>
  );
}

export default ShareBar;
