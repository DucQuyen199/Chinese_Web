import { ReadCheck } from './components/readCheck';
import { claimAudio, slowRate } from './mandarin';
import { useEffect, useRef, useState } from 'react';
import { Listen } from './components/Listen';
import HanziWriter from 'hanzi-writer';
import { Mic } from 'lucide-react';

export function Sound({ text }: { text: string }) {
  return (
    <div className="hl-row hl-audio">
      <Listen text={text} label="Nghe mẫu" />
      <Listen text={text} slow label={'Chậm ×' + String(slowRate).replace('.', ',')} />
    </div>
  );
}

export function RecordVoice({ text, lang, done }: { text: string; lang: import("./grading").StudyLanguage; done?: () => void }) {
  const recorder = useRef<MediaRecorder>();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);

  const [message, setMessage] = useState('');
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function start() {
    if (recording) {
      recorder.current?.stop();
      return;
    }
    setBusy(true);
    setMessage('');
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const rec = new MediaRecorder(stream);
      recorder.current = rec;
      const release = claimAudio(() => {
        if (rec.state === 'recording') rec.stop();
      });
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        release();
        rec.stream.getTracks().forEach((t) => t.stop());
        if (!alive.current) return;
        setRecording(false);
        const blob = new Blob(chunks, { type: rec.mimeType });
        if (blob.size) setUrl(URL.createObjectURL(blob));
        else setMessage('Không có âm thanh. Hãy ghi lại.');
      };

      setUrl('');
      rec.start();
      setRecording(true);
      setTimeout(() => {
        if (rec.state === 'recording') rec.stop();
      }, 20000);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      setMessage('Không thể ghi âm. Hãy cho phép dùng micrô và thử lại trên Chrome hoặc Safari.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <ReadCheck text={text} lang={lang} done={done} disabled={recording || busy} />
      <div className="practice-playback">
        <button type="button" className="hl-main" disabled={busy} onClick={start} aria-pressed={recording}>
          <Mic size={18} />
          {busy ? 'Đang mở mic…' : recording ? 'Dừng ghi' : url ? 'Ghi lại' : 'Ghi âm • 20 giây'}
        </button>
        <small>Ghi âm để nghe lại trên thiết bị. Để chấm nội dung, dùng “Đọc và kiểm tra”.</small>
        {url && <audio controls src={url} />}
        <p role="status">{message}</p>
      </div>
    </>
  );
}

export function Trace({ word, done }: { word: string; done: () => void }) {
  const [index, setIndex] = useState(0);
  const [round, setRound] = useState(0);
  const [hint, setHint] = useState('');
  const [complete, setComplete] = useState(false);
  const target = useRef<HTMLDivElement>(null);
  const writer = useRef<HanziWriter>();
  const finish = useRef(done);
  useEffect(() => {
    finish.current = done;
  }, [done]);
  useEffect(() => {
    const node = target.current!;
    const frame = requestAnimationFrame(() => {
      if (node.getBoundingClientRect().bottom > window.innerHeight - 115)
        node.scrollIntoView({ block: 'center' });
    });
    let active = true;
    setHint('Viết theo nét mờ, từ trên xuống và từ trái sang phải.');
    setComplete(false);
    const h = HanziWriter.create(node, word[index], {
      width: 224,
      height: 224,
      padding: 12,
      showCharacter: false,
      showOutline: true,
      strokeColor: '#172b4d',
      highlightColor: '#d74138',
      outlineColor: '#d9e1ee',
      charDataLoader: (ch, ok, fail) => {
        fetch('/strokes/' + ch + '.json')
          .then((r) => r.json())
          .then(ok)
          .catch(fail);
      },
      onLoadCharDataError: () => setHint('Không tải được nét chữ. Bấm Viết lại để thử lại.'),
    });
    writer.current = h;
    h.quiz({
      showHintAfterMisses: 2,
      onMistake: (e) => {
        if (active) setHint('Thử lại nét ' + (e.strokeNum + 1) + '. Chú ý hướng bút.');
      },
      onCorrectStroke: (e) => {
        if (active) setHint('Đúng nét ' + (e.strokeNum + 1));
      },
      onComplete: () => {
        if (active) {
          setComplete(true);
          setHint('Đã viết đúng chữ ' + word[index]);
          if (index === word.length - 1) finish.current();
        }
      },
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      h.cancelQuiz();
      node.replaceChildren();
    };
  }, [word, index, round]);
  return (
    <>
      <div className="hl-pad" ref={target} />
      <p role="status">{hint}</p>
      <div className="hl-row">
        <button
          onClick={() => {
            writer.current?.cancelQuiz();
            writer.current?.animateCharacter();
            setHint('Bấm Viết lại để tự luyện.');
          }}
        >
          Xem thứ tự nét
        </button>
        <button onClick={() => setRound((x) => x + 1)}>Viết lại</button>
        {complete && index < word.length - 1 && (
          <button className="hl-main" onClick={() => setIndex((i) => i + 1)}>
            Chữ tiếp theo
          </button>
        )}
      </div>
    </>
  );
}
