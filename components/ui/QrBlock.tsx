import QRCode from "react-qr-code";

type QrBlockProps = {
  value: string; // the URL the code opens
  caption: string;
};

// A QR code with a caption beside it (admin Settings, spec section 3.2).
export function QrBlock({ value, caption }: QrBlockProps) {
  return (
    <div className="flex items-center gap-6">
      <QRCode
        value={value}
        size={128}
        fgColor="var(--color-ink)"
        bgColor="var(--color-bg)"
        aria-hidden="true"
      />
      <p className="text-small text-muted">{caption}</p>
    </div>
  );
}
