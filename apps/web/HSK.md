# Lộ trình HSK 1–4

Mở `/hoc` để học thử 3 bài đầu HSK 1. Đăng nhập để học tất cả các bài và hội thoại. Khi đóng gói, `materials.mjs` tách dữ liệu công khai trong `/trial/` khỏi `/members/`. Hãy phục vụ bản dựng bằng cấu hình Nginx đi kèm để xác thực qua API trước khi tải dữ liệu thành viên. Máy chủ Vite dành cho phát triển nội bộ. Các tham số `level` và `lesson` bắt đầu từ 1. Tham số `item` chạy từ 0 đến 9 cho từ vựng, 10 cho câu mẫu. Tham số `mode` nhận words, listening, speaking, reading hoặc writing. Dùng `/hoc?scene=1&level=4` để mở bài tổng hợp.

## Nội dung

- `src/hsk.json` chứa các mục từ HSK 2.0 dựa trên [danh sách của Clement Venard](https://github.com/clem109/hsk-vocabulary) theo giấy phép MIT trong `public/hsk-license.txt`. Có 1.200 mục, gồm các cách dùng riêng của một số chữ. Để chia 150, 150, 300 và 600 mục, nghĩa “chờ” của 等 được học ở cấp 3, nghĩa “vân vân” ở cấp 4. Bản dịch tiếng Việt được biên soạn cho HanLearn.
- `src/courseData.ts` nhóm các mục thành bài. Mã âm thanh w là chỉ số trong tệp gốc trước khi sắp xếp. Khi đổi thứ tự cần cập nhật âm thanh và kiểm tra ảnh hưởng đến tiến độ.
- `src/units.json`, `src/notes.json` và `src/scenes.json` chứa câu mẫu, hướng dẫn và bài tổng hợp. Chỉ số của chúng bắt đầu từ 0. Tiền tố s dùng cho câu mẫu và d dùng cho hội thoại.
- `public/strokes` chứa dữ liệu của [Hanzi Writer Data](https://github.com/chanind/hanzi-writer-data) dựa trên Make Me a Hanzi với giấy phép Arphic trong ARPHICPL.TXT.
- Âm thanh tổng hợp được lưu sẵn. Để dựng lại, dùng Python 3.11 với onnxruntime, numpy, pypinyin, miniaudio, praat-parselmouth và lameenc. Chạy `python voice.py /duong-dan/vits-melo-tts-zh_en` với [mô hình MeloTTS](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-melo-tts-zh_en.tar.bz2) đã giải nén. Tệp x dùng cho từ và mẫu câu bổ sung trong `src/extra.json`. Kiểm tra lại các tệp báo lỗi âm lượng. Sau khi dựng đủ tệp gốc, chạy `python tones.py` một lần để làm rõ đường cao độ cho các từ đứng riêng có thanh 1–4. Kết quả tổng hợp có thể thay đổi giữa các lần chạy.

## Kiểm tra

Từ apps/web chạy `npm test`, `npm run build` và `python audit.py` với miniaudio. Kiểm tra thủ công micrô trên HTTPS và thứ tự nét trên màn hình cảm ứng. Điểm hoàn thành lưu trong localStorage theo tài khoản hoặc khách trên trình duyệt hiện tại. Bản ghi không được gửi đi. Phần nói và viết đoạn văn dùng tự đánh giá, viết từng chữ sử dụng Hanzi Writer.