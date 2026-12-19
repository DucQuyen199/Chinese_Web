# HanLearn Web

Chạy `npm test` và `npm run build` trong thư mục này.

## Cấu trúc

- `src/features/study` chứa giao diện HSK, các khóa tiếng Anh, Nhật, Hàn và các thành phần dùng chung trong `components`.
- `src/features` phân chia đăng nhập, tài khoản, danh mục, từ điển, trợ lý và quản trị theo chức năng.
- `src/components/navigation` chứa điều hướng chung. Các quy tắc CSS dùng chung nằm trong `src/styles`.
- `src/data` chứa chỉ mục điều hướng và hình minh họa. `catalog` giữ bản nguồn để chuẩn bị dữ liệu và kiểm thử. Trong mã giao diện chỉ nhập kiểu dữ liệu từ các tệp học liệu ở đó.

## Tải học liệu

Dùng `useStudy` trong `src/features/study/studyData.ts` cho nội dung thành viên. Đặt điều kiện tải theo mục đang mở. Khóa bộ nhớ đệm gồm tài khoản, ngôn ngữ, tài nguyên và tham số. Dùng `useTerms` cho tìm kiếm có phân trang và `usePreview` cho phần giới thiệu công khai.

API đọc PostgreSQL từ các bảng `study_content`, `study_terms` và `study_preview`. Khi cập nhật dữ liệu, thêm migration mới vào `../api/migrations` và giữ nguyên các migration đã chạy. Giữ mã bài và mã từ ổn định để bảo toàn tiến độ người học.
