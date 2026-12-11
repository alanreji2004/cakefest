import React, { useEffect, useRef, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { CheckCircle2, Printer, Home, Loader2, Download, ExternalLink, Info } from 'lucide-react';
import OrderReceipt from '../../components/OrderReceipt/OrderReceipt';
import WhatsAppIcon from '../../components/Icons/WhatsAppIcon';
import { useToast } from '../../context/ToastContext';
import {
  shareOrderViaWhatsApp,
  downloadReceiptImage,
  canShareReceiptFileSync,
  closeReservedWindow
} from '../../utils/whatsappShare';
import styles from './OrderSuccess.module.css';

export default function OrderSuccess() {
  const location = useLocation();
  const order = location.state?.order;
  const tokenNumber = location.state?.tokenNumber;
  const printReceiptRef = useRef(null);
  const toast = useToast();

  const [isSharing, setIsSharing] = useState(false);
  const [shareFallback, setShareFallback] = useState(null);

  useEffect(() => {
    try {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#9a3412', '#c2410c', '#f59e0b', '#10b981', '#ffffff'],
      });
    } catch {
      // Confetti fallback
    }
  }, []);

  if (!order) {
    return (
      <div className={`container ${styles.fallbackContainer}`}>
        <div className={styles.fallbackCard}>
          <CheckCircle2 size={48} className={styles.fallbackIcon} />
          <h2 className={styles.fallbackTitle}>Order Confirmed</h2>
          <p className={styles.fallbackText}>
            Thank you for ordering with St. Mary's Cake Fest! Your token has been generated.
          </p>
          <Link to="/" className={styles.homeBtn}>
            <Home size={16} />
            <span>Return to Homepage</span>
          </Link>
        </div>
      </div>
    );
  }

  const handlePrint = () => {
    window.print();
  };

  const handleShareWhatsApp = async () => {
    if (isSharing || !printReceiptRef.current) return;

    setIsSharing(true);
    setShareFallback(null);

    // Reserve tab synchronously on non-mobile/non-file-share browsers so wa.me opens without popup blocking
    const reservedWindow = canShareReceiptFileSync()
      ? null
      : window.open('about:blank', '_blank');

    try {
      const customerPhone = order.mobileNumber || order.phone || order.mobile || '';
      const result = await shareOrderViaWhatsApp({
        element: printReceiptRef.current,
        order,
        tokenNumber,
        targetPhone: customerPhone,
        requireValidPhone: false,
        reservedWindow,
      });

      if (result.status === 'shared') {
        setShareFallback({
          mode: 'shared',
          fileName: result.fileName,
          blob: result.blob,
          whatsappUrl: result.whatsappUrl,
          phone: result.phone,
        });
        toast.info('Share sheet opened with your receipt image and WhatsApp message.');
      } else if (result.status === 'cancelled') {
        toast.info('WhatsApp sharing was cancelled.');
      } else if (result.status === 'fallback') {
        setShareFallback({
          mode: 'fallback',
          fileName: result.fileName,
          blob: result.blob,
          whatsappUrl: result.whatsappUrl,
          popupBlocked: result.popupBlocked,
          copiedToClipboard: result.copiedToClipboard,
          phone: result.phone,
        });
        toast.info(
          result.copiedToClipboard
            ? 'Receipt image downloaded and copied to clipboard. Paste or attach it in the opened WhatsApp chat.'
            : 'Receipt image downloaded. Please attach the downloaded receipt image manually in WhatsApp.',
          6000
        );
      }
    } catch (err) {
      closeReservedWindow(reservedWindow);
      console.error('WhatsApp receipt share error:', err);
      toast.error(err?.message || 'Unable to prepare receipt image for WhatsApp sharing.');
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={`container ${styles.container}`}>
        {/* Success Card (Printable Receipt) */}
        <OrderReceipt
          order={order}
          tokenNumber={tokenNumber}
          id="printable-receipt"
        />

        {/* Off-screen Print-Layout Receipt used for WhatsApp image generation */}
        <div className={styles.printCaptureHost} aria-hidden="true">
          <OrderReceipt
            ref={printReceiptRef}
            order={order}
            tokenNumber={tokenNumber}
            printView
          />
        </div>

        {/* Action Buttons (Hidden when printing) */}
        <div className={styles.actionButtons}>
          <button
            type="button"
            className={styles.printBtn}
            onClick={handlePrint}
            title="Print or save order receipt"
          >
            <Printer size={16} />
            <span>Print Receipt</span>
          </button>

          <button
            type="button"
            className={styles.whatsappBtn}
            onClick={handleShareWhatsApp}
            disabled={isSharing}
            title="Share order receipt image and greeting on WhatsApp"
          >
            {isSharing ? (
              <>
                <Loader2 size={16} className={styles.spinIcon} />
                <span>Preparing Receipt...</span>
              </>
            ) : (
              <>
                <WhatsAppIcon size={16} />
                <span>Share on WhatsApp</span>
              </>
            )}
          </button>

          <Link to="/" className={styles.homeBtn}>
            <Home size={16} />
            <span>Return to Homepage</span>
          </Link>
        </div>

        {/* Fallback notice when browser doesn't support native file sharing (Hidden when printing) */}
        {shareFallback && (
          <div className={styles.shareFeedbackBox} role="status">
            <div className={styles.shareFeedbackHeader}>
              <Info size={16} className={styles.shareFeedbackIcon} />
              <span>
                {shareFallback.mode === 'shared' ? (
                  <>
                    Share sheet opened with receipt (<strong>{shareFallback.fileName}</strong>).
                    You can also open WhatsApp chat directly below.
                  </>
                ) : (
                  <>
                    Receipt image (<strong>{shareFallback.fileName}</strong>) has been downloaded
                    {shareFallback.copiedToClipboard ? ' and copied to your clipboard' : ''}.
                    WhatsApp links only prefill text, so please{' '}
                    {shareFallback.copiedToClipboard ? 'paste (Ctrl+V) or ' : ''}attach the
                    downloaded receipt image manually in the opened chat.
                  </>
                )}
              </span>
            </div>
            <div className={styles.shareFeedbackActions}>
              <a
                href={shareFallback.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.fallbackWhatsappLink}
              >
                <ExternalLink size={14} />
                <span>Open WhatsApp</span>
              </a>
              <button
                type="button"
                className={styles.fallbackDownloadBtn}
                onClick={() => downloadReceiptImage(shareFallback.blob, shareFallback.fileName)}
              >
                <Download size={14} />
                <span>Download Receipt Again</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
