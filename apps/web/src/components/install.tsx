import { Download, Share, X } from 'lucide-react';
import { useEffect, useState } from 'react';

type PromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

const hiddenKey = 'hanlearn-install-hidden';
const twoWeeks = 14 * 24 * 60 * 60 * 1000;

function standalone() {
  const apple = (navigator as Navigator & { standalone?: boolean }).standalone;
  return window.matchMedia('(display-mode: standalone)').matches || apple === true;
}

function hiddenRecently() {
  try {
    return Date.now() - Number(localStorage.getItem(hiddenKey) || 0) < twoWeeks;
  } catch {
    return false;
  }
}

/** Offers "add to home screen": the native prompt on Android/Chrome, short instructions on iPhone. */
export function InstallPrompt() {
  const [event, setEvent] = useState<PromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (standalone() || hiddenRecently()) return;
    const take = (e: Event) => {
      e.preventDefault();
      setEvent(e as PromptEvent);
      setOpen(true);
    };
    const installed = () => setOpen(false);
    window.addEventListener('beforeinstallprompt', take);
    window.addEventListener('appinstalled', installed);
    let timer = 0;
    if (/iphone|ipad|ipod/i.test(navigator.userAgent)) {
      timer = window.setTimeout(() => {
        setIos(true);
        setOpen(true);
      }, 4000);
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', take);
      window.removeEventListener('appinstalled', installed);
      window.clearTimeout(timer);
    };
  }, []);

  if (!open) return null;

  const hide = () => {
    setOpen(false);
    try {
      localStorage.setItem(hiddenKey, String(Date.now()));
    } catch {
      // Private browsing: the prompt simply shows again next visit.
    }
  };

  const install = async () => {
    if (!event) return;
    await event.prompt();
    const { outcome } = await event.userChoice;
    setEvent(null);
    if (outcome === 'accepted') setOpen(false);
    else hide();
  };

  return (
    <aside className="hl-install" aria-label="Cài ứng dụng HanLearn">
      <img src="/icons/icon-192.png" alt="" width={46} height={46} />
      <div>
        <strong>Cài HanLearn lên điện thoại</strong>
        {ios && !event ? (
          <p>
            Nhấn <Share size={14} aria-label="Chia sẻ" /> rồi chọn “Thêm vào MH chính”.
          </p>
        ) : (
          <p>Mở nhanh từ màn hình chính, toàn màn hình như ứng dụng.</p>
        )}
      </div>
      {event && (
        <button type="button" className="hl-install-go" onClick={() => void install()}>
          <Download size={16} /> Cài đặt
        </button>
      )}
      <button type="button" className="hl-install-x" onClick={hide} aria-label="Đóng">
        <X size={18} />
      </button>
    </aside>
  );
}
